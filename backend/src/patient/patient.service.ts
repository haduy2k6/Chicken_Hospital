import 'multer';
import { randomUUID } from 'crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import { AiAnalysis, AnalysisStatus } from '../entities/ai-analysis.entity.js';
import { Appointment, AppointmentStatus } from '../entities/appointment.entity.js';
import { CaseImage } from '../entities/case-image.entity.js';
import { CaseStatus, MedicalCase } from '../entities/medical-case.entity.js';
import { Gender, PatientProfile } from '../entities/patient.entity.js';
import { Specialty } from '../entities/specialty.entity.js';
import { AiAnalysisService } from '../case-support/ai-analysis.service.js';
import { AuditService } from '../case-support/audit.service.js';
import { INTAKE, IntakeDef, validateIntake } from '../case-support/intake-schema.js';
import { StorageService } from '../case-support/storage.service.js';
import { doctorLabel } from '../common/utils/doctor-label.util.js';
import { IMAGE_EXT, sniffImageMime } from '../common/utils/image-type.util.js';
import { QuotaCase, buildQuota } from './case-quota.util.js';

const isActive = (a: Appointment) => a.status === AppointmentStatus.SCHEDULED || a.status === AppointmentStatus.CONFIRMED;
const byNewest = <T extends { createdAt: Date }>(list: T[]) => [...list].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

const toQuotaCases = (cases: MedicalCase[]): QuotaCase[] =>
  cases.map((c) => ({ id: c.id, createdAt: c.createdAt }));

@Injectable()
export class PatientService {
  constructor(
    private readonly ds: DataSource,
    private readonly storage: StorageService,
    private readonly ai: AiAnalysisService,
    private readonly audit: AuditService,
  ) {}
  async getHistory(userId: string) {
    const cases = await this.ds.getRepository(MedicalCase).find({
      where: { patient: { userId } },
      relations: {
        specialty: true,
        reviews: { doctor: { user: true } },
        referrals: { toDoctor: { user: true }, toSpecialty: true },
        appointments: { doctor: { user: true } },
        images: { analyses: true },
      },
      order: { createdAt: 'DESC' },
    });

    const now = Date.now();
    const items = await Promise.all(cases.map(async (c) => {
      const review = byNewest(c.reviews)[0];
      const referral = c.status === CaseStatus.ESCALATED ? byNewest(c.referrals)[0] : undefined;
      const active = c.appointments.filter(isActive).sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
      const appt = active.find((a) => a.scheduledAt.getTime() >= now) ?? active[active.length - 1];
      const showDoctor = c.status !== CaseStatus.ESCALATED;

      return {
        id: c.id,
        submissionDate: c.createdAt.toISOString(),
        status: c.status,
        specialtyCode: c.specialty.code,
        specialtyName: c.specialty.name,
        review: review
          ? {
              decision: review.decision,
              notes: review.notes,
              reviewedAt: review.createdAt.toISOString(),
              doctorName: showDoctor ? doctorLabel(review.doctor) : null,
              hospital: showDoctor ? (review.doctor.hospital ?? null) : null,
            }
          : null,
        referral: referral
          ? {
              id: referral.id,
              reason: referral.reason,
              targetLabel: referral.toDoctor
                ? `${doctorLabel(referral.toDoctor)}${referral.toDoctor.hospital ? ` – ${referral.toDoctor.hospital}` : ''}`
                : referral.toSpecialty
                  ? `Khoa ${referral.toSpecialty.name}`
                  : null,
            }
          : null,
        appointment: appt
          ? {
              id: appt.id,
              scheduledAt: appt.scheduledAt.toISOString(),
              status: appt.status,
              doctorName: doctorLabel(appt.doctor),
              hospital: appt.doctor.hospital ?? null,
              note: appt.note ?? null,
            }
          : null,
        results: await Promise.all(c.images.map(async (image) => {
          const analysis = [...image.analyses].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
          return {
            imageUrl: await this.storage.signedUrl(image.storageKey),
            status: analysis?.status ?? null,
            riskScore: analysis?.riskScore ?? null,
            predictedLabel: analysis?.predictedLabel ?? null,
            gradcamUrl: analysis?.gradcamStorageKey ? await this.storage.signedUrl(analysis.gradcamStorageKey) : null,
          };
        })),
      };
    }));

    return { items, quota: buildQuota(toQuotaCases(cases)) };
  }

  async createPatientRecord(userId: string, files: Express.Multer.File[], body: Record<string, unknown>) {
    const def = typeof body.specialty === 'string' ? INTAKE[body.specialty] : undefined;
    if (!def) throw new BadRequestException('Chuyên khoa không hợp lệ');
    const intake = validateIntake(def, body);
    if (def.requiresImages && files.length === 0) throw new BadRequestException('Cần tải lên ít nhất 1 ảnh');

    const caseId = randomUUID();
    const uploads = files.map((file) => {
      const mime = sniffImageMime(file.buffer);
      if (!mime) throw new BadRequestException(`Tệp "${file.originalname.slice(0, 80)}" không phải ảnh JPEG, PNG hoặc WebP hợp lệ`);
      return { file, mime, key: `cases/${caseId}/images/${randomUUID()}.${IMAGE_EXT[mime]}` };
    });

    try {
      await Promise.all(uploads.map((u) => this.storage.put(u.key, u.file.buffer, u.mime)));

      const out = await this.ds.transaction(async (m) => {
        const profile = await this.lockOrCreateProfile(m, userId, String(intake.gender));
        const specialty = await this.ensureSpecialty(m, def);

        const existing = await m.find(MedicalCase, { where: { patientId: profile.id }, relations: { appointments: true } });
        const quota = buildQuota(toQuotaCases(existing));
        if (quota.blocked) {
          throw new ConflictException({
            message: 'Bạn đã dùng hết 4 lượt gửi. Hãy xóa một hồ sơ cũ ở trang Lịch khám để gửi hồ sơ mới.',
            code: 'QUOTA_BLOCKED',
          });
        }

        await m.save(m.create(MedicalCase, { id: caseId, patientId: profile.id, specialtyId: specialty.id, intakeData: intake }));
        const images = await m.save(
          uploads.map((u) =>
            m.create(CaseImage, {
              caseId,
              kind: def.imageKind,
              storageKey: u.key,
              mimeType: u.mime,
              originalName: u.file.originalname.slice(0, 255),
              sizeBytes: u.file.size,
            }),
          ),
        );
        const analyses = def.aiEnabled
          ? await m.save(
              images.map((i) =>
                m.create(AiAnalysis, {
                  caseId,
                  imageId: i.id,
                  status: AnalysisStatus.PROCESSING,
                }),
              ),
            )
          : [];
        await this.audit.log({ actorUserId: userId, action: 'case.created', entityType: 'case', entityId: caseId }, m);

        return {
          profileId: profile.id,
          jobs: analyses.map((a, i) => ({ analysisId: a.id, caseId, imageKey: images[i].storageKey, mimeType: images[i].mimeType })),
        };
      });

      this.ai.submit(out.jobs);

      return {
        profileId: out.profileId,
        diagnosisId: caseId,
        message: 'Gửi hồ sơ thành công!',
      };
    } catch (err) {
      await this.storage.removeMany(uploads.map((u) => u.key));
      throw err;
    }
  }
  async confirmReferral(userId: string, caseId: string) {
    const keys = await this.ds.transaction(async (m) => {
      const c = await m.findOne(MedicalCase, { where: { id: caseId, patient: { userId } } });
      if (!c) throw new NotFoundException('Không tìm thấy hồ sơ');
      if (c.status !== CaseStatus.ESCALATED) throw new ConflictException('Chỉ xác nhận được hồ sơ đã chuyển tuyến');

      const k = await this.deleteCase(m, caseId);
      await this.audit.log({ actorUserId: userId, action: 'case.referral_confirmed', entityType: 'case', entityId: caseId }, m);
      return k;
    });

    void this.storage.removeMany(keys);
    return { deletedCaseId: caseId };
  }
  async deleteOwnCase(userId: string, caseId: string, confirmName?: string, tokenName?: string) {
    const keys = await this.ds.transaction(async (m) => {
      const c = await m.findOne(MedicalCase, {
        where: { id: caseId, patient: { userId } },
        relations: { patient: { user: true }, appointments: true },
      });
      if (!c) throw new NotFoundException('Không tìm thấy hồ sơ');

      const hasActiveAppointment = (c.appointments ?? []).some(isActive);
      const sensitive =
        c.status === CaseStatus.ESCALATED || (c.status === CaseStatus.REVIEWED && hasActiveAppointment);

      if (sensitive) {
        const expectedNames = [tokenName, c.patient?.user?.name]
          .map((name) => (name ?? '').trim().toLocaleLowerCase())
          .filter(Boolean);
        const actual = (confirmName ?? '').trim().toLocaleLowerCase();
        if (!actual || !expectedNames.includes(actual)) {
          throw new BadRequestException({
            message: 'Hồ sơ đã chuyển tuyến hoặc đã có lịch khám. Vui lòng nhập đúng họ tên của bạn để xác nhận xóa.',
            code: 'CONFIRM_NAME_REQUIRED',
          });
        }
      }

      const activeIds = (c.appointments ?? []).filter(isActive).map((a) => a.id);
      if (activeIds.length) {
        await m.update(
          Appointment,
          { id: In(activeIds) },
          { status: AppointmentStatus.CANCELLED, cancelledAt: new Date() },
        );
      }

      const removed = await this.deleteCase(m, caseId);
      await this.audit.log(
        {
          actorUserId: userId,
          action: 'case.deleted_by_patient',
          entityType: 'case',
          entityId: caseId,
          metadata: { sensitive, hadActiveAppointment: hasActiveAppointment },
        },
        m,
      );
      return removed;
    });

    void this.storage.removeMany(keys);
    return { deletedCaseId: caseId };
  }

  private async deleteCase(m: EntityManager, caseId: string): Promise<string[]> {
    const [images, analyses] = await Promise.all([
      m.find(CaseImage, { where: { caseId }, select: { storageKey: true } }),
      m.find(AiAnalysis, { where: { caseId }, select: { gradcamStorageKey: true } }),
    ]);
    await m.delete(MedicalCase, { id: caseId });
    return [...images.map((i) => i.storageKey), ...analyses.map((a) => a.gradcamStorageKey)].filter((k): k is string => !!k);
  }
  private async lockOrCreateProfile(m: EntityManager, userId: string, gender: string): Promise<PatientProfile> {
    const found = await m
      .createQueryBuilder(PatientProfile, 'p')
      .setLock('pessimistic_write')
      .where('p.userId = :userId', { userId })
      .getOne();
    const g = (Object.values(Gender) as string[]).includes(gender) ? (gender as Gender) : Gender.OTHER;
    if (found) {
      if (found.gender !== g) {
        found.gender = g;
        await m.save(found);
      }
      return found;
    }

    return m.save(m.create(PatientProfile, { userId, gender: g }));
  }

  private async ensureSpecialty(m: EntityManager, def: IntakeDef): Promise<Specialty> {
    const found = await m.findOne(Specialty, { where: { code: def.code } });
    if (found) {
      if (!found.isActive) throw new BadRequestException('Chuyên khoa hiện không nhận hồ sơ');
      return found;
    }
    return m.save(m.create(Specialty, { code: def.code, name: def.name }));
  }
}

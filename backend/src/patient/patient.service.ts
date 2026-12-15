import 'multer';
import { randomUUID } from 'crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import { AiAnalysis, AnalysisStatus } from '../entities/ai-analysis.entity.js';
import { Appointment, AppointmentStatus } from '../entities/appointment.entity.js';
import { CaseImage, ImageKind } from '../entities/case-image.entity.js';
import { CaseStatus, MedicalCase } from '../entities/medical-case.entity.js';
import { Gender, PatientProfile } from '../entities/patient.entity.js';
import { Specialty } from '../entities/specialty.entity.js';
import { AiAnalysisService } from '../case-support/ai-analysis.service.js';
import { AuditService } from '../case-support/audit.service.js';
import { StorageService } from '../case-support/storage.service.js';
import { IMAGE_EXT, sniffImageMime } from '../common/utils/image-type.util.js';
import { buildQuota } from './case-quota.util.js';

// Intake chỉ chấp nhận đúng shape frontend đã khóa lựa chọn (features/patient/model/intakeSchemas):
// thiếu trường, thừa trường lạ, sai enum/khoảng giá trị đều bị từ chối ngay.
type IntakeFieldRule =
  | { type: 'int' | 'number'; min: number; max: number }
  | { type: 'enum'; values: readonly string[] };

interface IntakeRule {
  name: string;
  requiresImages: boolean;
  aiEnabled: boolean;
  imageKind: ImageKind;
  fields: Record<string, IntakeFieldRule>;
}

const YN: IntakeFieldRule = { type: 'enum', values: ['Yes', 'No'] };
const GENDER: IntakeFieldRule = { type: 'enum', values: ['Male', 'Female'] };

const INTAKE_RULES: Record<string, IntakeRule> = {
  oncology: {
    name: 'Ung bướu & Tai Mũi Họng',
    requiresImages: true,
    aiEnabled: true,
    imageKind: ImageKind.ENDOSCOPY,
    fields: {
      age: { type: 'int', min: 10, max: 100 },
      gender: GENDER,
      tobacco: YN,
      alcohol: YN,
      betelQuid: YN,
      hpv: YN,
      sunExposure: YN,
      oralHygiene: YN,
      familyHistory: YN,
      immune: YN,
      diet: { type: 'enum', values: ['Low', 'Moderate', 'High'] },
      lesions: YN,
      bleeding: YN,
      swallowing: YN,
      patches: YN,
    },
  },
  nephrology: {
    name: 'Thận học & Lọc máu',
    requiresImages: false,
    aiEnabled: false,
    imageKind: ImageKind.DOCUMENT,
    fields: {
      age: { type: 'int', min: 10, max: 110 },
      gender: GENDER,
      creatinine: { type: 'number', min: 0.1, max: 20 },
      systolic: { type: 'int', min: 60, max: 250 },
      diastolic: { type: 'int', min: 40, max: 150 },
      proteinuria: { type: 'enum', values: ['negative', 'trace', '1plus', '2plus', '3plus'] },
    },
  },
};

function parseIntake(body: Record<string, unknown>): { code: string; rule: IntakeRule; intake: Record<string, string | number> } {
  const code = typeof body.specialty === 'string' ? body.specialty : '';
  const rule = INTAKE_RULES[code];
  if (!rule) throw new BadRequestException('Chuyên khoa không hợp lệ');

  const errors: string[] = [];
  const intake: Record<string, string | number> = {};
  for (const key of Object.keys(body)) {
    if (key !== 'specialty' && !(key in rule.fields)) errors.push(`Trường "${key}" không được chấp nhận`);
  }
  for (const [key, f] of Object.entries(rule.fields)) {
    const raw = body[key];
    if (raw === undefined || raw === null || raw === '') {
      errors.push(`Thiếu trường "${key}"`);
      continue;
    }
    if (f.type === 'enum') {
      if (typeof raw === 'string' && f.values.includes(raw)) intake[key] = raw;
      else errors.push(`Giá trị của "${key}" không hợp lệ`);
      continue;
    }
    const n = Number(raw);
    if (!Number.isFinite(n) || n < f.min || n > f.max || (f.type === 'int' && !Number.isInteger(n))) {
      errors.push(`"${key}" phải nằm trong khoảng ${f.min}–${f.max}`);
    } else {
      intake[key] = n;
    }
  }
  if (errors.length) throw new BadRequestException(errors);
  return { code, rule, intake };
}

const isActive = (a: Appointment) => a.status === AppointmentStatus.SCHEDULED || a.status === AppointmentStatus.CONFIRMED;
// Một lượt duyệt thay vì copy + sort toàn bộ mảng cho mỗi ca/ảnh.
const newest = <T extends { createdAt: Date }>(list?: T[]): T | undefined => {
  let best: T | undefined;
  for (const item of list ?? []) {
    if (!best || item.createdAt > best.createdAt) best = item;
  }
  return best;
};
const doctorLabel = (doctor: { degree?: string | null; user?: { name?: string | null } | null }): string =>
  `${doctor.degree ? `${doctor.degree} ` : ''}${doctor.user?.name ?? 'Bác sĩ'}`.trim();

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
      // Chỉ lấy đúng cột cần dùng: tránh kéo raw_output/probabilities (jsonb lớn)
      // của mọi lần phân tích AI về bộ nhớ.
      select: {
        id: true,
        status: true,
        createdAt: true,
        specialty: { code: true, name: true },
        reviews: {
          id: true,
          decision: true,
          notes: true,
          createdAt: true,
          doctor: { degree: true, hospital: true, user: { name: true } },
        },
        referrals: {
          id: true,
          reason: true,
          createdAt: true,
          toDoctor: { degree: true, hospital: true, user: { name: true } },
          toSpecialty: { name: true },
        },
        appointments: {
          id: true,
          scheduledAt: true,
          status: true,
          note: true,
          doctor: { degree: true, hospital: true, user: { name: true } },
        },
        images: {
          id: true,
          storageKey: true,
          createdAt: true,
          analyses: {
            id: true,
            status: true,
            riskScore: true,
            predictedLabel: true,
            gradcamStorageKey: true,
            createdAt: true,
          },
        },
      },
      order: { createdAt: 'DESC' },
    });

    const now = Date.now();
    const items = await Promise.all(cases.map(async (c) => {
      const review = newest(c.reviews);
      const referral = c.status === CaseStatus.ESCALATED ? newest(c.referrals) : undefined;
      const active = (c.appointments ?? []).filter(isActive).sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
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
        results: await Promise.all((c.images ?? []).map(async (image) => {
          const analysis = newest(image.analyses);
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

    return { items, quota: buildQuota(cases.map((c) => ({ id: c.id, createdAt: c.createdAt }))) };
  }

  async createPatientRecord(userId: string, files: Express.Multer.File[], body: Record<string, unknown>) {
    const { code: specialtyCode, rule, intake } = parseIntake(body);
    if (rule.requiresImages && files.length === 0) throw new BadRequestException('Cần tải lên ít nhất 1 ảnh');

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
        const specialty = await this.ensureSpecialty(m, specialtyCode, rule.name);

        const existing = await m.find(MedicalCase, {
          where: { patientId: profile.id },
          select: { id: true, createdAt: true },
        });
        const quota = buildQuota(existing);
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
              kind: rule.imageKind,
              storageKey: u.key,
              mimeType: u.mime,
              originalName: u.file.originalname.slice(0, 255),
              sizeBytes: u.file.size,
            }),
          ),
        );
        const analyses = rule.aiEnabled
          ? await m.save(images.map((image) => m.create(AiAnalysis, { caseId, imageId: image.id, status: AnalysisStatus.PROCESSING })))
          : [];

        await this.audit.log({ actorUserId: userId, action: 'case.created', entityType: 'case', entityId: caseId }, m);

        return {
          profileId: profile.id,
          jobs: analyses.map((a, i) => ({ analysisId: a.id, caseId, imageKey: images[i].storageKey, mimeType: images[i].mimeType })),
        };
      });

      this.ai.submit(out.jobs);
      return { profileId: out.profileId, diagnosisId: caseId, message: 'Gửi hồ sơ thành công!' };
    } catch (err) {
      await this.storage.removeMany(uploads.map((u) => u.key));
      throw err;
    }
  }

  async confirmReferral(userId: string, caseId: string) {
    const keys = await this.ds.transaction(async (m) => {
      const c = await m.findOne(MedicalCase, { where: { id: caseId, patient: { userId } }, select: { id: true, status: true } });
      if (!c) throw new NotFoundException('Không tìm thấy hồ sơ');
      if (c.status !== CaseStatus.ESCALATED) throw new ConflictException('Chỉ xác nhận được hồ sơ đã chuyển tuyến');

      const removed = await this.deleteCase(m, caseId);
      await this.audit.log({ actorUserId: userId, action: 'case.referral_confirmed', entityType: 'case', entityId: caseId }, m);
      return removed;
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

      const appointments = c.appointments ?? [];
      const activeIds = appointments.filter(isActive).map((a) => a.id);
      const sensitive = c.status === CaseStatus.ESCALATED || (c.status === CaseStatus.REVIEWED && activeIds.length > 0);

      if (sensitive) this.assertDeleteConfirmation(confirmName, [tokenName, c.patient?.user?.name]);

      if (activeIds.length) {
        await m.update(Appointment, { id: In(activeIds) }, { status: AppointmentStatus.CANCELLED, cancelledAt: new Date() });
      }

      const removed = await this.deleteCase(m, caseId);
      await this.audit.log(
        {
          actorUserId: userId,
          action: 'case.deleted_by_patient',
          entityType: 'case',
          entityId: caseId,
          metadata: { sensitive, hadActiveAppointment: activeIds.length > 0 },
        },
        m,
      );
      return removed;
    });

    void this.storage.removeMany(keys);
    return { deletedCaseId: caseId };
  }

  private assertDeleteConfirmation(confirmName: string | undefined, expectedNames: Array<string | undefined>) {
    const actual = (confirmName ?? '').trim().toLocaleLowerCase();
    const allowed = new Set(expectedNames.map((name) => (name ?? '').trim().toLocaleLowerCase()).filter(Boolean));
    if (!actual || !allowed.has(actual)) {
      throw new BadRequestException({
        message: 'Hồ sơ đã chuyển tuyến hoặc đã có lịch khám. Vui lòng nhập đúng họ tên của bạn để xác nhận xóa.',
        code: 'CONFIRM_NAME_REQUIRED',
      });
    }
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

    const normalized = (Object.values(Gender) as string[]).includes(gender) ? (gender as Gender) : Gender.OTHER;
    if (found) {
      if (found.gender !== normalized) {
        found.gender = normalized;
        await m.save(found);
      }
      return found;
    }
    return m.save(m.create(PatientProfile, { userId, gender: normalized }));
  }

  private async ensureSpecialty(m: EntityManager, code: string, name: string): Promise<Specialty> {
    const found = await m.findOne(Specialty, { where: { code } });
    if (found) {
      if (!found.isActive) throw new BadRequestException('Chuyên khoa hiện không nhận hồ sơ');
      return found;
    }
    return m.save(m.create(Specialty, { code, name }));
  }
}

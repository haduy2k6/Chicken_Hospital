import 'reflect-metadata';
import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AiAnalysis } from '../entities/ai-analysis.entity.js';
import { Appointment, AppointmentStatus } from '../entities/appointment.entity.js';
import { CaseImage } from '../entities/case-image.entity.js';
import { CaseStatus, MedicalCase } from '../entities/medical-case.entity.js';
import { PatientService } from './patient.service.js';

const activeAppointment = { id: 'appt-1', status: AppointmentStatus.CONFIRMED };
const completedAppointment = { id: 'appt-2', status: AppointmentStatus.COMPLETED };

function setup(overrides: {
  status?: CaseStatus;
  appointments?: object[];
  patientName?: string;
} = {}) {
  const medicalCase = {
    id: 'case-1',
    status: overrides.status ?? CaseStatus.PENDING,
    patient: { user: { name: overrides.patientName ?? 'Nguyễn Văn A' } },
    appointments: overrides.appointments ?? [],
  };
  const manager = {
    findOne: vi.fn().mockResolvedValue(medicalCase),
    find: vi.fn(async (entity: unknown) => {
      if (entity === CaseImage) return [{ storageKey: 'cases/case-1/images/a.jpg' }];
      if (entity === AiAnalysis) {
        return [{ gradcamStorageKey: 'cases/case-1/gradcam/a.png' }, { gradcamStorageKey: null }];
      }
      return [];
    }),
    update: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
  };
  const ds = {
    transaction: vi.fn(async (work: (m: typeof manager) => Promise<unknown>) => work(manager)),
  };
  const storage = { removeMany: vi.fn().mockResolvedValue(undefined) };
  const audit = { log: vi.fn().mockResolvedValue(undefined) };
  const service = new PatientService(ds as never, storage as never, {} as never, audit as never);
  return { service, manager, storage, audit, medicalCase };
}

describe('PatientService.deleteOwnCase', () => {
  it('xóa ca thường: hủy lịch active, dọn S3 và ghi audit mà không cần nhập tên', async () => {
    const { service, manager, storage, audit } = setup({
      appointments: [activeAppointment, completedAppointment],
    });

    await expect(service.deleteOwnCase('user-1', 'case-1')).resolves.toEqual({ deletedCaseId: 'case-1' });

    expect(manager.update).toHaveBeenCalledTimes(1);
    expect(manager.update.mock.calls[0][0]).toBe(Appointment);
    expect(manager.update.mock.calls[0][2]).toEqual({
      status: AppointmentStatus.CANCELLED,
      cancelledAt: expect.any(Date),
    });
    expect(manager.delete).toHaveBeenCalledWith(MedicalCase, { id: 'case-1' });
    expect(storage.removeMany).toHaveBeenCalledWith([
      'cases/case-1/images/a.jpg',
      'cases/case-1/gradcam/a.png',
    ]);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'case.deleted_by_patient',
        entityId: 'case-1',
        metadata: { sensitive: false, hadActiveAppointment: true },
      }),
      manager,
    );
  });

  it('từ chối xóa ca chuyển tuyến khi tên xác nhận sai', async () => {
    const { service, manager, storage } = setup({ status: CaseStatus.ESCALATED });

    await expect(service.deleteOwnCase('user-1', 'case-1', 'Người khác')).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'CONFIRM_NAME_REQUIRED' }),
    });
    expect(manager.delete).not.toHaveBeenCalled();
    expect(storage.removeMany).not.toHaveBeenCalled();
  });

  it('chấp nhận tên từ token khi xóa ca chuyển tuyến', async () => {
    const { service, audit } = setup({ status: CaseStatus.ESCALATED, patientName: 'Tên trong DB' });

    await expect(
      service.deleteOwnCase('user-1', 'case-1', '  token name  ', 'Token Name'),
    ).resolves.toEqual({ deletedCaseId: 'case-1' });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: { sensitive: true, hadActiveAppointment: false },
      }),
      expect.anything(),
    );
  });

  it('bắt nhập tên khi ca đã duyệt và có lịch hẹn active', async () => {
    const { service, manager } = setup({
      status: CaseStatus.REVIEWED,
      appointments: [activeAppointment],
    });

    await expect(service.deleteOwnCase('user-1', 'case-1')).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'CONFIRM_NAME_REQUIRED' }),
    });
    expect(manager.update).not.toHaveBeenCalled();
    expect(manager.delete).not.toHaveBeenCalled();
  });

  it('hủy lịch hẹn khi xóa ca đã duyệt bằng đúng tên bệnh nhân', async () => {
    const { service, manager } = setup({
      status: CaseStatus.REVIEWED,
      appointments: [activeAppointment],
    });

    await expect(
      service.deleteOwnCase('user-1', 'case-1', '  NGUYỄN VĂN A  '),
    ).resolves.toEqual({ deletedCaseId: 'case-1' });
    expect(manager.update).toHaveBeenCalledTimes(1);
    expect(manager.update.mock.calls[0][2]).toEqual({
      status: AppointmentStatus.CANCELLED,
      cancelledAt: expect.any(Date),
    });
  });

  it('không xóa ca không thuộc về patient', async () => {
    const { service, manager, storage } = setup();
    manager.findOne.mockResolvedValue(null);

    await expect(service.deleteOwnCase('user-1', 'case-khac')).rejects.toBeInstanceOf(NotFoundException);
    expect(manager.delete).not.toHaveBeenCalled();
    expect(storage.removeMany).not.toHaveBeenCalled();
  });
});

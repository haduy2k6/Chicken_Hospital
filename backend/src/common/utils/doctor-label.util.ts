import type { DoctorProfile } from '../../entities/doctor.entity.js';

export const doctorLabel = (doctor: DoctorProfile): string =>
  `${doctor.degree ? `${doctor.degree} ` : ''}${doctor.user?.name ?? 'Bác sĩ'}`.trim();

import { registerAs } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { AiAnalysis } from '../entities/ai-analysis.entity.js';
import { Appointment } from '../entities/appointment.entity.js';
import { AuditLog } from '../entities/audit-log.entity.js';
import { CaseImage } from '../entities/case-image.entity.js';
import { DoctorProfile } from '../entities/doctor.entity.js';
import { DoctorAvailability } from '../entities/doctor-availability.entity.js';
import { DoctorReview } from '../entities/doctor-review.entity.js';
import { MedicalCase } from '../entities/medical-case.entity.js';
import { PatientProfile } from '../entities/patient.entity.js';
import { Referral } from '../entities/referral.entity.js';
import { Specialty } from '../entities/specialty.entity.js';
import { User } from '../entities/user.entity.js';

const sslOption = () => {
  const ca = process.env.DB_SSL_CA?.replace(/\\n/g, '\n');
  return ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false };
};

const positiveInt = (value: string | undefined, fallback: number, max: number): number => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.floor(n), max) : fallback;
};

export default registerAs(
  'database',
  (): TypeOrmModuleOptions => ({
    type: 'postgres',
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    applicationName: 'chicken-hospital-api',
    entities: [
      AiAnalysis, Appointment, AuditLog, CaseImage, DoctorAvailability, DoctorProfile,
      DoctorReview, MedicalCase, PatientProfile, Referral, Specialty, User,
    ],
    ssl: sslOption(),
    synchronize: process.env.DB_SYNC ? process.env.DB_SYNC === 'true' : process.env.NODE_ENV === 'development',
    extra: {
      max: positiveInt(process.env.DB_POOL_MAX, 10, 50),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      keepAlive: true,
      // Chặn truy vấn/khóa treo làm cạn pool; đây cũng là lớp chống DoS.
      statement_timeout: positiveInt(process.env.DB_STATEMENT_TIMEOUT_MS, 20_000, 120_000),
      query_timeout: positiveInt(process.env.DB_QUERY_TIMEOUT_MS, 20_000, 120_000),
      lock_timeout: positiveInt(process.env.DB_LOCK_TIMEOUT_MS, 5_000, 60_000),
    },
  }),
);

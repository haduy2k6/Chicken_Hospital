import {
  Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany,
  PrimaryGeneratedColumn, UpdateDateColumn, VersionColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { PatientProfile } from './patient.entity.js';
import { Specialty } from './specialty.entity.js';
import { DoctorProfile } from './doctor.entity.js';
import { CaseImage } from './case-image.entity.js';
import { AiAnalysis } from './ai-analysis.entity.js';
import { DoctorReview } from './doctor-review.entity.js';
import { Appointment } from './appointment.entity.js';
import { Referral } from './referral.entity.js';

export enum CaseStatus {
  PENDING = 'pending',
  REVIEWED = 'reviewed',
  ESCALATED = 'escalated',
}

const PENDING = `"status" = 'pending'`;
const ESCALATED = `"status" = 'escalated'`;
const REVIEWED = `"status" = 'reviewed'`;

@Entity('medical_cases')
@Index('IDX_cases_queue', ['specialtyId', 'status', 'aiRiskScore', 'createdAt'])
@Index('idx_case_queue', ['specialtyId', 'aiRiskScore', 'createdAt'], { where: PENDING })
@Index('idx_case_escalated', ['createdAt'], { where: ESCALATED })
@Index('idx_case_reviewed', ['assignedDoctorId', 'aiRiskScore', 'createdAt'], { where: REVIEWED })
@Index('IDX_cases_patient_created', ['patientId', 'createdAt'])
@Index('IDX_cases_assigned_status', ['assignedDoctorId', 'status'])
@Check('CK_cases_risk_range', '"ai_risk_score" IS NULL OR "ai_risk_score" BETWEEN 0 AND 100')
export class MedicalCase {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'patient_id' })
  patientId: string;

  @ManyToOne(() => PatientProfile, (p) => p.cases, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'patient_id' })
  patient: Relation<PatientProfile>;

  @Column({ type: 'uuid', name: 'specialty_id' })
  specialtyId: string;

  @ManyToOne(() => Specialty, { onDelete: 'RESTRICT', nullable: false })
  @JoinColumn({ name: 'specialty_id' })
  specialty: Relation<Specialty>;

  @Column({ type: 'uuid', name: 'assigned_doctor_id', nullable: true })
  assignedDoctorId: string | null;

  @ManyToOne(() => DoctorProfile, (d) => d.assignedCases, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'assigned_doctor_id' })
  assignedDoctor?: Relation<DoctorProfile> | null;

  @Column({ type: 'enum', enum: CaseStatus, default: CaseStatus.PENDING })
  status: CaseStatus;

  @Column({ type: 'jsonb', name: 'intake_data', default: () => "'{}'" })
  intakeData: Record<string, unknown>;

  @Column({ type: 'float', name: 'ai_risk_score', nullable: true })
  aiRiskScore?: number | null;

  @VersionColumn()
  version: number;

  @OneToMany(() => CaseImage, (i) => i.medicalCase)
  images: Relation<CaseImage[]>;

  @OneToMany(() => AiAnalysis, (a) => a.medicalCase)
  aiAnalyses: Relation<AiAnalysis[]>;

  @OneToMany(() => DoctorReview, (r) => r.medicalCase)
  reviews: Relation<DoctorReview[]>;

  @OneToMany(() => Appointment, (a) => a.medicalCase)
  appointments: Relation<Appointment[]>;

  @OneToMany(() => Referral, (r) => r.medicalCase)
  referrals: Relation<Referral[]>;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updatedAt: Date;
}

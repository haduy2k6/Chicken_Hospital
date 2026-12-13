import { Column, CreateDateColumn, Entity, ManyToMany, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { Relation } from 'typeorm';
import { DoctorProfile } from './doctor.entity.js';
import { ImageKind } from './case-image.entity.js';
import { Gender } from './patient.entity.js';

export type IntakeField =
  | { type: 'int' | 'number'; min: number; max: number }
  | { type: 'enum'; values: readonly string[] };

export interface SpecialtyMeta {
  code: string;
  name: string;
  requiresImages: boolean;
  aiEnabled: boolean;
  imageKind: ImageKind;
  fields: Record<string, IntakeField>;
  symptomKeys: string[];
}

const YES_NO: IntakeField = { type: 'enum', values: ['Yes', 'No'] };
const GENDER: IntakeField = { type: 'enum', values: Object.values(Gender) };

export const SPECIALTY_CATALOG: Record<string, SpecialtyMeta> = {
  oncology: {
    code: 'oncology',
    name: 'Ung bướu & Tai Mũi Họng',
    requiresImages: true,
    aiEnabled: true,
    imageKind: ImageKind.ENDOSCOPY,
    fields: {
      age: { type: 'int', min: 10, max: 110 },
      gender: GENDER,
      tobacco: YES_NO,
      alcohol: YES_NO,
      betelQuid: YES_NO,
      hpv: YES_NO,
      sunExposure: YES_NO,
      oralHygiene: YES_NO,
      familyHistory: YES_NO,
      immune: YES_NO,
      diet: { type: 'enum', values: ['Low', 'Moderate', 'High'] },
      lesions: YES_NO,
      bleeding: YES_NO,
      swallowing: YES_NO,
      patches: YES_NO,
    },
    symptomKeys: ['lesions', 'bleeding', 'swallowing', 'patches'],
  },
  nephrology: {
    code: 'nephrology',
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
    symptomKeys: [],
  },
};

@Entity('specialties')
@Unique('UQ_specialties_code', ['code'])
export class Specialty {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 50 })
  code: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'boolean', name: 'is_active', default: true })
  isActive: boolean;

  @ManyToMany(() => DoctorProfile, (d) => d.specialties)
  doctors: Relation<DoctorProfile[]>;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt: Date;
}

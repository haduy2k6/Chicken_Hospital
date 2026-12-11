import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { Relation } from 'typeorm';
import type { WorkSession } from '../common/utils/app-time.util.js';
import { DoctorProfile } from './doctor.entity.js';

@Entity('doctor_availability')
@Index('idx_avail_date', ['workDate', 'doctorId'])
@Unique('UQ_doctor_availability', ['doctorId', 'workDate', 'session'])
export class DoctorAvailability {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'doctor_id' })
  doctorId: string;

  @ManyToOne(() => DoctorProfile, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'doctor_id' })
  doctor: Relation<DoctorProfile>;

  @Column({ type: 'date', name: 'work_date' })
  workDate: string;

  @Column({ type: 'enum', enum: ['morning', 'afternoon'], enumName: 'work_session' })
  session: WorkSession;
}

import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity({ name: 'service_plan_sessions' })
@Index('UQ_service_plan_sessions_plan_date', ['servicePlanId', 'sessionDate'], {
  unique: true,
})
export class ServicePlanSessionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'service_plan_id', type: 'uuid' })
  servicePlanId: string;

  @ManyToOne('ServicePlanEntity', { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'service_plan_id',
    foreignKeyConstraintName: 'FK_service_plan_sessions_plan',
  })
  servicePlan: unknown;

  @Column({ name: 'session_date', type: 'date' })
  sessionDate: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity({ name: 'monthly_pauses' })
@Index('UQ_monthly_pauses_decision', ['decisionId'], { unique: true })
export class MonthlyPauseEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'decision_id', type: 'uuid' })
  decisionId: string;

  @ManyToOne('MonthlyDecisionEntity', { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'decision_id',
    foreignKeyConstraintName: 'FK_monthly_pauses_decision',
  })
  decision: unknown;

  @Column({ name: 'service_plan_id', type: 'uuid' })
  servicePlanId: string;

  @ManyToOne('ServicePlanEntity', { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'service_plan_id',
    foreignKeyConstraintName: 'FK_monthly_pauses_plan',
  })
  servicePlan: unknown;

  @Column({ name: 'reference_month', type: 'varchar', length: 7 })
  referenceMonth: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  reason: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

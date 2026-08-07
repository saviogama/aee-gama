import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity({ name: 'monthly_service_decisions' })
@Check(
  'CHK_monthly_decisions_month',
  `"reference_month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`,
)
@Index('UQ_monthly_decisions_plan_month', ['servicePlanId', 'referenceMonth'], {
  unique: true,
})
export class MonthlyDecisionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'service_plan_id', type: 'uuid' })
  servicePlanId: string;

  @ManyToOne('ServicePlanEntity', { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'service_plan_id',
    foreignKeyConstraintName: 'FK_monthly_decisions_plan',
  })
  servicePlan: unknown;

  @Column({ name: 'reference_month', type: 'varchar', length: 7 })
  referenceMonth: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'monthly_charges' })
@Check('CHK_monthly_charges_status', `"status" IN ('OPEN', 'PAID', 'CANCELED')`)
@Check(
  'CHK_monthly_charges_sessions',
  '"planned_sessions" >= 1 AND "effective_sessions" >= 1',
)
@Check('CHK_monthly_charges_amount', '"total_amount" > 0')
@Index('UQ_monthly_charges_decision', ['decisionId'], { unique: true })
@Index('IDX_monthly_charges_child', ['childId'])
@Index('IDX_monthly_charges_child_status_due', [
  'childId',
  'status',
  'dueDate',
  'referenceMonth',
  'id',
])
@Index('IDX_monthly_charges_reference_status_due', () => ({
  referenceMonth: 1,
  status: 1,
  dueDate: 1,
  id: 1,
}))
@Index(
  'IDX_monthly_charges_plan_history',
  () => ({ servicePlanId: 1, referenceMonth: -1 }),
  { where: `"status" <> 'CANCELED'` },
)
export class MonthlyChargeEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'decision_id', type: 'uuid' })
  decisionId: string;

  @ManyToOne('MonthlyDecisionEntity', { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'decision_id',
    foreignKeyConstraintName: 'FK_monthly_charges_decision',
  })
  decision: unknown;

  @Column({ name: 'service_plan_id', type: 'uuid' })
  servicePlanId: string;

  @ManyToOne('ServicePlanEntity', { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'service_plan_id',
    foreignKeyConstraintName: 'FK_monthly_charges_plan',
  })
  servicePlan: unknown;

  @Column({ name: 'child_id', type: 'uuid' })
  childId: string;

  @ManyToOne('ChildEntity', { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'child_id',
    foreignKeyConstraintName: 'FK_monthly_charges_child',
  })
  child: unknown;

  @Column({ name: 'reference_month', type: 'varchar', length: 7 })
  referenceMonth: string;

  @Column({ name: 'service_description', type: 'text' })
  serviceDescription: string;

  @Column({ name: 'planned_sessions', type: 'integer' })
  plannedSessions: number;

  @Column({ name: 'effective_sessions', type: 'integer' })
  effectiveSessions: number;

  @Column({ name: 'total_amount', type: 'numeric', precision: 14, scale: 2 })
  totalAmount: string;

  @Column({ name: 'due_date', type: 'date' })
  dueDate: string;

  @Column({ type: 'varchar', length: 16, default: 'OPEN' })
  status: 'OPEN' | 'PAID' | 'CANCELED';

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

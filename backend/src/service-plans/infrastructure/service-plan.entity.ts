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

export type ServicePlanStatus = 'ACTIVE' | 'ENDED' | 'CANCELED' | 'ARCHIVED';

@Entity({ name: 'service_plans' })
@Check(
  'CHK_service_plans_status',
  `"status" IN ('ACTIVE', 'ENDED', 'CANCELED', 'ARCHIVED')`,
)
@Check('CHK_service_plans_sessions', '"planned_sessions" >= 1')
@Check('CHK_service_plans_amount', '"default_monthly_amount" > 0')
@Check('CHK_service_plans_due_day', '"due_day" BETWEEN 1 AND 31')
@Index('UQ_service_plans_one_active_child', ['childId'], {
  unique: true,
  where: `"status" = 'ACTIVE'`,
})
@Index('IDX_service_plans_child_status', ['childId', 'status'])
export class ServicePlanEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'child_id', type: 'uuid' })
  childId: string;

  @ManyToOne('ChildEntity', { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'child_id',
    foreignKeyConstraintName: 'FK_service_plans_child',
  })
  child: unknown;

  @Column({ type: 'text' })
  description: string;

  @Column({ name: 'start_date', type: 'date' })
  startDate: string;

  @Column({ name: 'end_date', type: 'date', nullable: true })
  endDate: string | null;

  @Column({ name: 'due_day', type: 'smallint' })
  dueDay: number;

  @Column({ name: 'planned_sessions', type: 'integer' })
  plannedSessions: number;

  @Column({
    name: 'default_monthly_amount',
    type: 'numeric',
    precision: 14,
    scale: 2,
  })
  defaultMonthlyAmount: string;

  @Column({ type: 'varchar', length: 16 })
  status: ServicePlanStatus;

  @Column({ name: 'canceled_at', type: 'timestamptz', nullable: true })
  canceledAt: Date | null;

  @Column({ name: 'ended_at', type: 'timestamptz', nullable: true })
  endedAt: Date | null;

  @Column({ name: 'archived_at', type: 'timestamptz', nullable: true })
  archivedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

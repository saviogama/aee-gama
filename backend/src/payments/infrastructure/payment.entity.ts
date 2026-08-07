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

@Entity({ name: 'payments' })
@Check('CHK_payments_amount', '"amount" > 0')
@Index('UQ_payments_charge', ['monthlyChargeId'], { unique: true })
@Index('IDX_payments_paid_on', ['paidOn', 'id'])
export class PaymentEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'monthly_charge_id', type: 'uuid' })
  monthlyChargeId: string;
  @ManyToOne('MonthlyChargeEntity', { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'monthly_charge_id',
    foreignKeyConstraintName: 'FK_payments_charge',
  })
  monthlyCharge: unknown;
  @Column({ name: 'paid_on', type: 'date' }) paidOn: string;
  @Column({ type: 'numeric', precision: 14, scale: 2 }) amount: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

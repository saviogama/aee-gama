import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';

@Entity({ name: 'receipts' })
@Check('CHK_receipts_sessions', '"effective_sessions" >= 1')
@Check('CHK_receipts_amount', '"amount" > 0')
@Index('UQ_receipts_payment', ['paymentId'], { unique: true })
export class ReceiptEntity {
  @PrimaryColumn({ type: 'varchar', length: 64 }) id: string;
  @Column({ name: 'payment_id', type: 'uuid' }) paymentId: string;
  @ManyToOne('PaymentEntity', { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'payment_id',
    foreignKeyConstraintName: 'FK_receipts_payment',
  })
  payment: unknown;
  @Column({ name: 'receipt_number', type: 'varchar', length: 64, unique: true })
  receiptNumber: string;
  @Column({ name: 'child_name', type: 'varchar', length: 200 })
  childName: string;
  @Column({ name: 'guardian_name', type: 'varchar', length: 200 })
  guardianName: string;
  @Column({ name: 'reference_month', type: 'varchar', length: 7 })
  referenceMonth: string;
  @Column({ name: 'effective_sessions', type: 'integer' })
  effectiveSessions: number;
  @Column({ name: 'service_description', type: 'text' })
  serviceDescription: string;
  @Column({ type: 'numeric', precision: 14, scale: 2 }) amount: string;
  @Column({ name: 'paid_on', type: 'date' }) paidOn: string;
  @Column({ name: 'professional_name', type: 'varchar', length: 200 })
  professionalName: string;
  @Column({
    name: 'professional_registration',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  professionalRegistration: string | null;
  @Column({ name: 'signature_image_url', type: 'text', nullable: true })
  signatureImageUrl: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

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

@Entity({ name: 'receipt_artifacts' })
@Check('CHK_receipt_artifacts_bytes', 'octet_length("pdf_bytes") > 0')
@Check('CHK_receipt_artifacts_hash', '"pdf_sha256" ~ \'^[0-9a-f]{64}$\'')
@Index('UQ_receipt_artifacts_receipt', ['receiptId'], { unique: true })
export class ReceiptArtifactEntity {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'receipt_id', type: 'varchar', length: 64 })
  receiptId: string;
  @ManyToOne('ReceiptEntity', { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'receipt_id',
    foreignKeyConstraintName: 'FK_receipt_artifacts_receipt',
  })
  receipt: unknown;
  @Column({ name: 'pdf_bytes', type: 'bytea' }) pdfBytes: Buffer;
  @Column({ name: 'pdf_sha256', type: 'char', length: 64 }) pdfSha256: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

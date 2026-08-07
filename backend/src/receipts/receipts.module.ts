import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentEntity } from '../payments/infrastructure/payment.entity';
import { ProfessionalReceiptConfig } from './application/professional-receipt-config';
import { ReceiptWriter } from './application/receipt-writer';
import { ReceiptsService } from './application/receipts.service';
import { ReceiptArtifactEntity } from './infrastructure/receipt-artifact.entity';
import { ReceiptEntity } from './infrastructure/receipt.entity';
import { SignatureImageLoader } from './infrastructure/signature-image-loader';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PaymentEntity,
      ReceiptEntity,
      ReceiptArtifactEntity,
    ]),
  ],
  providers: [
    ProfessionalReceiptConfig,
    SignatureImageLoader,
    ReceiptsService,
    { provide: ReceiptWriter, useExisting: ReceiptsService },
  ],
  exports: [ReceiptWriter],
})
export class ReceiptsModule {}

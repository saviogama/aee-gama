import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentEntity } from '../payments/infrastructure/payment.entity';
import { ReceiptRepository } from './application/receipt-repository';
import { ReceiptWriter } from './application/receipt-writer';
import { ReceiptsService } from './application/receipts.service';
import { ReceiptsController } from './api/receipts.controller';
import { ReceiptEntity } from './infrastructure/receipt.entity';
import { SignatureImageLoader } from './infrastructure/signature-image-loader';
import { TypeOrmReceiptRepository } from './infrastructure/typeorm-receipt.repository';
import { PublicReceiptReader } from './application/public-receipt.reader';

@Module({
  imports: [TypeOrmModule.forFeature([PaymentEntity, ReceiptEntity])],
  controllers: [ReceiptsController],
  providers: [
    SignatureImageLoader,
    ReceiptsService,
    TypeOrmReceiptRepository,
    { provide: ReceiptRepository, useExisting: TypeOrmReceiptRepository },
    { provide: ReceiptWriter, useExisting: ReceiptsService },
    { provide: PublicReceiptReader, useExisting: ReceiptsService },
  ],
  exports: [ReceiptWriter, PublicReceiptReader],
})
export class ReceiptsModule {}

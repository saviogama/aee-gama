import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MonthlyChargesModule } from '../monthly-charges/monthly-charges.module';
import { ReceiptsModule } from '../receipts/receipts.module';
import { PaymentsController } from './api/payments.controller';
import { PaymentsService } from './application/payments.service';
import { PaymentEntity } from './infrastructure/payment.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([PaymentEntity]),
    MonthlyChargesModule,
    ReceiptsModule,
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService],
})
export class PaymentsModule {}

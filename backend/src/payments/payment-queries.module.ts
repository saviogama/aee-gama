import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DashboardPaymentQuery } from './application/dashboard-payment.query';
import { PaymentEntity } from './infrastructure/payment.entity';
import { TypeormDashboardPaymentQuery } from './infrastructure/typeorm-dashboard-payment.query';

@Module({
  imports: [TypeOrmModule.forFeature([PaymentEntity])],
  providers: [
    {
      provide: DashboardPaymentQuery,
      useClass: TypeormDashboardPaymentQuery,
    },
  ],
  exports: [DashboardPaymentQuery],
})
export class PaymentQueriesModule {}

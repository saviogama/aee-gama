import { Module } from '@nestjs/common';
import { MonthlyChargesModule } from '../monthly-charges/monthly-charges.module';
import { PaymentQueriesModule } from '../payments/payment-queries.module';
import { ServicePlanQueriesModule } from '../service-plans/service-plan-queries.module';
import { DashboardController } from './api/dashboard.controller';
import { DashboardService } from './application/dashboard.service';

@Module({
  imports: [
    ServicePlanQueriesModule,
    MonthlyChargesModule,
    PaymentQueriesModule,
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}

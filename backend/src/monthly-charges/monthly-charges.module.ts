import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FinancialHistoryQuery } from '../children/application/children.ports';
import { MonthlyChargesController } from './api/monthly-charges.controller';
import {
  MonthlyChargeClock,
  SaoPauloMonthlyChargeClock,
} from './application/monthly-charge-clock';
import { DashboardMonthlyChargeQuery } from './application/dashboard-monthly-charge.query';
import { MonthlyChargeMaterializer } from './application/monthly-charge-materializer';
import { MonthlyChargePaymentWriter } from './application/monthly-charge-payment-writer';
import { MonthlyChargeQuery } from './application/monthly-charge-query';
import { MonthlyChargesService } from './application/monthly-charges.service';
import { MonthlyChargeEntity } from './infrastructure/monthly-charge.entity';
import { MonthlyChargesRepository } from './infrastructure/monthly-charges.repository';
import { TypeormDashboardMonthlyChargeQuery } from './infrastructure/typeorm-dashboard-monthly-charge.query';
import { TypeormMonthlyChargeMaterializer } from './infrastructure/typeorm-monthly-charge-materializer';
import { PublicMonthlyChargeQuery } from './application/public-monthly-charge.query';
import { TypeormPublicMonthlyChargeQuery } from './infrastructure/typeorm-public-monthly-charge.query';

@Module({
  imports: [TypeOrmModule.forFeature([MonthlyChargeEntity])],
  controllers: [MonthlyChargesController],
  providers: [
    MonthlyChargesRepository,
    MonthlyChargesService,
    {
      provide: DashboardMonthlyChargeQuery,
      useClass: TypeormDashboardMonthlyChargeQuery,
    },
    {
      provide: MonthlyChargeClock,
      useClass: SaoPauloMonthlyChargeClock,
    },
    {
      provide: MonthlyChargeMaterializer,
      useClass: TypeormMonthlyChargeMaterializer,
    },
    { provide: MonthlyChargeQuery, useExisting: MonthlyChargesService },
    {
      provide: MonthlyChargePaymentWriter,
      useExisting: MonthlyChargesRepository,
    },
    { provide: FinancialHistoryQuery, useExisting: MonthlyChargesService },
    {
      provide: PublicMonthlyChargeQuery,
      useClass: TypeormPublicMonthlyChargeQuery,
    },
  ],
  exports: [
    MonthlyChargeMaterializer,
    MonthlyChargeQuery,
    MonthlyChargePaymentWriter,
    MonthlyChargeClock,
    DashboardMonthlyChargeQuery,
    FinancialHistoryQuery,
    PublicMonthlyChargeQuery,
  ],
})
export class MonthlyChargesModule {}

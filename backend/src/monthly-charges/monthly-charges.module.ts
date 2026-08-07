import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MonthlyChargeMaterializer } from './application/monthly-charge-materializer';
import { MonthlyChargeEntity } from './infrastructure/monthly-charge.entity';
import { MonthlyDecisionEntity } from './infrastructure/monthly-decision.entity';
import { TypeormMonthlyChargeMaterializer } from './infrastructure/typeorm-monthly-charge-materializer';

@Module({
  imports: [
    TypeOrmModule.forFeature([MonthlyDecisionEntity, MonthlyChargeEntity]),
  ],
  providers: [
    {
      provide: MonthlyChargeMaterializer,
      useClass: TypeormMonthlyChargeMaterializer,
    },
  ],
  exports: [MonthlyChargeMaterializer],
})
export class MonthlyChargesModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MonthlyDecisionPlanQuery } from './application/monthly-decision-plan.query';
import { ServicePlanEntity } from './infrastructure/service-plan.entity';
import { TypeormMonthlyDecisionPlanQuery } from './infrastructure/typeorm-monthly-decision-plan.query';

@Module({
  imports: [TypeOrmModule.forFeature([ServicePlanEntity])],
  providers: [
    {
      provide: MonthlyDecisionPlanQuery,
      useClass: TypeormMonthlyDecisionPlanQuery,
    },
  ],
  exports: [MonthlyDecisionPlanQuery],
})
export class ServicePlanQueriesModule {}

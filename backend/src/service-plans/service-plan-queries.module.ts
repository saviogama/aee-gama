import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MonthlyDecisionPlanQuery } from './application/monthly-decision-plan.query';
import { DashboardServicePlanQuery } from './application/dashboard-service-plan.query';
import { ServicePlanEntity } from './infrastructure/service-plan.entity';
import { TypeormDashboardServicePlanQuery } from './infrastructure/typeorm-dashboard-service-plan.query';
import { TypeormMonthlyDecisionPlanQuery } from './infrastructure/typeorm-monthly-decision-plan.query';

@Module({
  imports: [TypeOrmModule.forFeature([ServicePlanEntity])],
  providers: [
    {
      provide: MonthlyDecisionPlanQuery,
      useClass: TypeormMonthlyDecisionPlanQuery,
    },
    {
      provide: DashboardServicePlanQuery,
      useClass: TypeormDashboardServicePlanQuery,
    },
  ],
  exports: [MonthlyDecisionPlanQuery, DashboardServicePlanQuery],
})
export class ServicePlanQueriesModule {}

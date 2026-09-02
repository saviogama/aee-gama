import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DashboardServicePlanQuery } from './application/dashboard-service-plan.query';
import { ServicePlanEntity } from './infrastructure/service-plan.entity';
import { TypeormDashboardServicePlanQuery } from './infrastructure/typeorm-dashboard-service-plan.query';

@Module({
  imports: [TypeOrmModule.forFeature([ServicePlanEntity])],
  providers: [
    {
      provide: DashboardServicePlanQuery,
      useClass: TypeormDashboardServicePlanQuery,
    },
  ],
  exports: [DashboardServicePlanQuery],
})
export class ServicePlanQueriesModule {}

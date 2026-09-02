import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChildrenQueriesModule } from '../children/children-queries.module';
import { CurrentServicePlanQuery } from '../children/application/children.ports';
import { MonthlyChargesModule } from '../monthly-charges/monthly-charges.module';
import {
  ChildServicePlansController,
  ServicePlansController,
} from './api/service-plans.controller';
import { CronSecretGuard } from './api/cron-secret.guard';
import { ServicePlanJobsController } from './api/service-plan-jobs.controller';
import { ServicePlanClosingService } from './application/service-plan-closing.service';
import { ServicePlansService } from './application/service-plans.service';
import { ServicePlanEntity } from './infrastructure/service-plan.entity';
import { ServicePlanSessionEntity } from './infrastructure/service-plan-session.entity';
import { ServicePlansRepository } from './infrastructure/service-plans.repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([ServicePlanEntity, ServicePlanSessionEntity]),
    ChildrenQueriesModule,
    MonthlyChargesModule,
  ],
  controllers: [
    ChildServicePlansController,
    ServicePlansController,
    ServicePlanJobsController,
  ],
  providers: [
    ServicePlansRepository,
    ServicePlansService,
    ServicePlanClosingService,
    CronSecretGuard,
    { provide: CurrentServicePlanQuery, useExisting: ServicePlansService },
  ],
  exports: [CurrentServicePlanQuery, ServicePlanClosingService],
})
export class ServicePlansModule {}

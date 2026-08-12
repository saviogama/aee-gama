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
import { FixedEndMaterializerService } from './application/fixed-end-materializer.service';
import { ServicePlansService } from './application/service-plans.service';
import { ServicePlanEntity } from './infrastructure/service-plan.entity';
import { ServicePlansRepository } from './infrastructure/service-plans.repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([ServicePlanEntity]),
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
    FixedEndMaterializerService,
    CronSecretGuard,
    { provide: CurrentServicePlanQuery, useExisting: ServicePlansService },
  ],
  exports: [CurrentServicePlanQuery, FixedEndMaterializerService],
})
export class ServicePlansModule {}

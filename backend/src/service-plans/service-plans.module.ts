import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChildrenQueriesModule } from '../children/children-queries.module';
import { CurrentServicePlanQuery } from '../children/application/children.ports';
import { MonthlyChargesModule } from '../monthly-charges/monthly-charges.module';
import {
  ChildServicePlansController,
  ServicePlansController,
} from './api/service-plans.controller';
import { FixedEndMaterializerService } from './application/fixed-end-materializer.service';
import { ServicePlansService } from './application/service-plans.service';
import { FixedEndMaterializerScheduler } from './infrastructure/fixed-end-materializer.scheduler';
import { ServicePlanEntity } from './infrastructure/service-plan.entity';
import { ServicePlansRepository } from './infrastructure/service-plans.repository';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([ServicePlanEntity]),
    ChildrenQueriesModule,
    MonthlyChargesModule,
  ],
  controllers: [ChildServicePlansController, ServicePlansController],
  providers: [
    ServicePlansRepository,
    ServicePlansService,
    FixedEndMaterializerService,
    FixedEndMaterializerScheduler,
    { provide: CurrentServicePlanQuery, useExisting: ServicePlansService },
  ],
  exports: [CurrentServicePlanQuery, FixedEndMaterializerService],
})
export class ServicePlansModule {}

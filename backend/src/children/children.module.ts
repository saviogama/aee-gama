import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChildrenController } from './api/children.controller';
import {
  FinancialHistoryQuery,
  NoFinancialHistoryQuery,
} from './application/children.ports';
import { ChildrenService } from './application/children.service';
import { ChildEntity } from './infrastructure/child.entity';
import { ChildrenRepository } from './infrastructure/children.repository';
import { GuardianEntity } from './infrastructure/guardian.entity';
import { PublicLinkEntity } from './infrastructure/public-link.entity';
import { ServicePlansModule } from '../service-plans/service-plans.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ChildEntity, GuardianEntity, PublicLinkEntity]),
    ServicePlansModule,
  ],
  controllers: [ChildrenController],
  providers: [
    ChildrenService,
    ChildrenRepository,
    { provide: FinancialHistoryQuery, useClass: NoFinancialHistoryQuery },
  ],
  exports: [ServicePlansModule, FinancialHistoryQuery],
})
export class ChildrenModule {}

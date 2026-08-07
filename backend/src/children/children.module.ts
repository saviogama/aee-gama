import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChildrenController } from './api/children.controller';
import {
  CurrentServicePlanQuery,
  FinancialHistoryQuery,
  NoCurrentServicePlanQuery,
  NoFinancialHistoryQuery,
} from './application/children.ports';
import { ChildrenService } from './application/children.service';
import { ChildEntity } from './infrastructure/child.entity';
import { ChildrenRepository } from './infrastructure/children.repository';
import { GuardianEntity } from './infrastructure/guardian.entity';
import { PublicLinkEntity } from './infrastructure/public-link.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([ChildEntity, GuardianEntity, PublicLinkEntity]),
  ],
  controllers: [ChildrenController],
  providers: [
    ChildrenService,
    ChildrenRepository,
    { provide: CurrentServicePlanQuery, useClass: NoCurrentServicePlanQuery },
    { provide: FinancialHistoryQuery, useClass: NoFinancialHistoryQuery },
  ],
  exports: [CurrentServicePlanQuery, FinancialHistoryQuery],
})
export class ChildrenModule {}

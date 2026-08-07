import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChildrenController } from './api/children.controller';
import { ChildrenService } from './application/children.service';
import { ChildEntity } from './infrastructure/child.entity';
import { ChildrenRepository } from './infrastructure/children.repository';
import { GuardianEntity } from './infrastructure/guardian.entity';
import { PublicLinkEntity } from './infrastructure/public-link.entity';
import { ServicePlansModule } from '../service-plans/service-plans.module';
import { MonthlyChargesModule } from '../monthly-charges/monthly-charges.module';
import { PublicChildResolver } from './application/public-child-resolver';
import { TypeormPublicChildResolver } from './infrastructure/typeorm-public-child-resolver';

@Module({
  imports: [
    TypeOrmModule.forFeature([ChildEntity, GuardianEntity, PublicLinkEntity]),
    ServicePlansModule,
    MonthlyChargesModule,
  ],
  controllers: [ChildrenController],
  providers: [
    ChildrenService,
    ChildrenRepository,
    { provide: PublicChildResolver, useClass: TypeormPublicChildResolver },
  ],
  exports: [ServicePlansModule, MonthlyChargesModule, PublicChildResolver],
})
export class ChildrenModule {}

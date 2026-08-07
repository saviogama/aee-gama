import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RepositoryChildAvailabilityQuery } from './application/child-availability.query';
import { ChildAvailabilityQuery } from './application/children.ports';
import { ChildEntity } from './infrastructure/child.entity';
import { ChildrenRepository } from './infrastructure/children.repository';
import { GuardianEntity } from './infrastructure/guardian.entity';
import { PublicLinkEntity } from './infrastructure/public-link.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([ChildEntity, GuardianEntity, PublicLinkEntity]),
  ],
  providers: [
    ChildrenRepository,
    {
      provide: ChildAvailabilityQuery,
      useClass: RepositoryChildAvailabilityQuery,
    },
  ],
  exports: [ChildAvailabilityQuery],
})
export class ChildrenQueriesModule {}

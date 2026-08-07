import { Module } from '@nestjs/common';
import { ChildrenModule } from '../children/children.module';
import { MonthlyChargesModule } from '../monthly-charges/monthly-charges.module';
import { ReceiptsModule } from '../receipts/receipts.module';
import { PublicHistoryController } from './api/public-history.controller';
import { PublicHistoryService } from './application/public-history.service';

@Module({
  imports: [ChildrenModule, MonthlyChargesModule, ReceiptsModule],
  controllers: [PublicHistoryController],
  providers: [PublicHistoryService],
})
export class PublicHistoryModule {}

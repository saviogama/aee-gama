import { Controller, Get, Query } from '@nestjs/common';
import type { components } from '../../openapi/generated/schema';
import { DashboardService } from '../application/dashboard.service';
import { DashboardQueryDto } from './dashboard-query.dto';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get()
  summary(
    @Query() query: DashboardQueryDto,
  ): Promise<components['schemas']['DashboardSummary']> {
    return this.dashboard.summary(query.month);
  }
}

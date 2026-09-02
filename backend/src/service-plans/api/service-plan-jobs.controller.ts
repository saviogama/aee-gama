import { Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import type { components } from '../../openapi/generated/schema';
import { ServicePlanClosingService } from '../application/service-plan-closing.service';
import { CronSecretGuard } from './cron-secret.guard';

@Controller('internal/jobs')
@UseGuards(CronSecretGuard)
export class ServicePlanJobsController {
  constructor(private readonly closing: ServicePlanClosingService) {}

  @Post('close-service-plans')
  @HttpCode(200)
  run(): Promise<components['schemas']['ServicePlanClosingResult']> {
    return this.closing.run();
  }
}

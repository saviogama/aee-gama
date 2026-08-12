import { Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import type { components } from '../../openapi/generated/schema';
import { FixedEndMaterializerService } from '../application/fixed-end-materializer.service';
import { CronSecretGuard } from './cron-secret.guard';

@Controller('internal/jobs')
@UseGuards(CronSecretGuard)
export class ServicePlanJobsController {
  constructor(private readonly materializer: FixedEndMaterializerService) {}

  @Post('materialize-service-plans')
  @HttpCode(200)
  run(): Promise<components['schemas']['ServicePlanMaterializationResult']> {
    return this.materializer.run();
  }
}

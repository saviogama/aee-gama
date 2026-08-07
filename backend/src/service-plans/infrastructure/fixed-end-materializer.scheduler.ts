import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { FixedEndMaterializerService } from '../application/fixed-end-materializer.service';

@Injectable()
export class FixedEndMaterializerScheduler {
  constructor(private readonly materializer: FixedEndMaterializerService) {}

  @Cron('0 5 0 1 * *', { timeZone: 'America/Sao_Paulo' })
  run(): Promise<{ created: number; ended: number }> {
    return this.materializer.run();
  }
}

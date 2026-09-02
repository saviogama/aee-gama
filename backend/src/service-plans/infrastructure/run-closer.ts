import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../app.module';
import { ServicePlanClosingService } from '../application/service-plan-closing.service';

async function run(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    console.log(JSON.stringify(await app.get(ServicePlanClosingService).run()));
  } finally {
    await app.close();
  }
}

void run();

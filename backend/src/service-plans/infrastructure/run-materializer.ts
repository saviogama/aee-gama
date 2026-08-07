import { NestFactory } from '@nestjs/core';
import { AppModule } from '../../app.module';
import { FixedEndMaterializerService } from '../application/fixed-end-materializer.service';

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule);
  try {
    const result = await app
      .get(FixedEndMaterializerService)
      .run(process.argv[2]);
    process.stdout.write(`${JSON.stringify(result)}\n`);
  } finally {
    await app.close();
  }
}

void main();

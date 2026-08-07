import { Logger } from '@nestjs/common';
import dataSource from '../../database/data-source';
import { seedAdministrator } from './seed-administrator';

async function run(): Promise<void> {
  const password = process.env.ADMIN_SEED_PASSWORD ?? '';
  try {
    await dataSource.initialize();
    const result = await seedAdministrator(dataSource, password);
    Logger.log(
      result === 'created'
        ? 'Administrator provisioned.'
        : 'Administrator already exists; no changes made.',
      'AdminSeed',
    );
  } catch (error) {
    Logger.error(
      'Administrator provisioning failed.',
      error instanceof Error ? error.name : 'UnknownError',
      'AdminSeed',
    );
    process.exitCode = 1;
  } finally {
    if (dataSource.isInitialized) await dataSource.destroy();
  }
}

void run();

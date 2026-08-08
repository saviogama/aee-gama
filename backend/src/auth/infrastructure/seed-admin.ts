import { Logger } from '@nestjs/common';
import dataSource from '../../database/data-source';
import { resolveAdminSeedPassword } from './admin-seed-password';
import { seedAdministrator } from './seed-administrator';

const logger = new Logger('AdminSeed');

async function run(): Promise<void> {
  try {
    const password = await resolveAdminSeedPassword();
    await dataSource.initialize();
    const result = await seedAdministrator(dataSource, password);
    logger.log(
      result === 'created'
        ? 'Administrator provisioned.'
        : 'Administrator already exists; no changes made.',
    );
  } catch (error) {
    logger.error(
      `Administrator provisioning failed: ${
        error instanceof Error ? error.message : 'Unknown error.'
      }`,
    );
    process.exitCode = 1;
  } finally {
    if (dataSource.isInitialized) await dataSource.destroy();
  }
}

void run();

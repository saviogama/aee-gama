import { Logger } from '@nestjs/common';
import dataSource from './data-source';
import { purgeDomainData, requirePurgeConfirmation } from './domain-data-purge';

const logger = new Logger('DomainDataPurge');

async function run(): Promise<void> {
  try {
    requirePurgeConfirmation(process.env.CONFIRM_DOMAIN_DATA_PURGE);
    await dataSource.initialize();
    const result = await purgeDomainData(dataSource);
    logger.log(JSON.stringify({ event: 'domain_data_purged', ...result }));
  } catch (error) {
    logger.error(
      `Domain-data purge failed: ${
        error instanceof Error ? error.message : 'Unknown error.'
      }`,
    );
    process.exitCode = 1;
  } finally {
    if (dataSource.isInitialized) await dataSource.destroy();
  }
}

void run();

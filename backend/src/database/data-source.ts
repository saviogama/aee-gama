import { DataSource } from 'typeorm';
import { join } from 'node:path';
import { validateEnvironment } from '../config/environment';
import { loadEnvironmentFiles } from '../config/environment-files';
import { createDatabaseOptions } from './database.options';

const environment = validateEnvironment(loadEnvironmentFiles());
const sourceExtension = __filename.endsWith('.ts') ? 'ts' : 'js';

export default new DataSource({
  ...createDatabaseOptions({
    url: environment.DATABASE_URL,
    ssl: environment.DB_SSL,
  }),
  entities: [join(__dirname, '..', '**', `*.entity.${sourceExtension}`)],
  migrations: [join(__dirname, 'migrations', `*.${sourceExtension}`)],
});

import { DataSource } from 'typeorm';
import { validateEnvironment } from '../config/environment';
import { loadEnvironmentFiles } from '../config/environment-files';
import { createDatabaseOptions } from './database.options';

const environment = validateEnvironment(loadEnvironmentFiles());

export default new DataSource({
  ...createDatabaseOptions({
    url: environment.DATABASE_URL,
    ssl: environment.DB_SSL,
  }),
  entities: ['src/**/*.entity.ts'],
  migrations: ['src/database/migrations/*.ts'],
});

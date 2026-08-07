import { join } from 'node:path';
export function createDatabaseOptions(input: { url: string; ssl: boolean }) {
  return {
    type: 'postgres' as const,
    url: input.url,
    ssl: input.ssl ? { rejectUnauthorized: false } : false,
    synchronize: false as const,
    migrationsRun: false as const,
    migrations: [join(__dirname, 'migrations', '*.{js,ts}')],
  };
}

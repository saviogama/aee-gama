import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadEnvironmentFiles } from './environment-files';

describe('environment file loading', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'aee-gama-env-'));
  });

  afterEach(() => {
    rmSync(directory, { force: true, recursive: true });
  });

  it('falls back to the repository-root environment file', () => {
    const rootEnvironment = join(directory, 'root.env');
    writeFileSync(
      rootEnvironment,
      'DATABASE_URL=postgresql://root:password@localhost:5432/aee_gama\n',
    );
    const target: Record<string, string> = {};

    loadEnvironmentFiles(target, [
      join(directory, 'missing.env'),
      rootEnvironment,
    ]);

    expect(target.DATABASE_URL).toBe(
      'postgresql://root:password@localhost:5432/aee_gama',
    );
  });

  it('preserves exported variables and prioritizes the backend file', () => {
    const backendEnvironment = join(directory, 'backend.env');
    const rootEnvironment = join(directory, 'root.env');
    writeFileSync(backendEnvironment, 'DB_SSL=true\nPORT=8081\n');
    writeFileSync(rootEnvironment, 'DB_SSL=false\nPORT=8082\n');
    const target = { PORT: '9090' };

    loadEnvironmentFiles(target, [backendEnvironment, rootEnvironment]);

    expect(target).toMatchObject({ DB_SSL: 'true', PORT: '9090' });
  });
});

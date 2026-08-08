import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  environmentFilePaths,
  loadEnvironmentFiles,
} from './environment-files';

describe('environment file loading', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'aee-gama-env-'));
  });

  afterEach(() => {
    rmSync(directory, { force: true, recursive: true });
  });

  it('uses the repository root as its only file-backed source', () => {
    expect(environmentFilePaths).toEqual([
      resolve(__dirname, '..', '..', '..', '.env'),
    ]);
  });

  it('loads the repository-root environment file', () => {
    const rootEnvironment = join(directory, 'root.env');
    writeFileSync(
      rootEnvironment,
      'DATABASE_URL=postgresql://root:password@localhost:5432/aee_gama\n',
    );
    const target: Record<string, string> = {};

    loadEnvironmentFiles(target, [rootEnvironment]);

    expect(target.DATABASE_URL).toBe(
      'postgresql://root:password@localhost:5432/aee_gama',
    );
  });

  it('preserves exported variables over the root file', () => {
    const rootEnvironment = join(directory, 'root.env');
    writeFileSync(rootEnvironment, 'DB_SSL=false\nPORT=8082\n');
    const target = { PORT: '9090' };

    loadEnvironmentFiles(target, [rootEnvironment]);

    expect(target).toMatchObject({ DB_SSL: 'false', PORT: '9090' });
  });
});

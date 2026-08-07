/* global console, process */

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'src/openapi/generated/schema.ts');
const temp = mkdtempSync(path.join(os.tmpdir(), 'aee-backend-api-'));
const generated = path.join(temp, 'schema.ts');
const generator = path.join(
  root,
  'node_modules',
  'openapi-typescript',
  'bin',
  'cli.js',
);
const prettier = path.join(root, 'node_modules', 'prettier', 'bin', 'prettier.cjs');

try {
  execFileSync(
    process.execPath,
    [generator, '../docs/api/openapi.yaml', '-o', generated],
    { cwd: root, stdio: 'inherit' },
  );
  execFileSync(process.execPath, [prettier, '--config', 'prettier.config.mjs', '--write', generated], {
    cwd: root,
    stdio: 'inherit',
  });
  if (readFileSync(output, 'utf8') !== readFileSync(generated, 'utf8')) {
    console.error('Generated API types are stale. Run npm run generate:api.');
    process.exitCode = 1;
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}

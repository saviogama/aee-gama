/* global process */

import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'src/openapi/generated/schema.ts');
mkdirSync(path.dirname(output), { recursive: true });

const generator = path.join(
  root,
  'node_modules',
  'openapi-typescript',
  'bin',
  'cli.js',
);
const prettier = path.join(root, 'node_modules', 'prettier', 'bin', 'prettier.cjs');
execFileSync(
  process.execPath,
  [generator, '../docs/api/openapi.yaml', '-o', output],
  { cwd: root, stdio: 'inherit' },
);
execFileSync(process.execPath, [prettier, '--config', 'prettier.config.mjs', '--write', output], {
  cwd: root,
  stdio: 'inherit',
});

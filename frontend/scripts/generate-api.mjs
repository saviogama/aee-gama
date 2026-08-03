/* global process */

import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'src/shared/api/generated/schema.ts');
mkdirSync(path.dirname(output), { recursive: true });

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
execFileSync(
  npx,
  ['openapi-typescript', '../docs/api/openapi.yaml', '-o', output],
  {
    cwd: root,
    stdio: 'inherit',
    shell: true,
  },
);

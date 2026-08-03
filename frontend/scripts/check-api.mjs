/* global console, process */

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'src/shared/api/generated/schema.ts');
const temp = mkdtempSync(path.join(os.tmpdir(), 'aee-api-'));
const generated = path.join(temp, 'schema.ts');
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';

try {
  execFileSync(
    npx,
    ['openapi-typescript', '../docs/api/openapi.yaml', '-o', generated],
    {
      cwd: root,
      stdio: 'inherit',
      shell: true,
    },
  );
  if (readFileSync(output, 'utf8') !== readFileSync(generated, 'utf8')) {
    console.error('Generated API types are stale. Run npm run generate:api.');
    process.exitCode = 1;
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}

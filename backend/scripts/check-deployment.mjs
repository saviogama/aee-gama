import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repositoryRoot = resolve(backendRoot, '..');

const blueprintText = await readFile(
  resolve(repositoryRoot, 'render.yaml'),
  'utf8',
);
const blueprint = parse(blueprintText);
const service = blueprint.services?.[0];

assert.equal(
  blueprint.services?.length,
  1,
  'Render must define exactly one service',
);
assert.equal(service?.type, 'web');
assert.equal(service?.runtime, 'node');
assert.equal(
  service?.buildCommand,
  'cd backend && npm ci && npm run check:api && npm run build',
);
assert.equal(service?.startCommand, 'cd backend && npm run start:deploy');
assert.equal(service?.healthCheckPath, '/api/health');
assert.equal(
  service?.rootDir,
  undefined,
  'Render must retain the repository root context',
);

const environment = new Map(
  (service?.envVars ?? []).map((entry) => [entry.key, entry]),
);
for (const key of [
  'DATABASE_URL',
  'DB_SSL',
  'CORS_ORIGIN',
  'JWT_ACCESS_SECRET',
  'CRON_SECRET',
  'AUTH_REFRESH_TTL_DAYS',
  'AUTH_COOKIE_SECURE',
  'PUBLIC_APP_URL',
  'RECEIPT_ISSUER_REGISTRATION',
]) {
  assert(environment.has(key), `Render is missing ${key}`);
}
for (const key of [
  'DATABASE_URL',
  'CORS_ORIGIN',
  'JWT_ACCESS_SECRET',
  'CRON_SECRET',
  'PUBLIC_APP_URL',
  'RECEIPT_ISSUER_REGISTRATION',
]) {
  assert.equal(
    environment.get(key)?.sync,
    false,
    `${key} must be supplied outside Git`,
  );
  assert.equal(
    environment.get(key)?.value,
    undefined,
    `${key} must not have a committed value`,
  );
}

const routes = JSON.parse(
  await readFile(
    resolve(repositoryRoot, 'frontend/public/_routes.json'),
    'utf8',
  ),
);
assert.deepEqual(routes.include, ['/api/*']);
assert.deepEqual(routes.exclude, []);

const wranglerText = await readFile(
  resolve(repositoryRoot, 'scheduler/wrangler.jsonc'),
  'utf8',
);
const wrangler = JSON.parse(
  wranglerText.replace(/^\s*\/\/.*$/gm, '').replace(/,\s*([}\]])/g, '$1'),
);
assert.deepEqual(wrangler.triggers?.crons, ['15 6 * * *']);

console.log('Deployment manifests are valid.');

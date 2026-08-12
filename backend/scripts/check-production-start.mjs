import { spawn } from 'node:child_process';
import { createServer } from 'node:net';

async function availablePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : null;
  await new Promise((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  if (!port) throw new Error('Could not allocate a verification port');
  return port;
}

async function waitForResponse(url, timeoutMilliseconds = 20_000) {
  const deadline = Date.now() + timeoutMilliseconds;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch {
      // The compiled server may still be starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${new URL(url).pathname}`);
}

if (!process.env.CRON_SECRET || process.env.CRON_SECRET.length < 32) {
  throw new Error(
    'Set a temporary or production CRON_SECRET before this check',
  );
}

const port = await availablePort();
const child = spawn(process.execPath, ['dist/main.js'], {
  cwd: new URL('..', import.meta.url),
  env: { ...process.env, PORT: String(port) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let output = '';
child.stdout.on('data', (chunk) => (output += chunk));
child.stderr.on('data', (chunk) => (output += chunk));

try {
  const health = await waitForResponse(`http://127.0.0.1:${port}/api/health`);
  const healthPayload = await health.json();
  if (healthPayload.status !== 'ok')
    throw new Error('Unexpected health payload');

  const contract = await waitForResponse(
    `http://127.0.0.1:${port}/api/openapi.yaml`,
  );
  if (!(await contract.text()).includes('openapi: 3.1.0')) {
    throw new Error('Canonical OpenAPI was not served');
  }

  console.log('Compiled production startup is healthy.');
} catch (error) {
  throw new Error(`${error.message}\n${output}`);
} finally {
  child.kill('SIGTERM');
  await Promise.race([
    new Promise((resolve) => child.once('exit', resolve)),
    new Promise((resolve) => setTimeout(resolve, 5_000)),
  ]);
  if (child.exitCode === null) child.kill('SIGKILL');
}

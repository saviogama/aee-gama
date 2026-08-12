export type SchedulerEnvironment = {
  BACKEND_ORIGIN: string;
  CRON_SECRET: string;
};

export type MaterializationResult = { created: number; ended: number };

type SchedulerDependencies = {
  fetch: typeof fetch;
  sleep: (milliseconds: number) => Promise<void>;
  timeoutSignal: (milliseconds: number) => AbortSignal;
};

const ENDPOINT = '/api/internal/jobs/materialize-service-plans';
const TRANSIENT_STATUSES = new Set([408, 425, 429, 502, 503, 504]);
const RETRY_DELAYS_MS = [5_000, 15_000];
const REQUEST_TIMEOUT_MS = 120_000;
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

const defaults: SchedulerDependencies = {
  fetch,
  sleep: (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
  timeoutSignal: (milliseconds) => AbortSignal.timeout(milliseconds),
};

function backendOrigin(value: string): URL {
  const origin = new URL(value);
  const secure = origin.protocol === 'https:';
  const localHttp =
    origin.protocol === 'http:' && LOOPBACK_HOSTS.has(origin.hostname);
  if (
    (!secure && !localHttp) ||
    origin.username ||
    origin.password ||
    (origin.pathname !== '/' && origin.pathname !== '') ||
    origin.search ||
    origin.hash
  ) {
    throw new Error('Invalid BACKEND_ORIGIN configuration');
  }
  return origin;
}

function schedulerSecret(value: string): string {
  if (value.length < 32) throw new Error('Invalid CRON_SECRET configuration');
  return value;
}

function materializationResult(value: unknown): MaterializationResult {
  const result = value as Partial<MaterializationResult> | null;
  if (
    !result ||
    !Number.isInteger(result.created) ||
    !Number.isInteger(result.ended) ||
    typeof result.created !== 'number' ||
    typeof result.ended !== 'number' ||
    result.created < 0 ||
    result.ended < 0
  ) {
    throw new Error('Invalid materialization response');
  }
  return { created: result.created, ended: result.ended };
}

export async function runScheduledJob(
  environment: SchedulerEnvironment,
  dependencies: SchedulerDependencies = defaults,
): Promise<MaterializationResult> {
  const target = new URL(ENDPOINT, backendOrigin(environment.BACKEND_ORIGIN));
  const secret = schedulerSecret(environment.CRON_SECRET);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    let response: Response;
    try {
      response = await dependencies.fetch(target, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'X-Cron-Secret': secret,
        },
        signal: dependencies.timeoutSignal(REQUEST_TIMEOUT_MS),
      });
    } catch {
      if (attempt === 2) throw new Error('Scheduled request failed');
      await dependencies.sleep(RETRY_DELAYS_MS[attempt]!);
      continue;
    }

    if (response.status === 200) {
      return materializationResult(await response.json());
    }
    if (!TRANSIENT_STATUSES.has(response.status) || attempt === 2) {
      throw new Error(
        `Scheduled request failed with status ${response.status}`,
      );
    }
    await dependencies.sleep(RETRY_DELAYS_MS[attempt]!);
  }

  throw new Error('Scheduled request failed');
}

export async function handleScheduled(
  environment: SchedulerEnvironment,
  dependencies: SchedulerDependencies = defaults,
): Promise<void> {
  try {
    const result = await runScheduledJob(environment, dependencies);
    console.log(
      JSON.stringify({ event: 'materialization_completed', ...result }),
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        event: 'materialization_failed',
        message: error instanceof Error ? error.message : 'Unknown failure',
      }),
    );
    throw error;
  }
}

export default {
  async scheduled(
    _controller: ScheduledController,
    environment: SchedulerEnvironment,
  ): Promise<void> {
    await handleScheduled(environment);
  },
};

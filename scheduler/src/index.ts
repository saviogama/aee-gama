export type SchedulerEnvironment = {
  BACKEND_ORIGIN: string;
  CRON_SECRET: string;
};

export type ClosingResult = {
  chargesCreated: number;
  plansEnded: number;
  plansEndedWithoutCharge: number;
};

type SchedulerDependencies = {
  fetch: typeof fetch;
  sleep: (milliseconds: number) => Promise<void>;
  withTimeout: (
    milliseconds: number,
    operation: (signal: AbortSignal) => Promise<Response>,
  ) => Promise<Response>;
};

const ENDPOINT = '/api/internal/jobs/close-service-plans';
const TRANSIENT_STATUSES = new Set([408, 425, 429, 502, 503, 504]);
const RETRY_DELAYS_MS = [5_000, 15_000];
const REQUEST_TIMEOUT_MS = 120_000;
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export async function withAbortTimeout<T>(
  milliseconds: number,
  operation: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), milliseconds);
  try {
    return await operation(controller.signal);
  } finally {
    clearTimeout(timeout);
  }
}

const defaults: SchedulerDependencies = {
  fetch: (...arguments_) => fetch(...arguments_),
  sleep: (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds)),
  withTimeout: withAbortTimeout,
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

function closingResult(value: unknown): ClosingResult {
  const result = value as Partial<ClosingResult> | null;
  if (
    !result ||
    !Number.isInteger(result.chargesCreated) ||
    !Number.isInteger(result.plansEnded) ||
    !Number.isInteger(result.plansEndedWithoutCharge) ||
    typeof result.chargesCreated !== 'number' ||
    typeof result.plansEnded !== 'number' ||
    typeof result.plansEndedWithoutCharge !== 'number' ||
    result.chargesCreated < 0 ||
    result.plansEnded < 0 ||
    result.plansEndedWithoutCharge < 0
  ) {
    throw new Error('Invalid closing response');
  }
  return {
    chargesCreated: result.chargesCreated,
    plansEnded: result.plansEnded,
    plansEndedWithoutCharge: result.plansEndedWithoutCharge,
  };
}

export async function runScheduledJob(
  environment: SchedulerEnvironment,
  dependencies: SchedulerDependencies = defaults,
): Promise<ClosingResult> {
  const target = new URL(ENDPOINT, backendOrigin(environment.BACKEND_ORIGIN));
  const secret = schedulerSecret(environment.CRON_SECRET);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    let response: Response;
    try {
      response = await dependencies.withTimeout(
        REQUEST_TIMEOUT_MS,
        async (signal) =>
          dependencies.fetch(target.toString(), {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'X-Cron-Secret': secret,
            },
            signal,
          }),
      );
    } catch {
      if (attempt === 2) throw new Error('Scheduled request failed');
      await dependencies.sleep(RETRY_DELAYS_MS[attempt]!);
      continue;
    }

    if (response.status === 200) {
      return closingResult(await response.json());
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
      JSON.stringify({ event: 'service_plan_closing_completed', ...result }),
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        event: 'service_plan_closing_failed',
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

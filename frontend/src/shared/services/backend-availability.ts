import { isAxiosError } from 'axios';
import type { components } from '@/shared/api/generated/schema';
import { http } from './http';

export type HealthResponse = components['schemas']['HealthResponse'];

export const BACKEND_READINESS_BUDGET_MS = 90_000;
export const BACKEND_READINESS_RETRY_INTERVAL_MS = 2_000;
const BACKEND_WAKE_TIMEOUT_MS = 65_000;

type ReadinessOptions = {
  signal: AbortSignal;
  budgetMs?: number;
  retryIntervalMs?: number;
};

function isHealthResponse(value: unknown): value is HealthResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    value.status === 'ok'
  );
}

function wait(milliseconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }

    const onAbort = () => {
      window.clearTimeout(timeout);
      reject(signal.reason);
    };
    const timeout = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, milliseconds);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function healthWakeUrl(value: unknown): URL | null {
  if (typeof value !== 'string') return null;

  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.href === `${url.origin}/api/health`
      ? url
      : null;
  } catch {
    return null;
  }
}

async function wakeBackend(
  url: URL,
  timeoutMs: number,
  signal: AbortSignal,
): Promise<void> {
  const controller = new AbortController();
  const onAbort = () => controller.abort(signal.reason);
  signal.addEventListener('abort', onAbort, { once: true });
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'error',
      signal: controller.signal,
    });
  } catch {
    // Only the health response through Pages can confirm readiness.
  } finally {
    window.clearTimeout(timeout);
    signal.removeEventListener('abort', onAbort);
  }
}

export async function waitForBackendReadiness({
  signal,
  budgetMs = BACKEND_READINESS_BUDGET_MS,
  retryIntervalMs = BACKEND_READINESS_RETRY_INTERVAL_MS,
}: ReadinessOptions): Promise<boolean> {
  const deadline = Date.now() + budgetMs;
  let wakeAttempted = false;

  while (!signal.aborted) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) return false;

    try {
      const response = await http.get<HealthResponse>('/health', {
        signal,
        timeout: remainingMs,
      });
      if (isHealthResponse(response.data)) return true;
    } catch (error) {
      if (signal.aborted) throw signal.reason;
      if (
        !wakeAttempted &&
        http.defaults.baseURL === '/api' &&
        isAxiosError(error) &&
        error.response?.status === 429
      ) {
        const url = healthWakeUrl(
          error.response.headers['x-health-wake-url'],
        );
        const wakeTimeoutMs = Math.min(
          BACKEND_WAKE_TIMEOUT_MS,
          deadline - Date.now() - retryIntervalMs,
        );
        if (url && wakeTimeoutMs > 0) {
          wakeAttempted = true;
          await wakeBackend(url, wakeTimeoutMs, signal);
          continue;
        }
      }
    }

    const retryDelayMs = Math.min(retryIntervalMs, deadline - Date.now());
    if (retryDelayMs <= 0) return false;
    await wait(retryDelayMs, signal);
  }

  throw signal.reason;
}

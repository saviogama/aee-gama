import type { components } from '@/shared/api/generated/schema';
import { http } from './http';

export type HealthResponse = components['schemas']['HealthResponse'];

export const BACKEND_READINESS_BUDGET_MS = 90_000;
export const BACKEND_READINESS_RETRY_INTERVAL_MS = 2_000;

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

export async function waitForBackendReadiness({
  signal,
  budgetMs = BACKEND_READINESS_BUDGET_MS,
  retryIntervalMs = BACKEND_READINESS_RETRY_INTERVAL_MS,
}: ReadinessOptions): Promise<boolean> {
  const deadline = Date.now() + budgetMs;

  while (!signal.aborted) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) return false;

    try {
      const response = await http.get<HealthResponse>('/health', {
        signal,
        timeout: remainingMs,
      });
      if (isHealthResponse(response.data)) return true;
    } catch {
      if (signal.aborted) throw signal.reason;
    }

    const retryDelayMs = Math.min(retryIntervalMs, deadline - Date.now());
    if (retryDelayMs <= 0) return false;
    await wait(retryDelayMs, signal);
  }

  throw signal.reason;
}

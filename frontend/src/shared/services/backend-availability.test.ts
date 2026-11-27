import { afterEach, describe, expect, it, vi } from 'vitest';
import { http } from './http';
import { waitForBackendReadiness } from './backend-availability';

const apiBaseUrl = http.defaults.baseURL;
const wakeUrl = 'https://backend.example/api/health';

afterEach(() => {
  http.defaults.baseURL = apiBaseUrl;
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function rateLimit(wakeHeader?: string) {
  return {
    isAxiosError: true,
    response: {
      status: 429,
      headers: wakeHeader ? { 'x-health-wake-url': wakeHeader } : {},
    },
  };
}

function stallWakeRequest() {
  const request = vi.fn(
    (_url: URL, { signal }: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(signal.reason), {
          once: true,
        });
      }),
  );
  vi.stubGlobal('fetch', request);
  return request;
}

describe('backend availability', () => {
  it('retries transient and malformed responses until health is valid', async () => {
    vi.useFakeTimers();
    const request = vi
      .spyOn(http, 'get')
      .mockRejectedValueOnce(new Error('unavailable'))
      .mockResolvedValueOnce({ data: '<html>loading</html>' })
      .mockResolvedValueOnce({ data: { status: 'ok' } });
    const controller = new AbortController();

    const readiness = waitForBackendReadiness({
      signal: controller.signal,
      budgetMs: 5_000,
      retryIntervalMs: 1_000,
    });
    await vi.runAllTimersAsync();

    await expect(readiness).resolves.toBe(true);
    expect(request).toHaveBeenCalledTimes(3);
  });

  it('stops retrying when the attempt budget is exhausted', async () => {
    vi.useFakeTimers();
    const request = vi
      .spyOn(http, 'get')
      .mockRejectedValue(new Error('unavailable'));
    const controller = new AbortController();

    const readiness = waitForBackendReadiness({
      signal: controller.signal,
      budgetMs: 2_100,
      retryIntervalMs: 1_000,
    });
    await vi.runAllTimersAsync();

    await expect(readiness).resolves.toBe(false);
    expect(request).toHaveBeenCalledTimes(3);
  });

  it('cancels the retry wait when its caller aborts', async () => {
    vi.useFakeTimers();
    vi.spyOn(http, 'get').mockRejectedValue(new Error('unavailable'));
    const controller = new AbortController();
    const readiness = waitForBackendReadiness({
      signal: controller.signal,
      budgetMs: 5_000,
      retryIntervalMs: 1_000,
    });

    await vi.advanceTimersByTimeAsync(0);
    controller.abort();

    await expect(readiness).rejects.toBeInstanceOf(DOMException);
  });

  it.each([true, false])(
    'checks Pages after one direct wake request (success: %s)',
    async (succeeds) => {
      vi.useFakeTimers();
      http.defaults.baseURL = '/api';
      const wake = succeeds
        ? vi.fn().mockResolvedValue(Response.json({ status: 'ok' }))
        : vi.fn().mockRejectedValue(new TypeError('Network error'));
      vi.stubGlobal('fetch', wake);
      const request = vi
        .spyOn(http, 'get')
        .mockRejectedValueOnce(rateLimit(wakeUrl))
        .mockRejectedValueOnce(rateLimit(wakeUrl))
        .mockResolvedValueOnce({ data: { status: 'ok' } });

      const readiness = waitForBackendReadiness({
        signal: new AbortController().signal,
      });
      await vi.runAllTimersAsync();

      await expect(readiness).resolves.toBe(true);
      expect(wake).toHaveBeenCalledExactlyOnceWith(new URL(wakeUrl), {
        method: 'GET',
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        signal: expect.any(AbortSignal),
      });
      expect(request).toHaveBeenCalledTimes(3);
      expect(request).toHaveBeenLastCalledWith('/health', expect.any(Object));
    },
  );

  it.each([
    undefined,
    '/api/health',
    'http://backend.example/api/health',
    'https://user:password@backend.example/api/health',
    'https://backend.example/api/health?token=example',
    'https://backend.example/api/health#fragment',
    'https://backend.example/api/auth/refresh',
  ])(
    'uses only Pages when the wake URL is invalid or absent (%s)',
    async (header) => {
      vi.useFakeTimers();
      http.defaults.baseURL = '/api';
      const wake = vi.fn();
      vi.stubGlobal('fetch', wake);
      const request = vi
        .spyOn(http, 'get')
        .mockRejectedValueOnce(rateLimit(header))
        .mockResolvedValueOnce({ data: { status: 'ok' } });

      const readiness = waitForBackendReadiness({
        signal: new AbortController().signal,
      });
      await vi.runAllTimersAsync();

      await expect(readiness).resolves.toBe(true);
      expect(wake).not.toHaveBeenCalled();
      expect(request).toHaveBeenCalledTimes(2);
    },
  );

  it.each([
    [90_000, 65_000],
    [5_000, 4_000],
  ])(
    'times out the direct request within a %d ms readiness budget',
    async (budgetMs, timeoutMs) => {
      vi.useFakeTimers();
      http.defaults.baseURL = '/api';
      const wake = stallWakeRequest();
      const request = vi
        .spyOn(http, 'get')
        .mockRejectedValueOnce(rateLimit(wakeUrl))
        .mockResolvedValueOnce({ data: { status: 'ok' } });

      const readiness = waitForBackendReadiness({
        signal: new AbortController().signal,
        budgetMs,
        retryIntervalMs: 1_000,
      });
      await vi.advanceTimersByTimeAsync(timeoutMs - 1);
      expect(wake).toHaveBeenCalledTimes(1);
      expect(request).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);

      await expect(readiness).resolves.toBe(true);
      expect(request).toHaveBeenCalledTimes(2);
      expect(wake.mock.calls[0][1].signal?.aborted).toBe(true);
    },
  );

  it('cancels a pending direct wake request with its readiness attempt', async () => {
    vi.useFakeTimers();
    http.defaults.baseURL = '/api';
    const wake = stallWakeRequest();
    const request = vi.spyOn(http, 'get').mockRejectedValue(rateLimit(wakeUrl));
    const controller = new AbortController();

    const readiness = waitForBackendReadiness({ signal: controller.signal });
    const cancellation = expect(readiness).rejects.toThrow('Canceled');
    await vi.advanceTimersByTimeAsync(0);
    controller.abort(new Error('Canceled'));

    await cancellation;
    expect(wake.mock.calls[0][1].signal?.aborted).toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
  });
});

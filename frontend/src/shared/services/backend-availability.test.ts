import { afterEach, describe, expect, it, vi } from 'vitest';
import { http } from './http';
import { waitForBackendReadiness } from './backend-availability';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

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
});

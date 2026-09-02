import { describe, expect, it, vi } from 'vitest';
import {
  handleScheduled,
  runScheduledJob,
  type SchedulerEnvironment,
  withAbortTimeout,
} from './index';

const environment: SchedulerEnvironment = {
  BACKEND_ORIGIN: 'https://backend.example',
  CRON_SECRET: 'scheduler-secret-with-at-least-32-characters',
};

function dependencies(fetchMock: typeof fetch) {
  return {
    fetch: fetchMock,
    sleep: vi.fn(async () => undefined),
    withTimeout: vi.fn(
      async (
        _milliseconds: number,
        operation: (signal: AbortSignal) => Promise<Response>,
      ) => operation(new AbortController().signal),
    ),
  };
}

describe('Cloudflare scheduled service-plan closing', () => {
  it('calls the exact internal endpoint with the secret header', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        chargesCreated: 2,
        plansEnded: 3,
        plansEndedWithoutCharge: 1,
      }),
    );
    const deps = dependencies(fetchMock);

    await expect(runScheduledJob(environment, deps)).resolves.toEqual({
      chargesCreated: 2,
      plansEnded: 3,
      plansEndedWithoutCharge: 1,
    });
    const [target, init] = fetchMock.mock.calls[0]!;
    expect(typeof target).toBe('string');
    expect(String(target)).toBe(
      'https://backend.example/api/internal/jobs/close-service-plans',
    );
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('x-cron-secret')).toBe(
      environment.CRON_SECRET,
    );
    expect(String(target)).not.toContain(environment.CRON_SECRET);
    expect(deps.withTimeout).toHaveBeenCalledWith(
      120_000,
      expect.any(Function),
    );
  });

  it('aborts an operation after its timeout', async () => {
    vi.useFakeTimers();
    try {
      const operation = vi.fn(
        (signal: AbortSignal) =>
          new Promise<Response>((_resolve, reject) => {
            signal.addEventListener('abort', () =>
              reject(new Error('request aborted')),
            );
          }),
      );

      const result = withAbortTimeout(120_000, operation);
      const expectation = expect(result).rejects.toThrow('request aborted');
      await vi.advanceTimersByTimeAsync(120_000);

      await expectation;
      expect(operation.mock.calls[0]![0].aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([408, 425, 429, 502, 503, 504])(
    'retries transient status %s',
    async (status) => {
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(new Response(null, { status }))
        .mockResolvedValueOnce(
          Response.json({
            chargesCreated: 0,
            plansEnded: 0,
            plansEndedWithoutCharge: 0,
          }),
        );
      const deps = dependencies(fetchMock);

      await expect(runScheduledJob(environment, deps)).resolves.toEqual({
        chargesCreated: 0,
        plansEnded: 0,
        plansEndedWithoutCharge: 0,
      });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(deps.sleep).toHaveBeenCalledWith(5_000);
    },
  );

  it('retries network failures and stops after three attempts', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new Error('network details'));
    const deps = dependencies(fetchMock);

    await expect(runScheduledJob(environment, deps)).rejects.toThrow(
      'Scheduled request failed',
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(deps.sleep).toHaveBeenCalledTimes(2);
  });

  it('does not retry authentication or other permanent failures', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(null, { status: 401 }));
    const deps = dependencies(fetchMock);

    await expect(runScheduledJob(environment, deps)).rejects.toThrow(
      'status 401',
    );
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(deps.sleep).not.toHaveBeenCalled();
  });

  it('rejects invalid successful responses without retrying', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        chargesCreated: -1,
        plansEnded: 0,
        plansEndedWithoutCharge: 0,
      }),
    );
    const deps = dependencies(fetchMock);

    await expect(runScheduledJob(environment, deps)).rejects.toThrow(
      'Invalid closing response',
    );
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it.each([
    { ...environment, BACKEND_ORIGIN: 'http://external.example' },
    { ...environment, BACKEND_ORIGIN: 'https://backend.example/api' },
    { ...environment, CRON_SECRET: 'short' },
  ])('rejects invalid configuration before fetch', async (invalid) => {
    const fetchMock = vi.fn<typeof fetch>();

    await expect(
      runScheduledJob(invalid, dependencies(fetchMock)),
    ).rejects.toThrow(/configuration/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('logs failure metadata without origin, secret, or response body', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response('private upstream detail', { status: 401 }),
      );
    const errorLog = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    await expect(
      handleScheduled(environment, dependencies(fetchMock)),
    ).rejects.toThrow('status 401');

    const logged = errorLog.mock.calls.flat().join(' ');
    expect(logged).toContain('service_plan_closing_failed');
    expect(logged).not.toContain(environment.BACKEND_ORIGIN);
    expect(logged).not.toContain(environment.CRON_SECRET);
    expect(logged).not.toContain('private upstream detail');
    errorLog.mockRestore();
  });
});

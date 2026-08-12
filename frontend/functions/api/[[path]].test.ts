import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequest, parseBackendOrigin } from './[[path]]';

const environment = { BACKEND_ORIGIN: 'https://backend.example' };

afterEach(() => vi.unstubAllGlobals());

describe('Pages API proxy', () => {
  it.each([
    'https://backend.example',
    'http://localhost:8080',
    'http://127.0.0.1:8080',
  ])('accepts backend origin %s', (value) => {
    expect(parseBackendOrigin(value).origin).toBe(value);
  });

  it.each([
    'http://backend.example',
    'https://user:secret@backend.example',
    'https://backend.example/api',
    'https://backend.example?target=x',
  ])('rejects unsafe backend origin %s', (value) => {
    expect(() => parseBackendOrigin(value)).toThrow('Invalid backend origin');
  });

  it('forwards method, query, body, authorization, and cookies', async () => {
    let forwarded: Request | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        forwarded = new Request(input, init);
        return Response.json({ saved: true }, { status: 201 });
      }),
    );
    const request = new Request('https://app.example/api/children?page=2', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer access-token',
        Cookie: 'refresh_token=cookie',
        'Content-Type': 'application/json',
        'X-Cron-Secret': 'must-not-leave-pages',
      },
      body: JSON.stringify({ name: 'Ana' }),
    });

    const response = await onRequest({ request, env: environment });

    expect(response.status).toBe(201);
    expect(forwarded?.url).toBe('https://backend.example/api/children?page=2');
    expect(forwarded?.method).toBe('POST');
    expect(forwarded?.headers.get('authorization')).toBe('Bearer access-token');
    expect(forwarded?.headers.get('cookie')).toBe('refresh_token=cookie');
    expect(forwarded?.headers.get('x-cron-secret')).toBeNull();
    await expect(forwarded?.json()).resolves.toEqual({ name: 'Ana' });
  });

  it('preserves cookies and binary responses without caching', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(new Uint8Array([37, 80, 68, 70]), {
            status: 206,
            headers: {
              'Content-Type': 'application/pdf',
              'Content-Disposition': 'attachment; filename="receipt.pdf"',
              'Set-Cookie':
                'refresh_token=renewed; Path=/api/auth; HttpOnly; Secure',
            },
          }),
      ),
    );

    const response = await onRequest({
      request: new Request('https://app.example/api/receipts/one/pdf'),
      env: environment,
    });

    expect(response.status).toBe(206);
    expect(response.headers.get('content-type')).toBe('application/pdf');
    expect(response.headers.get('content-disposition')).toContain(
      'receipt.pdf',
    );
    expect(response.headers.get('set-cookie')).toContain(
      'refresh_token=renewed',
    );
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(
      new Uint8Array([37, 80, 68, 70]),
    );
  });

  it('preserves multiple Set-Cookie response headers', async () => {
    const headers = new Headers();
    headers.append(
      'Set-Cookie',
      'refresh_token=renewed; Path=/api/auth; HttpOnly',
    );
    headers.append('Set-Cookie', 'preference=compact; Path=/; Secure');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { headers })),
    );

    const response = await onRequest({
      request: new Request('https://app.example/api/auth/refresh'),
      env: environment,
    });

    expect(response.headers.getSetCookie()).toEqual([
      'refresh_token=renewed; Path=/api/auth; HttpOnly',
      'preference=compact; Path=/; Secure',
    ]);
  });

  it.each([
    '/api/internal/jobs/materialize-service-plans',
    '/api/Internal/jobs/materialize-service-plans',
    '/api/%69nternal/jobs/materialize-service-plans',
  ])('blocks internal route %s before reaching the upstream', async (path) => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await onRequest({
      request: new Request(`https://app.example${path}`, { method: 'POST' }),
      env: environment,
    });

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns generic upstream failures without leaking origin details', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('origin details')),
    );
    const response = await onRequest({
      request: new Request('https://app.example/api/health'),
      env: environment,
    });

    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain('backend.example');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('fails closed when backend configuration is invalid', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await onRequest({
      request: new Request('https://app.example/api/health'),
      env: { BACKEND_ORIGIN: 'http://external.example' },
    });

    expect(response.status).toBe(500);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

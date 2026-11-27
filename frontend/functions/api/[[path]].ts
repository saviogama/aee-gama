type PagesEnvironment = { BACKEND_ORIGIN: string };
type PagesContext = { request: Request; env: PagesEnvironment };

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const HEALTH_WAKE_HEADER = 'X-Health-Wake-Url';

export function parseBackendOrigin(value: string): URL {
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
    throw new Error('Invalid backend origin');
  }
  return origin;
}

function isInternalPath(pathname: string): boolean {
  let normalized: string;
  try {
    normalized = decodeURIComponent(pathname).toLowerCase();
  } catch {
    return true;
  }
  return (
    normalized === '/api/internal' || normalized.startsWith('/api/internal/')
  );
}

function upstreamHeaders(request: Request): Headers {
  const headers = new Headers(request.headers);
  for (const name of [...headers.keys()]) {
    if (name === 'host' || name === 'connection' || name.startsWith('cf-')) {
      headers.delete(name);
    }
  }
  headers.delete('x-cron-secret');
  return headers;
}

function genericResponse(status: number, code: string): Response {
  return Response.json(
    {
      title: status === 404 ? 'Resource not found' : 'Service unavailable',
      status,
      code,
    },
    {
      status,
      headers: {
        'Cache-Control': 'no-store',
        'Content-Type': 'application/problem+json',
      },
    },
  );
}

export async function onRequest({ request, env }: PagesContext) {
  const incoming = new URL(request.url);
  if (isInternalPath(incoming.pathname)) {
    return genericResponse(404, 'NOT_FOUND');
  }

  let origin: URL;
  try {
    origin = parseBackendOrigin(env.BACKEND_ORIGIN);
  } catch {
    return genericResponse(500, 'PROXY_CONFIGURATION_ERROR');
  }

  const target = new URL(incoming.pathname + incoming.search, origin);
  try {
    const body =
      request.method === 'GET' || request.method === 'HEAD' || !request.body
        ? undefined
        : await request.arrayBuffer();
    const upstream = await fetch(target, {
      method: request.method,
      headers: upstreamHeaders(request),
      body,
      redirect: 'manual',
    });
    const headers = new Headers(upstream.headers);
    headers.set('Cache-Control', 'no-store');
    headers.delete(HEALTH_WAKE_HEADER);
    if (
      request.method === 'GET' &&
      incoming.pathname === '/api/health' &&
      origin.protocol === 'https:' &&
      upstream.status === 429 &&
      (headers.get('x-render-routing') === 'hibernate-rate-limited' ||
        headers.get('cf-mitigated') === 'challenge')
    ) {
      headers.set(HEALTH_WAKE_HEADER, new URL('/api/health', origin).href);
    }
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    });
  } catch {
    return genericResponse(502, 'UPSTREAM_UNAVAILABLE');
  }
}

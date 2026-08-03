import { http, HttpResponse } from 'msw';
import type {
  Admin,
  AuthSession,
  LoginRequest,
  Problem,
} from '@/domains/auth/types/auth';

const admin: Admin = { username: 'admin' };
let refreshSessionValid = false;
let accessTokenVersion = 0;

export const unexpectedServerError: Problem = {
  title: 'Unexpected server error',
  status: 500,
  code: 'INTERNAL_SERVER_ERROR',
};

const unauthorized: Problem = {
  title: 'Authentication is required or invalid',
  status: 401,
  code: 'UNAUTHORIZED',
};

function createSession(): AuthSession {
  accessTokenVersion += 1;
  return {
    accessToken: `mock-access-token-${accessTokenVersion}`,
    tokenType: 'Bearer',
    expiresIn: 900,
    admin,
  };
}

function problemResponse(problem: Problem) {
  return HttpResponse.json(problem, {
    status: problem.status,
    headers: { 'content-type': 'application/problem+json' },
  });
}

export function resetAuthMockState() {
  refreshSessionValid = false;
  accessTokenVersion = 0;
}

export function setRefreshSessionValid(value: boolean) {
  refreshSessionValid = value;
}

export const handlers = [
  http.get('*/api/health', () => HttpResponse.json({ status: 'ok' })),
  http.post('*/api/auth/login', async ({ request }) => {
    const body = (await request.json()) as LoginRequest;
    if (body.username !== 'admin' || body.password !== 'admin') {
      return problemResponse(unauthorized);
    }

    refreshSessionValid = true;
    return HttpResponse.json(createSession(), {
      headers: {
        'set-cookie':
          'refresh_token=mock-refresh; HttpOnly; Path=/; SameSite=Lax',
      },
    });
  }),
  http.post('*/api/auth/refresh', () => {
    if (!refreshSessionValid) {
      return problemResponse(unauthorized);
    }

    return HttpResponse.json(createSession());
  }),
  http.post('*/api/auth/logout', () => {
    refreshSessionValid = false;
    return new HttpResponse(null, { status: 204 });
  }),
  http.get('*/api/auth/me', ({ request }) => {
    if (!refreshSessionValid || !request.headers.get('authorization')) {
      return problemResponse(unauthorized);
    }

    return HttpResponse.json(admin);
  }),
];

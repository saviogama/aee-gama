import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import {
  resetAuthMockState,
  setRefreshSessionValid,
  unexpectedServerError,
} from './handlers';
import { server } from './server';

describe('health network mock', () => {
  it('implements the getHealth contract at the network boundary', async () => {
    const response = await fetch('http://localhost:8080/api/health');
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ status: 'ok' });
  });

  it('can override the network response without application branching', async () => {
    server.use(
      http.get('*/api/health', () =>
        HttpResponse.json({ status: 'degraded' }, { status: 503 }),
      ),
    );
    const response = await fetch('http://localhost:8080/api/health');
    expect(response.status).toBe(503);
  });
});

describe('authentication network mocks', () => {
  afterEach(() => {
    server.resetHandlers();
    resetAuthMockState();
  });

  it('accepts the valid development credentials and exposes a refresh session', async () => {
    const response = await fetch('http://localhost:8080/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin' }),
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      tokenType: 'Bearer',
      admin: { username: 'admin' },
    });

    const refreshResponse = await fetch(
      'http://localhost:8080/api/auth/refresh',
      { method: 'POST' },
    );
    expect(refreshResponse.status).toBe(200);
  });

  it('returns generic unauthorized responses for invalid credentials and refresh', async () => {
    const loginResponse = await fetch('http://localhost:8080/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'wrong' }),
    });
    expect(loginResponse.status).toBe(401);

    const refreshResponse = await fetch(
      'http://localhost:8080/api/auth/refresh',
      { method: 'POST' },
    );
    expect(refreshResponse.status).toBe(401);
  });

  it('supports current-admin and logout operations at the network boundary', async () => {
    setRefreshSessionValid(true);
    const adminResponse = await fetch('http://localhost:8080/api/auth/me', {
      headers: { authorization: 'Bearer mock-access-token' },
    });
    expect(adminResponse.status).toBe(200);
    await expect(adminResponse.json()).resolves.toEqual({ username: 'admin' });

    const logoutResponse = await fetch(
      'http://localhost:8080/api/auth/logout',
      {
        method: 'POST',
      },
    );
    expect(logoutResponse.status).toBe(204);
  });

  it('supports the contracted unexpected server error scenario', async () => {
    server.use(
      http.post('*/api/auth/login', () =>
        HttpResponse.json(unexpectedServerError, {
          status: 500,
          headers: { 'content-type': 'application/problem+json' },
        }),
      ),
    );
    const response = await fetch('http://localhost:8080/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin' }),
    });
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual(unexpectedServerError);
  });
});

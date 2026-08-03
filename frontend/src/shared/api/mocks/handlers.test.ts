import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import {
  resetAuthMockState,
  resetDashboardMockState,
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
    resetDashboardMockState();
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

describe('dashboard and monthly-charge network mocks', () => {
  afterEach(() => {
    server.resetHandlers();
    resetDashboardMockState();
  });

  it('implements the dashboard read operations and selected-month filters', async () => {
    const summary = await fetch(
      'http://localhost:8080/api/dashboard?month=2026-08',
    );
    expect(summary.status).toBe(200);
    await expect(summary.json()).resolves.toMatchObject({
      month: '2026-08',
      receivedRevenue: { amount: '900.00' },
    });

    const pending = await fetch(
      'http://localhost:8080/api/monthly-confirmations?month=2026-08',
    );
    expect(pending.status).toBe(200);
    await expect(pending.json()).resolves.toMatchObject([
      { serviceDescription: 'Atendimento psicopedagógico' },
    ]);

    const recent = await fetch(
      'http://localhost:8080/api/monthly-charges?paidMonth=2026-08&status=PAID&sort=paidOn,desc&size=5',
    );
    expect(recent.status).toBe(200);
    await expect(recent.json()).resolves.toMatchObject({
      items: [{ paidOn: '2026-08-02' }],
    });
  });

  it('supports destination charge mutations at the HTTP boundary', async () => {
    const confirmation = await fetch(
      'http://localhost:8080/api/service-plans/00000000-0000-0000-0000-000000000024/monthly-confirmations',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          referenceMonth: '2026-08',
          effectiveSessions: 4,
          totalAmount: { amount: '780.00', currency: 'BRL' },
        }),
      },
    );
    expect(confirmation.status).toBe(201);
    const payment = await fetch(
      'http://localhost:8080/api/monthly-charges/00000000-0000-0000-0000-000000000002/payment',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          paidOn: '2026-08-03',
          irreversibleConfirmation: true,
        }),
      },
    );
    expect(payment.status).toBe(201);
    await expect(payment.json()).resolves.toMatchObject({
      payment: { paidOn: '2026-08-03' },
      receipt: { receiptNumber: expect.any(String) },
    });
  });
});

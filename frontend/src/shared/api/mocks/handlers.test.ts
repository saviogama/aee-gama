import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import {
  resetAuthMockState,
  resetChildrenMockState,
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
    resetChildrenMockState();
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

describe('children network mocks', () => {
  afterEach(() => {
    server.resetHandlers();
    resetChildrenMockState();
  });

  it('implements active and archived list filtering at the HTTP boundary', async () => {
    const active = await fetch(
      'http://localhost:8080/api/children?page=0&size=20&archived=false',
    );
    expect(active.status).toBe(200);
    const activeBody = await active.json();
    expect(activeBody).toMatchObject({ totalItems: 2 });
    expect(activeBody.items.map((item: { name: string }) => item.name)).toEqual(
      ['Ana Souza', 'Bruno Lima'],
    );

    const archived = await fetch(
      'http://localhost:8080/api/children?page=0&size=20&archived=true',
    );
    expect(archived.status).toBe(200);
    await expect(archived.json()).resolves.toMatchObject({
      totalItems: 1,
      items: [{ name: 'Carla Alves', archived: true }],
    });
  });

  it('implements child CRUD, archive fallback, and public-link lifecycle', async () => {
    const create = await fetch('http://localhost:8080/api/children', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Daniel Costa',
        birthDate: '2019-03-11',
        guardian: { name: 'Renata Costa', phone: '11966665555' },
      }),
    });
    expect(create.status).toBe(201);
    const created = await create.json();
    expect(created).toMatchObject({
      name: 'Daniel Costa',
      guardian: { name: 'Renata Costa' },
      canDelete: true,
      publicLink: { active: true },
    });

    const id = created.id as string;
    const update = await fetch(`http://localhost:8080/api/children/${id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Daniel Costa Atualizado',
        birthDate: '2019-03-11',
        guardian: { name: 'Renata Costa', phone: '11966665555' },
      }),
    });
    expect(update.status).toBe(200);

    const currentLink = await fetch(
      `http://localhost:8080/api/children/${id}/public-link`,
    );
    expect(currentLink.status).toBe(200);
    const oldLink = await currentLink.json();
    const regenerated = await fetch(
      `http://localhost:8080/api/children/${id}/public-link/regenerate`,
      { method: 'POST' },
    );
    expect(regenerated.status).toBe(200);
    const regeneratedBody = await regenerated.json();
    expect(regeneratedBody).toMatchObject({ active: true });
    expect(regeneratedBody.shortUrl).not.toBe(oldLink.shortUrl);

    const revoked = await fetch(
      `http://localhost:8080/api/children/${id}/public-link/revoke`,
      { method: 'POST' },
    );
    expect(revoked.status).toBe(200);
    await expect(revoked.json()).resolves.toMatchObject({
      active: false,
      shortUrl: null,
    });

    const deleted = await fetch(`http://localhost:8080/api/children/${id}`, {
      method: 'DELETE',
    });
    expect(deleted.status).toBe(204);

    const conflict = await fetch(
      'http://localhost:8080/api/children/00000000-0000-0000-0000-000000000012',
      { method: 'DELETE' },
    );
    expect(conflict.status).toBe(409);

    const archived = await fetch(
      'http://localhost:8080/api/children/00000000-0000-0000-0000-000000000012/archive',
      { method: 'POST' },
    );
    expect(archived.status).toBe(200);
  });
});

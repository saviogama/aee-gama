import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { businessToday } from '@/shared/utils/month';
import {
  resetAuthMockState,
  resetChildrenMockState,
  resetDashboardMockState,
  resetMonthlyChargeMockState,
  resetPublicHistoryMockState,
  resetServicePlanMockState,
  setRefreshSessionValid,
  setReceiptMockDelay,
  setReceiptPdfFailure,
  setPublicHistoryFailure,
  unexpectedServerError,
} from './handlers';
import { server } from './server';

function tomorrow(): string {
  const [year, month, day] = businessToday().split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  if (day < daysInMonth) {
    return `${year}-${String(month).padStart(2, '0')}-${String(day + 1).padStart(2, '0')}`;
  }
  if (month < 12) return `${year}-${String(month + 1).padStart(2, '0')}-01`;
  return `${year + 1}-01-01`;
}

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

  it('enforces payment date, consent, and immutable-state conflicts', async () => {
    const future = await fetch(
      'http://localhost:8080/api/monthly-charges/00000000-0000-0000-0000-000000000001/payment',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          paidOn: tomorrow(),
          irreversibleConfirmation: true,
        }),
      },
    );
    expect(future.status).toBe(422);
    await expect(future.json()).resolves.toMatchObject({
      fieldErrors: [{ field: 'paidOn' }],
    });

    const withoutConsent = await fetch(
      'http://localhost:8080/api/monthly-charges/00000000-0000-0000-0000-000000000001/payment',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ paidOn: '2026-08-02' }),
      },
    );
    expect(withoutConsent.status).toBe(422);

    const past = await fetch(
      'http://localhost:8080/api/monthly-charges/00000000-0000-0000-0000-000000000001/payment',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          paidOn: '2026-08-02',
          irreversibleConfirmation: true,
        }),
      },
    );
    expect(past.status).toBe(201);
    await expect(past.json()).resolves.toMatchObject({
      monthlyCharge: { status: 'PAID', paidOn: '2026-08-02' },
      receipt: { id: 'receipt-00000000-0000-0000-0000-000000000001' },
    });

    const repeated = await fetch(
      'http://localhost:8080/api/monthly-charges/00000000-0000-0000-0000-000000000001/payment',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          paidOn: '2026-08-02',
          irreversibleConfirmation: true,
        }),
      },
    );
    expect(repeated.status).toBe(409);

    resetMonthlyChargeMockState();
    const paid = await fetch(
      'http://localhost:8080/api/monthly-charges/00000000-0000-0000-0000-000000000003/payment',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          paidOn: '2026-08-03',
          irreversibleConfirmation: true,
        }),
      },
    );
    expect(paid.status).toBe(409);

    const canceled = await fetch(
      'http://localhost:8080/api/monthly-charges/00000000-0000-0000-0000-000000000004/payment',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          paidOn: '2026-08-03',
          irreversibleConfirmation: true,
        }),
      },
    );
    expect(canceled.status).toBe(409);
  });

  it('supports an unexpected payment server error at the HTTP boundary', async () => {
    server.use(
      http.post('*/api/monthly-charges/:monthlyChargeId/payment', () =>
        HttpResponse.json(unexpectedServerError, {
          status: 500,
          headers: { 'content-type': 'application/problem+json' },
        }),
      ),
    );
    const response = await fetch(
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
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual(unexpectedServerError);
  });

  it('keeps every monthly-charge status reachable and derives overdue at the boundary', async () => {
    const firstPage = await fetch(
      'http://localhost:8080/api/monthly-charges?month=2026-08&page=0&size=2',
    );
    expect(firstPage.status).toBe(200);
    await expect(firstPage.json()).resolves.toMatchObject({
      page: 0,
      size: 2,
      totalItems: 4,
      totalPages: 2,
      items: [
        { status: 'OPEN', overdue: true },
        { status: 'OPEN', overdue: false },
      ],
    });

    const secondPage = await fetch(
      'http://localhost:8080/api/monthly-charges?month=2026-08&page=1&size=2',
    );
    await expect(secondPage.json()).resolves.toMatchObject({
      items: [{ status: 'PAID' }, { status: 'CANCELED', overdue: false }],
    });
  });

  it('preserves plan snapshots, pause semantics, and contract validation', async () => {
    const confirmation = await fetch(
      'http://localhost:8080/api/service-plans/00000000-0000-0000-0000-000000000024/monthly-confirmations',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          referenceMonth: '2026-08',
          effectiveSessions: 2,
          totalAmount: { amount: '650.00', currency: 'BRL' },
        }),
      },
    );
    expect(confirmation.status).toBe(201);
    await expect(confirmation.json()).resolves.toMatchObject({
      plannedSessions: 4,
      effectiveSessions: 2,
      dueDate: '2026-09-12',
    });

    const invalid = await fetch(
      'http://localhost:8080/api/service-plans/00000000-0000-0000-0000-000000000024/monthly-confirmations',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          referenceMonth: '2026-08',
          effectiveSessions: 0,
          totalAmount: { amount: '0.00', currency: 'BRL' },
        }),
      },
    );
    expect(invalid.status).toBe(422);

    resetDashboardMockState();

    resetDashboardMockState();
    const pause = await fetch(
      'http://localhost:8080/api/service-plans/00000000-0000-0000-0000-000000000024/monthly-pauses',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          referenceMonth: '2026-08',
          reason: 'Recesso',
        }),
      },
    );
    expect(pause.status).toBe(201);
    const charges = await fetch(
      'http://localhost:8080/api/monthly-charges?month=2026-08',
    );
    await expect(charges.json()).resolves.toMatchObject({ totalItems: 4 });
  });

  it('enforces unpaid editing and irreversible cancellation conflicts', async () => {
    const update = await fetch(
      'http://localhost:8080/api/monthly-charges/00000000-0000-0000-0000-000000000001',
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          effectiveSessions: 3,
          totalAmount: { amount: '900.00', currency: 'BRL' },
        }),
      },
    );
    expect(update.status).toBe(200);
    await expect(update.json()).resolves.toMatchObject({
      plannedSessions: 4,
      effectiveSessions: 3,
      totalAmount: { amount: '900.00' },
    });

    const canceled = await fetch(
      'http://localhost:8080/api/monthly-charges/00000000-0000-0000-0000-000000000001/cancel',
      { method: 'POST' },
    );
    expect(canceled.status).toBe(200);
    await expect(canceled.json()).resolves.toMatchObject({
      status: 'CANCELED',
      overdue: false,
    });

    const conflict = await fetch(
      'http://localhost:8080/api/monthly-charges/00000000-0000-0000-0000-000000000001',
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          effectiveSessions: 2,
          totalAmount: { amount: '700.00', currency: 'BRL' },
        }),
      },
    );
    expect(conflict.status).toBe(409);

    const missing = await fetch(
      'http://localhost:8080/api/monthly-charges/00000000-0000-0000-0000-000000000999/cancel',
      { method: 'POST' },
    );
    expect(missing.status).toBe(404);
  });
});

describe('receipt network mocks', () => {
  afterEach(() => {
    server.resetHandlers();
    resetMonthlyChargeMockState();
  });

  it('returns a stable immutable snapshot and repeated PDF bytes', async () => {
    const first = await fetch('http://localhost:8080/api/receipts/receipt-003');
    expect(first.status).toBe(200);
    const firstReceipt = await first.json();
    expect(firstReceipt).toMatchObject({
      receiptNumber: 'REC-003',
      childName: 'Carla Alves',
      professional: {
        name: 'Clínica AEE Desenvolvimento',
        registration: 'CREFITO-12345',
      },
    });

    const changed = await fetch(
      'http://localhost:8080/api/children/00000000-0000-0000-0000-000000000013',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Carla Atualizada',
          birthDate: '2017-01-31',
          guardian: { name: 'Responsável Atualizado', phone: '11977776666' },
        }),
      },
    );
    expect(changed.status).toBe(200);

    const second = await fetch(
      'http://localhost:8080/api/receipts/receipt-003',
    );
    await expect(second.json()).resolves.toMatchObject({
      receiptNumber: 'REC-003',
      childName: 'Carla Alves',
      guardianName: 'Paula Alves',
    });

    const firstPdf = await fetch(
      'http://localhost:8080/api/receipts/receipt-003/pdf',
    );
    const secondPdf = await fetch(
      'http://localhost:8080/api/receipts/receipt-003/pdf',
    );
    expect(firstPdf.status).toBe(200);
    expect(firstPdf.headers.get('content-type')).toContain('application/pdf');
    expect(await firstPdf.arrayBuffer()).toEqual(await secondPdf.arrayBuffer());
  });

  it('supports unavailable, delayed, and PDF failure scenarios', async () => {
    setReceiptMockDelay(10);
    const delayed = await fetch(
      'http://localhost:8080/api/receipts/receipt-003',
    );
    expect(delayed.status).toBe(200);

    const missing = await fetch(
      'http://localhost:8080/api/receipts/receipt-missing',
    );
    expect(missing.status).toBe(404);

    setReceiptPdfFailure(true);
    const failedPdf = await fetch(
      'http://localhost:8080/api/receipts/receipt-003/pdf',
    );
    expect(failedPdf.status).toBe(500);
    await expect(failedPdf.json()).resolves.toEqual(unexpectedServerError);
  });
});

describe('public history network mocks', () => {
  afterEach(() => {
    server.resetHandlers();
    resetMonthlyChargeMockState();
    resetChildrenMockState();
    resetPublicHistoryMockState();
  });

  it('returns only the token child history in the approved order', async () => {
    const overdue = await fetch('http://localhost:8080/api/public/0011-1');
    expect(overdue.status).toBe(200);
    await expect(overdue.json()).resolves.toMatchObject({
      childName: 'Ana Souza',
      guardianName: 'Mariana Souza',
      openCharges: [],
      overdueCharges: [
        { referenceMonth: '2026-08', totalAmount: { amount: '850.00' } },
      ],
      paidCharges: [],
    });

    const current = await fetch('http://localhost:8080/api/public/0012-2');
    expect(current.status).toBe(200);
    await expect(current.json()).resolves.toMatchObject({
      childName: 'Bruno Lima',
      openCharges: [
        { referenceMonth: '2026-08', totalAmount: { amount: '700.00' } },
      ],
      overdueCharges: [],
      paidCharges: [],
    });

    const paid = await fetch('http://localhost:8080/api/public/0013-3');
    expect(paid.status).toBe(200);
    const paidBody = await paid.json();
    expect(paidBody.paidCharges).toHaveLength(1);
    expect(paidBody.paidCharges[0]).toMatchObject({
      paidOn: '2026-08-02',
      receipt: { id: 'receipt-003', receiptNumber: 'REC-003' },
    });
    expect(JSON.stringify(paidBody)).not.toContain('11977776666');
    expect(JSON.stringify(paidBody)).not.toContain('CANCELED');
  });

  it('uses one generic response for invalid, revoked, replaced, and mismatched access', async () => {
    const invalid = await fetch(
      'http://localhost:8080/api/public/missing-token',
    );
    const invalidBody = await invalid.json();

    const revokedToken = await fetch('http://localhost:8080/api/public/0013-3');
    expect(revokedToken.status).toBe(200);
    await fetch(
      'http://localhost:8080/api/children/00000000-0000-0000-0000-000000000013/public-link/revoke',
      { method: 'POST' },
    );
    const revoked = await fetch('http://localhost:8080/api/public/0013-3');
    expect(revoked.status).toBe(invalid.status);
    await expect(revoked.json()).resolves.toEqual(invalidBody);

    await fetch(
      'http://localhost:8080/api/children/00000000-0000-0000-0000-000000000013/public-link/regenerate',
      { method: 'POST' },
    );
    const replaced = await fetch('http://localhost:8080/api/public/0013-3');
    await expect(replaced.json()).resolves.toEqual(invalidBody);

    const mismatched = await fetch(
      'http://localhost:8080/api/public/0011-1/receipts/receipt-003',
    );
    expect(mismatched.status).toBe(invalid.status);
    await expect(mismatched.json()).resolves.toEqual(invalidBody);
  });

  it('keeps owned receipt JSON and PDF stable and reports public failures', async () => {
    const receipt = await fetch(
      'http://localhost:8080/api/public/0013-3/receipts/receipt-003',
    );
    expect(receipt.status).toBe(200);
    await expect(receipt.json()).resolves.toMatchObject({
      receiptNumber: 'REC-003',
      childName: 'Carla Alves',
    });

    const firstPdf = await fetch(
      'http://localhost:8080/api/public/0013-3/receipts/receipt-003/pdf',
    );
    const secondPdf = await fetch(
      'http://localhost:8080/api/public/0013-3/receipts/receipt-003/pdf',
    );
    expect(firstPdf.status).toBe(200);
    expect(await firstPdf.arrayBuffer()).toEqual(await secondPdf.arrayBuffer());

    setPublicHistoryFailure(true);
    const failed = await fetch('http://localhost:8080/api/public/0013-3');
    expect(failed.status).toBe(500);
    await expect(failed.json()).resolves.toEqual(unexpectedServerError);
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

describe('service-plan network mocks', () => {
  afterEach(() => {
    server.resetHandlers();
    resetChildrenMockState();
    resetDashboardMockState();
    resetServicePlanMockState();
  });

  it('lists non-archived and archived plan history separately', async () => {
    const history = await fetch(
      'http://localhost:8080/api/children/00000000-0000-0000-0000-000000000012/service-plans?archived=false',
    );
    expect(history.status).toBe(200);
    await expect(history.json()).resolves.toMatchObject({
      totalItems: 1,
      items: [{ status: 'ENDED' }],
    });

    const archived = await fetch(
      'http://localhost:8080/api/children/00000000-0000-0000-0000-000000000013/service-plans?archived=true',
    );
    expect(archived.status).toBe(200);
    await expect(archived.json()).resolves.toMatchObject({
      totalItems: 1,
      items: [{ status: 'ARCHIVED' }],
    });
  });

  it('creates the first charge and rejects a second active plan', async () => {
    const input = {
      description: 'Apoio de leitura',
      startDate: '2026-01-31',
      endMonth: '2026-02',
      plannedSessions: 3,
      defaultMonthlyAmount: { amount: '500.00', currency: 'BRL' },
    };
    const created = await fetch(
      'http://localhost:8080/api/children/00000000-0000-0000-0000-000000000012/service-plans',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      },
    );
    expect(created.status).toBe(201);
    const plan = await created.json();
    expect(plan).toMatchObject({ endDate: '2026-02-28', dueDay: 31 });

    const charges = await fetch(
      'http://localhost:8080/api/monthly-charges?size=20',
    );
    await charges.json();
    const detail = await fetch(
      'http://localhost:8080/api/monthly-charges/00000000-0000-0000-0000-000000000103',
    );
    await expect(detail.json()).resolves.toMatchObject({
      servicePlanId: plan.id,
    });

    const conflict = await fetch(
      'http://localhost:8080/api/children/00000000-0000-0000-0000-000000000012/service-plans',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      },
    );
    expect(conflict.status).toBe(409);
  });

  it('updates future defaults, preserves charges, cancels recurrence, and archives history', async () => {
    const before = await fetch(
      'http://localhost:8080/api/monthly-charges?month=2026-08',
    );
    const beforeBody = await before.json();
    const update = await fetch(
      'http://localhost:8080/api/service-plans/00000000-0000-0000-0000-000000000021',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          description: 'Atendimento pedagógico atualizado',
          endMonth: '2026-11',
          plannedSessions: 5,
          defaultMonthlyAmount: { amount: '900.00', currency: 'BRL' },
        }),
      },
    );
    expect(update.status).toBe(200);
    const canceled = await fetch(
      'http://localhost:8080/api/service-plans/00000000-0000-0000-0000-000000000021/cancel',
      { method: 'POST' },
    );
    expect(canceled.status).toBe(200);
    const after = await fetch(
      'http://localhost:8080/api/monthly-charges?month=2026-08',
    );
    await expect(after.json()).resolves.toEqual(beforeBody);

    const archived = await fetch(
      'http://localhost:8080/api/service-plans/00000000-0000-0000-0000-000000000021/archive',
      { method: 'POST' },
    );
    expect(archived.status).toBe(200);
    await expect(archived.json()).resolves.toMatchObject({
      status: 'ARCHIVED',
    });
  });
});

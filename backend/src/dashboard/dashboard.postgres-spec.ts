import { type INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AuthModule } from '../auth/auth.module';
import { AdministratorEntity } from '../auth/infrastructure/administrator.entity';
import { AuthTokenService } from '../auth/infrastructure/auth-token.service';
import { RefreshSessionEntity } from '../auth/infrastructure/refresh-session.entity';
import { ChildrenModule } from '../children/children.module';
import { ChildEntity } from '../children/infrastructure/child.entity';
import { GuardianEntity } from '../children/infrastructure/guardian.entity';
import { PublicLinkEntity } from '../children/infrastructure/public-link.entity';
import { loadEnvironmentFiles } from '../config/environment-files';
import { resolveDatabaseUrl } from '../config/environment';
import { CreateAuth1786075200000 } from '../database/migrations/1786075200000-create-auth';
import { CreateChildren1786161600000 } from '../database/migrations/1786161600000-create-children';
import { AddPublicLinkTokenHash1786161601000 } from '../database/migrations/1786161601000-add-public-link-token-hash';
import { CreateServicePlans1786248000000 } from '../database/migrations/1786248000000-create-service-plans';
import { CreateMonthlyCharges1786248001000 } from '../database/migrations/1786248001000-create-monthly-charges';
import { ExtendMonthlyCharges1786334400000 } from '../database/migrations/1786334400000-extend-monthly-charges';
import { AddPublicHistoryLookups1786507200000 } from '../database/migrations/1786507200000-add-public-history-lookups';
import { CreatePaymentsReceipts1786420800000 } from '../database/migrations/1786420800000-create-payments-receipts';
import { DropReceiptArtifacts1786593600000 } from '../database/migrations/1786593600000-drop-receipt-artifacts';
import { SimplifyReceiptIssuer1786680000000 } from '../database/migrations/1786680000000-simplify-receipt-issuer';
import { ProblemExceptionFilter } from '../http/problem/problem-exception.filter';
import { AccessTokenGuard } from '../http/security/access-token.guard';
import { ContractSecurityService } from '../http/security/contract-security.service';
import { createValidationPipe } from '../http/validation/validation.pipe';
import { MonthlyChargeClock } from '../monthly-charges/application/monthly-charge-clock';
import { MonthlyChargeEntity } from '../monthly-charges/infrastructure/monthly-charge.entity';
import { MonthlyDecisionEntity } from '../monthly-charges/infrastructure/monthly-decision.entity';
import { MonthlyPauseEntity } from '../monthly-charges/infrastructure/monthly-pause.entity';
import { PaymentEntity } from '../payments/infrastructure/payment.entity';
import { ReceiptEntity } from '../receipts/infrastructure/receipt.entity';
import { ServicePlanEntity } from '../service-plans/infrastructure/service-plan.entity';
import { DashboardModule } from './dashboard.module';

jest.setTimeout(120_000);

const ACCESS_SECRET = 'dashboard-integration-secret-at-least-32-chars';
const TODAY = '2026-08-15';

describe('admin dashboard with PostgreSQL', () => {
  let app: INestApplication;
  let database: DataSource;
  let authorization: string;

  beforeAll(async () => {
    const databaseUrl = await prepareTestDatabase();
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JWT_ACCESS_SECRET: ACCESS_SECRET,
              AUTH_REFRESH_TTL_DAYS: 30,
              AUTH_COOKIE_SECURE: false,
              PUBLIC_APP_URL: 'https://public.example',
            }),
          ],
        }),
        TypeOrmModule.forRoot({
          type: 'postgres',
          url: databaseUrl,
          synchronize: false,
          entities: allEntities,
        }),
        AuthModule,
        ChildrenModule,
        DashboardModule,
      ],
      providers: [
        ContractSecurityService,
        { provide: APP_GUARD, useClass: AccessTokenGuard },
        { provide: APP_FILTER, useClass: ProblemExceptionFilter },
      ],
    })
      .overrideProvider(MonthlyChargeClock)
      .useValue({ today: () => TODAY })
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(createValidationPipe());
    await app.init();
    database = app.get(DataSource);
    authorization = `Bearer ${await app.get(AuthTokenService).issueAccessToken({
      id: '00000000-0000-4000-8000-000000000001',
      username: 'admin',
    })}`;
  });

  beforeEach(async () => {
    await database.query(
      'TRUNCATE TABLE "receipts", "payments", "monthly_pauses", "monthly_charges", "monthly_service_decisions", "service_plans", "public_links", "guardians", "children" CASCADE',
    );
  });

  afterAll(async () => app?.close());

  it('returns the golden multi-month metrics with exact reference and payment month semantics', async () => {
    const crossMonth = await createPlan('Cross month', {
      startDate: '2026-07-10',
    });
    const julyPaid = await createCharge(crossMonth, {
      referenceMonth: '2026-07',
      amount: '100.10',
      dueDate: '2026-08-10',
      status: 'PAID',
    });
    await createPayment(julyPaid.id, '2026-08-02', '100.10');

    const fixed = await createPlan('Fixed', {
      startDate: '2026-08-05',
      endDate: '2026-09-05',
    });
    await createCharge(fixed, {
      referenceMonth: '2026-08',
      amount: '200.20',
      dueDate: '2026-09-05',
    });

    const canceledDuring = await createPlan('Canceled during', {
      startDate: '2026-08-01',
      status: 'CANCELED',
      canceledAt: new Date('2026-08-20T15:00:00-03:00'),
    });
    await createCharge(canceledDuring, {
      referenceMonth: '2026-08',
      amount: '300.30',
      dueDate: '2026-09-01',
      status: 'CANCELED',
    });

    await createPlan('Canceled before', {
      startDate: '2026-07-01',
      status: 'ARCHIVED',
      canceledAt: new Date('2026-07-31T23:00:00-03:00'),
      archivedAt: new Date('2026-08-01T10:00:00-03:00'),
    });

    const overdue = await createPlan('Overdue', {
      startDate: '2026-08-02',
    });
    await createCharge(overdue, {
      referenceMonth: '2026-08',
      amount: '0.10',
      dueDate: '2026-08-14',
    });
    await createPlan('Still pending', { startDate: '2026-08-03' });

    const ended = await createPlan('Ended', {
      startDate: '2026-08-04',
      endDate: '2026-08-04',
      status: 'ENDED',
      endedAt: new Date('2026-09-01T09:00:00-03:00'),
    });
    const endedCharge = await createCharge(ended, {
      referenceMonth: '2026-08',
      amount: '0.20',
      dueDate: '2026-09-04',
      status: 'PAID',
    });
    await createPayment(endedCharge.id, '2026-09-01', '0.20');

    await dashboard('2026-08')
      .expect(200)
      .expect(({ body }) =>
        expect(body).toEqual({
          month: '2026-08',
          activeServicePlans: 6,
          activeServicePlansTrend: [
            { month: '2025-09', count: 0 },
            { month: '2025-10', count: 0 },
            { month: '2025-11', count: 0 },
            { month: '2025-12', count: 0 },
            { month: '2026-01', count: 0 },
            { month: '2026-02', count: 0 },
            { month: '2026-03', count: 0 },
            { month: '2026-04', count: 0 },
            { month: '2026-05', count: 0 },
            { month: '2026-06', count: 0 },
            { month: '2026-07', count: 2 },
            { month: '2026-08', count: 6 },
          ],
          expectedRevenue: { amount: '200.50', currency: 'BRL' },
          receivedRevenue: { amount: '100.10', currency: 'BRL' },
          openCharges: 2,
          overdueCharges: 1,
          paidChargesForMonth: 1,
          pendingMonthlyConfirmations: 2,
        }),
      );

    await dashboard('2030-01')
      .expect(200)
      .expect(({ body }) =>
        expect(body).toEqual({
          month: '2030-01',
          activeServicePlans: 3,
          activeServicePlansTrend: [
            { month: '2029-02', count: 3 },
            { month: '2029-03', count: 3 },
            { month: '2029-04', count: 3 },
            { month: '2029-05', count: 3 },
            { month: '2029-06', count: 3 },
            { month: '2029-07', count: 3 },
            { month: '2029-08', count: 3 },
            { month: '2029-09', count: 3 },
            { month: '2029-10', count: 3 },
            { month: '2029-11', count: 3 },
            { month: '2029-12', count: 3 },
            { month: '2030-01', count: 3 },
          ],
          expectedRevenue: { amount: '0.00', currency: 'BRL' },
          receivedRevenue: { amount: '0.00', currency: 'BRL' },
          openCharges: 0,
          overdueCharges: 0,
          paidChargesForMonth: 0,
          pendingMonthlyConfirmations: 3,
        }),
      );
  });

  it('requires authentication, rejects invalid months, and derives overdue from the injected Sao Paulo date', async () => {
    const plan = await createPlan('Boundary', { startDate: '2026-08-01' });
    await createCharge(plan, {
      referenceMonth: '2026-08',
      amount: '10.00',
      dueDate: TODAY,
    });
    await request(app.getHttpServer())
      .get('/api/dashboard?month=2026-08')
      .expect(401);
    await dashboard('2026-13')
      .expect(422)
      .expect(({ body }) => expect(body.code).toBe('VALIDATION_ERROR'));
    await dashboard('2026-08')
      .expect(200)
      .expect(({ body }) => expect(body.overdueCharges).toBe(0));
  });

  it('keeps dashboard action queries bounded and deterministically sorted in PostgreSQL', async () => {
    for (let day = 1; day <= 6; day += 1) {
      const overdue = await createPlan(`Overdue ${day}`, {
        startDate: '2026-08-01',
      });
      await createCharge(overdue, {
        referenceMonth: '2026-08',
        amount: `${day}.00`,
        dueDate: `2026-08-${String(day).padStart(2, '0')}`,
      });
      const upcoming = await createPlan(`Upcoming ${day}`, {
        startDate: '2026-08-01',
        endDate: '2026-08-31',
      });
      await createCharge(upcoming, {
        referenceMonth: '2026-08',
        amount: `${day}.10`,
        dueDate: `2026-08-${String(day + 19).padStart(2, '0')}`,
      });
      const recent = await createPlan(`Recent ${day}`, {
        startDate: '2026-07-01',
        endDate: '2026-07-31',
        status: 'ENDED',
        endedAt: new Date('2026-08-01T09:00:00-03:00'),
      });
      const paid = await createCharge(recent, {
        referenceMonth: '2026-07',
        amount: `${day}.20`,
        dueDate: '2026-08-10',
        status: 'PAID',
      });
      await createPayment(
        paid.id,
        `2026-08-${String(day).padStart(2, '0')}`,
        `${day}.20`,
      );
    }

    const overdue = await chargeList(
      'month=2026-08&status=OPEN&overdue=true&sort=dueDate,asc&size=5',
    ).expect(200);
    expect(overdue.body.items).toHaveLength(5);
    expect(overdue.body.totalItems).toBe(6);
    expect(
      overdue.body.items.map((item: { dueDate: string }) => item.dueDate),
    ).toEqual([
      '2026-08-01',
      '2026-08-02',
      '2026-08-03',
      '2026-08-04',
      '2026-08-05',
    ]);

    const upcoming = await chargeList(
      'month=2026-08&status=OPEN&overdue=false&sort=dueDate,asc&size=5',
    ).expect(200);
    expect(upcoming.body.items).toHaveLength(5);
    expect(upcoming.body.totalItems).toBe(6);
    expect(upcoming.body.items[0].dueDate).toBe('2026-08-20');
    expect(upcoming.body.items[4].dueDate).toBe('2026-08-24');

    const recent = await chargeList(
      'status=PAID&paidMonth=2026-08&sort=paidOn,desc&size=5',
    ).expect(200);
    expect(recent.body.items).toHaveLength(5);
    expect(recent.body.totalItems).toBe(6);
    expect(
      recent.body.items.map((item: { paidOn: string }) => item.paidOn),
    ).toEqual([
      '2026-08-06',
      '2026-08-05',
      '2026-08-04',
      '2026-08-03',
      '2026-08-02',
    ]);
  });

  it('uses the existing month/status/due-date and paid-date indexes for bounded reads', async () => {
    await database.query('SET enable_seqscan = off');
    try {
      const chargePlan = (await database.query(
        `EXPLAIN (COSTS OFF)
         SELECT * FROM "monthly_charges"
         WHERE "reference_month" = '2026-08' AND "status" = 'OPEN'
         ORDER BY "due_date", "id" LIMIT 5`,
      )) as { 'QUERY PLAN': string }[];
      const paymentPlan = (await database.query(
        `EXPLAIN (COSTS OFF)
         SELECT sum("amount") FROM "payments"
         WHERE "paid_on" >= '2026-08-01' AND "paid_on" < '2026-09-01'`,
      )) as { 'QUERY PLAN': string }[];
      expect(chargePlan.map((row) => row['QUERY PLAN']).join('\n')).toContain(
        'IDX_monthly_charges_reference_status_due',
      );
      expect(paymentPlan.map((row) => row['QUERY PLAN']).join('\n')).toContain(
        'IDX_payments_paid_on',
      );
    } finally {
      await database.query('RESET enable_seqscan');
    }
  });

  async function createPlan(
    name: string,
    input: {
      startDate: string;
      endDate?: string | null;
      status?: 'ACTIVE' | 'ENDED' | 'CANCELED' | 'ARCHIVED';
      canceledAt?: Date | null;
      endedAt?: Date | null;
      archivedAt?: Date | null;
    },
  ): Promise<ServicePlanEntity> {
    const child = await database.getRepository(ChildEntity).save({
      name,
      birthDate: '2018-01-01',
      archived: false,
    });
    return database.getRepository(ServicePlanEntity).save({
      childId: child.id,
      description: 'AEE',
      startDate: input.startDate,
      endDate: input.endDate ?? null,
      dueDay: Number(input.startDate.slice(8, 10)),
      plannedSessions: 4,
      defaultMonthlyAmount: '850.00',
      status: input.status ?? 'ACTIVE',
      canceledAt: input.canceledAt ?? null,
      endedAt: input.endedAt ?? null,
      archivedAt: input.archivedAt ?? null,
    });
  }

  async function createCharge(
    plan: ServicePlanEntity,
    input: {
      referenceMonth: string;
      amount: string;
      dueDate: string;
      status?: 'OPEN' | 'PAID' | 'CANCELED';
    },
  ): Promise<MonthlyChargeEntity> {
    const decision = await database.getRepository(MonthlyDecisionEntity).save({
      servicePlanId: plan.id,
      referenceMonth: input.referenceMonth,
    });
    return database.getRepository(MonthlyChargeEntity).save({
      decisionId: decision.id,
      servicePlanId: plan.id,
      childId: plan.childId,
      referenceMonth: input.referenceMonth,
      serviceDescription: plan.description,
      plannedSessions: 4,
      effectiveSessions: 4,
      totalAmount: input.amount,
      dueDate: input.dueDate,
      status: input.status ?? 'OPEN',
    });
  }

  function createPayment(
    monthlyChargeId: string,
    paidOn: string,
    amount: string,
  ): Promise<PaymentEntity> {
    return database.getRepository(PaymentEntity).save({
      monthlyChargeId,
      paidOn,
      amount,
    });
  }

  function dashboard(month: string) {
    return request(app.getHttpServer())
      .get(`/api/dashboard?month=${month}`)
      .set('Authorization', authorization);
  }

  function chargeList(query: string) {
    return request(app.getHttpServer())
      .get(`/api/monthly-charges?${query}`)
      .set('Authorization', authorization);
  }
});

const allEntities = [
  AdministratorEntity,
  RefreshSessionEntity,
  ChildEntity,
  GuardianEntity,
  PublicLinkEntity,
  ServicePlanEntity,
  MonthlyDecisionEntity,
  MonthlyChargeEntity,
  MonthlyPauseEntity,
  PaymentEntity,
  ReceiptEntity,
];

const allMigrations = [
  CreateAuth1786075200000,
  CreateChildren1786161600000,
  AddPublicLinkTokenHash1786161601000,
  CreateServicePlans1786248000000,
  CreateMonthlyCharges1786248001000,
  ExtendMonthlyCharges1786334400000,
  AddPublicHistoryLookups1786507200000,
  CreatePaymentsReceipts1786420800000,
  DropReceiptArtifacts1786593600000,
  SimplifyReceiptIssuer1786680000000,
];

async function prepareTestDatabase(): Promise<string> {
  const sourceUrl =
    process.env.TEST_DATABASE_URL ??
    resolveDatabaseUrl(loadEnvironmentFiles({}));
  const target = new URL(sourceUrl);
  if (!process.env.TEST_DATABASE_URL) {
    target.pathname = `/${target.pathname.slice(1)}_dashboard_0007_test`;
  }
  const databaseName = target.pathname.slice(1);
  if (!/^[A-Za-z0-9_]+$/.test(databaseName)) {
    throw new Error('Test database name contains unsupported characters.');
  }
  const administrative = new URL(sourceUrl);
  administrative.pathname = '/postgres';
  const admin = new DataSource({
    type: 'postgres',
    url: administrative.toString(),
  });
  await admin.initialize();
  try {
    const existing = (await admin.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [databaseName],
    )) as unknown[];
    if (existing.length === 0)
      await admin.query(`CREATE DATABASE "${databaseName}"`);
  } finally {
    await admin.destroy();
  }
  const migration = new DataSource({
    type: 'postgres',
    url: target.toString(),
    synchronize: false,
    entities: allEntities,
    migrations: allMigrations,
  });
  await migration.initialize();
  try {
    await migration.runMigrations();
  } finally {
    await migration.destroy();
  }
  return target.toString();
}

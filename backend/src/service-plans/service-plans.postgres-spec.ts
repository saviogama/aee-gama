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
import { CreatePaymentsReceipts1786420800000 } from '../database/migrations/1786420800000-create-payments-receipts';
import { AddPublicHistoryLookups1786507200000 } from '../database/migrations/1786507200000-add-public-history-lookups';
import { DropReceiptArtifacts1786593600000 } from '../database/migrations/1786593600000-drop-receipt-artifacts';
import { SimplifyReceiptIssuer1786680000000 } from '../database/migrations/1786680000000-simplify-receipt-issuer';
import { CalendarMonthServicePlans1788249600000 } from '../database/migrations/1788249600000-calendar-month-service-plans';
import { ProblemExceptionFilter } from '../http/problem/problem-exception.filter';
import { AccessTokenGuard } from '../http/security/access-token.guard';
import { ContractSecurityService } from '../http/security/contract-security.service';
import { createValidationPipe } from '../http/validation/validation.pipe';
import { MonthlyChargeClock } from '../monthly-charges/application/monthly-charge-clock';
import { MonthlyChargeEntity } from '../monthly-charges/infrastructure/monthly-charge.entity';
import { PaymentEntity } from '../payments/infrastructure/payment.entity';
import { ReceiptEntity } from '../receipts/infrastructure/receipt.entity';
import { ServicePlanClosingService } from './application/service-plan-closing.service';
import { ServicePlanEntity } from './infrastructure/service-plan.entity';
import { ServicePlanSessionEntity } from './infrastructure/service-plan-session.entity';
import { ServicePlansModule } from './service-plans.module';

jest.setTimeout(120_000);

describe('calendar-month service plans with PostgreSQL', () => {
  let app: INestApplication;
  let database: DataSource;
  let authorization: string;
  let today = '2026-09-15';

  beforeAll(async () => {
    const databaseUrl = await prepareTestDatabase();
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JWT_ACCESS_SECRET: 'service-plan-test-secret-at-least-32-chars',
              CRON_SECRET: 'service-plan-cron-secret-at-least-32-chars',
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
        ServicePlansModule,
      ],
      providers: [
        ContractSecurityService,
        { provide: APP_GUARD, useClass: AccessTokenGuard },
        { provide: APP_FILTER, useClass: ProblemExceptionFilter },
      ],
    })
      .overrideProvider(MonthlyChargeClock)
      .useValue({ today: () => today })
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
    today = '2026-09-15';
    await database.query(
      'TRUNCATE TABLE "receipts", "payments", "monthly_charges", "service_plan_sessions", "service_plans", "public_links", "guardians", "children" CASCADE',
    );
  });

  afterAll(async () => app?.close());

  it('creates a current-month plan with zero defaults and the correct month end', async () => {
    const childId = await createChild('Calendar');
    const response = await createPlan(childId, '2026-09-20').expect(201);
    expect(response.body).toMatchObject({
      startDate: '2026-09-20',
      endDate: '2026-09-30',
      totalAmount: { amount: '0.00', currency: 'BRL' },
      sessionDates: [],
      effectiveSessions: 0,
      status: 'ACTIVE',
    });
    expect(await database.getRepository(MonthlyChargeEntity).count()).toBe(0);
  });

  it('rejects another month, the final start day, and all creation on month end', async () => {
    const childId = await createChild('Bounds');
    await createPlan(childId, '2026-08-15').expect(422);
    await createPlan(childId, '2026-09-30').expect(422);
    today = '2026-09-30';
    await createPlan(childId, '2026-09-01').expect(422);
  });

  it('atomically replaces unique sessions, description, and total amount', async () => {
    const childId = await createChild('Sessions');
    const created = await createPlan(childId, '2026-09-10').expect(201);
    const updated = await request(app.getHttpServer())
      .put(`/api/service-plans/${created.body.id}`)
      .set('Authorization', authorization)
      .send({
        description: 'AEE atualizado',
        totalAmount: { amount: '900.00', currency: 'BRL' },
        sessionDates: ['2026-09-10', '2026-09-30'],
      })
      .expect(200);
    expect(updated.body).toMatchObject({
      description: 'AEE atualizado',
      totalAmount: { amount: '900.00', currency: 'BRL' },
      sessionDates: ['2026-09-10', '2026-09-30'],
      effectiveSessions: 2,
    });
    await request(app.getHttpServer())
      .put(`/api/service-plans/${created.body.id}`)
      .set('Authorization', authorization)
      .send({
        description: 'Invalid',
        totalAmount: { amount: '900.00', currency: 'BRL' },
        sessionDates: ['2026-09-09'],
      })
      .expect(422);
  });

  it('closes once with an immutable charge due on day 3', async () => {
    const childId = await createChild('Charge');
    const created = await createPlan(childId, '2026-09-01').expect(201);
    await request(app.getHttpServer())
      .put(`/api/service-plans/${created.body.id}`)
      .set('Authorization', authorization)
      .send({
        description: 'AEE final',
        totalAmount: { amount: '850.00', currency: 'BRL' },
        sessionDates: ['2026-09-01', '2026-09-20'],
      })
      .expect(200);
    today = '2026-10-01';
    await expect(app.get(ServicePlanClosingService).run()).resolves.toEqual({
      chargesCreated: 1,
      plansEnded: 1,
      plansEndedWithoutCharge: 0,
    });
    await expect(app.get(ServicePlanClosingService).run()).resolves.toEqual({
      chargesCreated: 0,
      plansEnded: 0,
      plansEndedWithoutCharge: 0,
    });
    const charge = await database
      .getRepository(MonthlyChargeEntity)
      .findOneByOrFail({ servicePlanId: created.body.id as string });
    expect(charge).toMatchObject({
      referenceMonth: '2026-09',
      effectiveSessions: 2,
      totalAmount: '850.00',
      dueDate: '2026-10-03',
      status: 'OPEN',
    });
  });

  it('ends zero plans without charge and cancellation never charges', async () => {
    const zeroChild = await createChild('Zero');
    await createPlan(zeroChild, '2026-09-01').expect(201);
    const canceledChild = await createChild('Canceled');
    const canceled = await createPlan(canceledChild, '2026-09-01').expect(201);
    await request(app.getHttpServer())
      .post(`/api/service-plans/${canceled.body.id}/cancel`)
      .set('Authorization', authorization)
      .expect(200);
    today = '2026-10-01';
    await expect(app.get(ServicePlanClosingService).run()).resolves.toEqual({
      chargesCreated: 0,
      plansEnded: 1,
      plansEndedWithoutCharge: 1,
    });
    expect(await database.getRepository(MonthlyChargeEntity).count()).toBe(0);
  });

  async function createChild(name: string): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/api/children')
      .set('Authorization', authorization)
      .send({
        name,
        birthDate: '2018-01-01',
        guardian: { name: `Guardian ${name}`, phone: '11999999999' },
      })
      .expect(201);
    return response.body.id as string;
  }

  function createPlan(childId: string, startDate: string) {
    return request(app.getHttpServer())
      .post(`/api/children/${childId}/service-plans`)
      .set('Authorization', authorization)
      .send({ description: 'AEE', startDate });
  }
});

const allEntities = [
  AdministratorEntity,
  RefreshSessionEntity,
  ChildEntity,
  GuardianEntity,
  PublicLinkEntity,
  ServicePlanEntity,
  ServicePlanSessionEntity,
  MonthlyChargeEntity,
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
  CalendarMonthServicePlans1788249600000,
];

async function prepareTestDatabase(): Promise<string> {
  const sourceUrl =
    process.env.TEST_DATABASE_URL ??
    resolveDatabaseUrl(loadEnvironmentFiles({}));
  const target = new URL(sourceUrl);
  if (!process.env.TEST_DATABASE_URL) {
    target.pathname = `/${target.pathname.slice(1)}_service_plans_calendar_test`;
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

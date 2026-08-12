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
import { ServicePlanEntity } from '../service-plans/infrastructure/service-plan.entity';
import { MonthlyChargeClock } from './application/monthly-charge-clock';
import { MonthlyChargeEntity } from './infrastructure/monthly-charge.entity';
import { MonthlyDecisionEntity } from './infrastructure/monthly-decision.entity';
import { MonthlyPauseEntity } from './infrastructure/monthly-pause.entity';
import { PaymentEntity } from '../payments/infrastructure/payment.entity';
import { ReceiptEntity } from '../receipts/infrastructure/receipt.entity';

jest.setTimeout(120_000);

const ACCESS_SECRET = 'monthly-charge-integration-secret-32-chars';
const TODAY = '2026-08-15';

describe('monthly-charge management with PostgreSQL', () => {
  let app: INestApplication;
  let database: DataSource;
  let authorization: string;

  beforeAll(async () => {
    const databaseUrl = await prepareTestDatabase();
    const moduleBuilder = Test.createTestingModule({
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
      ],
      providers: [
        ContractSecurityService,
        { provide: APP_GUARD, useClass: AccessTokenGuard },
        { provide: APP_FILTER, useClass: ProblemExceptionFilter },
      ],
    })
      .overrideProvider(MonthlyChargeClock)
      .useValue({ today: () => TODAY });
    const moduleRef = await moduleBuilder.compile();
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
      'TRUNCATE TABLE "monthly_pauses", "monthly_charges", "monthly_service_decisions", "service_plans", "public_links", "guardians", "children" CASCADE',
    );
  });

  afterAll(async () => {
    await app?.close();
  });

  it('derives pending months and suggestions from the latest serviced history with fallback defaults', async () => {
    const childId = await createChild('Ana');
    const plan = await createPlan(childId, '2026-01-31');

    await request(app.getHttpServer())
      .put(`/api/service-plans/${plan.id}`)
      .set('Authorization', authorization)
      .send({
        description: 'AEE updated',
        endMonth: null,
        plannedSessions: 6,
        defaultMonthlyAmount: { amount: '900.00', currency: 'BRL' },
      })
      .expect(200);

    await pending('2026-02').expect(({ body }) =>
      expect(body).toEqual([
        expect.objectContaining({
          servicePlanId: plan.id,
          suggestedSessions: 4,
          suggestedAmount: { amount: '850.00', currency: 'BRL' },
          previousServicedMonth: '2026-01',
        }),
      ]),
    );

    const confirmed = await confirm(plan.id, '2026-02', 3, '700.10').expect(
      201,
    );
    expect(confirmed.body).toMatchObject({
      serviceDescription: 'AEE updated',
      plannedSessions: 6,
      effectiveSessions: 3,
      totalAmount: { amount: '700.10', currency: 'BRL' },
      dueDate: '2026-03-31',
      payment: null,
      receipt: null,
    });
    await pending('2026-03').expect(({ body }) =>
      expect(body[0]).toMatchObject({
        suggestedSessions: 3,
        suggestedAmount: { amount: '700.10', currency: 'BRL' },
        previousServicedMonth: '2026-02',
      }),
    );
    await pause(plan.id, '2026-03', '  Férias  ')
      .expect(201)
      .expect(({ body }) => expect(body.reason).toBe('Férias'));
    await pending('2026-03').expect(200, []);
    expect(
      await database.getRepository(MonthlyChargeEntity).countBy({
        servicePlanId: plan.id,
      }),
    ).toBe(2);
  });

  it('keeps eligible pending months resolvable after cancellation and excludes later months', async () => {
    const childId = await createChild('Long pending');
    const plan = await createPlan(childId, '2026-01-15');
    await request(app.getHttpServer())
      .post(`/api/service-plans/${plan.id}/cancel`)
      .set('Authorization', authorization)
      .expect(200);
    await pending('2026-02').expect(({ body }) => expect(body).toHaveLength(1));
    await confirm(plan.id, '2026-02', 2, '500.00').expect(201);
    await pending('2026-09').expect(200, []);
    await confirm(plan.id, '2026-09', 2, '500.00')
      .expect(422)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          code: 'VALIDATION_ERROR',
          fieldErrors: [{ field: 'referenceMonth' }],
        }),
      );
  });

  it('allows exactly one concurrent confirmation or pause for a plan month', async () => {
    const childId = await createChild('Race');
    const plan = await createPlan(childId, '2026-01-10');
    const [confirmation, monthlyPause] = await Promise.all([
      confirm(plan.id, '2026-02', 4, '850.00'),
      pause(plan.id, '2026-02', null),
    ]);
    expect([confirmation.status, monthlyPause.status].sort()).toEqual([
      201, 409,
    ]);
    expect(
      await database.getRepository(MonthlyDecisionEntity).countBy({
        servicePlanId: plan.id,
        referenceMonth: '2026-02',
      }),
    ).toBe(1);
    const charges = await database.getRepository(MonthlyChargeEntity).countBy({
      servicePlanId: plan.id,
      referenceMonth: '2026-02',
    });
    const pauses = await database.getRepository(MonthlyPauseEntity).countBy({
      servicePlanId: plan.id,
      referenceMonth: '2026-02',
    });
    expect(charges + pauses).toBe(1);
  });

  it('filters, sorts, paginates, and derives overdue in PostgreSQL with exact decimals', async () => {
    const firstChild = await createChild('First');
    const secondChild = await createChild('Second');
    const first = await createPlan(firstChild, '2026-06-10', '10.10');
    const second = await createPlan(secondChild, '2026-07-31', '20.20');
    await confirm(first.id, '2026-07', 2, '30.30').expect(201);
    const secondCharge = await database
      .getRepository(MonthlyChargeEntity)
      .findOneByOrFail({ servicePlanId: second.id, referenceMonth: '2026-07' });
    await request(app.getHttpServer())
      .post(`/api/monthly-charges/${secondCharge.id}/cancel`)
      .set('Authorization', authorization)
      .expect(200);

    await request(app.getHttpServer())
      .get(
        '/api/monthly-charges?month=2026-07&status=OPEN&overdue=true&sort=dueDate,desc&page=0&size=1',
      )
      .set('Authorization', authorization)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          page: 0,
          size: 1,
          totalItems: 1,
          totalPages: 1,
        });
        expect(body.items[0]).toMatchObject({
          childId: firstChild,
          totalAmount: { amount: '30.30', currency: 'BRL' },
          overdue: true,
        });
      });
    await request(app.getHttpServer())
      .get('/api/monthly-charges?status=CANCELED&overdue=false&sort=paidOn,asc')
      .set('Authorization', authorization)
      .expect(200)
      .expect(({ body }) => expect(body.items).toHaveLength(1));
    await request(app.getHttpServer())
      .get('/api/monthly-charges?paidMonth=2026-08')
      .set('Authorization', authorization)
      .expect(200)
      .expect(({ body }) => expect(body.items).toEqual([]));
  });

  it('edits overdue open charges, makes cancellation irreversible, and blocks child deletion', async () => {
    const childId = await createChild('Lifecycle');
    const plan = await createPlan(childId, '2026-01-31');
    const charge = await database
      .getRepository(MonthlyChargeEntity)
      .findOneByOrFail({ servicePlanId: plan.id });

    await request(app.getHttpServer())
      .patch(`/api/monthly-charges/${charge.id}`)
      .set('Authorization', authorization)
      .send({
        effectiveSessions: 7,
        totalAmount: { amount: '999.99', currency: 'BRL' },
      })
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          effectiveSessions: 7,
          plannedSessions: 4,
          overdue: true,
          totalAmount: { amount: '999.99', currency: 'BRL' },
        }),
      );
    await request(app.getHttpServer())
      .patch(`/api/monthly-charges/${charge.id}`)
      .set('Authorization', authorization)
      .send({})
      .expect(422);
    await request(app.getHttpServer())
      .post(`/api/monthly-charges/${charge.id}/cancel`)
      .set('Authorization', authorization)
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({ status: 'CANCELED', overdue: false }),
      );
    await request(app.getHttpServer())
      .patch(`/api/monthly-charges/${charge.id}`)
      .set('Authorization', authorization)
      .send({ effectiveSessions: 2 })
      .expect(409)
      .expect(({ body }) => expect(body.code).toBe('STATE_CONFLICT'));
    await request(app.getHttpServer())
      .post(`/api/monthly-charges/${charge.id}/cancel`)
      .set('Authorization', authorization)
      .expect(409);
    await request(app.getHttpServer())
      .delete(`/api/children/${childId}`)
      .set('Authorization', authorization)
      .expect(409)
      .expect(({ body }) =>
        expect(body.code).toBe('FINANCIAL_HISTORY_CONFLICT'),
      );
  });

  it('guards operations and validates identifiers, months, amounts, sessions, and pause length', async () => {
    await request(app.getHttpServer())
      .get('/api/monthly-confirmations?month=2026-08')
      .expect(401);
    await request(app.getHttpServer())
      .get('/api/monthly-confirmations?month=2026-13')
      .set('Authorization', authorization)
      .expect(422);
    const childId = await createChild('Validation');
    const plan = await createPlan(childId, '2026-01-01');
    await confirm(plan.id, '2026-02', 0, '0.00').expect(422);
    await pause(plan.id, '2026-02', 'x'.repeat(501)).expect(422);
    await request(app.getHttpServer())
      .get('/api/monthly-charges/not-a-uuid')
      .set('Authorization', authorization)
      .expect(404);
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

  async function createPlan(
    childId: string,
    startDate: string,
    amount = '850.00',
  ): Promise<{ id: string }> {
    const response = await request(app.getHttpServer())
      .post(`/api/children/${childId}/service-plans`)
      .set('Authorization', authorization)
      .send({
        description: 'AEE',
        startDate,
        endMonth: null,
        plannedSessions: 4,
        defaultMonthlyAmount: { amount, currency: 'BRL' },
      })
      .expect(201);
    return response.body as { id: string };
  }

  function pending(month: string) {
    return request(app.getHttpServer())
      .get(`/api/monthly-confirmations?month=${month}`)
      .set('Authorization', authorization);
  }

  function confirm(
    servicePlanId: string,
    referenceMonth: string,
    effectiveSessions: number,
    amount: string,
  ) {
    return request(app.getHttpServer())
      .post(`/api/service-plans/${servicePlanId}/monthly-confirmations`)
      .set('Authorization', authorization)
      .send({
        referenceMonth,
        effectiveSessions,
        totalAmount: { amount, currency: 'BRL' },
      });
  }

  function pause(
    servicePlanId: string,
    referenceMonth: string,
    reason: string | null,
  ) {
    return request(app.getHttpServer())
      .post(`/api/service-plans/${servicePlanId}/monthly-pauses`)
      .set('Authorization', authorization)
      .send({ referenceMonth, reason });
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
    target.pathname = `/${target.pathname.slice(1)}_monthly_charges_0004_test`;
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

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
import { PaymentEntity } from '../payments/infrastructure/payment.entity';
import { ReceiptEntity } from '../receipts/infrastructure/receipt.entity';
import { ServicePlanEntity } from '../service-plans/infrastructure/service-plan.entity';
import { ServicePlanSessionEntity } from '../service-plans/infrastructure/service-plan-session.entity';
import { MonthlyChargeClock } from './application/monthly-charge-clock';
import { MonthlyChargeEntity } from './infrastructure/monthly-charge.entity';
import { MonthlyChargesModule } from './monthly-charges.module';

jest.setTimeout(120_000);

describe('immutable monthly charges with PostgreSQL', () => {
  let app: INestApplication;
  let database: DataSource;
  let authorization: string;
  let today = '2026-10-03';

  beforeAll(async () => {
    const databaseUrl = await prepareTestDatabase();
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JWT_ACCESS_SECRET: 'monthly-charge-secret-at-least-32-chars',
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
        MonthlyChargesModule,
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
    today = '2026-10-03';
    await database.query(
      'TRUNCATE TABLE "receipts", "payments", "monthly_charges", "service_plan_sessions", "service_plans", "public_links", "guardians", "children" CASCADE',
    );
  });

  afterAll(async () => app?.close());

  it('is open through due day 3 and becomes overdue on day 4', async () => {
    const charge = await seedCharge('Boundary');
    const dayThree = await getCharge(charge.id).expect(200);
    expect(dayThree.body).toMatchObject({
      dueDate: '2026-10-03',
      overdue: false,
      effectiveSessions: 2,
      totalAmount: { amount: '850.00', currency: 'BRL' },
    });
    expect(dayThree.body).not.toHaveProperty('plannedSessions');
    today = '2026-10-04';
    const dayFour = await getCharge(charge.id).expect(200);
    expect(dayFour.body.overdue).toBe(true);
  });

  it('has no edit route and keeps cancellation irreversible', async () => {
    const charge = await seedCharge('Cancel');
    await request(app.getHttpServer())
      .patch(`/api/monthly-charges/${charge.id}`)
      .set('Authorization', authorization)
      .send({ totalAmount: { amount: '1.00', currency: 'BRL' } })
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/monthly-charges/${charge.id}/cancel`)
      .set('Authorization', authorization)
      .expect(200)
      .expect(({ body }) => expect(body.status).toBe('CANCELED'));
    await request(app.getHttpServer())
      .post(`/api/monthly-charges/${charge.id}/cancel`)
      .set('Authorization', authorization)
      .expect(409);
  });

  it('has no confirmation or pause endpoints', async () => {
    await request(app.getHttpServer())
      .get('/api/monthly-confirmations?month=2026-09')
      .set('Authorization', authorization)
      .expect(404);
    await request(app.getHttpServer())
      .post(
        '/api/service-plans/00000000-0000-4000-8000-000000000010/monthly-pauses',
      )
      .set('Authorization', authorization)
      .send({ referenceMonth: '2026-09' })
      .expect(404);
  });

  async function seedCharge(name: string): Promise<MonthlyChargeEntity> {
    const child = await database.getRepository(ChildEntity).save({
      name,
      birthDate: '2018-01-01',
      archived: false,
    });
    await database.getRepository(GuardianEntity).save({
      childId: child.id,
      name: `Guardian ${name}`,
      phone: '11999999999',
    });
    const plan = await database.getRepository(ServicePlanEntity).save({
      childId: child.id,
      description: 'AEE',
      startDate: '2026-09-01',
      endDate: '2026-09-30',
      totalAmount: '850.00',
      status: 'ENDED',
      endedAt: new Date(),
    });
    return database.getRepository(MonthlyChargeEntity).save({
      servicePlanId: plan.id,
      childId: child.id,
      referenceMonth: '2026-09',
      serviceDescription: 'AEE',
      effectiveSessions: 2,
      totalAmount: '850.00',
      dueDate: '2026-10-03',
      status: 'OPEN',
    });
  }

  function getCharge(id: string) {
    return request(app.getHttpServer())
      .get(`/api/monthly-charges/${id}`)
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
    target.pathname = `/${target.pathname.slice(1)}_monthly_charges_calendar_test`;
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

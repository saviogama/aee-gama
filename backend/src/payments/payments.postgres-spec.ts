import { type INestApplication } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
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
import { CreateMonthlyCharges1786248001000 } from '../database/migrations/1786248001000-create-monthly-charges';
import { CreateServicePlans1786248000000 } from '../database/migrations/1786248000000-create-service-plans';
import { ExtendMonthlyCharges1786334400000 } from '../database/migrations/1786334400000-extend-monthly-charges';
import { AddPublicHistoryLookups1786507200000 } from '../database/migrations/1786507200000-add-public-history-lookups';
import { DropReceiptArtifacts1786593600000 } from '../database/migrations/1786593600000-drop-receipt-artifacts';
import { SimplifyReceiptIssuer1786680000000 } from '../database/migrations/1786680000000-simplify-receipt-issuer';
import { CalendarMonthServicePlans1788249600000 } from '../database/migrations/1788249600000-calendar-month-service-plans';
import { CreatePaymentsReceipts1786420800000 } from '../database/migrations/1786420800000-create-payments-receipts';
import { ProblemExceptionFilter } from '../http/problem/problem-exception.filter';
import { AccessTokenGuard } from '../http/security/access-token.guard';
import { ContractSecurityService } from '../http/security/contract-security.service';
import { createValidationPipe } from '../http/validation/validation.pipe';
import { MonthlyChargeClock } from '../monthly-charges/application/monthly-charge-clock';
import { MonthlyChargeEntity } from '../monthly-charges/infrastructure/monthly-charge.entity';
import { ReceiptEntity } from '../receipts/infrastructure/receipt.entity';
import { ServicePlanEntity } from '../service-plans/infrastructure/service-plan.entity';
import { PaymentEntity } from './infrastructure/payment.entity';
import { PaymentsModule } from './payments.module';

jest.setTimeout(120_000);

const ACCESS_SECRET = 'payment-integration-secret-at-least-32-chars';
const TODAY = '2026-08-15';

describe('payment confirmation with PostgreSQL', () => {
  let app: INestApplication;
  let database: DataSource;
  let config: ConfigService;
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
              RECEIPT_ISSUER_REGISTRATION: 'CRP 12345',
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
        PaymentsModule,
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
    config = app.get(ConfigService);
    authorization = `Bearer ${await app.get(AuthTokenService).issueAccessToken({
      id: '00000000-0000-4000-8000-000000000001',
      username: 'admin',
    })}`;
  });

  beforeEach(async () => {
    config.set('RECEIPT_ISSUER_REGISTRATION', 'CRP 12345');
    await database.query(
      'TRUNCATE TABLE "receipts", "payments", "monthly_charges", "service_plan_sessions", "service_plans", "public_links", "guardians", "children" CASCADE',
    );
  });

  afterAll(async () => app?.close());

  it('accepts past/today dates for open and overdue charges and snapshots the exact full decimal amount', async () => {
    const overdue = await createCharge(
      'Overdue',
      '2026-07-01',
      '999999999999.99',
    );
    const open = await createCharge('Open', '2026-08-20', '10.10');

    const past = await pay(overdue.chargeId, '2026-08-01').expect(201);
    expect(past.body).toMatchObject({
      monthlyCharge: {
        id: overdue.chargeId,
        status: 'PAID',
        overdue: false,
        paidOn: '2026-08-01',
        totalAmount: { amount: '999999999999.99', currency: 'BRL' },
      },
      payment: {
        paidOn: '2026-08-01',
        amount: { amount: '999999999999.99', currency: 'BRL' },
      },
      receipt: {
        childName: 'Overdue',
        guardianName: 'Guardian Overdue',
        amount: { amount: '999999999999.99', currency: 'BRL' },
        issuerRegistration: 'CRP 12345',
      },
    });
    await pay(open.chargeId, TODAY).expect(201);

    await request(app.getHttpServer())
      .get(`/api/monthly-charges/${overdue.chargeId}`)
      .set('Authorization', authorization)
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          status: 'PAID',
          paidOn: '2026-08-01',
          payment: past.body.payment,
          receipt: {
            id: past.body.receipt.id,
            receiptNumber: past.body.receipt.receiptNumber,
          },
        }),
      );
    await request(app.getHttpServer())
      .get('/api/monthly-charges?paidMonth=2026-08&sort=paidOn,desc')
      .set('Authorization', authorization)
      .expect(200)
      .expect(({ body }) => expect(body.items).toHaveLength(2));
  });

  it('returns the approved missing, validation, consent, and immutable-state Problems', async () => {
    await pay('00000000-0000-4000-8000-000000000099', TODAY).expect(404);
    const future = await createCharge('Future', '2026-08-20');
    await pay(future.chargeId, '2026-08-16')
      .expect(422)
      .expect(({ body }) =>
        expect(body.fieldErrors).toEqual([
          expect.objectContaining({ field: 'paidOn' }),
        ]),
      );
    await request(app.getHttpServer())
      .post(`/api/monthly-charges/${future.chargeId}/payment`)
      .set('Authorization', authorization)
      .send({ paidOn: TODAY, irreversibleConfirmation: false })
      .expect(422)
      .expect(({ body }) =>
        expect(body.fieldErrors).toEqual([
          expect.objectContaining({ field: 'irreversibleConfirmation' }),
        ]),
      );
    await pay(future.chargeId, TODAY).expect(201);
    await pay(future.chargeId, TODAY)
      .expect(409)
      .expect(({ body }) => expect(body.code).toBe('STATE_CONFLICT'));
    const canceled = await createCharge('Canceled', '2026-08-20');
    await request(app.getHttpServer())
      .post(`/api/monthly-charges/${canceled.chargeId}/cancel`)
      .set('Authorization', authorization)
      .expect(200);
    await pay(canceled.chargeId, TODAY).expect(409);
  });

  it('allows one concurrent winner and creates one payment and receipt snapshot', async () => {
    const charge = await createCharge('Race', '2026-08-20');
    const responses = await Promise.all([
      pay(charge.chargeId, TODAY),
      pay(charge.chargeId, TODAY),
    ]);
    expect(responses.map((item) => item.status).sort()).toEqual([201, 409]);
    expect(await database.getRepository(PaymentEntity).count()).toBe(1);
    expect(await database.getRepository(ReceiptEntity).count()).toBe(1);
    const [{ artifactTable }] = (await database.query(
      `SELECT to_regclass('receipt_artifacts') AS "artifactTable"`,
    )) as { artifactTable: string | null }[];
    expect(artifactTable).toBeNull();
  });

  it('persists only the minimized issuer snapshot columns', async () => {
    const charge = await createCharge('Snapshot only', '2026-08-20');
    await pay(charge.chargeId, TODAY).expect(201);
    expect(
      await database.getRepository(MonthlyChargeEntity).findOneByOrFail({
        id: charge.chargeId,
      }),
    ).toMatchObject({ status: 'PAID' });
    expect(await database.getRepository(PaymentEntity).count()).toBe(1);
    expect(await database.getRepository(ReceiptEntity).count()).toBe(1);
    const columns = (await database.query(
      `SELECT column_name AS "columnName"
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'receipts'`,
    )) as { columnName: string }[];
    expect(columns.map(({ columnName }) => columnName)).toEqual(
      expect.arrayContaining(['issuer_registration']),
    );
    expect(columns.map(({ columnName }) => columnName)).not.toEqual(
      expect.arrayContaining([
        'professional_name',
        'professional_registration',
        'signature_image_url',
      ]),
    );
  });

  it('reverts and reapplies the issuer migration without losing registration', async () => {
    const charge = await createCharge('Migration', '2026-08-20');
    const confirmation = await pay(charge.chargeId, TODAY).expect(201);
    const migration = new SimplifyReceiptIssuer1786680000000();
    const queryRunner = database.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      await migration.down(queryRunner);
      const [legacy] = (await queryRunner.query(
        'SELECT "professional_registration" AS "registration" FROM "receipts" WHERE "id" = $1',
        [confirmation.body.receipt.id],
      )) as { registration: string | null }[];
      expect(legacy.registration).toBe('CRP 12345');

      await migration.up(queryRunner);
      const [current] = (await queryRunner.query(
        'SELECT "issuer_registration" AS "registration" FROM "receipts" WHERE "id" = $1',
        [confirmation.body.receipt.id],
      )) as { registration: string | null }[];
      expect(current.registration).toBe('CRP 12345');
    } finally {
      await queryRunner.rollbackTransaction();
      await queryRunner.release();
    }
  });

  it('serves authenticated receipt snapshots and deterministic on-demand PDF bytes', async () => {
    const charge = await createCharge('Receipt HTTP', '2026-08-20');
    const confirmation = await pay(charge.chargeId, TODAY).expect(201);
    const receiptId = confirmation.body.receipt.id as string;

    await request(app.getHttpServer())
      .get(`/api/receipts/${receiptId}`)
      .expect(401)
      .expect('Content-Type', /application\/problem\+json/);
    await request(app.getHttpServer())
      .get(`/api/receipts/${receiptId}/pdf`)
      .expect(401)
      .expect('Content-Type', /application\/problem\+json/);
    for (const suffix of ['', '/pdf']) {
      await request(app.getHttpServer())
        .get(`/api/receipts/unavailable${suffix}`)
        .set('Authorization', authorization)
        .expect(404)
        .expect(({ body }) => expect(body.code).toBe('NOT_FOUND'));
    }

    const online = await request(app.getHttpServer())
      .get(`/api/receipts/${receiptId}`)
      .set('Authorization', authorization)
      .expect(200);
    expect(online.body).toEqual(confirmation.body.receipt);
    expect(Object.keys(online.body).sort()).toEqual(
      [
        'id',
        'receiptNumber',
        'childName',
        'guardianName',
        'referenceMonth',
        'effectiveSessions',
        'serviceDescription',
        'amount',
        'paidOn',
        'issuerRegistration',
      ].sort(),
    );

    const first = await request(app.getHttpServer())
      .get(`/api/receipts/${receiptId}/pdf`)
      .set('Authorization', authorization)
      .expect(200)
      .expect('Content-Type', 'application/pdf')
      .expect(
        'Content-Disposition',
        `attachment; filename="${confirmation.body.receipt.receiptNumber}.pdf"`,
      );
    const second = await request(app.getHttpServer())
      .get(`/api/receipts/${receiptId}/pdf`)
      .set('Authorization', authorization)
      .expect(200);
    expect(Buffer.isBuffer(first.body)).toBe(true);
    expect(first.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(first.body.equals(second.body)).toBe(true);
    expect(first.headers['content-length']).toBe(first.body.length.toString());
  });

  it('keeps receipt snapshots immutable and generates distinct opaque identities', async () => {
    const first = await createCharge('Snapshot One', '2026-08-20', '850.00');
    const second = await createCharge('Snapshot Two', '2026-08-21', '900.00');
    const firstResult = await pay(first.chargeId, TODAY).expect(201);
    const secondResult = await pay(second.chargeId, TODAY).expect(201);
    expect(firstResult.body.receipt.id).not.toBe(secondResult.body.receipt.id);
    expect(firstResult.body.receipt.receiptNumber).not.toBe(
      secondResult.body.receipt.receiptNumber,
    );
    expect(firstResult.body.receipt.id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(firstResult.body.receipt.receiptNumber).toMatch(
      /^REC-[0-9A-F]{32}$/,
    );

    await database.query('UPDATE "children" SET "name" = $1 WHERE "id" = $2', [
      'Changed Child',
      first.childId,
    ]);
    await database.query(
      'UPDATE "guardians" SET "name" = $1 WHERE "child_id" = $2',
      ['Changed Guardian', first.childId],
    );
    await database.query(
      'UPDATE "service_plans" SET "description" = $1 WHERE "id" = $2',
      ['Changed Service', first.planId],
    );
    config.set('RECEIPT_ISSUER_REGISTRATION', 'Changed Registration');

    await request(app.getHttpServer())
      .get(`/api/receipts/${firstResult.body.receipt.id}`)
      .set('Authorization', authorization)
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          childName: 'Snapshot One',
          guardianName: 'Guardian Snapshot One',
          serviceDescription: 'AEE',
          issuerRegistration: 'CRP 12345',
        }),
      );

    const stored = await database.getRepository(ReceiptEntity).findOneByOrFail({
      id: firstResult.body.receipt.id,
    });
    expect(stored).toMatchObject({
      childName: 'Snapshot One',
      guardianName: 'Guardian Snapshot One',
      serviceDescription: 'AEE',
      issuerRegistration: 'CRP 12345',
    });
  });

  async function createCharge(
    name: string,
    startDate: string,
    amount = '850.00',
  ): Promise<{ childId: string; planId: string; chargeId: string }> {
    const child = await request(app.getHttpServer())
      .post('/api/children')
      .set('Authorization', authorization)
      .send({
        name,
        birthDate: '2018-01-01',
        guardian: { name: `Guardian ${name}`, phone: '11999999999' },
      })
      .expect(201);
    const plan = await database.getRepository(ServicePlanEntity).save({
      childId: child.body.id as string,
      description: 'AEE',
      startDate,
      endDate: `${startDate.slice(0, 7)}-28`,
      totalAmount: amount,
      status: 'ENDED',
      endedAt: new Date(),
    });
    const charge = await database.getRepository(MonthlyChargeEntity).save({
      servicePlanId: plan.id,
      childId: child.body.id as string,
      referenceMonth: startDate.slice(0, 7),
      serviceDescription: 'AEE',
      effectiveSessions: 4,
      totalAmount: amount,
      dueDate: startDate < TODAY ? '2026-08-03' : '2026-09-03',
      status: 'OPEN',
    });
    return {
      childId: child.body.id as string,
      planId: plan.id,
      chargeId: charge.id,
    };
  }

  function pay(chargeId: string, paidOn: string) {
    return request(app.getHttpServer())
      .post(`/api/monthly-charges/${chargeId}/payment`)
      .set('Authorization', authorization)
      .send({ paidOn, irreversibleConfirmation: true });
  }
});

const allEntities = [
  AdministratorEntity,
  RefreshSessionEntity,
  ChildEntity,
  GuardianEntity,
  PublicLinkEntity,
  ServicePlanEntity,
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
    target.pathname = `/${target.pathname.slice(1)}_payments_0005_test`;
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
    if (existing.length > 0)
      await admin.query(`DROP DATABASE "${databaseName}" WITH (FORCE)`);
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

import { createHash, randomUUID } from 'node:crypto';
import { type INestApplication, Logger } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AuthModule } from '../auth/auth.module';
import { AdministratorEntity } from '../auth/infrastructure/administrator.entity';
import { RefreshSessionEntity } from '../auth/infrastructure/refresh-session.entity';
import { ChildEntity } from '../children/infrastructure/child.entity';
import { GuardianEntity } from '../children/infrastructure/guardian.entity';
import { PublicLinkEntity } from '../children/infrastructure/public-link.entity';
import { hashPublicToken } from '../children/application/public-token-hash';
import { loadEnvironmentFiles } from '../config/environment-files';
import { CreateAuth1786075200000 } from '../database/migrations/1786075200000-create-auth';
import { CreateChildren1786161600000 } from '../database/migrations/1786161600000-create-children';
import { AddPublicLinkTokenHash1786161601000 } from '../database/migrations/1786161601000-add-public-link-token-hash';
import { CreateMonthlyCharges1786248001000 } from '../database/migrations/1786248001000-create-monthly-charges';
import { CreateServicePlans1786248000000 } from '../database/migrations/1786248000000-create-service-plans';
import { ExtendMonthlyCharges1786334400000 } from '../database/migrations/1786334400000-extend-monthly-charges';
import { CreatePaymentsReceipts1786420800000 } from '../database/migrations/1786420800000-create-payments-receipts';
import { AddPublicHistoryLookups1786507200000 } from '../database/migrations/1786507200000-add-public-history-lookups';
import { ProblemExceptionFilter } from '../http/problem/problem-exception.filter';
import { AccessTokenGuard } from '../http/security/access-token.guard';
import { ContractSecurityService } from '../http/security/contract-security.service';
import { MonthlyChargeClock } from '../monthly-charges/application/monthly-charge-clock';
import { MonthlyChargeEntity } from '../monthly-charges/infrastructure/monthly-charge.entity';
import { MonthlyDecisionEntity } from '../monthly-charges/infrastructure/monthly-decision.entity';
import { MonthlyPauseEntity } from '../monthly-charges/infrastructure/monthly-pause.entity';
import { PaymentEntity } from '../payments/infrastructure/payment.entity';
import { ReceiptArtifactEntity } from '../receipts/infrastructure/receipt-artifact.entity';
import { ReceiptEntity } from '../receipts/infrastructure/receipt.entity';
import { ServicePlanEntity } from '../service-plans/infrastructure/service-plan.entity';
import { createValidationPipe } from '../http/validation/validation.pipe';
import { PublicHistoryModule } from './public-history.module';

jest.setTimeout(120_000);

const TODAY = '2026-08-15';
const TOKEN_A = 'active-token-a-SECRET-MARKER';
const TOKEN_B = 'active-token-b-SECRET-MARKER';
const REVOKED_TOKEN = 'revoked-token-SECRET-MARKER';
const PDF_BYTES = Buffer.from('%PDF-1.4\nPUBLIC-RECEIPT-STABLE-BYTES\n');

describe('public child history with PostgreSQL', () => {
  let app: INestApplication;
  let database: DataSource;

  beforeAll(async () => {
    const databaseUrl = await prepareTestDatabase();
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JWT_ACCESS_SECRET: 'public-history-secret-at-least-32-characters',
              AUTH_REFRESH_TTL_DAYS: 30,
              AUTH_COOKIE_SECURE: false,
              PUBLIC_APP_URL: 'https://public.example',
              PROFESSIONAL_NAME: 'Professional',
              PROFESSIONAL_REGISTRATION: null,
              PROFESSIONAL_SIGNATURE_IMAGE_URL: null,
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
        PublicHistoryModule,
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
  });

  beforeEach(async () => {
    await database.query(
      'TRUNCATE TABLE "receipt_artifacts", "receipts", "payments", "monthly_pauses", "monthly_charges", "monthly_service_decisions", "service_plans", "public_links", "guardians", "children" CASCADE',
    );
  });

  afterAll(async () => app?.close());

  it('returns only the child allowlist with exact current, overdue, and paid ordering', async () => {
    const childA = await seedChild(
      'Allowed Child',
      'Allowed Guardian',
      TOKEN_A,
    );
    const childB = await seedChild(
      'OTHER-CHILD-SECRET',
      'OTHER-GUARDIAN-SECRET',
      TOKEN_B,
    );
    await seedCharge(
      childA,
      '2026-08',
      '2026-08-20',
      'OPEN',
      'Current later',
      '220.00',
    );
    await seedCharge(
      childA,
      '2026-07',
      '2026-08-16',
      'OPEN',
      'Current first',
      '110.00',
    );
    await seedCharge(
      childA,
      '2026-06',
      '2026-08-01',
      'OPEN',
      'Overdue first',
      '330.00',
    );
    await seedCharge(
      childA,
      '2026-05',
      '2026-08-10',
      'OPEN',
      'Overdue second',
      '440.00',
    );
    await seedCharge(
      childA,
      '2026-01',
      '2026-02-10',
      'CANCELED',
      'CANCELED-SECRET-MARKER',
      '550.00',
    );
    await seedPaidCharge(
      childA,
      '2026-03',
      '2026-04-10',
      '2026-08-02',
      'Paid older',
      '660.00',
    );
    await seedPaidCharge(
      childA,
      '2026-02',
      '2026-03-10',
      '2026-08-03',
      'Paid tie lower',
      '770.00',
    );
    await seedPaidCharge(
      childA,
      '2026-04',
      '2026-05-10',
      '2026-08-03',
      'Paid tie higher',
      '880.00',
    );
    await seedCharge(
      childB,
      '2026-08',
      '2026-08-16',
      'OPEN',
      'OTHER-CHARGE-SECRET',
      '999.00',
    );

    const response = await request(app.getHttpServer())
      .get(`/api/public/${TOKEN_A}`)
      .set('Authorization', 'Bearer invalid-must-be-ignored')
      .set('Cookie', 'refresh_token=cookie-must-be-ignored')
      .expect(200);

    expect(response.headers['set-cookie']).toBeUndefined();
    expect(response.body).toMatchObject({
      childName: 'Allowed Child',
      guardianName: 'Allowed Guardian',
      openCharges: [
        { referenceMonth: '2026-07', serviceDescription: 'Current first' },
      ],
      overdueCharges: [
        { referenceMonth: '2026-06', serviceDescription: 'Overdue first' },
        { referenceMonth: '2026-05', serviceDescription: 'Overdue second' },
      ],
      paidCharges: [
        {
          referenceMonth: '2026-04',
          paidOn: '2026-08-03',
          serviceDescription: 'Paid tie higher',
        },
        {
          referenceMonth: '2026-02',
          paidOn: '2026-08-03',
          serviceDescription: 'Paid tie lower',
        },
        {
          referenceMonth: '2026-03',
          paidOn: '2026-08-02',
          serviceDescription: 'Paid older',
        },
      ],
    });
    const serialized = JSON.stringify(response.body);
    for (const marker of [
      '11999999999',
      '2018-01-01',
      TOKEN_A,
      TOKEN_B,
      'CANCELED-SECRET-MARKER',
      'OTHER-CHILD-SECRET',
      'OTHER-GUARDIAN-SECRET',
      'OTHER-CHARGE-SECRET',
    ]) {
      expect(serialized).not.toContain(marker);
    }
    expect(Object.keys(response.body).sort()).toEqual(
      [
        'childName',
        'guardianName',
        'openCharges',
        'overdueCharges',
        'paidCharges',
      ].sort(),
    );
  });

  it('returns deterministic empty arrays for a valid child without financial history', async () => {
    await seedChild('Empty Child', 'Empty Guardian', TOKEN_A);
    await request(app.getHttpServer())
      .get(`/api/public/${TOKEN_A}`)
      .expect(200, {
        childName: 'Empty Child',
        guardianName: 'Empty Guardian',
        openCharges: [],
        overdueCharges: [],
        paidCharges: [],
      });
  });

  it('serves only owned immutable JSON and PDF receipt artifacts', async () => {
    const childA = await seedChild('Child A', 'Guardian A', TOKEN_A);
    await seedChild('Child B', 'Guardian B', TOKEN_B);
    const receipt = await seedPaidCharge(
      childA,
      '2026-07',
      '2026-08-10',
      '2026-08-12',
      'AEE Snapshot',
      '850.00',
    );

    const online = await request(app.getHttpServer())
      .get(`/api/public/${TOKEN_A}/receipts/${receipt.receiptId}`)
      .expect(200);
    expect(online.body).toMatchObject({
      id: receipt.receiptId,
      receiptNumber: receipt.receiptNumber,
      childName: 'Child A',
      guardianName: 'Guardian A',
      serviceDescription: 'AEE Snapshot',
      amount: { amount: '850.00', currency: 'BRL' },
    });
    await database.query('UPDATE "children" SET "name" = $1 WHERE "id" = $2', [
      'MUTATED-CHILD-SECRET',
      childA.childId,
    ]);
    const repeated = await request(app.getHttpServer())
      .get(`/api/public/${TOKEN_A}/receipts/${receipt.receiptId}`)
      .expect(200);
    expect(repeated.body).toEqual(online.body);

    const pdf = await request(app.getHttpServer())
      .get(`/api/public/${TOKEN_A}/receipts/${receipt.receiptId}/pdf`)
      .expect(200)
      .expect('Content-Type', 'application/pdf')
      .expect(
        'Content-Disposition',
        `attachment; filename="${receipt.receiptNumber}.pdf"`,
      )
      .expect('Content-Length', PDF_BYTES.length.toString());
    expect(Buffer.from(pdf.body)).toEqual(PDF_BYTES);
  });

  it('makes invalid, revoked, replaced, missing, and cross-child receipt failures byte/header/status equal', async () => {
    const childA = await seedChild('Child A', 'Guardian A', TOKEN_A);
    await seedChild('Child B', 'Guardian B', TOKEN_B);
    await seedChild('Revoked', 'Revoked Guardian', REVOKED_TOKEN, false);
    const receipt = await seedPaidCharge(
      childA,
      '2026-07',
      '2026-08-10',
      '2026-08-12',
      'Owned',
      '850.00',
    );

    const historyFailures = await Promise.all([
      publicGet('invalid-token-value'),
      publicGet(REVOKED_TOKEN),
      publicGet('replaced-token-value'),
      publicGet('short'),
    ]);
    assertEqualProblems(historyFailures);

    const receiptFailures = await Promise.all([
      publicReceipt(TOKEN_B, receipt.receiptId),
      publicReceipt('invalid-token-value', receipt.receiptId),
      publicReceipt(TOKEN_A, 'missing-receipt'),
    ]);
    assertEqualProblems(receiptFailures);
    const pdfFailures = await Promise.all([
      publicReceipt(TOKEN_B, receipt.receiptId, true),
      publicReceipt('invalid-token-value', receipt.receiptId, true),
      publicReceipt(TOKEN_A, 'missing-receipt', true),
    ]);
    assertEqualProblems(pdfFailures);
  });

  it('does not include route tokens in captured logs when an unexpected artifact error becomes a generic 500', async () => {
    const child = await seedChild('Child A', 'Guardian A', TOKEN_A);
    const receipt = await seedPaidCharge(
      child,
      '2026-07',
      '2026-08-10',
      '2026-08-12',
      'Owned',
      '850.00',
    );
    await database.query(
      'UPDATE "receipt_artifacts" SET "pdf_sha256" = $1 WHERE "receipt_id" = $2',
      ['0'.repeat(64), receipt.receiptId],
    );
    const logSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const response = await request(app.getHttpServer())
      .get(`/api/public/${TOKEN_A}/receipts/${receipt.receiptId}/pdf`)
      .expect(500);
    expect(response.body).toEqual({
      title: 'Unexpected server error',
      status: 500,
      code: 'INTERNAL_SERVER_ERROR',
    });
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain(TOKEN_A);
    logSpy.mockRestore();
  });

  it('uses the indexed token and child/status/due lookup paths', async () => {
    const child = await seedChild('Indexed Child', 'Indexed Guardian', TOKEN_A);
    await seedCharge(
      child,
      '2026-08',
      '2026-08-20',
      'OPEN',
      'Indexed',
      '100.00',
    );
    await database.query('SET enable_seqscan = off');
    try {
      const tokenPlan = await database.query(
        'EXPLAIN SELECT * FROM "public_links" WHERE "token_hash" = $1',
        [hashPublicToken(TOKEN_A)],
      );
      const chargePlan = await database.query(
        `EXPLAIN SELECT * FROM "monthly_charges"
         WHERE "child_id" = $1 AND "status" = 'OPEN' AND "due_date" >= $2
         ORDER BY "due_date", "reference_month", "id" LIMIT 1`,
        [child.childId, TODAY],
      );
      expect(JSON.stringify(tokenPlan)).toContain('UQ_public_links_token_hash');
      expect(JSON.stringify(chargePlan)).toContain(
        'IDX_monthly_charges_child_status_due',
      );
    } finally {
      await database.query('RESET enable_seqscan');
    }
  });

  function publicGet(token: string) {
    return request(app.getHttpServer()).get(`/api/public/${token}`);
  }

  function publicReceipt(token: string, receiptId: string, pdf = false) {
    return request(app.getHttpServer()).get(
      `/api/public/${token}/receipts/${receiptId}${pdf ? '/pdf' : ''}`,
    );
  }

  function assertEqualProblems(responses: request.Response[]): void {
    for (const response of responses) {
      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        title: 'Public resource unavailable',
        status: 404,
        code: 'PUBLIC_NOT_FOUND',
      });
      expect(response.headers['content-type']).toBe(
        responses[0].headers['content-type'],
      );
      expect(response.headers['content-length']).toBe(
        responses[0].headers['content-length'],
      );
      expect(response.text).toBe(responses[0].text);
    }
  }

  async function seedChild(
    childName: string,
    guardianName: string,
    token: string,
    active = true,
  ): Promise<{ childId: string; planId: string }> {
    const childId = randomUUID();
    const planId = randomUUID();
    await database.query(
      'INSERT INTO "children" ("id", "name", "birth_date") VALUES ($1, $2, $3)',
      [childId, childName, '2018-01-01'],
    );
    await database.query(
      'INSERT INTO "guardians" ("child_id", "name", "phone") VALUES ($1, $2, $3)',
      [childId, guardianName, '11999999999'],
    );
    await database.query(
      'INSERT INTO "public_links" ("child_id", "token", "token_hash", "active", "revoked_at") VALUES ($1, $2, $3, $4, $5)',
      [
        childId,
        token,
        hashPublicToken(token),
        active,
        active ? null : new Date(),
      ],
    );
    await database.query(
      `INSERT INTO "service_plans"
       ("id", "child_id", "description", "start_date", "due_day", "planned_sessions", "default_monthly_amount", "status")
       VALUES ($1, $2, 'PLAN-PRIVATE-MARKER', '2026-01-01', 10, 4, 850, 'ACTIVE')`,
      [planId, childId],
    );
    return { childId, planId };
  }

  async function seedCharge(
    owner: { childId: string; planId: string },
    referenceMonth: string,
    dueDate: string,
    status: 'OPEN' | 'PAID' | 'CANCELED',
    description: string,
    amount: string,
  ): Promise<{ chargeId: string }> {
    const decisionId = randomUUID();
    const chargeId = randomUUID();
    await database.query(
      'INSERT INTO "monthly_service_decisions" ("id", "service_plan_id", "reference_month") VALUES ($1, $2, $3)',
      [decisionId, owner.planId, referenceMonth],
    );
    await database.query(
      `INSERT INTO "monthly_charges"
       ("id", "decision_id", "service_plan_id", "child_id", "reference_month", "service_description", "planned_sessions", "effective_sessions", "total_amount", "due_date", "status")
       VALUES ($1, $2, $3, $4, $5, $6, 4, 4, $7, $8, $9)`,
      [
        chargeId,
        decisionId,
        owner.planId,
        owner.childId,
        referenceMonth,
        description,
        amount,
        dueDate,
        status,
      ],
    );
    return { chargeId };
  }

  async function seedPaidCharge(
    owner: { childId: string; planId: string },
    referenceMonth: string,
    dueDate: string,
    paidOn: string,
    description: string,
    amount: string,
  ): Promise<{ receiptId: string; receiptNumber: string }> {
    const { chargeId } = await seedCharge(
      owner,
      referenceMonth,
      dueDate,
      'PAID',
      description,
      amount,
    );
    const paymentId = randomUUID();
    const receiptId = `receipt-${randomUUID()}`;
    const receiptNumber = `REC-${randomUUID().replaceAll('-', '').toUpperCase()}`;
    await database.query(
      'INSERT INTO "payments" ("id", "monthly_charge_id", "paid_on", "amount") VALUES ($1, $2, $3, $4)',
      [paymentId, chargeId, paidOn, amount],
    );
    await database.query(
      `INSERT INTO "receipts"
       ("id", "payment_id", "receipt_number", "child_name", "guardian_name", "reference_month", "effective_sessions", "service_description", "amount", "paid_on", "professional_name")
       VALUES ($1, $2, $3, $4, $5, $6, 4, $7, $8, $9, 'Professional Snapshot')`,
      [
        receiptId,
        paymentId,
        receiptNumber,
        await childName(owner.childId),
        await guardianName(owner.childId),
        referenceMonth,
        description,
        amount,
        paidOn,
      ],
    );
    await database.query(
      'INSERT INTO "receipt_artifacts" ("receipt_id", "pdf_bytes", "pdf_sha256") VALUES ($1, $2, $3)',
      [
        receiptId,
        PDF_BYTES,
        createHash('sha256').update(PDF_BYTES).digest('hex'),
      ],
    );
    return { receiptId, receiptNumber };
  }

  async function childName(childId: string): Promise<string> {
    const [row] = (await database.query(
      'SELECT "name" FROM "children" WHERE "id" = $1',
      [childId],
    )) as { name: string }[];
    return row.name;
  }

  async function guardianName(childId: string): Promise<string> {
    const [row] = (await database.query(
      'SELECT "name" FROM "guardians" WHERE "child_id" = $1',
      [childId],
    )) as { name: string }[];
    return row.name;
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
  ReceiptArtifactEntity,
];

const allMigrations = [
  CreateAuth1786075200000,
  CreateChildren1786161600000,
  AddPublicLinkTokenHash1786161601000,
  CreateServicePlans1786248000000,
  CreateMonthlyCharges1786248001000,
  ExtendMonthlyCharges1786334400000,
  CreatePaymentsReceipts1786420800000,
  AddPublicHistoryLookups1786507200000,
];

async function prepareTestDatabase(): Promise<string> {
  const loaded = loadEnvironmentFiles({});
  const sourceUrl = process.env.TEST_DATABASE_URL ?? loaded.DATABASE_URL;
  if (!sourceUrl)
    throw new Error('DATABASE_URL is required for PostgreSQL tests.');
  const target = new URL(sourceUrl);
  if (!process.env.TEST_DATABASE_URL) {
    target.pathname = `/${target.pathname.slice(1)}_public_history_0008_test`;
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

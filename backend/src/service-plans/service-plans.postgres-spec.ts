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
import { ProblemExceptionFilter } from '../http/problem/problem-exception.filter';
import { AccessTokenGuard } from '../http/security/access-token.guard';
import { ContractSecurityService } from '../http/security/contract-security.service';
import { createValidationPipe } from '../http/validation/validation.pipe';
import type { MonthlyChargeMaterializer } from '../monthly-charges/application/monthly-charge-materializer';
import { MonthlyChargeEntity } from '../monthly-charges/infrastructure/monthly-charge.entity';
import { MonthlyDecisionEntity } from '../monthly-charges/infrastructure/monthly-decision.entity';
import { MonthlyPauseEntity } from '../monthly-charges/infrastructure/monthly-pause.entity';
import { FixedEndMaterializerService } from './application/fixed-end-materializer.service';
import { ServicePlanEntity } from './infrastructure/service-plan.entity';
import { ServicePlansRepository } from './infrastructure/service-plans.repository';

jest.setTimeout(120_000);

const ACCESS_SECRET = 'service-plan-integration-secret-32-chars';
const CRON_SECRET = 'service-plan-cron-secret-at-least-32-chars';

describe('service-plan management with PostgreSQL', () => {
  let app: INestApplication;
  let database: DataSource;
  let authorization: string;
  let materializer: FixedEndMaterializerService;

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
              CRON_SECRET,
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
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(createValidationPipe());
    await app.init();
    database = app.get(DataSource);
    materializer = app.get(FixedEndMaterializerService);
    authorization = `Bearer ${await app.get(AuthTokenService).issueAccessToken({
      id: '00000000-0000-4000-8000-000000000001',
      username: 'admin',
    })}`;
  });

  beforeEach(async () => {
    await database.query(
      'TRUNCATE TABLE "monthly_charges", "monthly_service_decisions", "service_plans", "public_links", "guardians", "children" CASCADE',
    );
  });

  afterAll(async () => {
    await app?.close();
  });

  it('guards and validates the contract, rejects archived children, and creates the first anchored charge atomically', async () => {
    await request(app.getHttpServer())
      .post('/api/children/00000000-0000-4000-8000-000000000001/service-plans')
      .send(planInput())
      .expect(401);
    const childId = await createChild('Ana');

    await request(app.getHttpServer())
      .post(`/api/children/${childId}/service-plans`)
      .set('Authorization', authorization)
      .send({ ...planInput(), plannedSessions: 0 })
      .expect(422);
    await request(app.getHttpServer())
      .post(`/api/children/${childId}/service-plans`)
      .set('Authorization', authorization)
      .send({ ...planInput(), endMonth: '2025-12' })
      .expect(422)
      .expect(({ body }) => expect(body.fieldErrors[0].field).toBe('endMonth'));

    const failing = new ServicePlansRepository(database, {
      materialize: jest.fn().mockRejectedValue(new Error('fixture failure')),
    } as MonthlyChargeMaterializer);
    await expect(
      failing.create({
        childId,
        description: 'Rollback',
        startDate: '2026-01-31',
        endDate: '2026-02-28',
        plannedSessions: 4,
        defaultMonthlyAmount: '850.00',
      }),
    ).rejects.toThrow('fixture failure');
    expect(await database.getRepository(ServicePlanEntity).count()).toBe(0);

    const created = await createPlan(childId);
    expect(created.body).toMatchObject({
      childId,
      startDate: '2026-01-31',
      endDate: '2026-02-28',
      dueDay: 31,
      status: 'ACTIVE',
    });
    const charge = await database
      .getRepository(MonthlyChargeEntity)
      .findOneByOrFail({
        servicePlanId: created.body.id,
      });
    expect(charge).toMatchObject({
      referenceMonth: '2026-01',
      serviceDescription: 'AEE',
      plannedSessions: 4,
      effectiveSessions: 4,
      totalAmount: '850.00',
      dueDate: '2026-02-28',
      status: 'OPEN',
    });

    const details = await request(app.getHttpServer())
      .get(`/api/children/${childId}`)
      .set('Authorization', authorization)
      .expect(200);
    expect(details.body.currentServicePlan).toMatchObject({
      id: created.body.id,
      status: 'ACTIVE',
    });

    const archivedChild = await createChild('Archived');
    await request(app.getHttpServer())
      .post(`/api/children/${archivedChild}/archive`)
      .set('Authorization', authorization)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/children/${archivedChild}/service-plans`)
      .set('Authorization', authorization)
      .send(planInput())
      .expect(409);
  });

  it('allows only one concurrent active plan through the partial unique index', async () => {
    const childId = await createChild('Concurrent');
    const [first, second] = await Promise.all([
      createPlan(childId, false),
      createPlan(childId, false),
    ]);
    expect([first.status, second.status].sort()).toEqual([201, 409]);
    expect(
      await database.getRepository(ServicePlanEntity).countBy({
        childId,
        status: 'ACTIVE',
      }),
    ).toBe(1);
    expect(await database.getRepository(MonthlyChargeEntity).count()).toBe(1);
  });

  it('updates only future defaults and materializes fixed-end months idempotently through the final month', async () => {
    const childId = await createChild('Snapshots');
    const created = await createPlan(childId);
    const planId = created.body.id as string;
    const before = await database
      .getRepository(MonthlyChargeEntity)
      .findOneByOrFail({
        servicePlanId: planId,
        referenceMonth: '2026-01',
      });

    await request(app.getHttpServer())
      .put(`/api/service-plans/${planId}`)
      .set('Authorization', authorization)
      .send({
        description: 'Updated AEE',
        endMonth: '2026-04',
        plannedSessions: 6,
        defaultMonthlyAmount: { amount: '900.00', currency: 'BRL' },
      })
      .expect(200);
    const unchanged = await database
      .getRepository(MonthlyChargeEntity)
      .findOneByOrFail({ id: before.id });
    expect(unchanged).toMatchObject({
      serviceDescription: 'AEE',
      plannedSessions: 4,
      totalAmount: '850.00',
    });

    const [one, two] = await Promise.all([
      materializer.run('2026-03'),
      materializer.run('2026-03'),
    ]);
    expect(one.created + two.created).toBe(2);
    await expect(materializer.run('2026-03')).resolves.toEqual({
      created: 0,
      ended: 0,
    });
    const future = await database.getRepository(MonthlyChargeEntity).find({
      where: { servicePlanId: planId },
      order: { referenceMonth: 'ASC' },
    });
    expect(future.map((charge) => charge.referenceMonth)).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
    ]);
    expect(future[1]).toMatchObject({
      serviceDescription: 'Updated AEE',
      plannedSessions: 6,
      totalAmount: '900.00',
      dueDate: '2026-03-31',
    });

    await expect(materializer.run('2026-04')).resolves.toEqual({
      created: 1,
      ended: 0,
    });
    await expect(materializer.run('2026-05')).resolves.toEqual({
      created: 0,
      ended: 1,
    });
    expect(
      await database
        .getRepository(MonthlyChargeEntity)
        .countBy({ servicePlanId: planId }),
    ).toBe(4);
    await request(app.getHttpServer())
      .get(`/api/children/${childId}/service-plans/current`)
      .set('Authorization', authorization)
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/service-plans/${planId}/archive`)
      .set('Authorization', authorization)
      .expect(200)
      .expect(({ body }) => expect(body.status).toBe('ARCHIVED'));
    const visible = await listPlans(childId, false);
    const archived = await listPlans(childId, true);
    expect(visible.body.items).toHaveLength(0);
    expect(archived.body.items).toHaveLength(1);
    expect(await database.getRepository(MonthlyChargeEntity).count()).toBe(4);
  });

  it('authenticates external materialization and remains retry-safe', async () => {
    const childId = await createChild('Scheduler');
    await createPlan(childId);

    await request(app.getHttpServer())
      .post('/api/internal/jobs/materialize-service-plans')
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/internal/jobs/materialize-service-plans')
      .set('X-Cron-Secret', 'invalid-secret-value-with-32-characters')
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/internal/jobs/materialize-service-plans')
      .set('X-Cron-Secret', CRON_SECRET)
      .expect(200)
      .expect({ created: 1, ended: 1 });
    await request(app.getHttpServer())
      .post('/api/internal/jobs/materialize-service-plans')
      .set('X-Cron-Secret', CRON_SECRET)
      .expect(200)
      .expect({ created: 0, ended: 0 });

    const decisions = (await database.query(
      'SELECT COUNT(*)::int AS count FROM "monthly_service_decisions"',
    )) as { count: number }[];
    expect(decisions[0]?.count).toBe(2);
  });

  it('enforces cancel/archive state transitions and preserves existing financial history', async () => {
    const childId = await createChild('Lifecycle');
    const planId = (await createPlan(childId)).body.id as string;
    await request(app.getHttpServer())
      .post(`/api/service-plans/${planId}/archive`)
      .set('Authorization', authorization)
      .expect(409);
    await request(app.getHttpServer())
      .post(`/api/service-plans/${planId}/cancel`)
      .set('Authorization', authorization)
      .expect(200)
      .expect(({ body }) => expect(body.status).toBe('CANCELED'));
    await request(app.getHttpServer())
      .put(`/api/service-plans/${planId}`)
      .set('Authorization', authorization)
      .send(updateInput())
      .expect(409);
    await request(app.getHttpServer())
      .post(`/api/service-plans/${planId}/cancel`)
      .set('Authorization', authorization)
      .expect(409);
    await materializer.run('2026-03');
    expect(
      await database
        .getRepository(MonthlyChargeEntity)
        .countBy({ servicePlanId: planId }),
    ).toBe(1);
    await request(app.getHttpServer())
      .post(`/api/service-plans/${planId}/archive`)
      .set('Authorization', authorization)
      .expect(200);
    expect(
      await database
        .getRepository(MonthlyChargeEntity)
        .countBy({ servicePlanId: planId }),
    ).toBe(1);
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

  function createPlan(childId: string, expectCreated = true) {
    const call = request(app.getHttpServer())
      .post(`/api/children/${childId}/service-plans`)
      .set('Authorization', authorization)
      .send(planInput());
    return expectCreated ? call.expect(201) : call;
  }

  function listPlans(childId: string, archived: boolean) {
    return request(app.getHttpServer())
      .get(`/api/children/${childId}/service-plans?archived=${archived}`)
      .set('Authorization', authorization)
      .expect(200);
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
];

const allMigrations = [
  CreateAuth1786075200000,
  CreateChildren1786161600000,
  AddPublicLinkTokenHash1786161601000,
  CreateServicePlans1786248000000,
  CreateMonthlyCharges1786248001000,
  ExtendMonthlyCharges1786334400000,
  AddPublicHistoryLookups1786507200000,
];

function planInput() {
  return {
    description: 'AEE',
    startDate: '2026-01-31',
    endMonth: '2026-02',
    plannedSessions: 4,
    defaultMonthlyAmount: { amount: '850.00', currency: 'BRL' },
  };
}

function updateInput() {
  return {
    description: 'Updated',
    endMonth: '2026-03',
    plannedSessions: 5,
    defaultMonthlyAmount: { amount: '900.00', currency: 'BRL' },
  };
}

async function prepareTestDatabase(): Promise<string> {
  const sourceUrl =
    process.env.TEST_DATABASE_URL ??
    resolveDatabaseUrl(loadEnvironmentFiles({}));
  const target = new URL(sourceUrl);
  if (!process.env.TEST_DATABASE_URL) {
    target.pathname = `/${target.pathname.slice(1)}_service_plans_0003_test`;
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

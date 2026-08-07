import { Logger, type INestApplication } from '@nestjs/common';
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
import { loadEnvironmentFiles } from '../config/environment-files';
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
import { MonthlyChargeEntity } from '../monthly-charges/infrastructure/monthly-charge.entity';
import { MonthlyDecisionEntity } from '../monthly-charges/infrastructure/monthly-decision.entity';
import { MonthlyPauseEntity } from '../monthly-charges/infrastructure/monthly-pause.entity';
import { ServicePlanEntity } from '../service-plans/infrastructure/service-plan.entity';
import {
  CurrentServicePlanQuery,
  FinancialHistoryQuery,
} from './application/children.ports';
import { ChildrenModule } from './children.module';
import { ChildEntity } from './infrastructure/child.entity';
import { GuardianEntity } from './infrastructure/guardian.entity';
import { PublicLinkEntity } from './infrastructure/public-link.entity';

jest.setTimeout(120_000);

const ACCESS_SECRET = 'children-integration-secret-32-characters';

class TestFinancialHistory extends FinancialHistoryQuery {
  readonly childIds = new Set<string>();
  hasFinancialHistory(childId: string): Promise<boolean> {
    return Promise.resolve(this.childIds.has(childId));
  }
}

class TestCurrentPlan extends CurrentServicePlanQuery {
  findCurrentForChild() {
    return Promise.resolve({
      id: '00000000-0000-4000-8000-000000000099',
      description: 'Current plan projection',
      status: 'ACTIVE' as const,
    });
  }
}

describe('children management with PostgreSQL', () => {
  let app: INestApplication;
  let database: DataSource;
  let authorization: string;
  let financialHistory: TestFinancialHistory;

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
          entities: [
            AdministratorEntity,
            RefreshSessionEntity,
            ChildEntity,
            GuardianEntity,
            PublicLinkEntity,
            ServicePlanEntity,
            MonthlyDecisionEntity,
            MonthlyChargeEntity,
            MonthlyPauseEntity,
          ],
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
      .overrideProvider(FinancialHistoryQuery)
      .useClass(TestFinancialHistory)
      .overrideProvider(CurrentServicePlanQuery)
      .useClass(TestCurrentPlan)
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(createValidationPipe());
    await app.init();
    database = app.get(DataSource);
    financialHistory = app.get(FinancialHistoryQuery);
    const accessToken = await app.get(AuthTokenService).issueAccessToken({
      id: '00000000-0000-4000-8000-000000000001',
      username: 'admin',
    });
    authorization = `Bearer ${accessToken}`;
  });

  beforeEach(async () => {
    financialHistory.childIds.clear();
    await database.query(
      'TRUNCATE TABLE "public_links", "guardians", "children" CASCADE',
    );
  });

  afterAll(async () => {
    await app?.close();
  });

  it('guards the API and creates child, guardian, and initial link atomically', async () => {
    await request(app.getHttpServer()).get('/api/children').expect(401);
    const response = await createChild(
      '  Ana Lima  ',
      '2018-03-02',
      '  Maria Lima  ',
    );
    expect(response.body).toMatchObject({
      name: 'Ana Lima',
      birthDate: '2018-03-02',
      guardianName: 'Maria Lima',
      archived: false,
      currentServicePlan: {
        id: '00000000-0000-4000-8000-000000000099',
        status: 'ACTIVE',
      },
      guardian: { name: 'Maria Lima', phone: '11999999999' },
      canDelete: true,
      publicLink: {
        active: true,
        shortUrl: expect.stringMatching(
          /^https:\/\/public\.example\/p\/[A-Za-z0-9_-]{32}$/,
        ),
      },
    });
    expect(await database.getRepository(ChildEntity).count()).toBe(1);
    expect(await database.getRepository(GuardianEntity).count()).toBe(1);
    expect(await database.getRepository(PublicLinkEntity).count()).toBe(1);
  });

  it('validates fields/business date and rejects snapshot or financial input', async () => {
    await request(app.getHttpServer())
      .post('/api/children')
      .set('Authorization', authorization)
      .send({
        name: ' ',
        birthDate: '2999-01-01',
        guardian: { name: 'Guardian', phone: '123' },
      })
      .expect(422)
      .expect('Content-Type', /application\/problem\+json/);
    const future = await request(app.getHttpServer())
      .post('/api/children')
      .set('Authorization', authorization)
      .send(childInput('Future', '2999-01-01', 'Guardian'))
      .expect(422);
    expect(future.body).toMatchObject({
      code: 'VALIDATION_ERROR',
      fieldErrors: [{ field: 'birthDate' }],
    });
    await request(app.getHttpServer())
      .post('/api/children')
      .set('Authorization', authorization)
      .send({
        ...childInput('Ana', '2018-01-01', 'Guardian'),
        receipt: { id: 'immutable' },
      })
      .expect(422);
  });

  it('searches, filters, orders, and paginates in PostgreSQL', async () => {
    const zoe = await createChild('Zoé', '2017-01-01', 'Guardian Z');
    await createChild('ana clara', '2016-01-01', 'Guardian A');
    await createChild('Ana Beatriz', '2015-01-01', 'Guardian B');
    await request(app.getHttpServer())
      .post(`/api/children/${zoe.body.id}/archive`)
      .set('Authorization', authorization)
      .expect(200);

    const page = await request(app.getHttpServer())
      .get('/api/children?page=0&size=1&query=ANA')
      .set('Authorization', authorization)
      .expect(200);
    expect(page.body).toMatchObject({
      page: 0,
      size: 1,
      totalItems: 2,
      totalPages: 2,
    });
    expect(page.body.items[0].name).toBe('Ana Beatriz');

    const archived = await request(app.getHttpServer())
      .get('/api/children?archived=true&query=zo')
      .set('Authorization', authorization)
      .expect(200);
    expect(archived.body.items).toHaveLength(1);
    expect(archived.body.items[0]).toMatchObject({
      id: zoe.body.id,
      archived: true,
    });
  });

  it('enforces guardian/link constraints and rotates or revokes one link safely', async () => {
    const created = await createChild('Ana', '2018-01-01', 'Guardian');
    const childId = created.body.id as string;
    const originalUrl = created.body.publicLink.shortUrl as string;
    await expect(
      database.getRepository(GuardianEntity).insert({
        childId,
        name: 'Second guardian',
        phone: '11988888888',
      }),
    ).rejects.toMatchObject({ driverError: { code: '23505' } });

    const logSpy = jest.spyOn(Logger.prototype, 'log');
    const [first, second] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/children/${childId}/public-link/regenerate`)
        .set('Authorization', authorization),
      request(app.getHttpServer())
        .post(`/api/children/${childId}/public-link/regenerate`)
        .set('Authorization', authorization),
    ]);
    expect([first.status, second.status]).toEqual([200, 200]);
    const links = await database
      .getRepository(PublicLinkEntity)
      .findBy({ childId });
    expect(links).toHaveLength(1);
    expect(originalUrl).not.toContain(links[0].token);
    expect([first.body.shortUrl, second.body.shortUrl]).toContain(
      `https://public.example/p/${links[0].token}`,
    );
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain(links[0].token);
    logSpy.mockRestore();

    const lastCreatedAt = links[0].createdAt.toISOString();
    const revoked = await request(app.getHttpServer())
      .post(`/api/children/${childId}/public-link/revoke`)
      .set('Authorization', authorization)
      .expect(200);
    expect(revoked.body).toMatchObject({
      active: false,
      shortUrl: null,
      createdAt: lastCreatedAt,
    });
    const stored = await database
      .getRepository(PublicLinkEntity)
      .findOneByOrFail({ childId });
    expect(stored.active).toBe(false);
    expect(stored.revokedAt).not.toBeNull();
  });

  it('rechecks delete eligibility and archive preserves dependent history boundaries', async () => {
    const blocked = await createChild('Blocked', '2018-01-01', 'Guardian');
    const blockedId = blocked.body.id as string;
    financialHistory.childIds.add(blockedId);
    const detail = await request(app.getHttpServer())
      .get(`/api/children/${blockedId}`)
      .set('Authorization', authorization)
      .expect(200);
    expect(detail.body.canDelete).toBe(false);
    await request(app.getHttpServer())
      .delete(`/api/children/${blockedId}`)
      .set('Authorization', authorization)
      .expect(409)
      .expect(({ body }) =>
        expect(body.code).toBe('FINANCIAL_HISTORY_CONFLICT'),
      );

    await request(app.getHttpServer())
      .post(`/api/children/${blockedId}/archive`)
      .set('Authorization', authorization)
      .expect(200);
    expect(
      await database
        .getRepository(GuardianEntity)
        .countBy({ childId: blockedId }),
    ).toBe(1);
    expect(
      await database
        .getRepository(PublicLinkEntity)
        .countBy({ childId: blockedId }),
    ).toBe(1);
    for (const path of [
      '',
      '/archive',
      '/public-link/regenerate',
      '/public-link/revoke',
    ]) {
      const method = path === '' ? 'delete' : 'post';
      await request(app.getHttpServer())
        [method](`/api/children/${blockedId}${path}`)
        .set('Authorization', authorization)
        .expect(409)
        .expect(({ body }) => expect(body.code).toBe('STATE_CONFLICT'));
    }

    const eligible = await createChild('Eligible', '2018-01-01', 'Guardian');
    await request(app.getHttpServer())
      .delete(`/api/children/${eligible.body.id}`)
      .set('Authorization', authorization)
      .expect(204);
    expect(
      await database
        .getRepository(ChildEntity)
        .countBy({ id: eligible.body.id }),
    ).toBe(0);
    expect(
      await database
        .getRepository(GuardianEntity)
        .countBy({ childId: eligible.body.id }),
    ).toBe(0);
    expect(
      await database
        .getRepository(PublicLinkEntity)
        .countBy({ childId: eligible.body.id }),
    ).toBe(0);
  });

  function createChild(name: string, birthDate: string, guardian: string) {
    return request(app.getHttpServer())
      .post('/api/children')
      .set('Authorization', authorization)
      .send(childInput(name, birthDate, guardian))
      .expect(201);
  }
});

function childInput(name: string, birthDate: string, guardian: string) {
  return {
    name,
    birthDate,
    guardian: { name: guardian, phone: '11999999999' },
  };
}

async function prepareTestDatabase(): Promise<string> {
  const loaded = loadEnvironmentFiles({});
  const sourceUrl = process.env.TEST_DATABASE_URL ?? loaded.DATABASE_URL;
  if (!sourceUrl)
    throw new Error('DATABASE_URL is required for PostgreSQL tests.');
  const target = new URL(sourceUrl);
  if (!process.env.TEST_DATABASE_URL) {
    target.pathname = `/${target.pathname.slice(1)}_children_test`;
  }
  const databaseName = target.pathname.slice(1);
  if (!/^[A-Za-z0-9_]+$/.test(databaseName))
    throw new Error('Test database name contains unsupported characters.');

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
    entities: [
      AdministratorEntity,
      RefreshSessionEntity,
      ChildEntity,
      GuardianEntity,
      PublicLinkEntity,
      ServicePlanEntity,
      MonthlyDecisionEntity,
      MonthlyChargeEntity,
      MonthlyPauseEntity,
    ],
    migrations: [
      CreateAuth1786075200000,
      CreateChildren1786161600000,
      AddPublicLinkTokenHash1786161601000,
      CreateServicePlans1786248000000,
      CreateMonthlyCharges1786248001000,
      ExtendMonthlyCharges1786334400000,
      AddPublicHistoryLookups1786507200000,
    ],
  });
  await migration.initialize();
  try {
    await migration.runMigrations();
  } finally {
    await migration.destroy();
  }
  return target.toString();
}

import { execFileSync } from 'node:child_process';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import cookieParser from 'cookie-parser';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { HealthModule } from '../health/health.module';
import { ProblemExceptionFilter } from '../http/problem/problem-exception.filter';
import { AccessTokenGuard } from '../http/security/access-token.guard';
import { ContractSecurityService } from '../http/security/contract-security.service';
import { OpenApiModule } from '../openapi/open-api.module';
import { setupOpenApi } from '../openapi/setup-open-api';
import { loadEnvironmentFiles } from '../config/environment-files';
import { CreateAuth1786075200000 } from '../database/migrations/1786075200000-create-auth';
import { AuthModule } from './auth.module';
import { AdministratorEntity } from './infrastructure/administrator.entity';
import { AuthRepository } from './infrastructure/auth.repository';
import { RefreshSessionEntity } from './infrastructure/refresh-session.entity';
import { seedAdministrator } from './infrastructure/seed-administrator';

jest.setTimeout(120_000);

const ACCESS_SECRET = 'integration-access-secret-with-32-characters';
const ADMIN_PASSWORD = 'integration-admin-password';

describe('admin authentication with PostgreSQL', () => {
  let app: INestApplication;
  let database: DataSource;
  let databaseUrl: string;

  beforeAll(async () => {
    databaseUrl = await prepareTestDatabase();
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
            }),
          ],
        }),
        TypeOrmModule.forRoot({
          type: 'postgres',
          url: databaseUrl,
          synchronize: false,
          entities: [AdministratorEntity, RefreshSessionEntity],
        }),
        AuthModule,
        HealthModule,
        OpenApiModule,
      ],
      providers: [
        ContractSecurityService,
        { provide: APP_GUARD, useClass: AccessTokenGuard },
        { provide: APP_FILTER, useClass: ProblemExceptionFilter },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        forbidNonWhitelisted: true,
        transform: true,
        whitelist: true,
      }),
    );
    setupOpenApi(app);
    await app.init();
    database = app.get(DataSource);
  });

  beforeEach(async () => {
    await database.query(
      'TRUNCATE TABLE "refresh_sessions", "administrators" CASCADE',
    );
  });

  afterAll(async () => {
    await app?.close();
  });

  it('returns the exact session contract and persists only secret hashes', async () => {
    await seedAdministrator(database, ADMIN_PASSWORD);
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'admin', password: ADMIN_PASSWORD })
      .expect(200);

    expect(response.body).toEqual({
      accessToken: expect.any(String),
      tokenType: 'Bearer',
      expiresIn: 900,
      admin: { username: 'admin' },
    });
    const setCookie = cookieFrom(response);
    expect(setCookie.full).toContain('HttpOnly');
    expect(setCookie.full).toContain('Path=/api/auth');
    expect(setCookie.full).toContain('SameSite=Lax');
    expect(setCookie.full).not.toContain('Secure');

    const [administrator] = (await database.query(
      'SELECT password_hash FROM administrators',
    )) as { password_hash: string }[];
    const [session] = (await database.query(
      'SELECT token_hash FROM refresh_sessions',
    )) as { token_hash: string }[];
    expect(administrator.password_hash).toMatch(/^\$argon2id\$/);
    expect(administrator.password_hash).not.toContain(ADMIN_PASSWORD);
    expect(session.token_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(session.token_hash).not.toContain(setCookie.token);
  });

  it('makes unknown usernames and invalid passwords indistinguishable', async () => {
    await seedAdministrator(database, ADMIN_PASSWORD);
    const logSpy = jest.spyOn(Logger.prototype, 'error');
    const startedUnknown = performance.now();
    const unknown = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'missing', password: 'wrong-password-value' })
      .expect(401);
    const unknownDuration = performance.now() - startedUnknown;
    const startedInvalid = performance.now();
    const invalid = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'wrong-password-value' })
      .expect(401);
    const invalidDuration = performance.now() - startedInvalid;

    expect(unknown.body).toEqual(invalid.body);
    expect(unknown.body).toEqual({
      title: 'Authentication is required or invalid',
      status: 401,
      code: 'UNAUTHORIZED',
    });
    expect(unknown.headers['content-type']).toMatch(
      /application\/problem\+json/,
    );
    expect(Math.abs(unknownDuration - invalidDuration)).toBeLessThan(1_500);
    expect(JSON.stringify(logSpy.mock.calls)).not.toContain(
      'wrong-password-value',
    );
    logSpy.mockRestore();
  });

  it('rotates a refresh token at most once under concurrent use', async () => {
    const login = await loginAsAdmin(app, database);
    const [first, second] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/auth/refresh')
        .set('Cookie', login.cookie.header),
      request(app.getHttpServer())
        .post('/api/auth/refresh')
        .set('Cookie', login.cookie.header),
    ]);

    expect([first.status, second.status].sort()).toEqual([200, 401]);
    const winner = first.status === 200 ? first : second;
    const loser = first.status === 401 ? first : second;
    expect(cookieFrom(winner).token).not.toBe(login.cookie.token);
    expect(cookieFrom(loser).full).toContain('refresh_token=;');

    const sessions = (await database.query(
      'SELECT id, parent_session_id, revoked_at, rotated_at FROM refresh_sessions ORDER BY created_at',
    )) as {
      id: string;
      parent_session_id: string | null;
      revoked_at: Date | null;
      rotated_at: Date | null;
    }[];
    expect(sessions).toHaveLength(2);
    expect(sessions[0].revoked_at).not.toBeNull();
    expect(sessions[0].rotated_at).not.toBeNull();
    expect(sessions[1].parent_session_id).toBe(sessions[0].id);
    expect(sessions[1].revoked_at).toBeNull();

    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', login.cookie.header)
      .expect(401)
      .expect('Content-Type', /application\/problem\+json/);
  });

  it('rejects expired and malformed refresh tokens and clears their cookies', async () => {
    const login = await loginAsAdmin(app, database);
    await database.query(
      "UPDATE refresh_sessions SET expires_at = now() - interval '1 second'",
    );
    const expired = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', login.cookie.header)
      .expect(401);
    expect(cookieFrom(expired).full).toContain('refresh_token=;');

    const malformed = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Cookie', 'refresh_token=malformed')
      .expect(401);
    expect(cookieFrom(malformed).full).toContain('refresh_token=;');
  });

  it('revokes logout sessions, clears the cookie, and remains idempotent', async () => {
    const login = await loginAsAdmin(app, database);
    const logout = await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Cookie', login.cookie.header)
      .expect(204);
    expect(cookieFrom(logout).full).toContain('refresh_token=;');
    const [session] = (await database.query(
      'SELECT revoked_at FROM refresh_sessions',
    )) as { revoked_at: Date | null }[];
    expect(session.revoked_at).not.toBeNull();
    await request(app.getHttpServer()).post('/api/auth/logout').expect(204);
  });

  it('protects current-admin access while preserving contract-public routes', async () => {
    const login = await loginAsAdmin(app, database);
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid')
      .expect(401);
    await request(app.getHttpServer())
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.accessToken}`)
      .expect(200)
      .expect({ username: 'admin' });
    await request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect({ status: 'ok' });
    await request(app.getHttpServer()).get('/api/openapi.yaml').expect(200);
    await request(app.getHttpServer()).get('/swagger/').expect(200);
  });

  it('enforces repository uniqueness and transactional revocation', async () => {
    await seedAdministrator(database, ADMIN_PASSWORD);
    const repository = app.get(AuthRepository);
    const administrator = await repository.findAdministratorByUsername('admin');
    const input = {
      tokenHash: 'a'.repeat(64),
      expiresAt: new Date(Date.now() + 60_000),
      ipAddress: null,
      userAgent: null,
    };
    await repository.createLoginSession(administrator!.id, input);
    await expect(
      repository.createLoginSession(administrator!.id, input),
    ).rejects.toMatchObject({ driverError: { code: '23505' } });
    await repository.revokeSession(input.tokenHash, new Date());
    const [session] = (await database.query(
      'SELECT revoked_at FROM refresh_sessions WHERE token_hash = $1',
      [input.tokenHash],
    )) as { revoked_at: Date | null }[];
    expect(session.revoked_at).not.toBeNull();
  });

  it('runs the seed command idempotently without exposing or changing its password', async () => {
    const firstPassword = 'first-cli-password-value';
    const secondPassword = 'second-cli-password-value';
    const firstOutput = runSeedCommand(databaseUrl, firstPassword);
    const [first] = (await database.query(
      "SELECT password_hash FROM administrators WHERE username = 'admin'",
    )) as { password_hash: string }[];
    const secondOutput = runSeedCommand(databaseUrl, secondPassword);
    const [second] = (await database.query(
      "SELECT password_hash FROM administrators WHERE username = 'admin'",
    )) as { password_hash: string }[];
    expect(first.password_hash).toBe(second.password_hash);
    expect(firstOutput + secondOutput).not.toContain(firstPassword);
    expect(firstOutput + secondOutput).not.toContain(secondPassword);
    expect(
      await database.getRepository(AdministratorEntity).countBy({
        username: 'admin',
      }),
    ).toBe(1);
  });
});

async function loginAsAdmin(app: INestApplication, database: DataSource) {
  await seedAdministrator(database, ADMIN_PASSWORD);
  const response = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ username: 'admin', password: ADMIN_PASSWORD })
    .expect(200);
  return {
    accessToken: response.body.accessToken as string,
    cookie: cookieFrom(response),
  };
}

function cookieFrom(response: request.Response) {
  const header = (response.headers['set-cookie'] as unknown as string[])[0];
  const pair = header.split(';')[0];
  return {
    full: header,
    header: pair,
    token: pair.slice('refresh_token='.length),
  };
}

function runSeedCommand(databaseUrl: string, password: string): string {
  return execFileSync(
    process.execPath,
    ['-r', 'ts-node/register', 'src/auth/infrastructure/seed-admin.ts'],
    {
      cwd: process.cwd(),
      encoding: 'utf8',
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl,
        DB_SSL: 'false',
        JWT_ACCESS_SECRET: ACCESS_SECRET,
        AUTH_REFRESH_TTL_DAYS: '30',
        AUTH_COOKIE_SECURE: 'false',
        PROFESSIONAL_NAME: 'Test Professional',
        ADMIN_SEED_PASSWORD: password,
      },
    },
  );
}

async function prepareTestDatabase(): Promise<string> {
  const loaded = loadEnvironmentFiles({});
  const sourceUrl = process.env.TEST_DATABASE_URL ?? loaded.DATABASE_URL;
  if (!sourceUrl)
    throw new Error('DATABASE_URL is required for PostgreSQL tests.');
  const target = new URL(sourceUrl);
  if (!process.env.TEST_DATABASE_URL) {
    const sourceDatabase = target.pathname.slice(1);
    target.pathname = `/${sourceDatabase}_auth_test`;
  }
  const databaseName = target.pathname.slice(1);
  if (!/^[A-Za-z0-9_]+$/.test(databaseName)) {
    throw new Error('Test database name contains unsupported characters.');
  }

  const administrative = new URL(sourceUrl);
  administrative.pathname = '/postgres';
  const adminDataSource = new DataSource({
    type: 'postgres',
    url: administrative.toString(),
  });
  await adminDataSource.initialize();
  try {
    const existing = (await adminDataSource.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [databaseName],
    )) as unknown[];
    if (existing.length === 0) {
      await adminDataSource.query(`CREATE DATABASE "${databaseName}"`);
    }
  } finally {
    await adminDataSource.destroy();
  }

  const migrationDataSource = new DataSource({
    type: 'postgres',
    url: target.toString(),
    synchronize: false,
    entities: [AdministratorEntity, RefreshSessionEntity],
    migrations: [CreateAuth1786075200000],
  });
  await migrationDataSource.initialize();
  try {
    await migrationDataSource.runMigrations();
  } finally {
    await migrationDataSource.destroy();
  }
  return target.toString();
}

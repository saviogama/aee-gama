import { validateEnvironment } from './environment';

describe('backend environment', () => {
  it('accepts a PostgreSQL URL and applies safe local defaults', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: 'postgresql://user:password@localhost:5432/aee_gama',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        PROFESSIONAL_NAME: 'Professional Name',
      }),
    ).toMatchObject({
      PORT: 8080,
      DB_SSL: false,
      CORS_ORIGIN: 'http://127.0.0.1:4173',
    });
  });

  it('derives the local database URL from the Compose configuration', () => {
    expect(
      validateEnvironment({
        POSTGRES_DB: 'aee_gama',
        POSTGRES_USER: 'local user',
        POSTGRES_PASSWORD: 'p@ssword',
        POSTGRES_HOST: '127.0.0.1',
        POSTGRES_PORT: '15432',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        PROFESSIONAL_NAME: 'Professional Name',
      }).DATABASE_URL,
    ).toBe('postgresql://local%20user:p%40ssword@127.0.0.1:15432/aee_gama');
  });

  it('prioritizes an explicit database URL over local Compose values', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: 'postgresql://remote:password@database:5432/production',
        POSTGRES_DB: 'aee_gama',
        POSTGRES_USER: 'local',
        POSTGRES_PASSWORD: 'local',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        PROFESSIONAL_NAME: 'Professional Name',
      }).DATABASE_URL,
    ).toBe('postgresql://remote:password@database:5432/production');
  });

  it('rejects missing or non-PostgreSQL database URLs', () => {
    expect(() => validateEnvironment({})).toThrow(
      'DATABASE_URL or POSTGRES_DB, POSTGRES_USER, and POSTGRES_PASSWORD must be provided.',
    );
    expect(() =>
      validateEnvironment({
        DATABASE_URL: 'https://example.com/database',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
      }),
    ).toThrow('DATABASE_URL must use the postgres or postgresql protocol.');
  });

  it('validates the local PostgreSQL port', () => {
    expect(() =>
      validateEnvironment({
        POSTGRES_DB: 'aee_gama',
        POSTGRES_USER: 'local',
        POSTGRES_PASSWORD: 'local',
        POSTGRES_PORT: '70000',
      }),
    ).toThrow('POSTGRES_PORT must be an integer between 1 and 65535.');
  });

  it('validates authentication configuration', () => {
    const database = {
      DATABASE_URL: 'postgresql://user:password@localhost:5432/aee_gama',
      PROFESSIONAL_NAME: 'Professional Name',
    };
    expect(() => validateEnvironment(database)).toThrow(
      'JWT_ACCESS_SECRET must contain at least 32 characters.',
    );
    expect(() =>
      validateEnvironment({
        ...database,
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        AUTH_REFRESH_TTL_DAYS: 0,
      }),
    ).toThrow('AUTH_REFRESH_TTL_DAYS must be a positive integer.');
    expect(() =>
      validateEnvironment({
        ...database,
        JWT_ACCESS_SECRET: 'a'.repeat(32),
        AUTH_COOKIE_SECURE: 'sometimes',
      }),
    ).toThrow('AUTH_COOKIE_SECURE must be true or false.');
  });

  it('validates and normalizes professional receipt configuration', () => {
    const base = {
      DATABASE_URL: 'postgresql://user:password@localhost:5432/aee_gama',
      JWT_ACCESS_SECRET: 'a'.repeat(32),
      PROFESSIONAL_NAME: '  Dra. Ana  ',
      PROFESSIONAL_REGISTRATION: '  CRP 123  ',
      PROFESSIONAL_SIGNATURE_IMAGE_URL: 'https://assets.example/signature.png',
    };
    expect(validateEnvironment(base)).toMatchObject({
      PROFESSIONAL_NAME: 'Dra. Ana',
      PROFESSIONAL_REGISTRATION: 'CRP 123',
      PROFESSIONAL_SIGNATURE_IMAGE_URL: 'https://assets.example/signature.png',
    });
    expect(() =>
      validateEnvironment({ ...base, PROFESSIONAL_NAME: ' ' }),
    ).toThrow('PROFESSIONAL_NAME must not be empty.');
    expect(() =>
      validateEnvironment({
        ...base,
        PROFESSIONAL_SIGNATURE_IMAGE_URL: 'file:///signature.png',
      }),
    ).toThrow(
      'PROFESSIONAL_SIGNATURE_IMAGE_URL must use the http or https protocol.',
    );
  });
});

import { validateEnvironment } from './environment';

describe('backend environment', () => {
  it('accepts a PostgreSQL URL and applies safe local defaults', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: 'postgresql://user:password@localhost:5432/aee_gama',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
      }),
    ).toMatchObject({
      PORT: 8080,
      DB_SSL: false,
      CORS_ORIGIN: 'http://127.0.0.1:4173',
    });
  });

  it('rejects missing or non-PostgreSQL database URLs', () => {
    expect(() => validateEnvironment({})).toThrow(
      'DATABASE_URL must be a valid PostgreSQL URL.',
    );
    expect(() =>
      validateEnvironment({
        DATABASE_URL: 'https://example.com/database',
        JWT_ACCESS_SECRET: 'a'.repeat(32),
      }),
    ).toThrow('DATABASE_URL must use the postgres or postgresql protocol.');
  });

  it('validates authentication configuration', () => {
    const database = {
      DATABASE_URL: 'postgresql://user:password@localhost:5432/aee_gama',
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
});

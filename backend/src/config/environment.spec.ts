import { validateEnvironment } from './environment';

describe('backend environment', () => {
  it('accepts a PostgreSQL URL and applies safe local defaults', () => {
    expect(
      validateEnvironment({
        DATABASE_URL: 'postgresql://user:password@localhost:5432/aee_gama',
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
      validateEnvironment({ DATABASE_URL: 'https://example.com/database' }),
    ).toThrow('DATABASE_URL must use the postgres or postgresql protocol.');
  });
});

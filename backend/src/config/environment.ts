export type Environment = {
  PORT: number;
  DATABASE_URL: string;
  DB_SSL: boolean;
  CORS_ORIGIN: string;
};

export function validateEnvironment(
  input: Record<string, unknown>,
): Record<string, unknown> & Environment {
  const port = Number(input.PORT ?? 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  const databaseUrl = String(input.DATABASE_URL ?? '');
  let parsedDatabaseUrl: URL;
  try {
    parsedDatabaseUrl = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL URL.');
  }
  if (!['postgres:', 'postgresql:'].includes(parsedDatabaseUrl.protocol)) {
    throw new Error(
      'DATABASE_URL must use the postgres or postgresql protocol.',
    );
  }

  const dbSslValue = String(input.DB_SSL ?? 'false').toLowerCase();
  if (!['true', 'false'].includes(dbSslValue)) {
    throw new Error('DB_SSL must be true or false.');
  }

  const corsOrigin = String(input.CORS_ORIGIN ?? 'http://127.0.0.1:4173');
  try {
    new URL(corsOrigin);
  } catch {
    throw new Error('CORS_ORIGIN must be a valid URL.');
  }

  return {
    ...input,
    PORT: port,
    DATABASE_URL: databaseUrl,
    DB_SSL: dbSslValue === 'true',
    CORS_ORIGIN: corsOrigin,
  };
}

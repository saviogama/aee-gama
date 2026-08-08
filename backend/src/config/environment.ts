export type Environment = {
  PORT: number;
  DATABASE_URL: string;
  DB_SSL: boolean;
  CORS_ORIGIN: string;
  JWT_ACCESS_SECRET: string;
  AUTH_REFRESH_TTL_DAYS: number;
  AUTH_COOKIE_SECURE: boolean;
  PUBLIC_APP_URL: string;
  PROFESSIONAL_NAME: string;
  PROFESSIONAL_REGISTRATION: string | null;
  PROFESSIONAL_SIGNATURE_IMAGE_URL: string | null;
};

export function resolveDatabaseUrl(input: Record<string, unknown>): string {
  const explicitUrl = String(input.DATABASE_URL ?? '').trim();
  if (explicitUrl) {
    return explicitUrl;
  }

  const database = String(input.POSTGRES_DB ?? '').trim();
  const username = String(input.POSTGRES_USER ?? '').trim();
  const password = String(input.POSTGRES_PASSWORD ?? '');
  const hostname = String(input.POSTGRES_HOST ?? '127.0.0.1').trim();
  const port = Number(input.POSTGRES_PORT ?? 5432);

  if (!database || !username || !password) {
    throw new Error(
      'DATABASE_URL or POSTGRES_DB, POSTGRES_USER, and POSTGRES_PASSWORD must be provided.',
    );
  }
  if (!hostname) {
    throw new Error('POSTGRES_HOST must not be empty.');
  }
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('POSTGRES_PORT must be an integer between 1 and 65535.');
  }

  const url = new URL('postgresql://127.0.0.1');
  url.username = username;
  url.password = password;
  url.hostname = hostname;
  url.port = String(port);
  url.pathname = database;
  return url.toString();
}

export function validateEnvironment(
  input: Record<string, unknown>,
): Record<string, unknown> & Environment {
  const port = Number(input.PORT ?? 8080);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  const databaseUrl = resolveDatabaseUrl(input);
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

  const jwtAccessSecret = String(input.JWT_ACCESS_SECRET ?? '');
  if (jwtAccessSecret.length < 32) {
    throw new Error('JWT_ACCESS_SECRET must contain at least 32 characters.');
  }

  const refreshTtlDays = Number(input.AUTH_REFRESH_TTL_DAYS ?? 30);
  if (!Number.isInteger(refreshTtlDays) || refreshTtlDays < 1) {
    throw new Error('AUTH_REFRESH_TTL_DAYS must be a positive integer.');
  }

  const cookieSecureValue = String(
    input.AUTH_COOKIE_SECURE ?? 'false',
  ).toLowerCase();
  if (!['true', 'false'].includes(cookieSecureValue)) {
    throw new Error('AUTH_COOKIE_SECURE must be true or false.');
  }

  const publicAppUrl = String(input.PUBLIC_APP_URL ?? 'http://127.0.0.1:4173');
  let parsedPublicAppUrl: URL;
  try {
    parsedPublicAppUrl = new URL(publicAppUrl);
  } catch {
    throw new Error('PUBLIC_APP_URL must be a valid URL.');
  }
  if (!['http:', 'https:'].includes(parsedPublicAppUrl.protocol)) {
    throw new Error('PUBLIC_APP_URL must use the http or https protocol.');
  }

  const professionalName = String(input.PROFESSIONAL_NAME ?? '').trim();
  if (!professionalName) {
    throw new Error('PROFESSIONAL_NAME must not be empty.');
  }
  const professionalRegistration =
    String(input.PROFESSIONAL_REGISTRATION ?? '').trim() || null;
  const signatureImageUrl =
    String(input.PROFESSIONAL_SIGNATURE_IMAGE_URL ?? '').trim() || null;
  if (signatureImageUrl) {
    let parsedSignatureUrl: URL;
    try {
      parsedSignatureUrl = new URL(signatureImageUrl);
    } catch {
      throw new Error('PROFESSIONAL_SIGNATURE_IMAGE_URL must be a valid URL.');
    }
    if (!['http:', 'https:'].includes(parsedSignatureUrl.protocol)) {
      throw new Error(
        'PROFESSIONAL_SIGNATURE_IMAGE_URL must use the http or https protocol.',
      );
    }
  }

  return {
    ...input,
    PORT: port,
    DATABASE_URL: databaseUrl,
    DB_SSL: dbSslValue === 'true',
    CORS_ORIGIN: corsOrigin,
    JWT_ACCESS_SECRET: jwtAccessSecret,
    AUTH_REFRESH_TTL_DAYS: refreshTtlDays,
    AUTH_COOKIE_SECURE: cookieSecureValue === 'true',
    PUBLIC_APP_URL: publicAppUrl.replace(/\/$/, ''),
    PROFESSIONAL_NAME: professionalName,
    PROFESSIONAL_REGISTRATION: professionalRegistration,
    PROFESSIONAL_SIGNATURE_IMAGE_URL: signatureImageUrl,
  };
}

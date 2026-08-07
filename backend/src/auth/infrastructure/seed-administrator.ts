import type { DataSource } from 'typeorm';
import { AdministratorEntity } from './administrator.entity';
import { PasswordHasher } from './password-hasher';

export type SeedAdministratorResult = 'created' | 'existing';

export async function seedAdministrator(
  dataSource: DataSource,
  password: string,
): Promise<SeedAdministratorResult> {
  if (password.length < 12) {
    throw new Error('ADMIN_SEED_PASSWORD must contain at least 12 characters.');
  }

  const administrators = dataSource.getRepository(AdministratorEntity);
  if (await administrators.existsBy({ username: 'admin' })) return 'existing';

  const passwordHash = await new PasswordHasher().hash(password);
  try {
    await administrators.insert({ username: 'admin', passwordHash });
    return 'created';
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'driverError' in error &&
      (error.driverError as { code?: string }).code === '23505'
    ) {
      return 'existing';
    }
    throw error;
  }
}

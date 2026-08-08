import type { DataSource } from 'typeorm';
import { validateAdminSeedPassword } from './admin-seed-password';
import { AdministratorEntity } from './administrator.entity';
import { PasswordHasher } from './password-hasher';

export type SeedAdministratorResult = 'created' | 'existing';

export async function seedAdministrator(
  dataSource: DataSource,
  password: string,
): Promise<SeedAdministratorResult> {
  validateAdminSeedPassword(password);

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

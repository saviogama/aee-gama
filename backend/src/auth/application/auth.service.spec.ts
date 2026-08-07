import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import type { AuthRepository } from '../infrastructure/auth.repository';
import type { AuthTokenService } from '../infrastructure/auth-token.service';
import type { PasswordHasher } from '../infrastructure/password-hasher';
import { AuthService } from './auth.service';

describe('AuthService credential failures', () => {
  const audit = { ipAddress: null, userAgent: null };

  it('performs one password verification and returns the same error for both failures', async () => {
    const repository = {
      findAdministratorByUsername: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: '00000000-0000-0000-0000-000000000001',
          username: 'admin',
          passwordHash: 'stored-hash',
        }),
    } as unknown as AuthRepository;
    const passwordHasher = {
      verify: jest.fn().mockResolvedValue(false),
    } as unknown as PasswordHasher;
    const service = new AuthService(
      repository,
      passwordHasher,
      {} as AuthTokenService,
      new ConfigService({ AUTH_REFRESH_TTL_DAYS: 30 }),
    );

    const unknown = service.login('unknown', 'wrong', audit);
    const invalid = service.login('admin', 'wrong', audit);
    await expect(unknown).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(invalid).rejects.toBeInstanceOf(UnauthorizedException);
    expect(passwordHasher.verify).toHaveBeenNthCalledWith(
      1,
      'wrong',
      undefined,
    );
    expect(passwordHasher.verify).toHaveBeenNthCalledWith(
      2,
      'wrong',
      'stored-hash',
    );
  });
});

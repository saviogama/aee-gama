import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthTokenService } from './auth-token.service';

describe('AuthTokenService', () => {
  const service = new AuthTokenService(
    new JwtService(),
    new ConfigService({ JWT_ACCESS_SECRET: 's'.repeat(32) }),
  );

  it('issues and verifies a short-lived administrator access token', async () => {
    const admin = {
      id: '00000000-0000-0000-0000-000000000001',
      username: 'admin',
    };
    const token = await service.issueAccessToken(admin);
    expect(token).not.toContain(admin.username);
    await expect(service.verifyAccessToken(token)).resolves.toEqual(admin);
    expect(service.accessTokenTtlSeconds).toBe(900);
  });

  it('creates opaque refresh tokens and only exposes their hashes to storage', () => {
    const first = service.createRefreshToken();
    const second = service.createRefreshToken();
    expect(first.plaintext).toHaveLength(43);
    expect(first.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(first.hash).not.toContain(first.plaintext);
    expect(second.plaintext).not.toBe(first.plaintext);
    expect(service.hashRefreshToken('malformed')).toBeNull();
  });
});

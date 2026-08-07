import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

const ACCESS_TOKEN_TTL_SECONDS = 900;
const REFRESH_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export type AuthenticatedAdministrator = {
  id: string;
  username: string;
};

type AccessTokenPayload = {
  sub: string;
  username: string;
  type: 'access';
};

@Injectable()
export class AuthTokenService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async issueAccessToken(admin: AuthenticatedAdministrator): Promise<string> {
    return this.jwtService.signAsync(
      { sub: admin.id, username: admin.username, type: 'access' },
      {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: ACCESS_TOKEN_TTL_SECONDS,
        issuer: 'aee-gama',
        audience: 'aee-gama-admin',
      },
    );
  }

  async verifyAccessToken(
    token: string,
  ): Promise<AuthenticatedAdministrator | null> {
    try {
      const payload = await this.jwtService.verifyAsync<AccessTokenPayload>(
        token,
        {
          secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
          issuer: 'aee-gama',
          audience: 'aee-gama-admin',
        },
      );
      if (
        payload.type !== 'access' ||
        typeof payload.sub !== 'string' ||
        typeof payload.username !== 'string'
      ) {
        return null;
      }
      return { id: payload.sub, username: payload.username };
    } catch {
      return null;
    }
  }

  createRefreshToken(): { plaintext: string; hash: string } {
    const plaintext = randomBytes(32).toString('base64url');
    return { plaintext, hash: this.hashRefreshToken(plaintext)! };
  }

  hashRefreshToken(token: string): string | null {
    if (!REFRESH_TOKEN_PATTERN.test(token)) return null;
    return createHash('sha256').update(token, 'utf8').digest('hex');
  }

  get accessTokenTtlSeconds(): number {
    return ACCESS_TOKEN_TTL_SECONDS;
  }
}

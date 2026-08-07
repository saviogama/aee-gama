import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { components } from '../../openapi/generated/schema';
import { AuthRepository } from '../infrastructure/auth.repository';
import {
  AuthTokenService,
  type AuthenticatedAdministrator,
} from '../infrastructure/auth-token.service';
import { PasswordHasher } from '../infrastructure/password-hasher';

type AuthSession = components['schemas']['AuthSession'];

export type RequestAudit = {
  ipAddress: string | null;
  userAgent: string | null;
};

export type SessionWithRefreshToken = {
  session: AuthSession;
  refreshToken: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: AuthTokenService,
    private readonly config: ConfigService,
  ) {}

  async login(
    username: string,
    password: string,
    audit: RequestAudit,
  ): Promise<SessionWithRefreshToken> {
    const administrator =
      await this.repository.findAdministratorByUsername(username);
    const credentialsValid = await this.passwordHasher.verify(
      password,
      administrator?.passwordHash,
    );
    if (!administrator || !credentialsValid) throw new UnauthorizedException();

    const refresh = this.tokens.createRefreshToken();
    await this.repository.createLoginSession(administrator.id, {
      tokenHash: refresh.hash,
      expiresAt: this.refreshExpiry(),
      ...audit,
    });
    return {
      session: await this.createAuthSession(administrator),
      refreshToken: refresh.plaintext,
    };
  }

  async refresh(
    presentedToken: string | undefined,
    audit: RequestAudit,
  ): Promise<SessionWithRefreshToken> {
    const presentedTokenHash = presentedToken
      ? this.tokens.hashRefreshToken(presentedToken)
      : null;
    if (!presentedTokenHash) throw new UnauthorizedException();

    const replacement = this.tokens.createRefreshToken();
    const administrator = await this.repository.rotateSession(
      presentedTokenHash,
      {
        tokenHash: replacement.hash,
        expiresAt: this.refreshExpiry(),
        ...audit,
      },
      new Date(),
    );
    if (!administrator) throw new UnauthorizedException();

    return {
      session: await this.createAuthSession(administrator),
      refreshToken: replacement.plaintext,
    };
  }

  async logout(presentedToken: string | undefined): Promise<void> {
    const tokenHash = presentedToken
      ? this.tokens.hashRefreshToken(presentedToken)
      : null;
    if (tokenHash) await this.repository.revokeSession(tokenHash, new Date());
  }

  async getCurrentAdministrator(
    authenticated: AuthenticatedAdministrator,
  ): Promise<components['schemas']['Admin']> {
    const administrator = await this.repository.findAdministratorById(
      authenticated.id,
    );
    if (!administrator) throw new UnauthorizedException();
    return { username: administrator.username };
  }

  private async createAuthSession(
    administrator: AuthenticatedAdministrator,
  ): Promise<AuthSession> {
    return {
      accessToken: await this.tokens.issueAccessToken(administrator),
      tokenType: 'Bearer',
      expiresIn: this.tokens.accessTokenTtlSeconds,
      admin: { username: administrator.username },
    };
  }

  private refreshExpiry(): Date {
    const days = this.config.getOrThrow<number>('AUTH_REFRESH_TTL_DAYS');
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  }
}

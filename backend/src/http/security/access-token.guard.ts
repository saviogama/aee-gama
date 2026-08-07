import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthTokenService } from '../../auth/infrastructure/auth-token.service';
import { ContractSecurityService } from './contract-security.service';
import { IS_PUBLIC_KEY } from './public.decorator';

type AuthenticatedRequest = Request & {
  authenticatedAdministrator?: { id: string; username: string };
};

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly contractSecurity: ContractSecurityService,
    private readonly tokens: AuthTokenService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const explicitlyPublic = this.reflector.getAllAndOverride<boolean>(
      IS_PUBLIC_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (explicitlyPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (
      this.contractSecurity.requirementFor(
        request.method,
        request.originalUrl,
      ) !== 'bearer'
    ) {
      return true;
    }

    const authorization = request.get('authorization');
    const match = authorization?.match(/^Bearer ([^\s]+)$/);
    if (!match) throw new UnauthorizedException();
    const administrator = await this.tokens.verifyAccessToken(match[1]);
    if (!administrator) throw new UnauthorizedException();
    request.authenticatedAdministrator = administrator;
    return true;
  }
}

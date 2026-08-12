import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';

const HEADER_NAME = 'x-cron-secret';

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

@Injectable()
export class CronSecretGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const headerValues = request.rawHeaders.filter(
      (_, index) =>
        index % 2 === 0 &&
        request.rawHeaders[index]?.toLowerCase() === HEADER_NAME,
    );
    const supplied = request.headers[HEADER_NAME];

    if (headerValues.length !== 1 || typeof supplied !== 'string') {
      throw new UnauthorizedException();
    }

    const expected = this.config.getOrThrow<string>('CRON_SECRET');
    if (!timingSafeEqual(digest(supplied), digest(expected))) {
      throw new UnauthorizedException();
    }
    return true;
  }
}

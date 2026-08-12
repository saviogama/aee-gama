import type { ExecutionContext } from '@nestjs/common';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { CronSecretGuard } from './cron-secret.guard';

const secret = 'scheduler-secret-with-at-least-32-characters';

describe('CronSecretGuard', () => {
  const guard = new CronSecretGuard(new ConfigService({ CRON_SECRET: secret }));

  it('accepts exactly one matching scheduler header', () => {
    expect(guard.canActivate(contextWith([secret]))).toBe(true);
  });

  it.each([
    ['missing', []],
    ['invalid', ['not-the-secret']],
    ['repeated', [secret, secret]],
  ])('rejects a %s scheduler header', (_, values) => {
    expect(() => guard.canActivate(contextWith(values))).toThrow(
      UnauthorizedException,
    );
  });
});

function contextWith(values: string[]): ExecutionContext {
  const rawHeaders = values.flatMap((value) => ['X-Cron-Secret', value]);
  const request = {
    rawHeaders,
    headers: {
      'x-cron-secret': values.length === 0 ? undefined : values.join(', '),
    },
  } as unknown as Request;
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

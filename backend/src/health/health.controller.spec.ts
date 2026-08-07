import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('returns the exact health payload', () => {
    expect(new HealthController().getHealth()).toEqual({ status: 'ok' });
  });
});

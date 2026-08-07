import type { components, operations } from './generated/schema';
import { parseCanonicalOpenApi } from './canonical-open-api';

describe('canonical payment confirmation contract', () => {
  it('defines the approved operation and complete response matrix', () => {
    const operation =
      parseCanonicalOpenApi().paths[
        '/monthly-charges/{monthlyChargeId}/payment'
      ]?.post;
    expect(operation?.operationId).toBe('confirmMonthlyChargePayment');
    for (const status of ['201', '401', '404', '409', '422', '500']) {
      expect(operation?.responses).toHaveProperty(status);
    }
  });

  it('uses generated request and response transport types', () => {
    const input: components['schemas']['PaymentInput'] = {
      paidOn: '2026-08-07',
      irreversibleConfirmation: true,
    };
    const operation: keyof operations = 'confirmMonthlyChargePayment';
    const confirmation: components['schemas']['PaymentConfirmation'] | null =
      null;
    expect({ input, operation, confirmation }).toBeDefined();
  });
});

import type { components, operations } from './generated/schema';
import { parseCanonicalOpenApi } from './canonical-open-api';

describe('canonical monthly-charge contract', () => {
  it('defines all seven approved operations and responses', () => {
    const contract = parseCanonicalOpenApi();
    const expected = [
      [
        '/monthly-confirmations',
        'get',
        'listPendingMonthlyConfirmations',
        ['200', '401', '500'],
      ],
      [
        '/service-plans/{servicePlanId}/monthly-confirmations',
        'post',
        'confirmMonthlyService',
        ['201', '401', '404', '409', '422', '500'],
      ],
      [
        '/service-plans/{servicePlanId}/monthly-pauses',
        'post',
        'pauseMonthlyService',
        ['201', '401', '404', '409', '422', '500'],
      ],
      ['/monthly-charges', 'get', 'listMonthlyCharges', ['200', '401', '500']],
      [
        '/monthly-charges/{monthlyChargeId}',
        'get',
        'getMonthlyCharge',
        ['200', '401', '404', '500'],
      ],
      [
        '/monthly-charges/{monthlyChargeId}',
        'patch',
        'updateMonthlyCharge',
        ['200', '401', '404', '409', '422', '500'],
      ],
      [
        '/monthly-charges/{monthlyChargeId}/cancel',
        'post',
        'cancelMonthlyCharge',
        ['200', '401', '404', '409', '500'],
      ],
    ] as const;
    for (const [path, method, operationId, statuses] of expected) {
      const operation = contract.paths[path]?.[method];
      expect(operation?.operationId).toBe(operationId);
      for (const status of statuses)
        expect(operation?.responses).toHaveProperty(status);
    }
  });

  it('uses generated money, decision, and update transport types', () => {
    const confirmation: components['schemas']['MonthlyConfirmationInput'] = {
      referenceMonth: '2026-08',
      effectiveSessions: 4,
      totalAmount: { amount: '850.00', currency: 'BRL' },
    };
    const pause: components['schemas']['MonthlyPauseInput'] = {
      referenceMonth: '2026-08',
      reason: null,
    };
    const update: components['schemas']['MonthlyChargeUpdate'] = {
      totalAmount: { amount: '900.00', currency: 'BRL' },
    };
    const operations: (keyof operations)[] = [
      'listPendingMonthlyConfirmations',
      'confirmMonthlyService',
      'pauseMonthlyService',
      'listMonthlyCharges',
      'getMonthlyCharge',
      'updateMonthlyCharge',
      'cancelMonthlyCharge',
    ];
    expect({ confirmation, pause, update, operations }).toBeDefined();
  });
});

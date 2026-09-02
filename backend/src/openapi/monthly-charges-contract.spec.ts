import type { components, operations } from './generated/schema';
import { parseCanonicalOpenApi } from './canonical-open-api';

describe('canonical monthly-charge contract', () => {
  it('exposes only immutable charge list, detail, and cancel operations', () => {
    const contract = parseCanonicalOpenApi();
    const expected = [
      ['/monthly-charges', 'get', 'listMonthlyCharges', ['200', '401', '500']],
      [
        '/monthly-charges/{monthlyChargeId}',
        'get',
        'getMonthlyCharge',
        ['200', '401', '404', '500'],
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
    expect(contract.paths).not.toHaveProperty('/monthly-confirmations');
    expect(
      contract.paths['/monthly-charges/{monthlyChargeId}'],
    ).not.toHaveProperty('patch');

    const charge: components['schemas']['MonthlyCharge'] | null = null;
    const operationIds: (keyof operations)[] = [
      'listMonthlyCharges',
      'getMonthlyCharge',
      'cancelMonthlyCharge',
    ];
    expect({ charge, operationIds }).toBeDefined();
  });
});

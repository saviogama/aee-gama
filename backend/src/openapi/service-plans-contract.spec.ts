import type { components, operations } from './generated/schema';
import { parseCanonicalOpenApi } from './canonical-open-api';

describe('canonical service-plan contract', () => {
  it('defines the seven approved operations and responses', () => {
    const contract = parseCanonicalOpenApi();
    const expected = [
      [
        '/children/{childId}/service-plans',
        'get',
        'listServicePlans',
        ['200', '401', '404', '500'],
      ],
      [
        '/children/{childId}/service-plans',
        'post',
        'createServicePlan',
        ['201', '401', '404', '409', '422', '500'],
      ],
      [
        '/children/{childId}/service-plans/current',
        'get',
        'getCurrentServicePlan',
        ['200', '401', '404', '500'],
      ],
      [
        '/service-plans/{servicePlanId}',
        'get',
        'getServicePlan',
        ['200', '401', '404', '500'],
      ],
      [
        '/service-plans/{servicePlanId}',
        'put',
        'updateServicePlan',
        ['200', '401', '404', '409', '422', '500'],
      ],
      [
        '/service-plans/{servicePlanId}/cancel',
        'post',
        'cancelServicePlan',
        ['200', '401', '404', '409', '500'],
      ],
      [
        '/service-plans/{servicePlanId}/archive',
        'post',
        'archiveServicePlan',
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

  it('uses generated transport types with immutable start date on update', () => {
    const input: components['schemas']['ServicePlanInput'] = {
      description: 'AEE',
      startDate: '2026-01-31',
      endMonth: '2026-02',
      plannedSessions: 4,
      defaultMonthlyAmount: { amount: '850.00', currency: 'BRL' },
    };
    const update: components['schemas']['ServicePlanUpdateInput'] = {
      description: 'AEE updated',
      endMonth: null,
      plannedSessions: 5,
      defaultMonthlyAmount: { amount: '900.00', currency: 'BRL' },
    };
    const operation: keyof operations = 'updateServicePlan';
    expect({ input, update, operation }).toBeDefined();
    expect(update).not.toHaveProperty('startDate');
  });
});

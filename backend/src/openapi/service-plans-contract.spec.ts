import type { components, operations } from './generated/schema';
import { parseCanonicalOpenApi } from './canonical-open-api';

describe('canonical service-plan contract', () => {
  it('defines the plan and closing operations and responses', () => {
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
      [
        '/internal/jobs/close-service-plans',
        'post',
        'closeServicePlans',
        ['200', '401', '500'],
      ],
    ] as const;
    for (const [path, method, operationId, statuses] of expected) {
      const operation = contract.paths[path]?.[method];
      expect(operation?.operationId).toBe(operationId);
      for (const status of statuses)
        expect(operation?.responses).toHaveProperty(status);
    }
  });

  it('uses generated transport types with dated sessions on update', () => {
    const input: components['schemas']['ServicePlanInput'] = {
      description: 'AEE',
      startDate: '2026-09-01',
    };
    const update: components['schemas']['ServicePlanUpdateInput'] = {
      description: 'AEE updated',
      totalAmount: { amount: '900.00', currency: 'BRL' },
      sessionDates: ['2026-09-15'],
    };
    const operation: keyof operations = 'updateServicePlan';
    expect({ input, update, operation }).toBeDefined();
    expect(update).not.toHaveProperty('startDate');
    expect(input).not.toHaveProperty('totalAmount');
  });
});

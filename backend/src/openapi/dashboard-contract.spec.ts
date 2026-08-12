import type { components, operations } from './generated/schema';
import { parseCanonicalOpenApi } from './canonical-open-api';

describe('canonical dashboard contract', () => {
  it('defines the authenticated summary operation and generated response', () => {
    const contract = parseCanonicalOpenApi();
    const operation = contract.paths['/dashboard']?.get;
    expect(operation?.operationId).toBe('getDashboardSummary');
    expect(operation?.security).toBeUndefined();
    expect(operation?.responses).toEqual(
      expect.objectContaining({
        '200': expect.anything(),
        '401': expect.anything(),
      }),
    );

    const summary: components['schemas']['DashboardSummary'] = {
      month: '2026-08',
      activeServicePlans: 0,
      activeServicePlansTrend: Array.from({ length: 12 }, (_, index) => ({
        month: new Date(Date.UTC(2025, index + 8, 1))
          .toISOString()
          .slice(0, 7),
        count: 0,
      })),
      expectedRevenue: { amount: '0.00', currency: 'BRL' },
      receivedRevenue: { amount: '0.00', currency: 'BRL' },
      openCharges: 0,
      overdueCharges: 0,
      paidChargesForMonth: 0,
      pendingMonthlyConfirmations: 0,
    };
    const operationId: keyof operations = 'getDashboardSummary';
    expect({ summary, operationId }).toBeDefined();
  });
});

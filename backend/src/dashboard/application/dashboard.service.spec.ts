import type { DataSource, EntityManager } from 'typeorm';
import type { DashboardMonthlyChargeQuery } from '../../monthly-charges/application/dashboard-monthly-charge.query';
import type { MonthlyChargeClock } from '../../monthly-charges/application/monthly-charge-clock';
import type { DashboardPaymentQuery } from '../../payments/application/dashboard-payment.query';
import type { DashboardServicePlanQuery } from '../../service-plans/application/dashboard-service-plan.query';
import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  it('reads every owning-module metric once in one read-only repeatable-read snapshot', async () => {
    const manager = {
      query: jest.fn().mockResolvedValue([]),
    } as unknown as EntityManager;
    const dataSource = {
      transaction: jest.fn(
        async (_isolation: string, work: (value: EntityManager) => unknown) =>
          work(manager),
      ),
    } as unknown as DataSource;
    const servicePlans = {
      metrics: jest.fn().mockResolvedValue({
        activeServicePlans: 3,
        activeServicePlansTrend: Array.from({ length: 12 }, (_, index) => ({
          month: new Date(Date.UTC(2025, index + 8, 1))
            .toISOString()
            .slice(0, 7),
          count: index,
        })),
        pendingEligiblePlanIds: ['plan-1', 'plan-2'],
      }),
    } as unknown as DashboardServicePlanQuery;
    const monthlyCharges = {
      metrics: jest.fn().mockResolvedValue({
        expectedRevenue: '100.10',
        openCharges: 2,
        overdueCharges: 1,
        paidChargesForMonth: 1,
        decidedMonthlyConfirmations: 1,
      }),
    } as unknown as DashboardMonthlyChargeQuery;
    const payments = {
      receivedRevenue: jest.fn().mockResolvedValue('50.05'),
    } as unknown as DashboardPaymentQuery;
    const clock = { today: () => '2026-08-15' } as MonthlyChargeClock;

    const result = await new DashboardService(
      dataSource,
      servicePlans,
      monthlyCharges,
      payments,
      clock,
    ).summary('2026-08');

    expect(dataSource.transaction).toHaveBeenCalledWith(
      'REPEATABLE READ',
      expect.any(Function),
    );
    expect(manager.query).toHaveBeenCalledWith('SET TRANSACTION READ ONLY');
    expect(servicePlans.metrics).toHaveBeenCalledTimes(1);
    expect(monthlyCharges.metrics).toHaveBeenCalledTimes(1);
    expect(payments.receivedRevenue).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      month: '2026-08',
      activeServicePlans: 3,
      activeServicePlansTrend: Array.from({ length: 12 }, (_, index) => ({
        month: new Date(Date.UTC(2025, index + 8, 1))
          .toISOString()
          .slice(0, 7),
        count: index,
      })),
      expectedRevenue: { amount: '100.10', currency: 'BRL' },
      receivedRevenue: { amount: '50.05', currency: 'BRL' },
      openCharges: 2,
      overdueCharges: 1,
      paidChargesForMonth: 1,
      pendingMonthlyConfirmations: 1,
    });
  });
});

import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { DashboardMonthlyChargeQuery } from '../../monthly-charges/application/dashboard-monthly-charge.query';
import { MonthlyChargeClock } from '../../monthly-charges/application/monthly-charge-clock';
import type { components } from '../../openapi/generated/schema';
import { DashboardPaymentQuery } from '../../payments/application/dashboard-payment.query';
import { DashboardServicePlanQuery } from '../../service-plans/application/dashboard-service-plan.query';

type DashboardSummary = components['schemas']['DashboardSummary'];

@Injectable()
export class DashboardService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly servicePlans: DashboardServicePlanQuery,
    private readonly monthlyCharges: DashboardMonthlyChargeQuery,
    private readonly payments: DashboardPaymentQuery,
    private readonly clock: MonthlyChargeClock,
  ) {}

  summary(referenceMonth: string): Promise<DashboardSummary> {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      await manager.query('SET TRANSACTION READ ONLY');
      const planMetrics = await this.servicePlans.metrics(
        manager,
        referenceMonth,
      );
      const chargeMetrics = await this.monthlyCharges.metrics(manager, {
        referenceMonth,
        today: this.clock.today(),
        pendingEligiblePlanIds: planMetrics.pendingEligiblePlanIds,
      });
      const receivedRevenue = await this.payments.receivedRevenue(
        manager,
        referenceMonth,
      );
      return {
        month: referenceMonth,
        activeServicePlans: planMetrics.activeServicePlans,
        activeServicePlansTrend: planMetrics.activeServicePlansTrend,
        expectedRevenue: {
          amount: chargeMetrics.expectedRevenue,
          currency: 'BRL',
        },
        receivedRevenue: { amount: receivedRevenue, currency: 'BRL' },
        openCharges: chargeMetrics.openCharges,
        overdueCharges: chargeMetrics.overdueCharges,
        paidChargesForMonth: chargeMetrics.paidChargesForMonth,
        pendingMonthlyConfirmations: Math.max(
          0,
          planMetrics.pendingEligiblePlanIds.length -
            chargeMetrics.decidedMonthlyConfirmations,
        ),
      };
    });
  }
}

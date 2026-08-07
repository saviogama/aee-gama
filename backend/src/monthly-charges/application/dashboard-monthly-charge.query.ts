import type { EntityManager } from 'typeorm';

export type DashboardMonthlyChargeMetrics = {
  expectedRevenue: string;
  openCharges: number;
  overdueCharges: number;
  paidChargesForMonth: number;
  decidedMonthlyConfirmations: number;
};

export abstract class DashboardMonthlyChargeQuery {
  abstract metrics(
    manager: EntityManager,
    input: {
      referenceMonth: string;
      today: string;
      pendingEligiblePlanIds: string[];
    },
  ): Promise<DashboardMonthlyChargeMetrics>;
}

import type { EntityManager } from 'typeorm';

export type DashboardMonthlyChargeMetrics = {
  expectedRevenue: string;
  openCharges: number;
  overdueCharges: number;
  paidChargesForMonth: number;
};

export abstract class DashboardMonthlyChargeQuery {
  abstract metrics(
    manager: EntityManager,
    input: {
      referenceMonth: string;
      today: string;
    },
  ): Promise<DashboardMonthlyChargeMetrics>;
}

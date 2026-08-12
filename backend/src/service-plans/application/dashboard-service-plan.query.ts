import type { EntityManager } from 'typeorm';

export type DashboardServicePlanMetrics = {
  activeServicePlans: number;
  activeServicePlansTrend: Array<{ month: string; count: number }>;
  pendingEligiblePlanIds: string[];
};

export abstract class DashboardServicePlanQuery {
  abstract metrics(
    manager: EntityManager,
    referenceMonth: string,
  ): Promise<DashboardServicePlanMetrics>;
}

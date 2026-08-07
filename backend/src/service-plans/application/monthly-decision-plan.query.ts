import type { EntityManager } from 'typeorm';

export type MonthlyDecisionPlanSnapshot = {
  id: string;
  childId: string;
  childName: string;
  description: string;
  plannedSessions: number;
  defaultMonthlyAmount: string;
  dueDay: number;
};

export abstract class MonthlyDecisionPlanQuery {
  abstract listEligibleOpenEnded(
    referenceMonth: string,
  ): Promise<MonthlyDecisionPlanSnapshot[]>;

  abstract lockEligibleOpenEnded(
    manager: EntityManager,
    servicePlanId: string,
    referenceMonth: string,
  ): Promise<'missing' | 'ineligible' | MonthlyDecisionPlanSnapshot>;
}

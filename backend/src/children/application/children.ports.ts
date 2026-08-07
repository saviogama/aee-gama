import type { components } from '../../openapi/generated/schema';

export abstract class CurrentServicePlanQuery {
  abstract findCurrentForChild(
    childId: string,
  ): Promise<components['schemas']['ServicePlanSummary'] | null>;
}

export abstract class FinancialHistoryQuery {
  abstract hasFinancialHistory(childId: string): Promise<boolean>;
}

export type ChildAvailability = 'available' | 'archived' | 'missing';

export abstract class ChildAvailabilityQuery {
  abstract findAvailability(childId: string): Promise<ChildAvailability>;
}

export class NoCurrentServicePlanQuery extends CurrentServicePlanQuery {
  findCurrentForChild(): Promise<null> {
    return Promise.resolve(null);
  }
}

export class NoFinancialHistoryQuery extends FinancialHistoryQuery {
  hasFinancialHistory(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

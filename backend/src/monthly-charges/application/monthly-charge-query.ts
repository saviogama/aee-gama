import type { components } from '../../openapi/generated/schema';

export type ChargeListInput = {
  page: number;
  size: number;
  month?: string;
  childId?: string;
  status?: 'OPEN' | 'PAID' | 'CANCELED';
  overdue?: boolean;
  paidMonth?: string;
  sort?: 'dueDate,asc' | 'dueDate,desc' | 'paidOn,asc' | 'paidOn,desc';
};

export abstract class MonthlyChargeQuery {
  abstract list(
    input: ChargeListInput,
  ): Promise<components['schemas']['MonthlyChargePage']>;
}

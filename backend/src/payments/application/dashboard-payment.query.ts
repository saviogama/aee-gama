import type { EntityManager } from 'typeorm';

export abstract class DashboardPaymentQuery {
  abstract receivedRevenue(
    manager: EntityManager,
    referenceMonth: string,
  ): Promise<string>;
}

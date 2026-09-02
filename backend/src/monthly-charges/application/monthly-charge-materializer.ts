import type { EntityManager } from 'typeorm';

export type ChargeMaterializationInput = {
  servicePlanId: string;
  childId: string;
  referenceMonth: string;
  serviceDescription: string;
  effectiveSessions: number;
  totalAmount: string;
  dueDate: string;
};

export abstract class MonthlyChargeMaterializer {
  abstract materialize(
    manager: EntityManager,
    input: ChargeMaterializationInput,
  ): Promise<'created' | 'existing'>;
}

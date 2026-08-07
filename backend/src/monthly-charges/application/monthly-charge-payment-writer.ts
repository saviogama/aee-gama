import type { EntityManager } from 'typeorm';

export type PaymentChargeSnapshot = {
  id: string;
  childId: string;
  childName: string;
  guardianName: string;
  referenceMonth: string;
  totalAmount: string;
  dueDate: string;
  servicePlanId: string;
  serviceDescription: string;
  plannedSessions: number;
  effectiveSessions: number;
};

export abstract class MonthlyChargePaymentWriter {
  abstract lockOpen(
    manager: EntityManager,
    id: string,
  ): Promise<'missing' | 'conflict' | PaymentChargeSnapshot>;

  abstract markPaid(manager: EntityManager, id: string): Promise<void>;
}

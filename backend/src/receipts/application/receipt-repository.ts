import type { EntityManager } from 'typeorm';

export type ReceiptRecord = {
  id: string;
  receiptNumber: string;
  childName: string;
  guardianName: string;
  referenceMonth: string;
  effectiveSessions: number;
  serviceDescription: string;
  amount: string;
  paidOn: string;
  issuerRegistration: string | null;
  createdAt: Date;
};

export type ReceiptInsert = ReceiptRecord & { paymentId: string };

export abstract class ReceiptRepository {
  abstract insert(
    manager: EntityManager,
    receipt: ReceiptInsert,
  ): Promise<void>;

  abstract findById(id: string): Promise<ReceiptRecord | null>;

  abstract findByIdForChild(
    id: string,
    childId: string,
  ): Promise<ReceiptRecord | null>;
}

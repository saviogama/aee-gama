import type { EntityManager } from 'typeorm';
import type { components } from '../../openapi/generated/schema';

export type ReceiptCreationInput = {
  paymentId: string;
  childName: string;
  guardianName: string;
  referenceMonth: string;
  effectiveSessions: number;
  serviceDescription: string;
  amount: string;
  paidOn: string;
  createdAt: Date;
};

export type CreatedReceipt = {
  receipt: components['schemas']['Receipt'];
  pdfBytes: Buffer;
  pdfSha256: string;
};

export abstract class ReceiptWriter {
  abstract create(
    manager: EntityManager,
    input: ReceiptCreationInput,
  ): Promise<CreatedReceipt>;
}

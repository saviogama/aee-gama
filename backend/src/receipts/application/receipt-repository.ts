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
  professionalName: string;
  professionalRegistration: string | null;
  signatureImageUrl: string | null;
};

export type ReceiptArtifactRecord = {
  pdfBytes: Buffer;
  pdfSha256: string;
};

export type ReceiptInsert = ReceiptRecord & { paymentId: string };

export abstract class ReceiptRepository {
  abstract insert(
    manager: EntityManager,
    receipt: ReceiptInsert,
    artifact: ReceiptArtifactRecord,
  ): Promise<void>;

  abstract findById(id: string): Promise<ReceiptRecord | null>;

  abstract findByIdForChild(
    id: string,
    childId: string,
  ): Promise<ReceiptRecord | null>;

  abstract findArtifactByReceiptId(
    receiptId: string,
  ): Promise<ReceiptArtifactRecord | null>;
}

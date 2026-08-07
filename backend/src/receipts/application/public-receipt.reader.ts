import type { components } from '../../openapi/generated/schema';

export type PublicReceiptArtifact = {
  receiptNumber: string;
  pdfBytes: Buffer;
};

export abstract class PublicReceiptReader {
  abstract findForChild(
    childId: string,
    receiptId: string,
  ): Promise<components['schemas']['Receipt'] | null>;

  abstract downloadForChild(
    childId: string,
    receiptId: string,
  ): Promise<PublicReceiptArtifact | null>;
}

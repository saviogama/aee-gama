import { PDFDocument } from 'pdf-lib';
import type { components } from '../../openapi/generated/schema';
import { createReceiptPdf } from './receipt-pdf';

describe('receipt PDF generation', () => {
  const receipt: components['schemas']['Receipt'] = {
    id: 'opaque-id',
    receiptNumber: 'REC-0123456789ABCDEF0123456789ABCDEF',
    childName: 'Ana Souza',
    guardianName: 'Maria Souza',
    referenceMonth: '2026-07',
    effectiveSessions: 4,
    serviceDescription: 'AEE',
    amount: { amount: '850.00', currency: 'BRL' },
    paidOn: '2026-08-07',
    professional: { name: 'Dra. Beatriz', registration: 'CRP 123' },
    signatureImageUrl: null,
  };

  it('creates stable valid PDF bytes for the immutable snapshot', async () => {
    const createdAt = new Date('2026-08-07T12:00:00.000Z');
    const first = await createReceiptPdf(receipt, createdAt, null);
    const second = await createReceiptPdf(receipt, createdAt, null);
    expect(first.equals(second)).toBe(true);
    expect(first.subarray(0, 5).toString()).toBe('%PDF-');
    const loaded = await PDFDocument.load(first);
    expect(loaded.getPageCount()).toBe(1);
  });

  it('embeds a validated signature image in the stable artifact', async () => {
    const png = Uint8Array.from(
      Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        'base64',
      ),
    );
    const bytes = await createReceiptPdf(
      { ...receipt, signatureImageUrl: 'https://assets.example/signature.png' },
      new Date('2026-08-07T12:00:00.000Z'),
      { bytes: png, kind: 'png' },
    );
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });
});

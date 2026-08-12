import { PDFDocument, PDFName } from 'pdf-lib';
import type { components } from '../../openapi/generated/schema';
import { createReceiptPdf, receiptPaymentStatement } from './receipt-pdf';
import { SignatureImageLoader } from './signature-image-loader';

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
    issuerRegistration: 'CRP 123',
  };

  it('formats the reference payment sentence from the immutable snapshot', () => {
    expect(receiptPaymentStatement(receipt)).toBe(
      'Mensalidade PAGA por Maria Souza no valor de R$ 850,00, na data de ' +
        '07/08/2026, referente ao atendimento de julho de 2026 de Ana Souza.',
    );
  });

  it('creates stable one-page A4 bytes with the bundled signature image', async () => {
    const createdAt = new Date('2026-08-07T12:00:00.000Z');
    const signature = await new SignatureImageLoader().load();
    const first = await createReceiptPdf(receipt, createdAt, signature);
    const second = await createReceiptPdf(receipt, createdAt, signature);

    expect(first.equals(second)).toBe(true);
    expect(first.subarray(0, 5).toString()).toBe('%PDF-');

    const loaded = await PDFDocument.load(first);
    expect(loaded.getPageCount()).toBe(1);
    expect(loaded.getPage(0).getSize()).toEqual({
      width: 595.28,
      height: 841.89,
    });
    const resources = loaded.getPage(0).node.Resources();
    expect(resources.has(PDFName.of('XObject'))).toBe(true);
  });
});

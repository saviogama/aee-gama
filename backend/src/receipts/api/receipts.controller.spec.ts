import type { Response } from 'express';
import type { ReceiptsService } from '../application/receipts.service';
import { ReceiptsController } from './receipts.controller';

describe('ReceiptsController PDF headers', () => {
  it('uses a safe fallback filename when sanitization is empty', async () => {
    const pdfBytes = Buffer.from('%PDF-safe');
    const receipts = {
      download: jest.fn().mockResolvedValue({
        receiptNumber: '\r\n/..',
        pdfBytes,
      }),
    };
    const response = {
      status: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
    };
    await new ReceiptsController(
      receipts as unknown as ReceiptsService,
    ).download('opaque-id', response as unknown as Response);
    expect(response.set).toHaveBeenCalledWith({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="receipt.pdf"',
      'Content-Length': pdfBytes.length.toString(),
    });
    expect(response.send).toHaveBeenCalledWith(pdfBytes);
  });
});

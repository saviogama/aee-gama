import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { components } from '../../openapi/generated/schema';
import { ReceiptsService } from '../application/receipts.service';

@Controller('receipts')
export class ReceiptsController {
  constructor(private readonly receipts: ReceiptsService) {}

  @Get(':receiptId')
  get(
    @Param('receiptId') receiptId: string,
  ): Promise<components['schemas']['Receipt']> {
    return this.receipts.get(receiptId);
  }

  @Get(':receiptId/pdf')
  async download(
    @Param('receiptId') receiptId: string,
    @Res() response: Response,
  ): Promise<void> {
    const artifact = await this.receipts.download(receiptId);
    response
      .status(200)
      .set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${this.filename(artifact.receiptNumber)}"`,
        'Content-Length': artifact.pdfBytes.length.toString(),
      })
      .send(artifact.pdfBytes);
  }

  private filename(receiptNumber: string): string {
    const safe = receiptNumber.replace(/[^A-Za-z0-9_-]/g, '');
    return `${safe || 'receipt'}.pdf`;
  }
}

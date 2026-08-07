import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { components } from '../../openapi/generated/schema';
import { Public } from '../../http/security/public.decorator';
import { PublicHistoryService } from '../application/public-history.service';

@Public()
@Controller('public/:publicToken')
export class PublicHistoryController {
  constructor(private readonly publicHistory: PublicHistoryService) {}

  @Get()
  getHistory(
    @Param('publicToken') publicToken: string,
  ): Promise<components['schemas']['PublicChildHistory']> {
    return this.publicHistory.getHistory(publicToken);
  }

  @Get('receipts/:receiptId')
  getReceipt(
    @Param('publicToken') publicToken: string,
    @Param('receiptId') receiptId: string,
  ): Promise<components['schemas']['Receipt']> {
    return this.publicHistory.getReceipt(publicToken, receiptId);
  }

  @Get('receipts/:receiptId/pdf')
  async downloadReceipt(
    @Param('publicToken') publicToken: string,
    @Param('receiptId') receiptId: string,
    @Res() response: Response,
  ): Promise<void> {
    const artifact = await this.publicHistory.downloadReceipt(
      publicToken,
      receiptId,
    );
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

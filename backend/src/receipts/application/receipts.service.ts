import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EntityManager } from 'typeorm';
import type { components } from '../../openapi/generated/schema';
import { ReceiptNotFoundException } from '../domain/receipt.errors';
import { createReceiptPdf } from '../infrastructure/receipt-pdf';
import { SignatureImageLoader } from '../infrastructure/signature-image-loader';
import { type ReceiptRecord, ReceiptRepository } from './receipt-repository';
import { type ReceiptCreationInput, ReceiptWriter } from './receipt-writer';
import {
  type PublicReceiptPdf,
  PublicReceiptReader,
} from './public-receipt.reader';

@Injectable()
export class ReceiptsService
  extends ReceiptWriter
  implements PublicReceiptReader
{
  constructor(
    private readonly config: ConfigService,
    private readonly signatureImages: SignatureImageLoader,
    private readonly repository: ReceiptRepository,
  ) {
    super();
  }

  async create(
    manager: EntityManager,
    input: ReceiptCreationInput,
  ): Promise<components['schemas']['Receipt']> {
    const receipt: components['schemas']['Receipt'] = {
      id: randomBytes(16).toString('base64url'),
      receiptNumber: `REC-${randomBytes(16).toString('hex').toUpperCase()}`,
      childName: input.childName,
      guardianName: input.guardianName,
      referenceMonth: input.referenceMonth,
      effectiveSessions: input.effectiveSessions,
      serviceDescription: input.serviceDescription,
      amount: { amount: input.amount, currency: 'BRL' },
      paidOn: input.paidOn,
      issuerRegistration:
        this.config.get<string | null>('RECEIPT_ISSUER_REGISTRATION') ?? null,
    };
    await this.repository.insert(manager, {
      id: receipt.id,
      paymentId: input.paymentId,
      receiptNumber: receipt.receiptNumber,
      childName: receipt.childName,
      guardianName: receipt.guardianName,
      referenceMonth: receipt.referenceMonth,
      effectiveSessions: receipt.effectiveSessions,
      serviceDescription: receipt.serviceDescription,
      amount: receipt.amount.amount,
      paidOn: receipt.paidOn,
      issuerRegistration: receipt.issuerRegistration,
      createdAt: input.createdAt,
    });
    return receipt;
  }

  async get(id: string): Promise<components['schemas']['Receipt']> {
    const receipt = await this.repository.findById(id);
    if (!receipt) throw new ReceiptNotFoundException();
    return this.toContract(receipt);
  }

  async download(id: string): Promise<{
    receiptNumber: string;
    pdfBytes: Buffer;
  }> {
    const receipt = await this.repository.findById(id);
    if (!receipt) throw new ReceiptNotFoundException();
    return {
      receiptNumber: receipt.receiptNumber,
      pdfBytes: await this.generatePdf(receipt),
    };
  }

  async findForChild(
    childId: string,
    receiptId: string,
  ): Promise<components['schemas']['Receipt'] | null> {
    const receipt = await this.repository.findByIdForChild(receiptId, childId);
    return receipt ? this.toContract(receipt) : null;
  }

  async downloadForChild(
    childId: string,
    receiptId: string,
  ): Promise<PublicReceiptPdf | null> {
    const receipt = await this.repository.findByIdForChild(receiptId, childId);
    if (!receipt) return null;
    return {
      receiptNumber: receipt.receiptNumber,
      pdfBytes: await this.generatePdf(receipt),
    };
  }

  private toContract(receipt: ReceiptRecord): components['schemas']['Receipt'] {
    return {
      id: receipt.id,
      receiptNumber: receipt.receiptNumber,
      childName: receipt.childName,
      guardianName: receipt.guardianName,
      referenceMonth: receipt.referenceMonth,
      effectiveSessions: receipt.effectiveSessions,
      serviceDescription: receipt.serviceDescription,
      amount: { amount: receipt.amount, currency: 'BRL' },
      paidOn: receipt.paidOn,
      issuerRegistration: receipt.issuerRegistration,
    };
  }

  private async generatePdf(receipt: ReceiptRecord): Promise<Buffer> {
    const signature = await this.signatureImages.load();
    return createReceiptPdf(
      this.toContract(receipt),
      receipt.createdAt,
      signature,
    );
  }
}

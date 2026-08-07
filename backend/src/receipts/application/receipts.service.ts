import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { components } from '../../openapi/generated/schema';
import { ReceiptNotFoundException } from '../domain/receipt.errors';
import { createReceiptPdf } from '../infrastructure/receipt-pdf';
import { SignatureImageLoader } from '../infrastructure/signature-image-loader';
import { ProfessionalReceiptConfig } from './professional-receipt-config';
import { type ReceiptRecord, ReceiptRepository } from './receipt-repository';
import {
  type CreatedReceipt,
  type ReceiptCreationInput,
  ReceiptWriter,
} from './receipt-writer';
import {
  type PublicReceiptArtifact,
  PublicReceiptReader,
} from './public-receipt.reader';

@Injectable()
export class ReceiptsService
  extends ReceiptWriter
  implements PublicReceiptReader
{
  constructor(
    private readonly professionalConfig: ProfessionalReceiptConfig,
    private readonly signatureImages: SignatureImageLoader,
    private readonly repository: ReceiptRepository,
  ) {
    super();
  }

  async create(
    manager: EntityManager,
    input: ReceiptCreationInput,
  ): Promise<CreatedReceipt> {
    const professional = this.professionalConfig.current();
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
      professional: {
        name: professional.name,
        registration: professional.registration,
      },
      signatureImageUrl: professional.signatureImageUrl,
    };
    const signature = await this.signatureImages.load(
      professional.signatureImageUrl,
    );
    const pdfBytes = await createReceiptPdf(
      receipt,
      input.createdAt,
      signature,
    );
    const pdfSha256 = createHash('sha256').update(pdfBytes).digest('hex');
    await this.repository.insert(
      manager,
      {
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
        professionalName: receipt.professional.name,
        professionalRegistration: receipt.professional.registration ?? null,
        signatureImageUrl: receipt.signatureImageUrl ?? null,
      },
      { pdfBytes, pdfSha256 },
    );
    return { receipt, pdfBytes, pdfSha256 };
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
    const artifact = await this.verifiedArtifact(id);
    return {
      receiptNumber: receipt.receiptNumber,
      pdfBytes: artifact.pdfBytes,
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
  ): Promise<PublicReceiptArtifact | null> {
    const receipt = await this.repository.findByIdForChild(receiptId, childId);
    if (!receipt) return null;
    const artifact = await this.verifiedArtifact(receiptId);
    return {
      receiptNumber: receipt.receiptNumber,
      pdfBytes: artifact.pdfBytes,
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
      professional: {
        name: receipt.professionalName,
        registration: receipt.professionalRegistration,
      },
      signatureImageUrl: receipt.signatureImageUrl,
    };
  }

  private async verifiedArtifact(
    receiptId: string,
  ): Promise<{ pdfBytes: Buffer }> {
    const artifact = await this.repository.findArtifactByReceiptId(receiptId);
    if (!artifact) throw new Error('Receipt artifact is unavailable.');
    const actualHash = createHash('sha256')
      .update(artifact.pdfBytes)
      .digest('hex');
    if (actualHash !== artifact.pdfSha256) {
      throw new Error('Receipt artifact integrity check failed.');
    }
    return { pdfBytes: artifact.pdfBytes };
  }
}

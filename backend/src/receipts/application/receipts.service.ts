import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { components } from '../../openapi/generated/schema';
import { ReceiptArtifactEntity } from '../infrastructure/receipt-artifact.entity';
import { ReceiptEntity } from '../infrastructure/receipt.entity';
import { createReceiptPdf } from '../infrastructure/receipt-pdf';
import { SignatureImageLoader } from '../infrastructure/signature-image-loader';
import { ProfessionalReceiptConfig } from './professional-receipt-config';
import {
  type CreatedReceipt,
  type ReceiptCreationInput,
  ReceiptWriter,
} from './receipt-writer';

@Injectable()
export class ReceiptsService extends ReceiptWriter {
  constructor(
    private readonly professionalConfig: ProfessionalReceiptConfig,
    private readonly signatureImages: SignatureImageLoader,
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
    await manager.getRepository(ReceiptEntity).insert({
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
    });
    await manager.getRepository(ReceiptArtifactEntity).insert({
      receiptId: receipt.id,
      pdfBytes,
      pdfSha256,
    });
    return { receipt, pdfBytes, pdfSha256 };
  }
}

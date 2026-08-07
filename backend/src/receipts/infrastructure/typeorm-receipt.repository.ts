import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import {
  type ReceiptArtifactRecord,
  type ReceiptInsert,
  type ReceiptRecord,
  ReceiptRepository,
} from '../application/receipt-repository';
import { ReceiptArtifactEntity } from './receipt-artifact.entity';
import { ReceiptEntity } from './receipt.entity';

@Injectable()
export class TypeOrmReceiptRepository extends ReceiptRepository {
  constructor(
    @InjectRepository(ReceiptEntity)
    private readonly receipts: Repository<ReceiptEntity>,
    @InjectRepository(ReceiptArtifactEntity)
    private readonly artifacts: Repository<ReceiptArtifactEntity>,
  ) {
    super();
  }

  async insert(
    manager: EntityManager,
    receipt: ReceiptInsert,
    artifact: ReceiptArtifactRecord,
  ): Promise<void> {
    await manager.getRepository(ReceiptEntity).insert(receipt);
    await manager.getRepository(ReceiptArtifactEntity).insert({
      receiptId: receipt.id,
      pdfBytes: artifact.pdfBytes,
      pdfSha256: artifact.pdfSha256,
    });
  }

  async findById(id: string): Promise<ReceiptRecord | null> {
    const receipt = await this.receipts.findOne({
      where: { id },
      select: {
        id: true,
        receiptNumber: true,
        childName: true,
        guardianName: true,
        referenceMonth: true,
        effectiveSessions: true,
        serviceDescription: true,
        amount: true,
        paidOn: true,
        professionalName: true,
        professionalRegistration: true,
        signatureImageUrl: true,
      },
    });
    if (!receipt) return null;
    return {
      id: receipt.id,
      receiptNumber: receipt.receiptNumber,
      childName: receipt.childName,
      guardianName: receipt.guardianName,
      referenceMonth: receipt.referenceMonth,
      effectiveSessions: receipt.effectiveSessions,
      serviceDescription: receipt.serviceDescription,
      amount: receipt.amount,
      paidOn: receipt.paidOn,
      professionalName: receipt.professionalName,
      professionalRegistration: receipt.professionalRegistration,
      signatureImageUrl: receipt.signatureImageUrl,
    };
  }

  async findArtifactByReceiptId(
    receiptId: string,
  ): Promise<ReceiptArtifactRecord | null> {
    const artifact = await this.artifacts.findOne({
      where: { receiptId },
      select: { pdfBytes: true, pdfSha256: true },
    });
    return artifact
      ? { pdfBytes: artifact.pdfBytes, pdfSha256: artifact.pdfSha256 }
      : null;
  }
}

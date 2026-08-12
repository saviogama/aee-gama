import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, Repository } from 'typeorm';
import {
  type ReceiptInsert,
  type ReceiptRecord,
  ReceiptRepository,
} from '../application/receipt-repository';
import { ReceiptEntity } from './receipt.entity';

@Injectable()
export class TypeOrmReceiptRepository extends ReceiptRepository {
  constructor(
    @InjectRepository(ReceiptEntity)
    private readonly receipts: Repository<ReceiptEntity>,
  ) {
    super();
  }

  async insert(manager: EntityManager, receipt: ReceiptInsert): Promise<void> {
    await manager.getRepository(ReceiptEntity).insert(receipt);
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
        issuerRegistration: true,
        createdAt: true,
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
      issuerRegistration: receipt.issuerRegistration,
      createdAt: receipt.createdAt,
    };
  }

  async findByIdForChild(
    id: string,
    childId: string,
  ): Promise<ReceiptRecord | null> {
    const receipt = await this.receipts
      .createQueryBuilder('receipt')
      .innerJoin('receipt.payment', 'payment')
      .innerJoin('payment.monthlyCharge', 'charge')
      .select('receipt.id', 'id')
      .addSelect('receipt.receiptNumber', 'receiptNumber')
      .addSelect('receipt.childName', 'childName')
      .addSelect('receipt.guardianName', 'guardianName')
      .addSelect('receipt.referenceMonth', 'referenceMonth')
      .addSelect('receipt.effectiveSessions', 'effectiveSessions')
      .addSelect('receipt.serviceDescription', 'serviceDescription')
      .addSelect('receipt.amount', 'amount')
      .addSelect('CAST(receipt.paidOn AS text)', 'paidOn')
      .addSelect('receipt.issuerRegistration', 'issuerRegistration')
      .addSelect('receipt.createdAt', 'createdAt')
      .where('receipt.id = :id', { id })
      .andWhere('charge.childId = :childId', { childId })
      .andWhere("charge.status = 'PAID'")
      .getRawOne<ReceiptRecord>();
    return receipt ?? null;
  }
}

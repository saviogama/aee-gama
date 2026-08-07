import type { Repository } from 'typeorm';
import { ReceiptArtifactEntity } from './receipt-artifact.entity';
import { ReceiptEntity } from './receipt.entity';
import { TypeOrmReceiptRepository } from './typeorm-receipt.repository';

describe('TypeOrmReceiptRepository reads', () => {
  it('projects only immutable receipt response fields without joins', async () => {
    const receipts = { findOne: jest.fn().mockResolvedValue(null) };
    const repository = new TypeOrmReceiptRepository(
      receipts as unknown as Repository<ReceiptEntity>,
      {} as Repository<ReceiptArtifactEntity>,
    );
    await repository.findById('opaque-id');
    expect(receipts.findOne).toHaveBeenCalledWith({
      where: { id: 'opaque-id' },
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
  });
});

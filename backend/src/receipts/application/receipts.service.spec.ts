import { PDFDocument } from 'pdf-lib';
import type { ConfigService } from '@nestjs/config';
import type { EntityManager } from 'typeorm';
import { type ReceiptRecord, ReceiptRepository } from './receipt-repository';
import { ReceiptsService } from './receipts.service';
import type { SignatureImageLoader } from '../infrastructure/signature-image-loader';

describe('ReceiptsService reads and downloads', () => {
  const stored: ReceiptRecord = {
    id: 'opaque-route-token',
    receiptNumber: 'REC-SNAPSHOT',
    childName: 'Ana Snapshot',
    guardianName: 'Maria Snapshot',
    referenceMonth: '2026-07',
    effectiveSessions: 4,
    serviceDescription: 'AEE snapshot',
    amount: '850.00',
    paidOn: '2026-08-07',
    issuerRegistration: 'CRP 123',
    createdAt: new Date('2026-08-07T12:00:00.000Z'),
  };
  const png = Uint8Array.from(
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64',
    ),
  );
  let repository: jest.Mocked<ReceiptRepository>;
  let signatureImages: jest.Mocked<SignatureImageLoader>;
  let config: jest.Mocked<ConfigService>;
  let service: ReceiptsService;

  beforeEach(() => {
    repository = {
      insert: jest.fn(),
      findById: jest.fn(),
      findByIdForChild: jest.fn(),
    } as unknown as jest.Mocked<ReceiptRepository>;
    signatureImages = {
      load: jest.fn().mockResolvedValue({ bytes: png, kind: 'png' }),
    } as unknown as jest.Mocked<SignatureImageLoader>;
    config = {
      get: jest.fn().mockReturnValue('CRP 123'),
    } as unknown as jest.Mocked<ConfigService>;
    service = new ReceiptsService(config, signatureImages, repository);
  });

  it('creates the minimized immutable receipt snapshot directly', async () => {
    const manager = {} as EntityManager;
    const receipt = await service.create(manager, {
      paymentId: 'payment-id',
      childName: 'Ana Snapshot',
      guardianName: 'Maria Snapshot',
      referenceMonth: '2026-07',
      effectiveSessions: 4,
      serviceDescription: 'AEE snapshot',
      amount: '850.00',
      paidOn: '2026-08-07',
      createdAt: stored.createdAt,
    });

    expect(receipt).toMatchObject({
      childName: 'Ana Snapshot',
      issuerRegistration: 'CRP 123',
    });
    expect(receipt).not.toHaveProperty('professional');
    expect(receipt).not.toHaveProperty('signatureImageUrl');
    expect(repository.insert).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({
        paymentId: 'payment-id',
        issuerRegistration: 'CRP 123',
      }),
    );
  });

  it('maps only the persisted immutable snapshot to the external contract', async () => {
    repository.findById.mockResolvedValue(stored);
    await expect(service.get(stored.id)).resolves.toEqual({
      id: 'opaque-route-token',
      receiptNumber: 'REC-SNAPSHOT',
      childName: 'Ana Snapshot',
      guardianName: 'Maria Snapshot',
      referenceMonth: '2026-07',
      effectiveSessions: 4,
      serviceDescription: 'AEE snapshot',
      amount: { amount: '850.00', currency: 'BRL' },
      paidOn: '2026-08-07',
      issuerRegistration: 'CRP 123',
    });
  });

  it('returns not found for unavailable identifiers without generating a PDF', async () => {
    repository.findById.mockResolvedValue(null);
    await expect(service.get('missing')).rejects.toMatchObject({ status: 404 });
    await expect(service.download('missing')).rejects.toMatchObject({
      status: 404,
    });
    expect(signatureImages.load).not.toHaveBeenCalled();
  });

  it('generates deterministic current-layout PDF bytes from the stored snapshot on every download', async () => {
    repository.findById.mockResolvedValue(stored);

    const first = await service.download(stored.id);
    const second = await service.download(stored.id);

    expect(first.receiptNumber).toBe('REC-SNAPSHOT');
    expect(first.pdfBytes.subarray(0, 5).toString()).toBe('%PDF-');
    expect(second.pdfBytes.equals(first.pdfBytes)).toBe(true);
    expect(signatureImages.load).toHaveBeenCalledTimes(2);
    expect((await PDFDocument.load(first.pdfBytes)).getPageCount()).toBe(1);
  });

  it('authorizes the child snapshot before generating a public PDF', async () => {
    repository.findByIdForChild.mockResolvedValueOnce(null);
    await expect(
      service.downloadForChild('wrong-child', stored.id),
    ).resolves.toBeNull();
    expect(signatureImages.load).not.toHaveBeenCalled();

    repository.findByIdForChild.mockResolvedValueOnce(stored);
    await expect(
      service.downloadForChild('owner-child', stored.id),
    ).resolves.toMatchObject({ receiptNumber: 'REC-SNAPSHOT' });
    expect(signatureImages.load).toHaveBeenCalledTimes(1);
  });
});

import { createHash } from 'node:crypto';
import type { ProfessionalReceiptConfig } from './professional-receipt-config';
import { type ReceiptRecord, ReceiptRepository } from './receipt-repository';
import { ReceiptsService } from './receipts.service';
import type { SignatureImageLoader } from '../infrastructure/signature-image-loader';

describe('ReceiptsService reads', () => {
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
    professionalName: 'Dra. Snapshot',
    professionalRegistration: 'CRP 123',
    signatureImageUrl: null,
  };
  let repository: jest.Mocked<ReceiptRepository>;
  let service: ReceiptsService;

  beforeEach(() => {
    repository = {
      insert: jest.fn(),
      findById: jest.fn(),
      findArtifactByReceiptId: jest.fn(),
    } as unknown as jest.Mocked<ReceiptRepository>;
    service = new ReceiptsService(
      {} as ProfessionalReceiptConfig,
      {} as SignatureImageLoader,
      repository,
    );
  });

  it('maps only the persisted snapshot and preserves typed-signature fallback', async () => {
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
      professional: { name: 'Dra. Snapshot', registration: 'CRP 123' },
      signatureImageUrl: null,
    });
  });

  it('preserves a stored signature image URL without reading current profile data', async () => {
    repository.findById.mockResolvedValue({
      ...stored,
      signatureImageUrl: 'https://assets.example/snapshot-signature.png',
    });
    await expect(service.get(stored.id)).resolves.toMatchObject({
      professional: { name: 'Dra. Snapshot' },
      signatureImageUrl: 'https://assets.example/snapshot-signature.png',
    });
  });

  it('returns not found for unavailable identifiers', async () => {
    repository.findById.mockResolvedValue(null);
    await expect(service.get('missing')).rejects.toMatchObject({ status: 404 });
    await expect(service.download('missing')).rejects.toMatchObject({
      status: 404,
    });
  });

  it('returns the exact stable stored bytes after verifying their hash', async () => {
    const pdfBytes = Buffer.from('%PDF-stable');
    repository.findById.mockResolvedValue(stored);
    repository.findArtifactByReceiptId.mockResolvedValue({
      pdfBytes,
      pdfSha256: createHash('sha256').update(pdfBytes).digest('hex'),
    });
    const first = await service.download(stored.id);
    const second = await service.download(stored.id);
    expect(first).toEqual({ receiptNumber: 'REC-SNAPSHOT', pdfBytes });
    expect(second.pdfBytes.equals(first.pdfBytes)).toBe(true);
  });

  it('fails before download when the artifact is absent or corrupted', async () => {
    repository.findById.mockResolvedValue(stored);
    repository.findArtifactByReceiptId.mockResolvedValue(null);
    await expect(service.download(stored.id)).rejects.toThrow(
      'Receipt artifact is unavailable',
    );
    repository.findArtifactByReceiptId.mockResolvedValue({
      pdfBytes: Buffer.from('%PDF-corrupted'),
      pdfSha256: '0'.repeat(64),
    });
    await expect(service.download(stored.id)).rejects.toThrow(
      'Receipt artifact integrity check failed',
    );
  });
});

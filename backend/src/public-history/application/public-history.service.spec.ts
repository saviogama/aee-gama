import type { PublicChildResolver } from '../../children/application/public-child-resolver';
import type { MonthlyChargeClock } from '../../monthly-charges/application/monthly-charge-clock';
import type { PublicMonthlyChargeQuery } from '../../monthly-charges/application/public-monthly-charge.query';
import type { PublicReceiptReader } from '../../receipts/application/public-receipt.reader';
import { PublicHistoryService } from './public-history.service';

describe('PublicHistoryService privacy orchestration', () => {
  const emptyHistory = {
    openCharges: [],
    overdueCharges: [],
    paidCharges: [],
  };
  let children: jest.Mocked<PublicChildResolver>;
  let charges: jest.Mocked<PublicMonthlyChargeQuery>;
  let receipts: jest.Mocked<PublicReceiptReader>;
  let service: PublicHistoryService;

  beforeEach(() => {
    children = { resolveActiveToken: jest.fn() } as never;
    charges = {
      findForChild: jest.fn().mockResolvedValue(emptyHistory),
    } as never;
    receipts = {
      findForChild: jest.fn(),
      downloadForChild: jest.fn(),
    } as never;
    service = new PublicHistoryService(children, charges, receipts, {
      today: () => '2026-08-15',
    } as MonthlyChargeClock);
  });

  it('runs the same charge projection shape before rejecting an invalid token', async () => {
    children.resolveActiveToken.mockResolvedValue(null);
    await expect(
      service.getHistory('SECRET-TOKEN-MARKER'),
    ).rejects.toMatchObject({
      response: {
        title: 'Public resource unavailable',
        status: 404,
        code: 'PUBLIC_NOT_FOUND',
      },
    });
    expect(charges.findForChild).toHaveBeenCalledWith(
      '00000000-0000-0000-0000-000000000000',
      '2026-08-15',
    );
  });

  it('uses the same unavailable problem for a cross-child receipt', async () => {
    children.resolveActiveToken.mockResolvedValue({
      id: 'child-a',
      childName: 'CHILD-PRIVATE-MARKER',
      guardianName: 'GUARDIAN-PRIVATE-MARKER',
    });
    receipts.findForChild.mockResolvedValue(null);
    await expect(
      service.getReceipt('SECRET-TOKEN-MARKER', 'receipt-b'),
    ).rejects.toMatchObject({
      response: {
        title: 'Public resource unavailable',
        status: 404,
        code: 'PUBLIC_NOT_FOUND',
      },
    });
  });
});

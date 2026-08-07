import { PaymentsService } from './payments.service';

describe('PaymentsService validation', () => {
  const transaction = jest.fn();
  const service = new PaymentsService(
    { transaction } as never,
    {} as never,
    {} as never,
    { today: () => '2026-08-07' } as never,
  );

  beforeEach(() => transaction.mockReset());

  it.each(['2026-02-30', '2026-08-08'])(
    'rejects invalid/future date %s',
    async (paidOn) => {
      await expect(
        service.confirm('00000000-0000-4000-8000-000000000001', {
          paidOn,
          irreversibleConfirmation: true,
        }),
      ).rejects.toMatchObject({ status: 422 });
      expect(transaction).not.toHaveBeenCalled();
    },
  );

  it('requires irreversible consent in the application boundary', async () => {
    await expect(
      service.confirm('00000000-0000-4000-8000-000000000001', {
        paidOn: '2026-08-07',
        irreversibleConfirmation: false as true,
      }),
    ).rejects.toMatchObject({ status: 422 });
  });
});

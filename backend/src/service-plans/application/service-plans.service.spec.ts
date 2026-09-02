import type { ChildAvailabilityQuery } from '../../children/application/children.ports';
import type { MonthlyChargeClock } from '../../monthly-charges/application/monthly-charge-clock';
import type { ServicePlansRepository } from '../infrastructure/service-plans.repository';
import { ServicePlansService } from './service-plans.service';

describe('ServicePlansService lifecycle', () => {
  const active = {
    id: '00000000-0000-4000-8000-000000000010',
    childId: '00000000-0000-4000-8000-000000000020',
    description: 'AEE',
    startDate: '2026-09-01',
    endDate: '2026-09-30',
    totalAmount: '850.00',
    sessionDates: ['2026-09-01'],
    status: 'ACTIVE',
  } as const;

  it.each([
    ['update', () => serviceWith('conflict').update(active.id, updateInput())],
    ['cancel', () => serviceWith('conflict').cancel(active.id)],
    ['archive', () => serviceWith('conflict').archive(active.id)],
  ])('maps invalid %s transitions to STATE_CONFLICT', async (_name, action) => {
    await expect(action()).rejects.toMatchObject({
      status: 409,
      response: { code: 'STATE_CONFLICT' },
    });
  });

  it('rejects session dates outside the immutable plan interval', async () => {
    const service = serviceWith('conflict');
    await expect(
      service.update(active.id, {
        ...updateInput(),
        sessionDates: ['2026-10-01'],
      }),
    ).rejects.toMatchObject({ status: 422 });
  });

  function serviceWith(result: 'conflict'): ServicePlansService {
    const repository = {
      findById: jest.fn().mockResolvedValue(active),
      updateActive: jest.fn().mockResolvedValue(result),
      transition: jest.fn().mockResolvedValue(result),
    } as unknown as ServicePlansRepository;
    return new ServicePlansService(
      repository,
      {
        findAvailability: jest.fn().mockResolvedValue('available'),
      } as ChildAvailabilityQuery,
      { today: () => '2026-09-15' } as MonthlyChargeClock,
    );
  }

  function updateInput() {
    return {
      description: 'Updated',
      totalAmount: { amount: '900.00', currency: 'BRL' as const },
      sessionDates: ['2026-09-15'],
    };
  }
});

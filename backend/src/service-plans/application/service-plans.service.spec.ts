import type { ChildAvailabilityQuery } from '../../children/application/children.ports';
import type { ServicePlanEntity } from '../infrastructure/service-plan.entity';
import type { ServicePlansRepository } from '../infrastructure/service-plans.repository';
import { ServicePlansService } from './service-plans.service';

describe('ServicePlansService lifecycle', () => {
  const active = {
    id: '00000000-0000-4000-8000-000000000010',
    childId: '00000000-0000-4000-8000-000000000020',
    description: 'AEE',
    startDate: '2026-01-31',
    endDate: '2026-02-28',
    dueDay: 31,
    plannedSessions: 4,
    defaultMonthlyAmount: '850.00',
    status: 'ACTIVE',
  } as ServicePlanEntity;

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

  it('rejects an end month before the immutable start month', async () => {
    const repository = {
      findById: jest.fn().mockResolvedValue(active),
    } as unknown as ServicePlansRepository;
    const service = new ServicePlansService(repository, availableChildren());
    await expect(
      service.update(active.id, { ...updateInput(), endMonth: '2025-12' }),
    ).rejects.toMatchObject({ status: 422 });
  });

  function serviceWith(result: 'conflict'): ServicePlansService {
    const repository = {
      findById: jest.fn().mockResolvedValue(active),
      updateActive: jest.fn().mockResolvedValue(result),
      transition: jest.fn().mockResolvedValue(result),
    } as unknown as ServicePlansRepository;
    return new ServicePlansService(repository, availableChildren());
  }

  function availableChildren(): ChildAvailabilityQuery {
    return {
      findAvailability: jest.fn().mockResolvedValue('available'),
    } as ChildAvailabilityQuery;
  }

  function updateInput() {
    return {
      description: 'Updated',
      endMonth: '2026-03',
      plannedSessions: 5,
      defaultMonthlyAmount: { amount: '900.00', currency: 'BRL' as const },
    };
  }
});

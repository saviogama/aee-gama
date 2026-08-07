import type { ConfigService } from '@nestjs/config';
import type { ChildEntity } from '../infrastructure/child.entity';
import type { ChildrenRepository } from '../infrastructure/children.repository';
import type {
  CurrentServicePlanQuery,
  FinancialHistoryQuery,
} from './children.ports';
import { ChildrenService } from './children.service';

describe('ChildrenService', () => {
  const child = {
    id: '00000000-0000-4000-8000-000000000010',
    name: 'Ana',
    birthDate: '2018-01-01',
    archived: false,
    guardian: { name: 'Maria', phone: '11999999999' },
    publicLink: {
      active: true,
      token: 'safe-random-token',
      createdAt: new Date('2026-08-01T12:00:00.000Z'),
    },
  } as ChildEntity;

  it('projects current plan and authoritative deletion eligibility through ports', async () => {
    const repository = {
      findById: jest.fn().mockResolvedValue(child),
    } as unknown as ChildrenRepository;
    const plans = {
      findCurrentForChild: jest.fn().mockResolvedValue({
        id: '00000000-0000-4000-8000-000000000099',
        description: 'Current plan',
        status: 'ACTIVE',
      }),
    } as CurrentServicePlanQuery;
    const history = {
      hasFinancialHistory: jest.fn().mockResolvedValue(true),
    } as FinancialHistoryQuery;
    const service = new ChildrenService(repository, plans, history, {
      getOrThrow: jest.fn().mockReturnValue('https://public.example'),
    } as unknown as ConfigService);

    await expect(service.get(child.id)).resolves.toMatchObject({
      currentServicePlan: { status: 'ACTIVE' },
      canDelete: false,
      publicLink: {
        shortUrl: 'https://public.example/p/safe-random-token',
      },
    });
    expect(plans.findCurrentForChild).toHaveBeenCalledWith(child.id);
    expect(history.hasFinancialHistory).toHaveBeenCalledWith(child.id);
  });

  it('rejects a future birth date before persistence', async () => {
    const repository = {
      create: jest.fn(),
      createToken: jest.fn().mockReturnValue('token'),
    } as unknown as ChildrenRepository;
    const service = new ChildrenService(
      repository,
      { findCurrentForChild: jest.fn() } as CurrentServicePlanQuery,
      { hasFinancialHistory: jest.fn() } as FinancialHistoryQuery,
      { getOrThrow: jest.fn() } as unknown as ConfigService,
    );

    await expect(
      service.create({
        name: 'Future',
        birthDate: '2999-01-01',
        guardian: { name: 'Guardian', phone: '11999999999' },
      }),
    ).rejects.toMatchObject({ status: 422 });
    expect(repository.create).not.toHaveBeenCalled();
  });
});

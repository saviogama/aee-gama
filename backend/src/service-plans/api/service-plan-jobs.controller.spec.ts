import { ServicePlanJobsController } from './service-plan-jobs.controller';
import type { ServicePlanClosingService } from '../application/service-plan-closing.service';

describe('ServicePlanJobsController', () => {
  it('delegates closing and returns only its counts', async () => {
    const closing = {
      run: jest.fn().mockResolvedValue({
        chargesCreated: 2,
        plansEnded: 3,
        plansEndedWithoutCharge: 1,
      }),
    } as unknown as ServicePlanClosingService;
    const controller = new ServicePlanJobsController(closing);

    await expect(controller.run()).resolves.toEqual({
      chargesCreated: 2,
      plansEnded: 3,
      plansEndedWithoutCharge: 1,
    });
    expect(closing.run).toHaveBeenCalledWith();
  });
});

import { ServicePlanJobsController } from './service-plan-jobs.controller';
import type { FixedEndMaterializerService } from '../application/fixed-end-materializer.service';

describe('ServicePlanJobsController', () => {
  it('delegates materialization and returns only its counts', async () => {
    const materializer = {
      run: jest.fn().mockResolvedValue({ created: 2, ended: 1 }),
    } as unknown as FixedEndMaterializerService;
    const controller = new ServicePlanJobsController(materializer);

    await expect(controller.run()).resolves.toEqual({ created: 2, ended: 1 });
    expect(materializer.run).toHaveBeenCalledWith();
  });
});

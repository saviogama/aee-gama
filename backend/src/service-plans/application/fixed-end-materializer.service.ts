import { Injectable } from '@nestjs/common';
import { businessMonth, isYearMonth } from '../../time/business-calendar';
import { ServicePlanValidationException } from '../domain/service-plan.errors';
import { ServicePlansRepository } from '../infrastructure/service-plans.repository';

@Injectable()
export class FixedEndMaterializerService {
  constructor(private readonly repository: ServicePlansRepository) {}

  run(
    referenceMonth = businessMonth(),
  ): Promise<{ created: number; ended: number }> {
    if (!isYearMonth(referenceMonth)) {
      throw new ServicePlanValidationException(
        'referenceMonth',
        'Invalid reference month.',
      );
    }
    return this.repository.materializeFixedEnd(referenceMonth);
  }
}

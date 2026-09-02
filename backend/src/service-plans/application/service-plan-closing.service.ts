import { Injectable } from '@nestjs/common';
import { MonthlyChargeClock } from '../../monthly-charges/application/monthly-charge-clock';
import type { components } from '../../openapi/generated/schema';
import { ServicePlansRepository } from '../infrastructure/service-plans.repository';

@Injectable()
export class ServicePlanClosingService {
  constructor(
    private readonly repository: ServicePlansRepository,
    private readonly clock: MonthlyChargeClock,
  ) {}

  run(): Promise<components['schemas']['ServicePlanClosingResult']> {
    return this.repository.closeExpired(this.clock.today());
  }
}

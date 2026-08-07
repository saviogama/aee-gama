import type { components } from '../../openapi/generated/schema';
import type { ChargeListInput } from '../infrastructure/monthly-charges.repository';

export abstract class MonthlyChargeQuery {
  abstract list(
    input: ChargeListInput,
  ): Promise<components['schemas']['MonthlyChargePage']>;
}

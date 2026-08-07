import type { components } from '../../openapi/generated/schema';

export type PublicChargeHistory = Pick<
  components['schemas']['PublicChildHistory'],
  'openCharges' | 'overdueCharges' | 'paidCharges'
>;

export abstract class PublicMonthlyChargeQuery {
  abstract findForChild(
    childId: string,
    businessDate: string,
  ): Promise<PublicChargeHistory>;
}

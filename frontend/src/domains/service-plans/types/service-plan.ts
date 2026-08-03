import type { components, operations } from '@/shared/api/generated/schema';

export type ServicePlan = components['schemas']['ServicePlan'];
export type ServicePlanInput = components['schemas']['ServicePlanInput'];
export type ServicePlanUpdateInput =
  components['schemas']['ServicePlanUpdateInput'];
export type ServicePlanPage = components['schemas']['ServicePlanPage'];
export type ServicePlanStatus = components['schemas']['ServicePlanStatus'];

export type ServicePlanFormValues = {
  description: string;
  startDate: string;
  endMonth: string;
  plannedSessions: number;
  defaultMonthlyAmount: string;
};

export type ServicePlanUpdateFormValues = Omit<
  ServicePlanFormValues,
  'startDate'
>;

export type ServicePlanCreateResponse = NonNullable<
  operations['createServicePlan']['responses'][201]['content']['application/json']
>;

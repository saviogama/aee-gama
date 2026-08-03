import type { components, operations } from '@/shared/api/generated/schema';

export type ChildInput = components['schemas']['ChildInput'];
export type Guardian = components['schemas']['Guardian'];
export type ChildSummary = components['schemas']['ChildSummary'];
export type ChildDetails = components['schemas']['ChildDetails'];
export type ChildPage = components['schemas']['ChildPage'];
export type PublicLink = components['schemas']['PublicLink'];

export type ChildFormValues = {
  name: string;
  birthDate: string;
  guardian: {
    name: string;
    phone: string;
  };
};

export type ChildrenListResponse = NonNullable<
  operations['listChildren']['responses'][200]['content']['application/json']
>;

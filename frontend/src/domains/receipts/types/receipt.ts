import type { components, operations } from '@/shared/api/generated/schema';

export type Receipt = components['schemas']['Receipt'];
export type ReceiptSummary = components['schemas']['ReceiptSummary'];
export type ProfessionalSnapshot =
  components['schemas']['ProfessionalSnapshot'];

export type GetReceiptResponse = NonNullable<
  operations['getReceipt']['responses'][200]['content']['application/json']
>;

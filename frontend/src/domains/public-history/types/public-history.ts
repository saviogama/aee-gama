import type { components, operations } from '@/shared/api/generated/schema';

export type PublicChildHistory = components['schemas']['PublicChildHistory'];
export type PublicMonthlyCharge = components['schemas']['PublicMonthlyCharge'];
export type PublicPaidMonthlyCharge =
  components['schemas']['PublicPaidMonthlyCharge'];
export type Receipt = components['schemas']['Receipt'];

export type PublicHistoryResponse = NonNullable<
  operations['getPublicChildHistory']['responses'][200]['content']['application/json']
>;

export type PublicReceiptResponse = NonNullable<
  operations['getPublicReceipt']['responses'][200]['content']['application/json']
>;

export type DownloadProgress = {
  loaded: number;
  total?: number;
};

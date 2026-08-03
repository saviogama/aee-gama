import type { components } from '@/shared/api/generated/schema';

export type DashboardSummary = components['schemas']['DashboardSummary'];
export type PendingMonthlyConfirmation =
  components['schemas']['PendingMonthlyConfirmation'];
export type MonthlyChargeSummary =
  components['schemas']['MonthlyChargeSummary'];
export type MonthlyChargePage = components['schemas']['MonthlyChargePage'];

export type DashboardSectionState = 'loading' | 'success' | 'error';

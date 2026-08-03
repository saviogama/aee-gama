import { http } from '@/shared/services/http';
import type { operations } from '@/shared/api/generated/schema';

type Summary = NonNullable<
  operations['getDashboardSummary']['responses'][200]['content']['application/json']
>;
type Pending = NonNullable<
  operations['listPendingMonthlyConfirmations']['responses'][200]['content']['application/json']
>;
type Charges = NonNullable<
  operations['listMonthlyCharges']['responses'][200]['content']['application/json']
>;

export async function getDashboardSummary(month: string): Promise<Summary> {
  const response = await http.get<Summary>('/dashboard', { params: { month } });
  return response.data;
}

export async function listPendingMonthlyConfirmations(
  month: string,
): Promise<Pending> {
  const response = await http.get<Pending>('/monthly-confirmations', {
    params: { month },
  });
  return response.data;
}

export async function listMonthlyCharges(params: {
  month?: string;
  status?: 'OPEN' | 'PAID' | 'CANCELED';
  overdue?: boolean;
  paidMonth?: string;
  sort?: 'dueDate,asc' | 'dueDate,desc' | 'paidOn,asc' | 'paidOn,desc';
  size?: number;
}): Promise<Charges> {
  const response = await http.get<Charges>('/monthly-charges', {
    params: { page: 0, ...params },
  });
  return response.data;
}

import { http } from '@/shared/services/http';
import type { operations } from '@/shared/api/generated/schema';

type Pending = NonNullable<
  operations['listPendingMonthlyConfirmations']['responses'][200]['content']['application/json']
>;
type Page = NonNullable<
  operations['listMonthlyCharges']['responses'][200]['content']['application/json']
>;
type Charge = NonNullable<
  operations['getMonthlyCharge']['responses'][200]['content']['application/json']
>;
type CreatedCharge = NonNullable<
  operations['confirmMonthlyService']['responses'][201]['content']['application/json']
>;
type Pause = NonNullable<
  operations['pauseMonthlyService']['responses'][201]['content']['application/json']
>;
type UpdatedCharge = NonNullable<
  operations['updateMonthlyCharge']['responses'][200]['content']['application/json']
>;
type CanceledCharge = NonNullable<
  operations['cancelMonthlyCharge']['responses'][200]['content']['application/json']
>;
type Payment = NonNullable<
  operations['confirmMonthlyChargePayment']['responses'][201]['content']['application/json']
>;

export const money = (amount: string) => ({ amount, currency: 'BRL' as const });

export async function getPending(month: string): Promise<Pending> {
  return (
    await http.get<Pending>('/monthly-confirmations', { params: { month } })
  ).data;
}

export async function getCharges(month: string): Promise<Page> {
  return (
    await http.get<Page>('/monthly-charges', {
      params: { page: 0, size: 100, month },
    })
  ).data;
}

export async function getCharge(id: string): Promise<Charge> {
  return (await http.get<Charge>(`/monthly-charges/${id}`)).data;
}

export async function confirmService(
  servicePlanId: string,
  input: {
    referenceMonth: string;
    effectiveSessions: number;
    totalAmount: { amount: string; currency: 'BRL' };
  },
): Promise<CreatedCharge> {
  return (
    await http.post<CreatedCharge>(
      `/service-plans/${servicePlanId}/monthly-confirmations`,
      input,
    )
  ).data;
}

export async function pauseService(
  servicePlanId: string,
  input: { referenceMonth: string; reason?: string },
): Promise<Pause> {
  return (
    await http.post<Pause>(
      `/service-plans/${servicePlanId}/monthly-pauses`,
      input,
    )
  ).data;
}

export async function updateCharge(
  id: string,
  input: {
    effectiveSessions: number;
    totalAmount: { amount: string; currency: 'BRL' };
  },
): Promise<UpdatedCharge> {
  return (await http.patch<UpdatedCharge>(`/monthly-charges/${id}`, input))
    .data;
}

export async function cancelCharge(id: string): Promise<CanceledCharge> {
  return (await http.post<CanceledCharge>(`/monthly-charges/${id}/cancel`))
    .data;
}

export async function confirmPayment(
  id: string,
  input: { paidOn: string; irreversibleConfirmation: true },
): Promise<Payment> {
  return (await http.post<Payment>(`/monthly-charges/${id}/payment`, input))
    .data;
}

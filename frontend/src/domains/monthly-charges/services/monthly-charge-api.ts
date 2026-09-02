import { http } from '@/shared/services/http';
import type { operations } from '@/shared/api/generated/schema';

type Page = NonNullable<
  operations['listMonthlyCharges']['responses'][200]['content']['application/json']
>;
type Charge = NonNullable<
  operations['getMonthlyCharge']['responses'][200]['content']['application/json']
>;
type CanceledCharge = NonNullable<
  operations['cancelMonthlyCharge']['responses'][200]['content']['application/json']
>;
type Payment = NonNullable<
  operations['confirmMonthlyChargePayment']['responses'][201]['content']['application/json']
>;
export type PaymentInput =
  operations['confirmMonthlyChargePayment']['requestBody']['content']['application/json'];

export async function getCharges(
  month: string,
  page = 0,
  size = 20,
): Promise<Page> {
  return (
    await http.get<Page>('/monthly-charges', { params: { page, size, month } })
  ).data;
}
export async function getCharge(id: string): Promise<Charge> {
  return (await http.get<Charge>(`/monthly-charges/${id}`)).data;
}
export async function cancelCharge(id: string): Promise<CanceledCharge> {
  return (await http.post<CanceledCharge>(`/monthly-charges/${id}/cancel`))
    .data;
}
export async function confirmPayment(
  id: string,
  input: PaymentInput,
): Promise<Payment> {
  return (await http.post<Payment>(`/monthly-charges/${id}/payment`, input))
    .data;
}

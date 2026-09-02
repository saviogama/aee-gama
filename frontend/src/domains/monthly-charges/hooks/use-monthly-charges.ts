import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { dashboardKeys } from '@/domains/dashboard';
import {
  currentBusinessMonth,
  isYearMonth,
  shiftMonth,
} from '@/shared/utils/month';
import { getResponseStatus } from '../utils/errors';
import {
  cancelCharge,
  confirmPayment,
  getCharge,
  getCharges,
  type PaymentInput,
} from '../services/monthly-charge-api';

export const monthlyChargeKeys = {
  all: ['monthly-charges'] as const,
  list: (month: string, page = 0) =>
    ['monthly-charges', 'list', month, page] as const,
  detail: (id: string) => ['monthly-charges', 'detail', id] as const,
};
function parsePage(value: string | null) {
  return value && /^\d+$/.test(value) ? Number(value) : 0;
}
export function useChargeMonth() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('month');
  const requestedPage = params.get('page');
  const month = isYearMonth(requested) ? requested : currentBusinessMonth();
  const page = parsePage(requestedPage);
  useEffect(() => {
    if (requested === month && requestedPage === String(page)) return;
    const next = new URLSearchParams(params);
    next.set('month', month);
    next.set('page', String(page));
    setParams(next, { replace: true });
  }, [month, page, params, requested, requestedPage, setParams]);
  function selectMonth(nextMonth: string) {
    const next = new URLSearchParams(params);
    next.set('month', nextMonth);
    next.set('page', '0');
    setParams(next);
  }
  function selectPage(nextPage: number) {
    const next = new URLSearchParams(params);
    next.set('page', String(Math.max(0, nextPage)));
    setParams(next);
  }
  return {
    month,
    page,
    previousMonth: () => selectMonth(shiftMonth(month, -1)),
    nextMonth: () => selectMonth(shiftMonth(month, 1)),
    selectPage,
  };
}
export function useMonthlyChargeList(month: string, page: number) {
  const charges = useQuery({
    queryKey: monthlyChargeKeys.list(month, page),
    queryFn: () => getCharges(month, page),
    retry: false,
  });
  return { charges, isLoading: charges.isLoading };
}
function invalidate(client: ReturnType<typeof useQueryClient>, id?: string) {
  void client.invalidateQueries({ queryKey: dashboardKeys.all });
  void client.invalidateQueries({ queryKey: monthlyChargeKeys.all });
  if (id)
    void client.invalidateQueries({ queryKey: monthlyChargeKeys.detail(id) });
}
export function useMonthlyCharge(id: string) {
  return useQuery({
    queryKey: monthlyChargeKeys.detail(id),
    queryFn: () => getCharge(id),
    enabled: Boolean(id),
    retry: false,
  });
}
export function useCancelCharge(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => cancelCharge(id),
    onSuccess: () => invalidate(client, id),
  });
}
export function useConfirmPayment(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: PaymentInput) => confirmPayment(id, input),
    onSuccess: (result) => {
      client.setQueryData(monthlyChargeKeys.detail(id), result.monthlyCharge);
      invalidate(client, id);
    },
    onError: (error) => {
      if (getResponseStatus(error) === 409)
        void client.invalidateQueries({
          queryKey: monthlyChargeKeys.detail(id),
        });
    },
  });
}

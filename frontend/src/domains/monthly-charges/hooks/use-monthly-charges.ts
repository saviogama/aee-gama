import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { dashboardKeys } from '@/domains/dashboard';
import { currentBusinessMonth, isYearMonth } from '@/shared/utils/month';
import {
  confirmService,
  confirmPayment,
  cancelCharge,
  getCharge,
  getCharges,
  getPending,
  pauseService,
  updateCharge,
} from '../services/monthly-charge-api';

export const monthlyChargeKeys = {
  all: ['monthly-charges'] as const,
  list: (month: string) => ['monthly-charges', 'list', month] as const,
  pending: (month: string) => ['monthly-charges', 'pending', month] as const,
  detail: (id: string) => ['monthly-charges', 'detail', id] as const,
};

export function useChargeMonth() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('month');
  const month = isYearMonth(requested) ? requested : currentBusinessMonth();
  useEffect(() => {
    if (requested !== month) {
      const next = new URLSearchParams(params);
      next.set('month', month);
      setParams(next, { replace: true });
    }
  }, [month, params, requested, setParams]);
  return { month, servicePlanId: params.get('servicePlanId') };
}

export function useMonthlyChargeList(month: string) {
  const pending = useQuery({
    queryKey: monthlyChargeKeys.pending(month),
    queryFn: () => getPending(month),
    retry: false,
  });
  const charges = useQuery({
    queryKey: monthlyChargeKeys.list(month),
    queryFn: () => getCharges(month),
    retry: false,
  });
  return {
    pending,
    charges,
    isLoading: pending.isLoading || charges.isLoading,
  };
}

function invalidate(
  client: ReturnType<typeof useQueryClient>,
  month?: string,
  id?: string,
) {
  void client.invalidateQueries({ queryKey: dashboardKeys.all });
  void client.invalidateQueries({ queryKey: monthlyChargeKeys.all });
  if (month)
    void client.invalidateQueries({ queryKey: monthlyChargeKeys.list(month) });
  if (id)
    void client.invalidateQueries({ queryKey: monthlyChargeKeys.detail(id) });
}

export function useConfirmService(month: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      servicePlanId,
      effectiveSessions,
      amount,
    }: {
      servicePlanId: string;
      effectiveSessions: number;
      amount: string;
    }) =>
      confirmService(servicePlanId, {
        referenceMonth: month,
        effectiveSessions,
        totalAmount: { amount, currency: 'BRL' },
      }),
    onSuccess: () => invalidate(client, month),
  });
}

export function usePauseService(month: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      servicePlanId,
      reason,
    }: {
      servicePlanId: string;
      reason?: string;
    }) => pauseService(servicePlanId, { referenceMonth: month, reason }),
    onSuccess: () => invalidate(client, month),
  });
}

export function useMonthlyCharge(id: string) {
  return useQuery({
    queryKey: monthlyChargeKeys.detail(id),
    queryFn: () => getCharge(id),
    enabled: Boolean(id),
    retry: false,
  });
}

export function useUpdateCharge(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { effectiveSessions: number; amount: string }) =>
      updateCharge(id, {
        effectiveSessions: input.effectiveSessions,
        totalAmount: { amount: input.amount, currency: 'BRL' },
      }),
    onSuccess: () => invalidate(client, undefined, id),
  });
}

export function useCancelCharge(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => cancelCharge(id),
    onSuccess: () => invalidate(client, undefined, id),
  });
}

export function useConfirmPayment(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { paidOn: string; irreversibleConfirmation: true }) =>
      confirmPayment(id, input),
    onSuccess: () => invalidate(client, undefined, id),
  });
}

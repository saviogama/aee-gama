import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { dashboardKeys } from '@/domains/dashboard';
import { getResponseStatus } from '../utils/errors';
import {
  currentBusinessMonth,
  isYearMonth,
  shiftMonth,
} from '@/shared/utils/month';
import {
  confirmService,
  confirmPayment,
  cancelCharge,
  getCharge,
  getCharges,
  getPending,
  pauseService,
  updateCharge,
  type MonthlyChargeAmount,
  type MonthlyChargeUpdateInput,
  type MonthlyConfirmationInput,
  type MonthlyPauseInput,
  type PaymentInput,
} from '../services/monthly-charge-api';

export const monthlyChargeKeys = {
  all: ['monthly-charges'] as const,
  list: (month: string, page = 0) =>
    ['monthly-charges', 'list', month, page] as const,
  pending: (month: string) => ['monthly-charges', 'pending', month] as const,
  detail: (id: string) => ['monthly-charges', 'detail', id] as const,
};

function parsePage(value: string | null): number {
  if (!value || !/^\d+$/.test(value)) return 0;
  return Number(value);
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
    servicePlanId: params.get('servicePlanId'),
    previousMonth: () => selectMonth(shiftMonth(month, -1)),
    nextMonth: () => selectMonth(shiftMonth(month, 1)),
    selectPage,
  };
}

export function useMonthlyChargeList(month: string, page: number) {
  const pending = useQuery({
    queryKey: monthlyChargeKeys.pending(month),
    queryFn: () => getPending(month),
    retry: false,
  });
  const charges = useQuery({
    queryKey: monthlyChargeKeys.list(month, page),
    queryFn: () => getCharges(month, page),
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
      amount: MonthlyChargeAmount['amount'];
    }) => {
      const input: MonthlyConfirmationInput = {
        referenceMonth: month,
        effectiveSessions,
        totalAmount: { amount, currency: 'BRL' },
      };
      return confirmService(servicePlanId, input);
    },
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
    }) => {
      const input: MonthlyPauseInput = {
        referenceMonth: month,
        reason: reason || null,
      };
      return pauseService(servicePlanId, input);
    },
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
    mutationFn: (input: { effectiveSessions: number; amount: string }) => {
      const request: MonthlyChargeUpdateInput = {
        effectiveSessions: input.effectiveSessions,
        totalAmount: { amount: input.amount, currency: 'BRL' },
      };
      return updateCharge(id, request);
    },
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
    mutationFn: (input: PaymentInput) => confirmPayment(id, input),
    onSuccess: (result) => {
      client.setQueryData(monthlyChargeKeys.detail(id), result.monthlyCharge);
      invalidate(client, undefined, id);
    },
    onError: (error) => {
      if (getResponseStatus(error) !== 409) return;
      void client.invalidateQueries({
        queryKey: monthlyChargeKeys.detail(id),
      });
    },
  });
}

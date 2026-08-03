import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { currentBusinessMonth, isYearMonth, shiftMonth } from '../utils/month';
import {
  getDashboardSummary,
  listMonthlyCharges,
  listPendingMonthlyConfirmations,
} from '../services/dashboard-api';

export const dashboardKeys = {
  all: ['dashboard'] as const,
  summary: (month: string) => ['dashboard', 'summary', month] as const,
  pending: (month: string) => ['dashboard', 'pending', month] as const,
  charges: (kind: string, month: string) =>
    ['dashboard', 'charges', kind, month] as const,
};

export function useDashboardMonth() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('month');
  const month = isYearMonth(requested) ? requested : currentBusinessMonth();

  useEffect(() => {
    if (requested !== month) {
      const next = new URLSearchParams(searchParams);
      next.set('month', month);
      setSearchParams(next, { replace: true });
    }
  }, [month, requested, searchParams, setSearchParams]);

  function selectMonth(nextMonth: string) {
    const next = new URLSearchParams(searchParams);
    next.set('month', nextMonth);
    setSearchParams(next);
  }

  return {
    month,
    label: month,
    previous: () => selectMonth(shiftMonth(month, -1)),
    next: () => selectMonth(shiftMonth(month, 1)),
    selectMonth,
  };
}

export function useDashboardData(month: string) {
  const summary = useQuery({
    queryKey: dashboardKeys.summary(month),
    queryFn: () => getDashboardSummary(month),
    retry: false,
  });
  const pending = useQuery({
    queryKey: dashboardKeys.pending(month),
    queryFn: () => listPendingMonthlyConfirmations(month),
    retry: false,
  });
  const overdue = useQuery({
    queryKey: dashboardKeys.charges('overdue', month),
    queryFn: () =>
      listMonthlyCharges({
        month,
        status: 'OPEN',
        overdue: true,
        sort: 'dueDate,asc',
        size: 5,
      }),
    retry: false,
  });
  const upcoming = useQuery({
    queryKey: dashboardKeys.charges('upcoming', month),
    queryFn: () =>
      listMonthlyCharges({
        month,
        status: 'OPEN',
        overdue: false,
        sort: 'dueDate,asc',
        size: 5,
      }),
    retry: false,
  });
  const recentPayments = useQuery({
    queryKey: dashboardKeys.charges('recent-payments', month),
    queryFn: () =>
      listMonthlyCharges({
        status: 'PAID',
        paidMonth: month,
        sort: 'paidOn,desc',
        size: 5,
      }),
    retry: false,
  });

  const queries = [summary, pending, overdue, upcoming, recentPayments];
  return {
    summary,
    pending,
    overdue,
    upcoming,
    recentPayments,
    isLoading: queries.some((query) => query.isLoading),
    isError: queries.every((query) => query.isError),
    isPartial:
      queries.some((query) => query.isError) &&
      queries.some((query) => query.isSuccess),
    retryAll: () => queries.forEach((query) => void query.refetch()),
  };
}

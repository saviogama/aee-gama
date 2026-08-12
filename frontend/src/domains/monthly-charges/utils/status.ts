export type ChargeVisualStatus = 'paid' | 'open' | 'overdue' | 'canceled';

export function chargeVisualStatus(
  status: 'OPEN' | 'PAID' | 'CANCELED',
  overdue: boolean,
): ChargeVisualStatus {
  if (status === 'OPEN') return overdue ? 'overdue' : 'open';
  return status === 'PAID' ? 'paid' : 'canceled';
}

export const chargeStatusPresentation: Record<
  ChargeVisualStatus,
  { label: string; badge: string; card: string }
> = {
  paid: {
    label: 'Paga',
    badge: 'bg-emerald-100 text-emerald-800',
    card: 'border-emerald-200 bg-emerald-50',
  },
  open: {
    label: 'Em aberto',
    badge: 'bg-amber-100 text-amber-800',
    card: 'border-amber-200 bg-amber-50',
  },
  overdue: {
    label: 'Vencida',
    badge: 'bg-red-100 text-red-800',
    card: 'border-red-200 bg-red-50',
  },
  canceled: {
    label: 'Cancelada',
    badge: 'bg-slate-200 text-slate-800',
    card: 'border-slate-300 bg-slate-100',
  },
};

import { Link } from 'react-router';
import { useDashboardData, useDashboardMonth } from '../hooks/use-dashboard';
import { formatDate, formatMoney, formatMonth } from '../utils/month';
import {
  trendDelta,
  trendDirection,
  trendPolyline,
} from '../utils/trend';
import type {
  MonthlyChargeSummary,
  PendingMonthlyConfirmation,
} from '../types/dashboard';

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
    >
      Não foi possível carregar esta seção.
      <button type="button" className="ml-3 underline" onClick={onRetry}>
        Tentar novamente
      </button>
    </div>
  );
}

function SectionSkeleton() {
  return (
    <div
      aria-label="Carregando"
      className="h-24 animate-pulse rounded-2xl bg-slate-100"
    />
  );
}

function EmptyState({ children }: { children: string }) {
  return (
    <p className="rounded-2xl border border-dashed border-slate-200 p-5 text-sm text-slate-500">
      {children}
    </p>
  );
}

function ChargeLink({
  charge,
  month,
  tone,
}: {
  charge: MonthlyChargeSummary;
  month: string;
  tone: 'upcoming' | 'overdue' | 'paid';
}) {
  const toneClasses = {
    upcoming: 'border-slate-200 bg-transparent hover:border-slate-900',
    overdue: 'border-red-200 bg-red-50 hover:border-red-500',
    paid: 'border-emerald-200 bg-emerald-50 hover:border-emerald-500',
  }[tone];
  return (
    <Link
      to={`/admin/monthly-charges/${charge.id}?month=${month}`}
      className={`block rounded-2xl border p-4 transition ${toneClasses}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{charge.childName}</span>
        <span className="text-sm font-medium">
          {formatMoney(charge.totalAmount)}
        </span>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Vencimento: {formatDate(charge.dueDate)}
      </p>
    </Link>
  );
}

function PendingLink({
  item,
  month,
}: {
  item: PendingMonthlyConfirmation;
  month: string;
}) {
  return (
    <Link
      to={`/admin/monthly-charges?month=${month}&servicePlanId=${item.servicePlanId}`}
      className="block rounded-2xl border border-amber-200 bg-amber-50 p-4 transition hover:border-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{item.childName}</span>
        <span className="text-sm text-slate-600">Decisão pendente</span>
      </div>
      <p className="mt-1 text-sm text-slate-600">{item.serviceDescription}</p>
      <p className="mt-2 text-sm text-slate-500">
        Sugestão: {item.suggestedSessions} sessões ·{' '}
        {formatMoney(item.suggestedAmount)}
      </p>
    </Link>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold">{value}</p>
    </div>
  );
}

function ActivePlansTrend({
  points,
}: {
  points: Array<{ month: string; count: number }>;
}) {
  const direction = trendDirection(points);
  const delta = trendDelta(points);
  const directionStyle = {
    up: { stroke: '#059669', text: 'text-emerald-700' },
    down: { stroke: '#dc2626', text: 'text-red-700' },
    stable: { stroke: '#64748b', text: 'text-slate-600' },
  }[direction];
  const directionLabel =
    direction === 'up'
      ? `Alta de ${delta}`
      : direction === 'down'
        ? `Queda de ${Math.abs(delta)}`
        : 'Sem variação';
  const firstMonth = points.at(0)?.month;
  const lastMonth = points.at(-1)?.month;

  return (
    <div className="flex min-h-64 flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">
            Planos ativos nos últimos 12 meses
          </p>
          <p className={`mt-2 text-sm font-semibold ${directionStyle.text}`}>
            {directionLabel} em relação ao mês anterior
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
          12 meses
        </span>
      </div>
      <svg
        role="img"
        aria-label={`Histórico de planos ativos: ${points.map((point) => `${point.month}, ${point.count}`).join('; ')}`}
        className="mt-5 h-36 w-full overflow-visible"
        viewBox="0 0 640 180"
        preserveAspectRatio="none"
      >
        <line
          x1="12"
          y1="168"
          x2="628"
          y2="168"
          stroke="#e2e8f0"
          strokeWidth="2"
        />
        <polyline
          points={trendPolyline(points)}
          fill="none"
          stroke={directionStyle.stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="mt-2 flex justify-between gap-4 text-xs capitalize text-slate-500">
        <span>{firstMonth ? formatMonth(firstMonth) : ''}</span>
        <span className="text-right">
          {lastMonth ? formatMonth(lastMonth) : ''}
        </span>
      </div>
    </div>
  );
}

function SectionHeading({
  id,
  children,
  count,
}: {
  id: string;
  children: string;
  count?: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <h2 id={id} className="text-xl font-semibold">
        {children}
      </h2>
      {count !== undefined && (
        <span
          className="inline-flex min-w-7 items-center justify-center rounded-full bg-slate-200 px-2 py-1 text-xs font-semibold text-slate-700"
          aria-label={`${count} ${children.toLowerCase()}`}
        >
          {count}
        </span>
      )}
    </div>
  );
}

export function DashboardPage() {
  const { month, previous, next } = useDashboardMonth();
  const data = useDashboardData(month);
  const summary = data.summary.data;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Dashboard mensal
          </h1>
          <p className="mt-2 text-slate-500">
            Acompanhe o que precisa de atenção em {formatMonth(month)}.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          <button
            type="button"
            className="secondary-button"
            aria-label="Mês anterior"
            onClick={previous}
          >
            ←
          </button>
          <span className="min-w-40 text-center text-sm font-semibold capitalize">
            {formatMonth(month)}
          </span>
          <button
            type="button"
            className="secondary-button"
            aria-label="Próximo mês"
            onClick={next}
          >
            →
          </button>
        </div>
      </div>

      {data.isPartial && (
        <div
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          Algumas informações não puderam ser carregadas. As seções disponíveis
          continuam visíveis.
        </div>
      )}
      {data.isError && <ErrorState onRetry={data.retryAll} />}

      <section aria-labelledby="metrics-heading">
        <h2 id="metrics-heading" className="sr-only">
          Resumo do mês
        </h2>
        {data.summary.isLoading ? (
          <SectionSkeleton />
        ) : summary ? (
          <div className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
              <div className="flex min-h-64 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div>
                  <p className="text-sm font-medium text-slate-500">
                    Planos ativos
                  </p>
                  <p className="mt-4 text-5xl font-semibold tracking-tight">
                    {summary.activeServicePlans}
                  </p>
                </div>
                <p className="mt-6 text-sm text-slate-500">
                  No mês de referência selecionado
                </p>
              </div>
              <ActivePlansTrend points={summary.activeServicePlansTrend} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Metric
                label="Receita esperada"
                value={formatMoney(summary.expectedRevenue)}
              />
              <Metric
                label="Receita recebida no mês"
                value={formatMoney(summary.receivedRevenue)}
              />
              <Metric
                label="Cobranças em aberto"
                value={summary.openCharges}
              />
              <Metric
                label="Pagas no mês de referência"
                value={summary.paidChargesForMonth}
              />
            </div>
          </div>
        ) : (
          <ErrorState onRetry={() => void data.summary.refetch()} />
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="upcoming-heading" className="space-y-3">
          <SectionHeading id="upcoming-heading">
            Próximos vencimentos
          </SectionHeading>
          {data.upcoming.isLoading ? (
            <SectionSkeleton />
          ) : data.upcoming.isError ? (
            <ErrorState onRetry={() => void data.upcoming.refetch()} />
          ) : data.upcoming.data?.items.length ? (
            <div className="space-y-3">
              {data.upcoming.data.items.map((charge) => (
                <ChargeLink
                  key={charge.id}
                  charge={charge}
                  month={month}
                  tone="upcoming"
                />
              ))}
            </div>
          ) : (
            <EmptyState>
              Nenhuma cobrança em aberto próxima do vencimento.
            </EmptyState>
          )}
        </section>
        <section aria-labelledby="overdue-heading" className="space-y-3">
          <SectionHeading
            id="overdue-heading"
            count={
              summary?.overdueCharges ?? data.overdue.data?.totalItems ?? 0
            }
          >
            Cobranças vencidas
          </SectionHeading>
          {data.overdue.isLoading ? (
            <SectionSkeleton />
          ) : data.overdue.isError ? (
            <ErrorState onRetry={() => void data.overdue.refetch()} />
          ) : data.overdue.data?.items.length ? (
            <div className="space-y-3">
              {data.overdue.data.items.map((charge) => (
                <ChargeLink
                  key={charge.id}
                  charge={charge}
                  month={month}
                  tone="overdue"
                />
              ))}
            </div>
          ) : (
            <EmptyState>Nenhuma cobrança vencida neste mês.</EmptyState>
          )}
        </section>
        <section aria-labelledby="payments-heading" className="space-y-3">
          <SectionHeading id="payments-heading">
            Pagamentos recentes
          </SectionHeading>
          {data.recentPayments.isLoading ? (
            <SectionSkeleton />
          ) : data.recentPayments.isError ? (
            <ErrorState onRetry={() => void data.recentPayments.refetch()} />
          ) : data.recentPayments.data?.items.length ? (
            <div className="space-y-3">
              {data.recentPayments.data.items.map((charge) => (
                <ChargeLink
                  key={charge.id}
                  charge={charge}
                  month={month}
                  tone="paid"
                />
              ))}
            </div>
          ) : (
            <EmptyState>Nenhum pagamento recebido neste mês.</EmptyState>
          )}
        </section>
        <section aria-labelledby="pending-heading" className="space-y-3">
          <SectionHeading
            id="pending-heading"
            count={
              summary?.pendingMonthlyConfirmations ??
              data.pending.data?.length ??
              0
            }
          >
            Confirmações pendentes
          </SectionHeading>
          {data.pending.isLoading ? (
            <SectionSkeleton />
          ) : data.pending.isError ? (
            <ErrorState onRetry={() => void data.pending.refetch()} />
          ) : data.pending.data?.length ? (
            <div className="space-y-3">
              {data.pending.data.map((item) => (
                <PendingLink
                  key={item.servicePlanId}
                  item={item}
                  month={month}
                />
              ))}
            </div>
          ) : (
            <EmptyState>Nenhuma confirmação mensal pendente.</EmptyState>
          )}
        </section>
      </div>
    </div>
  );
}

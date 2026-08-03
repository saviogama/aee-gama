import { Link } from 'react-router';
import { useDashboardData, useDashboardMonth } from '../hooks/use-dashboard';
import { formatDate, formatMoney, formatMonth } from '../utils/month';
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
}: {
  charge: MonthlyChargeSummary;
  month: string;
}) {
  return (
    <Link
      to={`/admin/monthly-charges/${charge.id}?month=${month}`}
      className="block rounded-2xl border border-slate-200 p-4 transition hover:border-slate-900"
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

export function DashboardPage() {
  const { month, previous, next } = useDashboardMonth();
  const data = useDashboardData(month);
  const summary = data.summary.data;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-slate-500">
            Visão operacional
          </p>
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Planos ativos" value={summary.activeServicePlans} />
            <Metric
              label="Receita esperada"
              value={formatMoney(summary.expectedRevenue)}
            />
            <Metric
              label="Receita recebida no mês"
              value={formatMoney(summary.receivedRevenue)}
            />
            <Metric label="Cobranças em aberto" value={summary.openCharges} />
            <Metric label="Cobranças vencidas" value={summary.overdueCharges} />
            <Metric
              label="Pagas no mês de referência"
              value={summary.paidChargesForMonth}
            />
            <Metric
              label="Confirmações pendentes"
              value={summary.pendingMonthlyConfirmations}
            />
          </div>
        ) : (
          <ErrorState onRetry={() => void data.summary.refetch()} />
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="pending-heading" className="space-y-3">
          <h2 id="pending-heading" className="text-xl font-semibold">
            Confirmações pendentes
          </h2>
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
        <section aria-labelledby="overdue-heading" className="space-y-3">
          <h2 id="overdue-heading" className="text-xl font-semibold">
            Cobranças vencidas
          </h2>
          {data.overdue.isLoading ? (
            <SectionSkeleton />
          ) : data.overdue.isError ? (
            <ErrorState onRetry={() => void data.overdue.refetch()} />
          ) : data.overdue.data?.items.length ? (
            <div className="space-y-3">
              {data.overdue.data.items.map((charge) => (
                <ChargeLink key={charge.id} charge={charge} month={month} />
              ))}
            </div>
          ) : (
            <EmptyState>Nenhuma cobrança vencida neste mês.</EmptyState>
          )}
        </section>
        <section aria-labelledby="upcoming-heading" className="space-y-3">
          <h2 id="upcoming-heading" className="text-xl font-semibold">
            Próximos vencimentos
          </h2>
          {data.upcoming.isLoading ? (
            <SectionSkeleton />
          ) : data.upcoming.isError ? (
            <ErrorState onRetry={() => void data.upcoming.refetch()} />
          ) : data.upcoming.data?.items.length ? (
            <div className="space-y-3">
              {data.upcoming.data.items.map((charge) => (
                <ChargeLink key={charge.id} charge={charge} month={month} />
              ))}
            </div>
          ) : (
            <EmptyState>
              Nenhuma cobrança em aberto próxima do vencimento.
            </EmptyState>
          )}
        </section>
        <section aria-labelledby="payments-heading" className="space-y-3">
          <h2 id="payments-heading" className="text-xl font-semibold">
            Pagamentos recentes
          </h2>
          {data.recentPayments.isLoading ? (
            <SectionSkeleton />
          ) : data.recentPayments.isError ? (
            <ErrorState onRetry={() => void data.recentPayments.refetch()} />
          ) : data.recentPayments.data?.items.length ? (
            <div className="space-y-3">
              {data.recentPayments.data.items.map((charge) => (
                <ChargeLink key={charge.id} charge={charge} month={month} />
              ))}
            </div>
          ) : (
            <EmptyState>Nenhum pagamento recebido neste mês.</EmptyState>
          )}
        </section>
      </div>
    </div>
  );
}

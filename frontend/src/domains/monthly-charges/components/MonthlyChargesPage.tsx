import { Link } from 'react-router';
import { formatDate, formatMoney, formatMonth } from '@/shared/utils/month';
import {
  useChargeMonth,
  useMonthlyChargeList,
} from '../hooks/use-monthly-charges';
import { chargeStatusPresentation, chargeVisualStatus } from '../utils/status';

export function MonthlyChargesPage() {
  const navigation = useChargeMonth();
  const data = useMonthlyChargeList(navigation.month, navigation.page);
  const charges = data.charges.data;
  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <p className="text-sm font-medium uppercase tracking-wide text-slate-500">
          Financeiro
        </p>
        <h1 className="mt-1 text-2xl font-semibold sm:mt-2 sm:text-3xl">
          Cobranças mensais
        </h1>
        <p className="mt-2 text-slate-500">
          Cobranças geradas após o encerramento de cada plano.
        </p>
      </div>
      <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4">
        <button
          type="button"
          className="secondary-button"
          onClick={navigation.previousMonth}
        >
          ← Anterior
        </button>
        <strong className="capitalize">{formatMonth(navigation.month)}</strong>
        <button
          type="button"
          className="secondary-button"
          onClick={navigation.nextMonth}
        >
          Próximo →
        </button>
      </div>
      {data.isLoading ? (
        <p role="status">Carregando cobranças…</p>
      ) : data.charges.isError ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-5"
        >
          <p>Não foi possível carregar as cobranças.</p>
          <button
            className="mt-3 underline"
            type="button"
            onClick={() => void data.charges.refetch()}
          >
            Tentar novamente
          </button>
        </div>
      ) : charges?.items.length ? (
        <section className="space-y-3" aria-label="Cobranças">
          {charges.items.map((charge) => {
            const status =
              chargeStatusPresentation[
                chargeVisualStatus(
                  charge.status,
                  charge.status === 'OPEN' && charge.overdue,
                )
              ];
            return (
              <Link
                key={charge.id}
                to={`/admin/monthly-charges/${charge.id}?month=${navigation.month}`}
                className="block rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{charge.childName}</h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Vencimento {formatDate(charge.dueDate)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">
                      {formatMoney(charge.totalAmount)}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-1 text-xs ${status.card}`}
                    >
                      {status.label}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
      ) : (
        <p className="rounded-2xl border border-dashed border-slate-200 p-5 text-sm text-slate-500">
          Nenhuma cobrança neste mês.
        </p>
      )}
      {charges && charges.totalPages > 1 && (
        <nav
          className="flex items-center justify-center gap-3"
          aria-label="Paginação"
        >
          <button
            type="button"
            className="secondary-button"
            disabled={navigation.page === 0}
            onClick={() => navigation.selectPage(navigation.page - 1)}
          >
            Anterior
          </button>
          <span className="text-sm">
            Página {navigation.page + 1} de {charges.totalPages}
          </span>
          <button
            type="button"
            className="secondary-button"
            disabled={navigation.page + 1 >= charges.totalPages}
            onClick={() => navigation.selectPage(navigation.page + 1)}
          >
            Próxima
          </button>
        </nav>
      )}
    </div>
  );
}

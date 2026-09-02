import { Link, useParams } from 'react-router';
import { formatDate, formatMoney, formatMonth } from '@/shared/utils/month';
import {
  isPublicUnavailable,
  usePublicChildHistory,
} from '../hooks/use-public-history';
import type {
  PublicMonthlyCharge,
  PublicPaidMonthlyCharge,
} from '../types/public-history';
import { PublicReceiptDownloadButton } from './PublicReceiptDownloadButton';

export function PublicChildHistoryPage() {
  const { publicToken = '' } = useParams();
  const history = usePublicChildHistory(publicToken);

  if (!publicToken) return <PublicUnavailable />;
  if (history.isPending) return <p role="status">Carregando histórico…</p>;
  if (history.isError) {
    return isPublicUnavailable(history.error) ? (
      <PublicUnavailable />
    ) : (
      <PublicError onRetry={() => void history.refetch()} />
    );
  }

  const data = history.data;
  if (!data) return <PublicUnavailable />;

  return (
    <main className="mx-auto min-h-screen max-w-3xl space-y-5 px-4 py-6 sm:px-6 sm:py-8 lg:space-y-6 lg:py-12">
      <header className="space-y-3">
        <p className="text-sm uppercase tracking-[0.18em] text-slate-500">
          Histórico financeiro
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
          {data.childName}
        </h1>
        <p className="text-base text-slate-600">
          Responsável: {data.guardianName}
        </p>
        <p className="rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-600 shadow-sm">
          Este é um registro somente para consulta, fornecido pelo responsável
          administrativo.
        </p>
      </header>

      <section aria-labelledby="current-charge-heading" className="space-y-3">
        <h2
          id="current-charge-heading"
          className="text-xl font-semibold text-slate-950"
        >
          Cobrança atual
        </h2>
        {data.openCharges.length ? (
          <ChargeCard charge={data.openCharges[0]} />
        ) : (
          <EmptyState>Nenhuma cobrança atual em aberto.</EmptyState>
        )}
      </section>

      <section aria-labelledby="overdue-heading" className="space-y-3">
        <h2
          id="overdue-heading"
          className="text-xl font-semibold text-slate-950"
        >
          Cobranças vencidas
        </h2>
        {data.overdueCharges.length ? (
          <div className="space-y-3">
            {data.overdueCharges.map((charge) => (
              <ChargeCard
                key={`${charge.referenceMonth}-${charge.dueDate}`}
                charge={charge}
              />
            ))}
          </div>
        ) : (
          <EmptyState>Nenhuma cobrança vencida.</EmptyState>
        )}
      </section>

      <section aria-labelledby="paid-heading" className="space-y-3">
        <h2 id="paid-heading" className="text-xl font-semibold text-slate-950">
          Histórico de pagamentos
        </h2>
        {data.paidCharges.length ? (
          <ol className="space-y-3">
            {data.paidCharges.map((charge) => (
              <li key={charge.receipt.id}>
                <PaidChargeCard publicToken={publicToken} charge={charge} />
              </li>
            ))}
          </ol>
        ) : (
          <EmptyState>Nenhum pagamento registrado.</EmptyState>
        )}
      </section>
    </main>
  );
}

function ChargeCard({ charge }: { charge: PublicMonthlyCharge }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <p className="text-sm text-slate-500">
        {formatMonth(charge.referenceMonth)}
      </p>
      <p className="mt-1 text-base font-medium text-slate-950">
        {charge.serviceDescription}
      </p>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        <DataField label="Valor" value={formatMoney(charge.totalAmount)} />
        <DataField label="Vencimento" value={formatDate(charge.dueDate)} />
      </dl>
    </article>
  );
}

function PaidChargeCard({
  publicToken,
  charge,
}: {
  publicToken: string;
  charge: PublicPaidMonthlyCharge;
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <p className="text-sm text-slate-500">
        {formatMonth(charge.referenceMonth)}
      </p>
      <p className="mt-1 text-base font-medium text-slate-950">
        {charge.serviceDescription}
      </p>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        <DataField label="Valor" value={formatMoney(charge.totalAmount)} />
        <DataField label="Pago em" value={formatDate(charge.paidOn)} />
      </dl>
      <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
        <Link
          className="secondary-button"
          to={`/p/${encodeURIComponent(publicToken)}/receipts/${encodeURIComponent(charge.receipt.id)}`}
        >
          Ver recibo
        </Link>
        <PublicReceiptDownloadButton
          publicToken={publicToken}
          receiptId={charge.receipt.id}
          receiptNumber={charge.receipt.receiptNumber}
        />
      </div>
    </article>
  );
}

function PublicError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center space-y-4 px-4 py-8">
      <div
        role="alert"
        className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900"
      >
        <p>Não foi possível carregar o histórico agora.</p>
        <button type="button" className="secondary-button" onClick={onRetry}>
          Tentar novamente
        </button>
      </div>
    </main>
  );
}

export function PublicUnavailable() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-8">
      <div
        role="alert"
        className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-800 shadow-sm"
      >
        <h1 className="text-xl font-semibold">
          Este link não está disponível.
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Não foi possível acessar este conteúdo.
        </p>
      </div>
    </main>
  );
}

function EmptyState({ children }: { children: string }) {
  return (
    <p className="rounded-2xl bg-slate-100 p-4 text-sm text-slate-600">
      {children}
    </p>
  );
}

function DataField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="mt-1 font-semibold text-slate-950">{value}</dd>
    </div>
  );
}

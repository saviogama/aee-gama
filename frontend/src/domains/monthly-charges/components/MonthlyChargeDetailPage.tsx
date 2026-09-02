import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { formatDate, formatMoney, formatMonth } from '@/shared/utils/month';
import {
  useCancelCharge,
  useConfirmPayment,
  useMonthlyCharge,
} from '../hooks/use-monthly-charges';
import { errorMessage, isConflict } from '../utils/errors';
import { chargeStatusPresentation, chargeVisualStatus } from '../utils/status';
import { PaymentConfirmationSection } from './PaymentConfirmationSection';

export function MonthlyChargeDetailPage() {
  const { monthlyChargeId = '' } = useParams();
  const [params] = useSearchParams();
  const month = params.get('month') ?? '';
  const query = useMonthlyCharge(monthlyChargeId);
  const cancel = useCancelCharge(monthlyChargeId);
  const payment = useConfirmPayment(monthlyChargeId);
  const [confirmCancel, setConfirmCancel] = useState(false);
  if (query.isLoading) return <p>Carregando cobrança…</p>;
  if (query.isError || !query.data)
    return (
      <div role="alert" className="space-y-3">
        <p>Não foi possível encontrar esta cobrança.</p>
        <Link
          className="underline"
          to={`/admin/monthly-charges?month=${month}`}
        >
          Voltar para cobranças
        </Link>
      </div>
    );
  const charge = payment.data?.monthlyCharge ?? cancel.data ?? query.data;
  const actionable = charge.status === 'OPEN' && !payment.data;
  const status =
    chargeStatusPresentation[
      chargeVisualStatus(
        charge.status,
        charge.status === 'OPEN' && charge.overdue,
      )
    ];
  return (
    <div className="space-y-4 sm:space-y-6">
      <Link
        to={`/admin/monthly-charges?month=${month || charge.referenceMonth}`}
        className="text-sm text-slate-500 underline"
      >
        ← Voltar para cobranças
      </Link>
      <div>
        <p className="text-sm uppercase tracking-wide text-slate-500">
          Detalhe da cobrança
        </p>
        <h1 className="mt-1 text-2xl font-semibold sm:mt-2 sm:text-3xl">
          {charge.childName}
        </h1>
        <p className="mt-2 text-slate-500">
          Referência: {formatMonth(charge.referenceMonth)} ·{' '}
          {charge.serviceDescription}
        </p>
      </div>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Info label="Status" value={status.label} className={status.card} />
        <Info label="Valor total" value={formatMoney(charge.totalAmount)} />
        <Info
          label="Pagamento"
          value={
            charge.payment ? formatDate(charge.payment.paidOn) : 'Não recebido'
          }
        />
        <Info
          label="Sessões efetivas"
          value={String(charge.effectiveSessions)}
        />
        <Info label="Vencimento" value={formatDate(charge.dueDate)} />
      </section>
      {charge.receipt && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <Link
            className="underline"
            to={`/admin/receipts/${charge.receipt.id}`}
          >
            Recibo gerado: {charge.receipt.receiptNumber}
          </Link>
        </div>
      )}
      {payment.data && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          Pagamento confirmado em {formatDate(payment.data.payment.paidOn)}.{' '}
          <Link
            className="underline"
            to={`/admin/receipts/${payment.data.receipt.id}`}
          >
            Recibo {payment.data.receipt.receiptNumber} gerado.
          </Link>
        </div>
      )}
      {actionable && (
        <section className="rounded-2xl border border-red-200 bg-white p-5">
          <h2 className="text-xl font-semibold">Cancelar cobrança</h2>
          <p className="mt-2 text-sm text-slate-600">
            O cancelamento é irreversível e preserva o histórico financeiro.
          </p>
          {!confirmCancel ? (
            <button
              type="button"
              className="secondary-button mt-4"
              onClick={() => setConfirmCancel(true)}
            >
              Quero cancelar esta cobrança
            </button>
          ) : (
            <div className="mt-4 rounded-xl bg-red-50 p-4">
              <p className="text-sm text-red-800">
                Confirme que deseja cancelar esta cobrança.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setConfirmCancel(false)}
                >
                  Voltar
                </button>
                <button
                  type="button"
                  className="rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white"
                  onClick={() => cancel.mutate()}
                  disabled={cancel.isPending}
                >
                  {cancel.isPending ? 'Cancelando…' : 'Confirmar cancelamento'}
                </button>
              </div>
              {cancel.error && (
                <p role="alert" className="status-error">
                  {isConflict(cancel.error)
                    ? 'A cobrança já foi paga ou cancelada.'
                    : errorMessage(
                        cancel.error,
                        'Não foi possível cancelar a cobrança.',
                      )}
                </p>
              )}
            </div>
          )}
        </section>
      )}
      {actionable && (
        <PaymentConfirmationSection charge={charge} payment={payment} />
      )}
    </div>
  );
}

function Info({
  label,
  value,
  className = 'border-slate-200 bg-white',
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl border p-4 ${className}`}>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 font-semibold">{value}</p>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import { formatDate, formatMoney, formatMonth } from '@/shared/utils/month';
import {
  useCancelCharge,
  useConfirmPayment,
  useMonthlyCharge,
  useUpdateCharge,
} from '../hooks/use-monthly-charges';
import { editSchema, type EditValues } from '../utils/schemas';
import { errorMessage, getFieldErrors, isConflict } from '../utils/errors';
import {
  chargeStatusPresentation,
  chargeVisualStatus,
} from '../utils/status';
import { PaymentConfirmationSection } from './PaymentConfirmationSection';

export function MonthlyChargeDetailPage() {
  const { monthlyChargeId = '' } = useParams();
  const [params] = useSearchParams();
  const month = params.get('month') ?? '';
  const query = useMonthlyCharge(monthlyChargeId);
  const update = useUpdateCharge(monthlyChargeId);
  const cancel = useCancelCharge(monthlyChargeId);
  const payment = useConfirmPayment(monthlyChargeId);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const editForm = useForm<EditValues>({ resolver: zodResolver(editSchema) });
  const { reset } = editForm;
  const charge = query.data;

  useEffect(() => {
    if (!charge) return;
    reset({
      effectiveSessions: charge.effectiveSessions,
      amount: charge.totalAmount.amount,
    });
  }, [charge, reset]);

  if (query.isLoading) return <p>Carregando cobrança…</p>;
  if (query.isError || !charge)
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

  const visibleCharge = payment.data?.monthlyCharge ?? cancel.data ?? charge;
  const editable = visibleCharge.status === 'OPEN' && !payment.data;
  const overdue = visibleCharge.status === 'OPEN' && visibleCharge.overdue;
  const statusPresentation =
    chargeStatusPresentation[
      chargeVisualStatus(visibleCharge.status, overdue)
    ];

  return (
    <div className="space-y-6">
      <Link
        to={`/admin/monthly-charges?month=${month || visibleCharge.referenceMonth}`}
        className="text-sm text-slate-500 underline"
      >
        ← Voltar para cobranças
      </Link>
      <div>
        <p className="text-sm uppercase tracking-wide text-slate-500">
          Detalhe da cobrança
        </p>
        <h1 className="mt-2 text-3xl font-semibold">
          {visibleCharge.childName}
        </h1>
        <p className="mt-2 text-slate-500">
          Referência: {formatMonth(visibleCharge.referenceMonth)} ·{' '}
          {visibleCharge.serviceDescription}
        </p>
      </div>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Info
          label="Status"
          value={statusPresentation.label}
          className={statusPresentation.card}
        />
        <Info
          label="Valor total"
          value={formatMoney(visibleCharge.totalAmount)}
        />
        <Info
          label="Pagamento"
          value={
            visibleCharge.payment
              ? formatDate(visibleCharge.payment.paidOn)
              : 'Não recebido'
          }
        />
        <Info
          label="Sessões planejadas"
          value={String(visibleCharge.plannedSessions)}
        />
        <Info
          label="Sessões efetivas"
          value={String(visibleCharge.effectiveSessions)}
        />
        <Info label="Vencimento" value={formatDate(visibleCharge.dueDate)} />
      </section>
      {visibleCharge.receipt && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <Link
            className="underline"
            to={`/admin/receipts/${visibleCharge.receipt.id}`}
          >
            Recibo gerado: {visibleCharge.receipt.receiptNumber}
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
      {update.data && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          Cobrança atualizada com sucesso.
        </div>
      )}
      {editable && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-semibold">Editar cobrança</h2>
          <form
            className="mt-4 grid gap-3 sm:grid-cols-2"
            onSubmit={editForm.handleSubmit((values) => update.mutate(values))}
          >
            <label className="field-label">
              Sessões efetivas
              <input
                className="field-input"
                type="number"
                {...editForm.register('effectiveSessions', {
                  valueAsNumber: true,
                })}
              />
              {editForm.formState.errors.effectiveSessions && (
                <span className="field-error">
                  {editForm.formState.errors.effectiveSessions.message}
                </span>
              )}
              <FieldMessage error={update.error} field="effectiveSessions" />
            </label>
            <label className="field-label">
              Valor total
              <Controller
                control={editForm.control}
                name="amount"
                render={({ field }) => (
                  <CurrencyInput
                    className="field-input"
                    aria-label="Valor total"
                    name={field.name}
                    value={field.value}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    onValueChange={field.onChange}
                  />
                )}
              />
              {editForm.formState.errors.amount && (
                <span className="field-error">
                  {editForm.formState.errors.amount.message}
                </span>
              )}
              <FieldMessage error={update.error} field="totalAmount.amount" />
            </label>
            {update.error && (
              <p role="alert" className="status-error sm:col-span-2">
                {isConflict(update.error)
                  ? 'Esta cobrança mudou de estado. Atualize a página para continuar.'
                  : errorMessage(
                      update.error,
                      'Não foi possível atualizar a cobrança.',
                    )}
              </p>
            )}
            <button
              type="submit"
              className="primary-button sm:col-span-2"
              disabled={update.isPending}
            >
              {update.isPending ? 'Salvando…' : 'Salvar alterações'}
            </button>
          </form>
        </section>
      )}
      {editable && (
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
                Confirme que deseja cancelar esta cobrança. Essa ação não pode
                ser desfeita.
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
                    ? 'A cobrança já foi paga ou cancelada. Atualize o detalhe.'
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
      {editable && (
        <PaymentConfirmationSection charge={visibleCharge} payment={payment} />
      )}
    </div>
  );
}

function FieldMessage({ error, field }: { error: unknown; field: string }) {
  const match = getFieldErrors(error).find((item) => item.field === field);
  return match ? <span className="field-error">{match.message}</span> : null;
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

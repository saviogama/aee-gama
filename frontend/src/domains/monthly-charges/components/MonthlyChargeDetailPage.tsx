import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  businessToday,
  formatDate,
  formatMoney,
  formatMonth,
} from '@/shared/utils/month';
import {
  useCancelCharge,
  useConfirmPayment,
  useMonthlyCharge,
  useUpdateCharge,
} from '../hooks/use-monthly-charges';
import {
  editSchema,
  paymentSchema,
  type EditValues,
  type PaymentValues,
} from '../utils/schemas';
import { errorMessage, getFieldErrors, isConflict } from '../utils/errors';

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
  const paymentForm = useForm<PaymentValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { paidOn: businessToday() },
  });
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

  const visibleCharge = cancel.data ?? charge;
  const editable = visibleCharge.status === 'OPEN' && !payment.data;
  const overdue = visibleCharge.status === 'OPEN' && visibleCharge.overdue;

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
          label="Sessões planejadas"
          value={String(visibleCharge.plannedSessions)}
        />
        <Info
          label="Sessões efetivas"
          value={String(visibleCharge.effectiveSessions)}
        />
        <Info
          label="Valor total"
          value={formatMoney(visibleCharge.totalAmount)}
        />
        <Info label="Vencimento" value={formatDate(visibleCharge.dueDate)} />
        <Info
          label="Status"
          value={statusLabel(visibleCharge.status, overdue)}
        />
        <Info
          label="Pagamento"
          value={
            visibleCharge.payment
              ? formatDate(visibleCharge.payment.paidOn)
              : 'Não recebido'
          }
        />
      </section>
      {visibleCharge.receipt && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          Recibo gerado: {visibleCharge.receipt.receiptNumber}
        </div>
      )}
      {payment.data && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          Pagamento confirmado em {formatDate(payment.data.payment.paidOn)}.
          Recibo {payment.data.receipt.receiptNumber} gerado.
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
              <input
                className="field-input"
                inputMode="decimal"
                {...editForm.register('amount')}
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
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-xl font-semibold">Confirmar pagamento</h2>
          <p className="mt-2 text-sm text-slate-600">
            O pagamento é integral e torna a cobrança imutável. Um recibo será
            gerado.
          </p>
          <form
            className="mt-4 space-y-3"
            onSubmit={paymentForm.handleSubmit((values) =>
              payment.mutate(values),
            )}
          >
            <label className="field-label">
              Data efetiva do pagamento
              <input
                className="field-input"
                type="date"
                max={businessToday()}
                {...paymentForm.register('paidOn')}
              />
              {paymentForm.formState.errors.paidOn && (
                <span className="field-error">
                  {String(paymentForm.formState.errors.paidOn.message ?? '')}
                </span>
              )}
            </label>
            <label className="flex items-start gap-3 text-sm text-slate-700">
              <input
                type="checkbox"
                className="mt-1"
                {...paymentForm.register('irreversibleConfirmation')}
              />
              <span>
                Confirmo que o pagamento não pode ser editado ou revertido, que
                a cobrança ficará imutável e que o recibo será gerado com os
                dados atuais.
              </span>
            </label>
            {paymentForm.formState.errors.irreversibleConfirmation && (
              <p className="field-error">
                {String(
                  paymentForm.formState.errors.irreversibleConfirmation
                    .message ?? '',
                )}
              </p>
            )}
            {payment.error && (
              <p role="alert" className="status-error">
                {isConflict(payment.error)
                  ? 'A cobrança já foi resolvida. Atualize o detalhe.'
                  : errorMessage(
                      payment.error,
                      'Não foi possível confirmar o pagamento.',
                    )}
              </p>
            )}
            <button
              type="submit"
              className="primary-button"
              disabled={payment.isPending}
            >
              {payment.isPending
                ? 'Confirmando…'
                : 'Confirmar recebimento integral'}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}

function FieldMessage({ error, field }: { error: unknown; field: string }) {
  const match = getFieldErrors(error).find((item) => item.field === field);
  return match ? <span className="field-error">{match.message}</span> : null;
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 font-semibold">{value}</p>
    </div>
  );
}

function statusLabel(status: 'OPEN' | 'PAID' | 'CANCELED', overdue: boolean) {
  if (status === 'OPEN' && overdue) return 'Vencida';
  return status === 'OPEN'
    ? 'Em aberto'
    : status === 'PAID'
      ? 'Paga'
      : 'Cancelada';
}

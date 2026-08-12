import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import { formatDate, formatMoney, formatMonth } from '@/shared/utils/month';
import {
  useChargeMonth,
  useConfirmService,
  useMonthlyChargeList,
  usePauseService,
} from '../hooks/use-monthly-charges';
import {
  confirmationSchema,
  pauseSchema,
  type ConfirmationValues,
  type PauseValues,
} from '../utils/schemas';
import { errorMessage, getFieldErrors, isConflict } from '../utils/errors';
import {
  chargeStatusPresentation,
  chargeVisualStatus,
} from '../utils/status';
import type { PendingMonthlyConfirmation } from '../types/monthly-charge';

function Failure({ retry }: { retry: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
    >
      Não foi possível carregar esta seção.
      <button type="button" className="ml-3 underline" onClick={retry}>
        Tentar novamente
      </button>
    </div>
  );
}

function MutationError({
  error,
  fallback,
}: {
  error: unknown;
  fallback: string;
}) {
  if (!error) return null;
  return (
    <p role="alert" className="status-error sm:col-span-2">
      {isConflict(error)
        ? 'Esta decisão já foi resolvida. Atualize a lista e tente novamente.'
        : errorMessage(error, fallback)}
    </p>
  );
}

function FieldMessage({ error, field }: { error: unknown; field: string }) {
  const match = getFieldErrors(error).find((item) => item.field === field);
  return match ? <span className="field-error">{match.message}</span> : null;
}

function PendingDecision({
  item,
  month,
  onDone,
}: {
  item: PendingMonthlyConfirmation;
  month: string;
  onDone: () => void;
}) {
  const [mode, setMode] = useState<'confirm' | 'pause'>('confirm');
  const confirm = useConfirmService(month);
  const pause = usePauseService(month);
  const confirmation = useForm<ConfirmationValues>({
    resolver: zodResolver(confirmationSchema),
    defaultValues: {
      effectiveSessions: item.suggestedSessions,
      amount: item.suggestedAmount.amount,
    },
  });
  const pauseForm = useForm<PauseValues>({
    resolver: zodResolver(pauseSchema),
    defaultValues: { reason: '' },
  });

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">Decisão para {item.childName}</h3>
          <p className="mt-1 text-sm text-slate-600">
            {item.serviceDescription}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {item.suggestedSessions} sessões sugeridas ·{' '}
            {formatMoney(item.suggestedAmount)}
          </p>
        </div>
        <button type="button" className="secondary-button" onClick={onDone}>
          Fechar
        </button>
      </div>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          className={
            mode === 'confirm' ? 'primary-button max-w-xs' : 'secondary-button'
          }
          onClick={() => setMode('confirm')}
        >
          Confirmar atendimento
        </button>
        <button
          type="button"
          className={
            mode === 'pause' ? 'primary-button max-w-xs' : 'secondary-button'
          }
          onClick={() => setMode('pause')}
        >
          Registrar pausa
        </button>
      </div>
      {mode === 'confirm' ? (
        <form
          className="mt-4 grid gap-3 sm:grid-cols-2"
          onSubmit={confirmation.handleSubmit((values) =>
            confirm.mutate(
              {
                servicePlanId: item.servicePlanId,
                effectiveSessions: values.effectiveSessions,
                amount: values.amount,
              },
              { onSuccess: onDone },
            ),
          )}
        >
          <label className="field-label">
            Sessões efetivas
            <input
              className="field-input"
              type="number"
              {...confirmation.register('effectiveSessions', {
                valueAsNumber: true,
              })}
            />
            {confirmation.formState.errors.effectiveSessions && (
              <span className="field-error">
                {confirmation.formState.errors.effectiveSessions.message}
              </span>
            )}
            <FieldMessage error={confirm.error} field="effectiveSessions" />
          </label>
          <label className="field-label">
            Valor total
            <Controller
              control={confirmation.control}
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
            {confirmation.formState.errors.amount && (
              <span className="field-error">
                {confirmation.formState.errors.amount.message}
              </span>
            )}
            <FieldMessage error={confirm.error} field="totalAmount.amount" />
          </label>
          <MutationError
            error={confirm.error}
            fallback="Não foi possível concluir a decisão. Tente novamente."
          />
          <button
            type="submit"
            className="primary-button sm:col-span-2"
            disabled={confirm.isPending}
          >
            {confirm.isPending ? 'Salvando…' : 'Confirmar e criar cobrança'}
          </button>
        </form>
      ) : (
        <form
          className="mt-4 space-y-3"
          onSubmit={pauseForm.handleSubmit((values) =>
            pause.mutate(
              { servicePlanId: item.servicePlanId, reason: values.reason },
              { onSuccess: onDone },
            ),
          )}
        >
          <label className="field-label">
            Motivo (opcional)
            <textarea
              className="field-input min-h-24"
              {...pauseForm.register('reason')}
            />
            {pauseForm.formState.errors.reason && (
              <span className="field-error">
                {pauseForm.formState.errors.reason.message}
              </span>
            )}
            <FieldMessage error={pause.error} field="reason" />
          </label>
          {pause.error && (
            <MutationError
              error={pause.error}
              fallback="Não foi possível registrar a pausa. Tente novamente."
            />
          )}
          <button
            type="submit"
            className="primary-button"
            disabled={pause.isPending}
          >
            {pause.isPending ? 'Salvando…' : 'Registrar pausa'}
          </button>
        </form>
      )}
    </div>
  );
}

export function MonthlyChargesPage() {
  const { month, page, servicePlanId, previousMonth, nextMonth, selectPage } =
    useChargeMonth();
  const [params, setParams] = useSearchParams();
  const data = useMonthlyChargeList(month, page);
  const [focused, setFocused] = useState(servicePlanId);
  const pendingItem = data.pending.data?.find(
    (item) => item.servicePlanId === focused,
  );

  useEffect(() => setFocused(servicePlanId), [servicePlanId]);

  function closeDecision() {
    setFocused(null);
    const next = new URLSearchParams(params);
    next.delete('servicePlanId');
    setParams(next, { replace: true });
  }

  const totalPages = data.charges.data?.totalPages ?? 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            to={`/admin?month=${month}`}
            className="text-sm text-slate-500 underline"
          >
            ← Voltar ao dashboard
          </Link>
          <h1 className="mt-3 text-3xl font-semibold">Cobranças mensais</h1>
          <p className="mt-2 text-slate-500">
            Operação de {formatMonth(month)}.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="secondary-button"
            onClick={previousMonth}
          >
            ← Mês anterior
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={nextMonth}
          >
            Próximo mês →
          </button>
        </div>
      </div>
      {servicePlanId && !pendingItem && !data.pending.isLoading && (
        <div
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          Esta decisão não está mais pendente. A lista atual continua
          disponível.
        </div>
      )}
      {pendingItem && (
        <PendingDecision
          item={pendingItem}
          month={month}
          onDone={closeDecision}
        />
      )}
      <section aria-labelledby="pending-list-heading">
        <h2 id="pending-list-heading" className="text-xl font-semibold">
          Decisões pendentes
        </h2>
        {data.pending.isLoading ? (
          <p className="mt-3 text-slate-500">Carregando decisões…</p>
        ) : data.pending.isError ? (
          <div className="mt-3">
            <Failure retry={() => void data.pending.refetch()} />
          </div>
        ) : data.pending.data?.length ? (
          <div className="mt-3 grid gap-3">
            {data.pending.data.map((item) => (
              <button
                type="button"
                key={item.servicePlanId}
                className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left hover:border-slate-900"
                onClick={() => {
                  setFocused(item.servicePlanId);
                  const next = new URLSearchParams(params);
                  next.set('servicePlanId', item.servicePlanId);
                  setParams(next);
                }}
              >
                <span className="font-semibold">{item.childName}</span>
                <span className="mt-1 block text-sm text-slate-600">
                  {item.serviceDescription}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-2xl border border-dashed border-slate-200 p-5 text-sm text-slate-500">
            Nenhuma decisão pendente neste mês.
          </p>
        )}
      </section>
      <section aria-labelledby="charges-list-heading">
        <h2 id="charges-list-heading" className="text-xl font-semibold">
          Todas as cobranças
        </h2>
        {data.charges.isLoading ? (
          <p className="mt-3 text-slate-500">Carregando cobranças…</p>
        ) : data.charges.isError ? (
          <div className="mt-3">
            <Failure retry={() => void data.charges.refetch()} />
          </div>
        ) : data.charges.data?.items.length ? (
          <>
            <div className="mt-3 grid gap-3">
              {data.charges.data.items.map((charge) => {
                const presentation =
                  chargeStatusPresentation[
                    chargeVisualStatus(charge.status, charge.overdue)
                  ];
                return (
                  <Link
                    key={charge.id}
                    to={`/admin/monthly-charges/${charge.id}?month=${month}`}
                    className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-900"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <span className="font-semibold">{charge.childName}</span>
                        <p className="mt-1 text-sm text-slate-500">
                          Vencimento: {formatDate(charge.dueDate)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <span>{formatMoney(charge.totalAmount)}</span>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${presentation.badge}`}
                        >
                          {presentation.label}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between gap-3 text-sm">
                <button
                  type="button"
                  className="secondary-button"
                  disabled={page === 0}
                  onClick={() => selectPage(page - 1)}
                >
                  ← Anterior
                </button>
                <span aria-live="polite">
                  Página {page + 1} de {totalPages}
                </span>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={page + 1 >= totalPages}
                  onClick={() => selectPage(page + 1)}
                >
                  Próxima →
                </button>
              </div>
            )}
          </>
        ) : (
          <p className="mt-3 rounded-2xl border border-dashed border-slate-200 p-5 text-sm text-slate-500">
            Nenhuma cobrança neste mês.
          </p>
        )}
      </section>
    </div>
  );
}

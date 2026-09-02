import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import { formatDate } from '@/shared/utils/month';
import type {
  ServicePlan,
  ServicePlanUpdateFormValues,
} from '../types/service-plan';
import { datesBetween } from '../utils/dates';
import { getFieldErrors, getResponseStatus } from '../utils/errors';
import { servicePlanUpdateSchema } from '../utils/schemas';

type Props = {
  plan: ServicePlan;
  isPending: boolean;
  error: unknown;
  onSubmit: (values: ServicePlanUpdateFormValues) => void;
  onCancel: () => void;
};

export function ServicePlanEditor({
  plan,
  isPending,
  error,
  onSubmit,
  onCancel,
}: Props) {
  const form = useForm<ServicePlanUpdateFormValues>({
    resolver: zodResolver(servicePlanUpdateSchema),
    defaultValues: {
      description: plan.description,
      totalAmount: plan.totalAmount.amount,
      sessionDates: plan.sessionDates,
    },
  });
  const selected = form.watch('sessionDates');
  const availableDates = datesBetween(plan.startDate, plan.endDate);
  const firstWeekday = new Date(
    `${plan.startDate.slice(0, 7)}-01T00:00:00Z`,
  ).getUTCDay();

  useEffect(() => {
    for (const fieldError of getFieldErrors(error))
      form.setError(fieldError.field as keyof ServicePlanUpdateFormValues, {
        message: fieldError.message,
      });
  }, [error, form]);

  function toggle(date: string) {
    form.setValue(
      'sessionDates',
      selected.includes(date)
        ? selected.filter((item) => item !== date)
        : [...selected, date].sort(),
      { shouldDirty: true, shouldValidate: true },
    );
  }

  return (
    <form
      className="space-y-4 rounded-xl border border-slate-200 p-4"
      noValidate
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,0.45fr)]">
        <label className="field-label !mb-0">
          Descrição
          <input
            className="field-input mt-2"
            {...form.register('description')}
          />
          {form.formState.errors.description && (
            <span className="field-error">
              {String(form.formState.errors.description.message)}
            </span>
          )}
        </label>
        <label className="field-label !mb-0">
          Valor total
          <Controller
            control={form.control}
            name="totalAmount"
            render={({ field }) => (
              <CurrencyInput
                className="field-input mt-2"
                aria-label="Valor total"
                placeholder="R$ 0,00"
                name={field.name}
                value={field.value}
                ref={field.ref}
                onBlur={field.onBlur}
                onValueChange={field.onChange}
              />
            )}
          />
          {form.formState.errors.totalAmount && (
            <span className="field-error">
              {form.formState.errors.totalAmount.message}
            </span>
          )}
        </label>
      </div>
      <fieldset className="max-w-md">
        <legend className="font-medium">Sessões efetivas</legend>
        <p className="mt-1 text-sm text-slate-500">
          Clique nos dias em que houve sessão. Uma sessão por dia.
        </p>
        <div
          className="mt-2 grid grid-cols-7 gap-1 text-center text-xs text-slate-500"
          aria-hidden="true"
        >
          {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: firstWeekday }).map((_, index) => (
            <span key={`empty-${index}`} />
          ))}
          {availableDates.map((date) => {
            const active = selected.includes(date);
            return (
              <button
                key={date}
                type="button"
                aria-pressed={active}
                aria-label={`${active ? 'Remover' : 'Registrar'} sessão em ${formatDate(date)}`}
                onClick={() => toggle(date)}
                className={`h-9 min-w-0 rounded-lg border text-sm sm:h-10 ${active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white hover:border-slate-500'}`}
              >
                {Number(date.slice(-2))}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-sm font-medium">
          {selected.length}{' '}
          {selected.length === 1 ? 'sessão registrada' : 'sessões registradas'}
        </p>
      </fieldset>
      {getResponseStatus(error) === 409 && (
        <p role="alert" className="status-error">
          O período de edição deste plano foi encerrado.
        </p>
      )}
      {Boolean(error) &&
        getResponseStatus(error) !== 409 &&
        getResponseStatus(error) !== 422 && (
          <p role="alert" className="status-error">
            Não foi possível salvar o plano. Tente novamente.
          </p>
        )}
      <div className="flex flex-wrap gap-3">
        <button type="button" className="secondary-button" onClick={onCancel}>
          Cancelar
        </button>
        <button
          type="submit"
          className="primary-button max-w-xs"
          disabled={isPending}
        >
          {isPending ? 'Salvando…' : 'Salvar alterações'}
        </button>
      </div>
    </form>
  );
}

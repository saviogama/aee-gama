import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import { deriveEndDate, dueRule, formatDerivedDate } from '../utils/dates';
import { getFieldErrors, getResponseStatus } from '../utils/errors';
import { servicePlanSchema } from '../utils/schemas';
import type { ServicePlanFormValues } from '../types/service-plan';

const emptyValues: ServicePlanFormValues = {
  description: '',
  startDate: '',
  endMonth: '',
  plannedSessions: 1,
  defaultMonthlyAmount: '',
};

type Props = {
  mode: 'create' | 'edit';
  initialValues?: ServicePlanFormValues;
  isPending: boolean;
  error: unknown;
  onSubmit: (values: ServicePlanFormValues) => void;
  onCancel?: () => void;
};

export function ServicePlanForm({
  mode,
  initialValues = emptyValues,
  isPending,
  error,
  onSubmit,
  onCancel,
}: Props) {
  const form = useForm<ServicePlanFormValues>({
    resolver: zodResolver(servicePlanSchema),
    defaultValues: initialValues,
  });
  const startDate = form.watch('startDate');
  const endMonth = form.watch('endMonth');
  const endDate = deriveEndDate(startDate, endMonth);
  const dueDay = startDate ? Number(startDate.slice(-2)) : undefined;

  useEffect(() => {
    form.reset(initialValues);
  }, [form, initialValues]);

  useEffect(() => {
    for (const fieldError of getFieldErrors(error)) {
      const field = fieldError.field as keyof ServicePlanFormValues;
      form.setError(field, { message: fieldError.message });
    }
  }, [error, form]);

  const status = getResponseStatus(error);
  const genericError = Boolean(error && status !== 422 && status !== 409);
  const conflictError = status === 409;

  return (
    <form
      className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      noValidate
      onSubmit={form.handleSubmit((values) =>
        onSubmit({
          ...values,
          description: values.description.trim(),
          startDate: values.startDate.trim(),
          endMonth: values.endMonth.trim(),
          defaultMonthlyAmount: values.defaultMonthlyAmount.trim(),
        }),
      )}
    >
      <div>
        <h2 className="text-xl font-semibold">
          {mode === 'create'
            ? 'Novo plano de serviço'
            : 'Editar plano de serviço'}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {mode === 'create'
            ? 'A primeira mensalidade será criada imediatamente.'
            : 'Estas alterações valem apenas para mensalidades futuras. Registros existentes permanecem iguais.'}
        </p>
      </div>
      <label className="field-label">
        Descrição
        <input className="field-input" {...form.register('description')} />
        {form.formState.errors.description && (
          <span className="field-error">
            {form.formState.errors.description.message}
          </span>
        )}
      </label>
      <label className="field-label">
        Data de início
        <input
          className="field-input"
          type="date"
          disabled={mode === 'edit'}
          {...form.register('startDate')}
        />
        {mode === 'edit' && (
          <span className="text-xs text-slate-500">
            A data de início e o dia de vencimento não mudam após a criação.
          </span>
        )}
        {form.formState.errors.startDate && (
          <span className="field-error">
            {form.formState.errors.startDate.message}
          </span>
        )}
      </label>
      <label className="field-label">
        Mês final (opcional)
        <input
          className="field-input"
          type="month"
          aria-label="Mês final (opcional)"
          {...form.register('endMonth')}
        />
        <span className="text-xs text-slate-500">
          Informe somente o mês; o dia final segue o dia de início.
        </span>
        {form.formState.errors.endMonth && (
          <span className="field-error">
            {form.formState.errors.endMonth.message}
          </span>
        )}
      </label>
      {endDate && (
        <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
          Data final calculada: <strong>{formatDerivedDate(endDate)}</strong>.
        </p>
      )}
      {dueDay && (
        <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
          Regra de vencimento: <strong>{dueRule(dueDay)}</strong>
        </p>
      )}
      <label className="field-label">
        Sessões planejadas por mês
        <input
          className="field-input"
          type="number"
          min={1}
          step={1}
          {...form.register('plannedSessions', { valueAsNumber: true })}
        />
        {form.formState.errors.plannedSessions && (
          <span className="field-error">
            {form.formState.errors.plannedSessions.message}
          </span>
        )}
      </label>
      <label className="field-label">
        Valor mensal
        <Controller
          control={form.control}
          name="defaultMonthlyAmount"
          render={({ field }) => (
            <CurrencyInput
              className="field-input"
              aria-label="Valor mensal"
              placeholder="R$ 850,00"
              name={field.name}
              value={field.value}
              ref={field.ref}
              onBlur={field.onBlur}
              onValueChange={field.onChange}
            />
          )}
        />
        {form.formState.errors.defaultMonthlyAmount && (
          <span className="field-error">
            {form.formState.errors.defaultMonthlyAmount.message}
          </span>
        )}
      </label>
      {status === 422 && !getFieldErrors(error).length && (
        <p role="alert" className="status-error">
          Revise os campos informados e tente novamente.
        </p>
      )}
      {conflictError && (
        <p role="alert" className="status-error">
          O estado atual do plano não permite esta ação. Atualize a página e
          tente novamente.
        </p>
      )}
      {genericError && (
        <p role="alert" className="status-error">
          Não foi possível salvar o plano. Tente novamente.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {onCancel && (
          <button type="button" className="secondary-button" onClick={onCancel}>
            Cancelar
          </button>
        )}
        <button
          type="submit"
          className="primary-button max-w-xs"
          disabled={isPending}
        >
          {isPending
            ? 'Salvando…'
            : mode === 'create'
              ? 'Criar plano'
              : 'Salvar alterações'}
        </button>
      </div>
    </form>
  );
}

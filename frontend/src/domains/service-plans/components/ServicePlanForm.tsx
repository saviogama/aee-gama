import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { getFieldErrors, getResponseStatus } from '../utils/errors';
import { defaultStartDate, servicePlanSchema } from '../utils/schemas';
import type { ServicePlanFormValues } from '../types/service-plan';

type Props = {
  isPending: boolean;
  error: unknown;
  onSubmit: (values: ServicePlanFormValues) => void;
  onCancel?: () => void;
};

export function ServicePlanForm({
  isPending,
  error,
  onSubmit,
  onCancel,
}: Props) {
  const form = useForm<ServicePlanFormValues>({
    resolver: zodResolver(servicePlanSchema),
    defaultValues: { description: '', startDate: defaultStartDate() },
  });
  useEffect(() => {
    for (const fieldError of getFieldErrors(error))
      form.setError(fieldError.field as keyof ServicePlanFormValues, {
        message: fieldError.message,
      });
  }, [error, form]);
  const status = getResponseStatus(error);
  return (
    <form
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:space-y-5 sm:p-5"
      noValidate
      onSubmit={form.handleSubmit((values) =>
        onSubmit({ ...values, description: values.description.trim() }),
      )}
    >
      <div>
        <h2 className="text-xl font-semibold">Novo plano de serviço</h2>
        <p className="mt-1 text-sm text-slate-500">
          O plano termina no último dia do mês selecionado.
        </p>
      </div>
      <label className="field-label">
        Descrição
        <input className="field-input" {...form.register('description')} />
        {form.formState.errors.description && (
          <span className="field-error">
            {String(form.formState.errors.description.message)}
          </span>
        )}
      </label>
      <label className="field-label">
        Data de início
        <input
          className="field-input"
          type="date"
          {...form.register('startDate')}
        />
        {form.formState.errors.startDate && (
          <span className="field-error">
            {String(form.formState.errors.startDate.message)}
          </span>
        )}
      </label>
      {status === 409 && (
        <p role="alert" className="status-error">
          Não é possível criar este plano no estado atual.
        </p>
      )}
      {Boolean(error) && status !== 409 && status !== 422 && (
        <p role="alert" className="status-error">
          Não foi possível criar o plano. Tente novamente.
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
          {isPending ? 'Salvando…' : 'Criar plano'}
        </button>
      </div>
    </form>
  );
}

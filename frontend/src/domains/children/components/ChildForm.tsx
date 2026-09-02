import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { childSchema } from '../utils/schemas';
import { getFieldErrors, getResponseStatus } from '../utils/errors';
import type { ChildFormValues } from '../types/children';

const emptyValues: ChildFormValues = {
  name: '',
  birthDate: '',
  guardian: { name: '', phone: '' },
};

type Props = {
  initialValues?: ChildFormValues;
  submitLabel: string;
  isPending: boolean;
  error: unknown;
  onSubmit: (values: ChildFormValues) => void;
  onCancel?: () => void;
};

export function ChildForm({
  initialValues = emptyValues,
  submitLabel,
  isPending,
  error,
  onSubmit,
  onCancel,
}: Props) {
  const form = useForm<ChildFormValues>({
    resolver: zodResolver(childSchema),
    defaultValues: initialValues,
  });

  useEffect(() => {
    form.reset(initialValues);
  }, [form, initialValues]);

  useEffect(() => {
    for (const fieldError of getFieldErrors(error)) {
      const field = fieldError.field as
        'name' | 'birthDate' | 'guardian.name' | 'guardian.phone';
      form.setError(field, { message: fieldError.message });
    }
  }, [error, form]);

  const status = getResponseStatus(error);
  const genericError = Boolean(error && status !== 422);

  return (
    <form
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:space-y-5 sm:p-5"
      onSubmit={form.handleSubmit((values) =>
        onSubmit({
          ...values,
          name: values.name.trim(),
          birthDate: values.birthDate.trim(),
          guardian: {
            name: values.guardian.name.trim(),
            phone: values.guardian.phone.trim(),
          },
        }),
      )}
    >
      <div>
        <h2 className="text-xl font-semibold">Dados da criança</h2>
        <p className="mt-1 text-sm text-slate-500">
          Informe os dados atuais. Eles não alteram recibos já emitidos.
        </p>
      </div>
      <label className="field-label">
        Nome completo
        <input className="field-input" {...form.register('name')} />
        {form.formState.errors.name && (
          <span className="field-error">
            {form.formState.errors.name.message}
          </span>
        )}
      </label>
      <label className="field-label">
        Data de nascimento
        <input
          className="field-input"
          type="date"
          {...form.register('birthDate')}
        />
        {form.formState.errors.birthDate && (
          <span className="field-error">
            {form.formState.errors.birthDate.message}
          </span>
        )}
      </label>
      <fieldset className="space-y-3 rounded-xl border border-slate-200 p-4">
        <legend className="px-1 text-sm font-semibold text-slate-700">
          Responsável
        </legend>
        <label className="field-label">
          Nome completo do responsável
          <input className="field-input" {...form.register('guardian.name')} />
          {form.formState.errors.guardian?.name && (
            <span className="field-error">
              {form.formState.errors.guardian.name.message}
            </span>
          )}
        </label>
        <label className="field-label">
          Telefone
          <input
            className="field-input"
            inputMode="tel"
            {...form.register('guardian.phone')}
          />
          {form.formState.errors.guardian?.phone && (
            <span className="field-error">
              {form.formState.errors.guardian.phone.message}
            </span>
          )}
        </label>
      </fieldset>
      {status === 422 && !getFieldErrors(error).length && (
        <p role="alert" className="status-error">
          Revise os campos informados e tente novamente.
        </p>
      )}
      {genericError && (
        <p role="alert" className="status-error">
          Não foi possível salvar os dados. Tente novamente.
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
          {isPending ? 'Salvando…' : submitLabel}
        </button>
      </div>
    </form>
  );
}

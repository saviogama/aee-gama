import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { formatDate, formatMoney } from '@/shared/utils/month';
import { ServicePlanEditor } from './ServicePlanEditor';
import { ServicePlanForm } from './ServicePlanForm';
import {
  useCancelServicePlan,
  useCreateServicePlan,
  useCurrentServicePlan,
  useServicePlanHistory,
  useUpdateServicePlan,
} from '../hooks/use-service-plans';
import { isConflict, isNotFound } from '../utils/errors';
import type {
  ServicePlan,
  ServicePlanFormValues,
  ServicePlanUpdateFormValues,
} from '../types/service-plan';

function statusLabel(status: ServicePlan['status']) {
  return {
    ACTIVE: 'Ativo',
    ENDED: 'Encerrado',
    CANCELED: 'Cancelado',
    ARCHIVED: 'Arquivado',
  }[status];
}

function PlanDetails({ plan }: { plan: ServicePlan }) {
  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      <div>
        <dt className="text-slate-500">Período</dt>
        <dd className="font-medium">
          {formatDate(plan.startDate)} a {formatDate(plan.endDate)}
        </dd>
      </div>
      <div>
        <dt className="text-slate-500">Valor total</dt>
        <dd className="font-medium">{formatMoney(plan.totalAmount)}</dd>
      </div>
      <div>
        <dt className="text-slate-500">Sessões efetivas</dt>
        <dd className="font-medium">{plan.effectiveSessions}</dd>
      </div>
    </dl>
  );
}

export function ServicePlanSection({
  childId,
  readOnly = false,
}: {
  childId: string;
  readOnly?: boolean;
}) {
  const current = useCurrentServicePlan(childId);
  const history = useServicePlanHistory(childId);
  const create = useCreateServicePlan(childId);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const cancel = useCancelServicePlan(current.data?.id ?? '');
  const update = useUpdateServicePlan(current.data?.id ?? '');
  const plan = current.data?.status === 'ACTIVE' ? current.data : undefined;
  const historical = useMemo(
    () =>
      (history.data?.items ?? []).filter((item) => item.status !== 'ACTIVE'),
    [history.data?.items],
  );

  if (current.isLoading || history.isLoading)
    return <p role="status">Carregando planos de serviço…</p>;
  if ((current.isError && !isNotFound(current.error)) || history.isError)
    return (
      <section className="rounded-2xl border border-red-200 bg-red-50 p-5">
        <p role="alert" className="text-sm text-red-800">
          Não foi possível carregar os planos de serviço.
        </p>
        <button
          type="button"
          className="mt-3 underline"
          onClick={() => {
            void current.refetch();
            void history.refetch();
          }}
        >
          Tentar novamente
        </button>
      </section>
    );

  function submitCreate(values: ServicePlanFormValues) {
    create.mutate(values, { onSuccess: () => setCreating(false) });
  }
  function submitUpdate(values: ServicePlanUpdateFormValues) {
    update.mutate(
      {
        description: values.description.trim(),
        totalAmount: { amount: values.totalAmount, currency: 'BRL' },
        sessionDates: values.sessionDates,
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Plano de serviço</h2>
          <p className="mt-1 text-sm text-slate-500">
            Um plano por criança no mês atual
          </p>
        </div>
        {!readOnly && !plan && !creating && (
          <button
            type="button"
            className="primary-button max-w-xs"
            onClick={() => setCreating(true)}
          >
            Criar plano
          </button>
        )}
      </div>
      {readOnly && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Esta criança está arquivada. Os planos são somente para consulta.
        </p>
      )}
      {creating && !readOnly && (
        <ServicePlanForm
          isPending={create.isPending}
          error={create.error}
          onSubmit={submitCreate}
          onCancel={() => setCreating(false)}
        />
      )}
      {create.isSuccess && !creating && (
        <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
          Plano criado. Registre as sessões e o valor total até o fim do mês.
        </p>
      )}
      {plan && !editing && (
        <div className="space-y-4 rounded-xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold">{plan.description}</p>
              <p className="mt-1 text-sm text-slate-500">
                {statusLabel(plan.status)}
              </p>
            </div>
            {!readOnly && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setEditing(true)}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setConfirmCancel(true)}
                >
                  Cancelar plano
                </button>
              </div>
            )}
          </div>
          <PlanDetails plan={plan} />
        </div>
      )}
      {editing && plan && !readOnly && (
        <ServicePlanEditor
          plan={plan}
          isPending={update.isPending}
          error={update.error}
          onSubmit={submitUpdate}
          onCancel={() => setEditing(false)}
        />
      )}
      {confirmCancel && plan && !readOnly && (
        <div className="rounded-xl bg-red-50 p-4">
          <p className="text-sm text-red-800">
            O plano será cancelado e não gerará cobrança.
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
              className="rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              disabled={cancel.isPending}
              onClick={() =>
                cancel.mutate(undefined, {
                  onSuccess: () => setConfirmCancel(false),
                })
              }
            >
              {cancel.isPending ? 'Cancelando…' : 'Confirmar cancelamento'}
            </button>
          </div>
          {cancel.isError && (
            <p role="alert" className="status-error mt-3">
              {isConflict(cancel.error)
                ? 'O plano já foi alterado. Atualize a página.'
                : 'Não foi possível cancelar o plano.'}
            </p>
          )}
        </div>
      )}
      {historical.length > 0 && (
        <div className="space-y-3 border-t border-slate-200 pt-4">
          <h3 className="font-semibold">Histórico de planos</h3>
          {historical.map((item) => (
            <Link
              key={item.id}
              to={`/admin/service-plans/${item.id}`}
              className="block rounded-xl border border-slate-200 p-3 transition hover:border-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{item.description}</span>
                <span className="text-sm text-slate-500">
                  {statusLabel(item.status)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
      {!plan && !creating && historical.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-200 p-4 text-sm text-slate-500">
          Nenhum plano de serviço encontrado.
        </p>
      )}
    </section>
  );
}

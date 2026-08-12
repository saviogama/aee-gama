import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ServicePlanForm } from './ServicePlanForm';
import { formatDate, formatMoney } from '@/shared/utils/month';
import {
  useArchiveServicePlan,
  useCancelServicePlan,
  useServicePlan,
  useUpdateServicePlan,
} from '../hooks/use-service-plans';
import { isConflict, isNotFound } from '../utils/errors';
import { monthFromEndDate } from '../utils/dates';
import type { ServicePlan, ServicePlanFormValues } from '../types/service-plan';

function statusLabel(status: ServicePlan['status']) {
  return {
    ACTIVE: 'Ativo',
    ENDED: 'Encerrado',
    CANCELED: 'Cancelado',
    ARCHIVED: 'Arquivado',
  }[status];
}

function formValues(plan: ServicePlan): ServicePlanFormValues {
  return {
    description: plan.description,
    startDate: plan.startDate,
    endMonth: monthFromEndDate(plan.endDate),
    plannedSessions: plan.plannedSessions,
    defaultMonthlyAmount: plan.defaultMonthlyAmount.amount,
  };
}

function updateInput(values: ServicePlanFormValues) {
  return {
    description: values.description,
    endMonth: values.endMonth || null,
    plannedSessions: values.plannedSessions,
    defaultMonthlyAmount: {
      amount: values.defaultMonthlyAmount,
      currency: 'BRL' as const,
    },
  };
}

export function ServicePlanDetailPage() {
  const { servicePlanId = '' } = useParams();
  const navigate = useNavigate();
  const plan = useServicePlan(servicePlanId);
  const update = useUpdateServicePlan(servicePlanId);
  const cancel = useCancelServicePlan(servicePlanId);
  const archive = useArchiveServicePlan(servicePlanId);
  const [editing, setEditing] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  if (plan.isLoading) return <p role="status">Carregando plano de serviço…</p>;
  if (plan.isError || !plan.data) {
    return (
      <div role="alert" className="space-y-3">
        <p>
          {isNotFound(plan.error)
            ? 'Não foi possível encontrar este plano de serviço.'
            : 'Não foi possível carregar este plano de serviço.'}
        </p>
        <button
          type="button"
          className="underline"
          onClick={() => void plan.refetch()}
        >
          Tentar novamente
        </button>
        <Link className="block underline" to="/admin/children">
          Voltar para crianças
        </Link>
      </div>
    );
  }

  const current = plan.data;
  const canCancel = current.status === 'ACTIVE';
  const canArchive =
    current.status === 'ENDED' || current.status === 'CANCELED';

  return (
    <div className="space-y-6">
      <Link
        to={`/admin/children/${current.childId}`}
        className="text-sm text-slate-500 underline"
      >
        ← Voltar para a criança
      </Link>
      <div>
        <p className="text-sm font-medium uppercase tracking-wide text-slate-500">
          Plano de serviço
        </p>
        <h1 className="mt-2 text-3xl font-semibold">{current.description}</h1>
        <p className="mt-2 text-slate-500">
          Status: {statusLabel(current.status)}
        </p>
      </div>
      {editing && canCancel ? (
        <ServicePlanForm
          mode="edit"
          initialValues={formValues(current)}
          isPending={update.isPending}
          error={update.error}
          onSubmit={(values) =>
            update.mutate(updateInput(values), {
              onSuccess: () => setEditing(false),
            })
          }
          onCancel={() => setEditing(false)}
        />
      ) : (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Data de início</dt>
              <dd className="font-medium">{formatDate(current.startDate)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Dia de vencimento</dt>
              <dd className="font-medium">{current.dueDay} do mês seguinte</dd>
            </div>
            <div>
              <dt className="text-slate-500">Data final</dt>
              <dd className="font-medium">
                {current.endDate
                  ? formatDate(current.endDate)
                  : 'Sem data final'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Sessões planejadas</dt>
              <dd className="font-medium">{current.plannedSessions} por mês</dd>
            </div>
            <div>
              <dt className="text-slate-500">Valor mensal</dt>
              <dd className="font-medium">
                {formatMoney(current.defaultMonthlyAmount)}
              </dd>
            </div>
          </dl>
          {canCancel && (
            <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setEditing(true)}
              >
                Editar plano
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
          {canArchive && (
            <div className="border-t border-slate-200 pt-4">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setConfirmArchive(true)}
              >
                Arquivar plano
              </button>
            </div>
          )}
          {current.status === 'ARCHIVED' && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              Este plano está arquivado. O histórico foi preservado.
            </p>
          )}
        </section>
      )}
      {confirmCancel && canCancel && (
        <div className="rounded-xl bg-red-50 p-4">
          <p className="text-sm text-red-800">
            O cancelamento impede novas mensalidades e preserva todas as
            cobranças já existentes.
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
                ? 'O plano já foi alterado. Atualize a página e tente novamente.'
                : 'Não foi possível cancelar o plano. Tente novamente.'}
            </p>
          )}
        </div>
      )}
      {confirmArchive && canArchive && (
        <div className="rounded-xl bg-amber-50 p-4">
          <p className="text-sm text-amber-900">
            Arquivar oculta o plano das visões operacionais, sem apagar seu
            histórico.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="secondary-button"
              onClick={() => setConfirmArchive(false)}
            >
              Voltar
            </button>
            <button
              type="button"
              className="primary-button max-w-xs"
              disabled={archive.isPending}
              onClick={() =>
                archive.mutate(undefined, {
                  onSuccess: () =>
                    navigate(`/admin/children/${current.childId}`),
                })
              }
            >
              {archive.isPending ? 'Arquivando…' : 'Confirmar arquivamento'}
            </button>
          </div>
          {archive.isError && (
            <p role="alert" className="status-error mt-3">
              Não foi possível arquivar o plano. Tente novamente.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

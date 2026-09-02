import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ChildForm } from './ChildForm';
import { PublicLinkPanel } from './PublicLinkPanel';
import { ServicePlanSection } from '@/domains/service-plans';
import { formatDate } from '@/shared/utils/month';
import {
  useArchiveChild,
  useChild,
  useDeleteChild,
  useUpdateChild,
} from '../hooks/use-children';
import { getResponseStatus, isConflict } from '../utils/errors';
import type { ChildFormValues } from '../types/children';

function profileValues(
  child: NonNullable<ReturnType<typeof useChild>['data']>,
): ChildFormValues {
  return {
    name: child.name,
    birthDate: child.birthDate,
    guardian: child.guardian,
  };
}

export function ChildDetailPage() {
  const { childId = '' } = useParams();
  const navigate = useNavigate();
  const child = useChild(childId);
  const update = useUpdateChild(childId);
  const remove = useDeleteChild(childId);
  const archive = useArchiveChild(childId);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const values = useMemo(
    () => (child.data ? profileValues(child.data) : undefined),
    [child.data],
  );

  if (child.isLoading) return <p role="status">Carregando criança…</p>;
  if (child.isError || !child.data) {
    return (
      <div role="alert" className="space-y-3">
        <p>Não foi possível encontrar esta criança.</p>
        <button
          type="button"
          className="underline"
          onClick={() => void child.refetch()}
        >
          Tentar novamente
        </button>
        <Link className="block underline" to="/admin/children">
          Voltar para crianças
        </Link>
      </div>
    );
  }

  const current = child.data;
  const archived = current.archived;
  const conflict = isConflict(remove.error);
  const failure = remove.error && !conflict;

  function submit(valuesToSave: ChildFormValues) {
    update.mutate(valuesToSave, { onSuccess: () => setEditing(false) });
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <Link to="/admin/children" className="text-sm text-slate-500 underline">
        ← Voltar para crianças
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-slate-500">
            Detalhes da criança
          </p>
          <h1 className="mt-1 text-2xl font-semibold sm:mt-2 sm:text-3xl">
            {current.name}
          </h1>
          <p className="mt-2 text-slate-500">
            Nascimento: {formatDate(current.birthDate)}
          </p>
          <p className="mt-2 text-slate-500">
            Responsável: {current.guardian.name}
          </p>
        </div>
        <span
          className={`rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-700 ${
            archived ? '' : 'bg-emerald-100 text-emerald-800'
          }`}
        >
          {archived ? 'Arquivada' : 'Ativa'}
        </span>
      </div>
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-sm text-slate-500">Telefone do responsável</p>
          <p className="mt-2 font-semibold">{current.guardian.phone}</p>
        </div>
      </section>
      <ServicePlanSection childId={childId} readOnly={archived} />
      {!editing ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Dados cadastrais</h2>
              <p className="mt-1 text-sm text-slate-500">
                Alterações atuais não modificam recibos históricos.
              </p>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setEditing(true)}
            >
              Editar dados
            </button>
          </div>
        </section>
      ) : (
        values && (
          <ChildForm
            initialValues={values}
            submitLabel="Salvar alterações"
            isPending={update.isPending}
            error={update.error}
            onSubmit={submit}
            onCancel={() => setEditing(false)}
          />
        )
      )}
      <PublicLinkPanel childId={childId} readOnly={archived} />
      {!archived && (
        <section className="space-y-4 rounded-2xl border border-red-200 bg-white p-5">
          <h2 className="text-xl font-semibold">Ações do cadastro</h2>
          <div className="flex flex-wrap items-center gap-2">
            {current.canDelete ? (
              <button
                type="button"
                className="secondary-button"
                onClick={() => setConfirmDelete(true)}
              >
                Excluir permanentemente
              </button>
            ) : (
              <p className="text-sm text-slate-600">
                A exclusão permanente não está disponível porque há histórico
                financeiro. Arquive esta criança para preservar os dados.
              </p>
            )}
            <button
              type="button"
              className="secondary-button"
              onClick={() => setConfirmArchive(true)}
            >
              Arquivar criança
            </button>
          </div>
          {confirmDelete && (
            <div className="rounded-xl bg-red-50 p-4">
              <p className="text-sm text-red-800">
                A exclusão permanente remove o cadastro. Esta ação não pode ser
                desfeita.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                  disabled={remove.isPending}
                  onClick={() =>
                    remove.mutate(undefined, {
                      onSuccess: () => navigate('/admin/children'),
                    })
                  }
                >
                  {remove.isPending ? 'Excluindo…' : 'Confirmar exclusão'}
                </button>
              </div>
              {conflict && (
                <p role="alert" className="status-error">
                  O histórico financeiro impede a exclusão. Use “Arquivar
                  criança” para preservar os dados.
                </p>
              )}
              {failure && (
                <p role="alert" className="status-error">
                  Não foi possível excluir o cadastro. Tente novamente.
                </p>
              )}
            </div>
          )}
          {confirmArchive && (
            <div className="rounded-xl bg-amber-50 p-4">
              <p className="text-sm text-amber-900">
                Arquivar preserva o histórico e remove a criança da lista ativa.
                Não há restauração nesta versão.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setConfirmArchive(false)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="primary-button max-w-xs"
                  disabled={archive.isPending}
                  onClick={() =>
                    archive.mutate(undefined, {
                      onSuccess: () => setConfirmArchive(false),
                    })
                  }
                >
                  {archive.isPending ? 'Arquivando…' : 'Confirmar arquivamento'}
                </button>
              </div>
              {archive.isError && (
                <p role="alert" className="status-error">
                  Não foi possível arquivar a criança. Tente novamente.
                </p>
              )}
            </div>
          )}
        </section>
      )}
      {archived && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Este cadastro está arquivado. Dados cadastrais podem ser corrigidos,
          mas o link público e as ações de exclusão/arquivamento estão
          bloqueados.
        </p>
      )}
      {getResponseStatus(update.error) === 404 && (
        <p role="alert" className="status-error">
          A criança não está mais disponível.
        </p>
      )}
    </div>
  );
}

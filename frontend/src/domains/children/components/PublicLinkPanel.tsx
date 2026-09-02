import { useState } from 'react';
import {
  useChildPublicLink,
  useRegenerateChildPublicLink,
  useRevokeChildPublicLink,
} from '../hooks/use-children';

type Props = { childId: string; readOnly?: boolean };

function createdLabel(value: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function PublicLinkPanel({ childId, readOnly = false }: Props) {
  const link = useChildPublicLink(childId);
  const regenerate = useRegenerateChildPublicLink(childId);
  const revoke = useRevokeChildPublicLink(childId);
  const [confirm, setConfirm] = useState<'regenerate' | 'revoke' | null>(null);
  const [copyState, setCopyState] = useState<'idle' | 'success' | 'error'>(
    'idle',
  );
  const publicLink = link.data;

  async function copyLink() {
    if (!publicLink?.active || !publicLink.shortUrl) return;
    try {
      if (!navigator.clipboard) throw new Error('clipboard-unavailable');
      await navigator.clipboard.writeText(publicLink.shortUrl);
      setCopyState('success');
    } catch {
      setCopyState('error');
    }
  }

  if (link.isLoading) return <p role="status">Carregando link público…</p>;
  if (link.isError || !publicLink) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
      >
        Não foi possível carregar o link público.
        <button
          type="button"
          className="ml-3 underline"
          onClick={() => void link.refetch()}
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const action = confirm === 'regenerate' ? regenerate : revoke;
  const pending = regenerate.isPending || revoke.isPending;

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div>
        <h2 className="text-xl font-semibold">Link público</h2>
        <p className="mt-1 text-sm text-slate-500">
          Criado em {createdLabel(publicLink.createdAt)}.
        </p>
      </div>
      {publicLink.active && publicLink.shortUrl ? (
        <div className="flex flex-wrap items-center gap-3">
          <code className="min-w-0 flex-1 break-all rounded-xl bg-slate-100 p-3 text-sm">
            {publicLink.shortUrl}
          </code>
          {!readOnly && (
            <button
              type="button"
              className="secondary-button"
              onClick={() => void copyLink()}
            >
              Copiar link
            </button>
          )}
        </div>
      ) : (
        <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-600">
          Este link está revogado e não pode mais ser acessado.
        </p>
      )}
      {copyState === 'success' && <p role="status">Link copiado.</p>}
      {copyState === 'error' && (
        <p role="alert" className="status-error">
          Não foi possível copiar automaticamente. Copie o endereço acima.
        </p>
      )}
      {!readOnly && (
        <div className="space-y-3 border-t border-slate-200 pt-4">
          <p className="text-sm text-slate-600">
            Regenerar ou revogar invalida imediatamente o link anterior.
          </p>
          {!confirm ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setConfirm('regenerate')}
              >
                Regenerar link
              </button>
              {publicLink.active && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setConfirm('revoke')}
                >
                  Revogar link
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm text-red-800">
                {confirm === 'regenerate'
                  ? 'Um novo link será criado e o anterior deixará de funcionar imediatamente.'
                  : 'O link atual deixará de funcionar imediatamente. Esta ação não pode ser desfeita.'}
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setConfirm(null)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                  disabled={pending}
                  onClick={() =>
                    action.mutate(undefined, {
                      onSuccess: () => setConfirm(null),
                    })
                  }
                >
                  {pending ? 'Salvando…' : 'Confirmar ação'}
                </button>
              </div>
              {action.isError && (
                <p role="alert" className="status-error">
                  Não foi possível atualizar o link. Tente novamente.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

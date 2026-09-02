import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useChildrenFilters, useChildrenList } from '../hooks/use-children';

function ErrorState({ retry }: { retry: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
    >
      Não foi possível carregar as crianças.
      <button type="button" className="ml-3 underline" onClick={retry}>
        Tentar novamente
      </button>
    </div>
  );
}

export function ChildListPage() {
  const filters = useChildrenFilters();
  const [search, setSearch] = useState(filters.query);
  const children = useChildrenList(filters);

  useEffect(() => setSearch(filters.query), [filters.query]);

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-slate-500">
            Cadastro
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:mt-2 sm:text-3xl">
            Crianças
          </h1>
          <p className="mt-2 text-slate-500">
            Encontre e mantenha os dados cadastrais atualizados.
          </p>
        </div>
        <Link
          to="/admin/children/new"
          className="primary-button max-w-xs text-center"
        >
          Nova criança
        </Link>
      </div>
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            filters.setQuery(search);
          }}
        >
          <label className="field-label !mb-0 min-w-60 flex-1">
            Buscar por nome
            <input
              className="field-input mt-2"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Digite um nome"
            />
          </label>
          <button type="submit" className="secondary-button">
            Buscar
          </button>
        </form>
        <div className="flex flex-wrap gap-2" aria-label="Filtro de arquivo">
          <button
            type="button"
            className={`filter-button ${filters.archived ? '' : 'filter-button-active'}`}
            aria-pressed={!filters.archived}
            onClick={() => filters.setArchived(false)}
          >
            Ativas
          </button>
          <button
            type="button"
            className={`filter-button ${filters.archived ? 'filter-button-active' : ''}`}
            aria-pressed={filters.archived}
            onClick={() => filters.setArchived(true)}
          >
            Arquivadas
          </button>
        </div>
      </section>
      {children.isLoading ? (
        <p role="status">Carregando crianças…</p>
      ) : children.isError ? (
        <ErrorState retry={() => void children.refetch()} />
      ) : children.data?.items.length ? (
        <>
          <div className="grid gap-3">
            {children.data.items.map((child) => (
              <Link
                key={child.id}
                to={`/admin/children/${child.id}`}
                className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-slate-900 sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">{child.name}</h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Responsável: {child.guardianName}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      child.currentServicePlan
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {child.currentServicePlan
                      ? 'Plano ativo'
                      : 'Sem plano ativo'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3 text-sm text-slate-600">
            <span>
              Página {children.data.page + 1} de{' '}
              {Math.max(children.data.totalPages, 1)}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                className="secondary-button"
                disabled={children.data.page === 0}
                onClick={() => filters.setPage(children.data.page - 1)}
              >
                Anterior
              </button>
              <button
                type="button"
                className="secondary-button"
                disabled={children.data.page + 1 >= children.data.totalPages}
                onClick={() => filters.setPage(children.data.page + 1)}
              >
                Próxima
              </button>
            </div>
          </div>
        </>
      ) : (
        <p className="rounded-2xl border border-dashed border-slate-200 p-5 text-sm text-slate-500">
          {filters.archived
            ? 'Nenhuma criança arquivada encontrada.'
            : 'Nenhuma criança ativa encontrada.'}
        </p>
      )}
    </div>
  );
}

import { Link, useNavigate } from 'react-router';
import { ChildForm } from './ChildForm';
import { useCreateChild } from '../hooks/use-children';
import type { ChildFormValues } from '../types/children';

export function ChildNewPage() {
  const navigate = useNavigate();
  const create = useCreateChild();

  function submit(values: ChildFormValues) {
    create.mutate(values, {
      onSuccess: (child) => navigate(`/admin/children/${child.id}`),
    });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 sm:space-y-6">
      <Link to="/admin/children" className="text-sm text-slate-500 underline">
        ← Voltar para crianças
      </Link>
      <div>
        <h1 className="text-2xl font-semibold sm:text-3xl">Nova criança</h1>
        <p className="mt-2 text-slate-500">
          Cadastre a criança e seu único responsável em uma só etapa.
        </p>
      </div>
      <ChildForm
        submitLabel="Criar criança"
        isPending={create.isPending}
        error={create.error}
        onSubmit={submit}
      />
    </div>
  );
}

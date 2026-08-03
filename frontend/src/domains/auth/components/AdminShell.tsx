import { Outlet } from 'react-router';
import { useCurrentAdmin } from '../hooks/use-current-admin';
import { useLogout } from '../hooks/use-logout';

export function AdminShell() {
  const { data: admin } = useCurrentAdmin();
  const { logout, isLoggingOut } = useLogout();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div>
            <p className="text-sm font-medium tracking-wide text-slate-500">
              AEE Gestão
            </p>
            <p className="mt-1 text-lg font-semibold">Área administrativa</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-500">
              {admin?.username ?? 'admin'}
            </span>
            <button
              type="button"
              className="secondary-button"
              onClick={() => void logout()}
              disabled={isLoggingOut}
            >
              {isLoggingOut ? 'Saindo…' : 'Sair'}
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-10">
        <Outlet />
      </main>
    </div>
  );
}

export function AdminLandingPage() {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
      <p className="text-sm font-medium text-slate-500">Visão geral</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">
        Tudo pronto para começar.
      </h1>
      <p className="mt-3 max-w-xl leading-7 text-slate-500">
        O espaço administrativo está protegido e pronto para receber os próximos
        fluxos de atendimento.
      </p>
    </section>
  );
}

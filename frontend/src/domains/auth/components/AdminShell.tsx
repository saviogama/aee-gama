import { Link, Outlet } from 'react-router';
import { useCurrentAdmin } from '../hooks/use-current-admin';
import { useLogout } from '../hooks/use-logout';

export function AdminShell() {
  const { data: admin } = useCurrentAdmin();
  const { logout, isLoggingOut } = useLogout();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
          <div>
            <p className="text-sm font-medium tracking-wide text-slate-500">
              AEE Gestão
            </p>
            <p className="mt-1 text-lg font-semibold">Área administrativa</p>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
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
      <nav
        className="border-b border-slate-200 bg-white print:hidden"
        aria-label="Navegação principal"
      >
        <div className="mx-auto flex max-w-6xl flex-wrap gap-x-5 gap-y-2 px-4 py-3 text-sm font-semibold tracking-tight sm:gap-x-8 sm:px-6 sm:text-base">
          <Link
            className="underline decoration-slate-400 underline-offset-8 transition hover:decoration-slate-900"
            to="/admin"
          >
            Dashboard
          </Link>
          <Link
            className="underline decoration-slate-400 underline-offset-8 transition hover:decoration-slate-900"
            to="/admin/children"
          >
            Crianças
          </Link>
          <Link
            className="underline decoration-slate-400 underline-offset-8 transition hover:decoration-slate-900"
            to="/admin/monthly-charges"
          >
            Cobranças mensais
          </Link>
        </div>
      </nav>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:py-10 print:max-w-none print:px-0 print:py-0">
        <Outlet />
      </main>
    </div>
  );
}

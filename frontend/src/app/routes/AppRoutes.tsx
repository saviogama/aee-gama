import { Navigate, Route, Routes } from 'react-router';

function BootstrapPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900">
      <section className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold">AEE Gestão</h1>
        <p className="mt-2 text-slate-600">Ambiente pronto para começar.</p>
      </section>
    </main>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<BootstrapPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

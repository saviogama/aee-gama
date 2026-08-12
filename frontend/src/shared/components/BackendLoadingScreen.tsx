export function BackendLoadingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900">
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center gap-4"
      >
        <span
          aria-hidden="true"
          className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700 motion-reduce:animate-none"
        />
        <span className="text-sm text-slate-500">Carregando…</span>
      </div>
    </main>
  );
}

type BackendUnavailableScreenProps = {
  onRetry: () => void;
};

export function BackendUnavailableScreen({
  onRetry,
}: BackendUnavailableScreenProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900">
      <section className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-semibold">Não foi possível carregar</h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          Tente novamente em alguns instantes.
        </p>
        <button type="button" className="primary-button mt-6" onClick={onRetry}>
          Tentar novamente
        </button>
      </section>
    </main>
  );
}

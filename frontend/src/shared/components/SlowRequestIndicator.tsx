import { useSyncExternalStore } from 'react';
import {
  hasSlowRequests,
  subscribeToSlowRequests,
} from '@/shared/services/request-activity';

export function SlowRequestIndicator() {
  const visible = useSyncExternalStore(
    subscribeToSlowRequests,
    hasSlowRequests,
    () => false,
  );

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 top-4 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 shadow-lg"
    >
      <span
        aria-hidden="true"
        className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-200 border-t-slate-600 motion-reduce:animate-none"
      />
      Carregando…
    </div>
  );
}

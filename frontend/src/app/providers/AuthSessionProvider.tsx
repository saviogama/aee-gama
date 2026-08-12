import type { PropsWithChildren } from 'react';
import { SessionLoadingScreen } from '@/domains/auth/components/SessionLoadingScreen';
import { useAuthSession } from '@/domains/auth/hooks/use-auth-session';
import { useAuthStore } from '@/domains/auth/store/auth-store';
import { BackendUnavailableScreen } from '@/shared/components/BackendUnavailableScreen';

export function AuthSessionProvider({ children }: PropsWithChildren) {
  const { restored, restorationError, retryRestoration } = useAuthSession();
  const status = useAuthStore((state) => state.status);

  if (restorationError) {
    return <BackendUnavailableScreen onRetry={retryRestoration} />;
  }

  if (!restored || status === 'restoring') {
    return <SessionLoadingScreen />;
  }

  return children;
}

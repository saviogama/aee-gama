import type { PropsWithChildren } from 'react';
import { SessionLoadingScreen } from '@/domains/auth/components/SessionLoadingScreen';
import { useAuthSession } from '@/domains/auth/hooks/use-auth-session';
import { useAuthStore } from '@/domains/auth/store/auth-store';

export function AuthSessionProvider({ children }: PropsWithChildren) {
  const { restored } = useAuthSession();
  const status = useAuthStore((state) => state.status);

  if (!restored || status === 'restoring') {
    return <SessionLoadingScreen />;
  }

  return children;
}

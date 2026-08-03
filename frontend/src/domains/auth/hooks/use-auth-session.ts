import { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authStore } from '../store/auth-store';
import { installAuthInterceptors } from '../services/auth-interceptors';
import { restoreAdminSession } from '../services/auth-session';
import { currentAdminQueryKey, type AuthSession } from '../types/auth';

export function useAuthSession() {
  const queryClient = useQueryClient();
  const [restored, setRestored] = useState(false);

  const applySession = useCallback(
    (session: AuthSession) => {
      authStore.getState().setAuthenticated(session.accessToken);
      queryClient.setQueryData(currentAdminQueryKey, session.admin);
    },
    [queryClient],
  );

  const clearSession = useCallback(() => {
    authStore.getState().clearSession();
    queryClient.removeQueries({ queryKey: currentAdminQueryKey });
  }, [queryClient]);

  useEffect(() => {
    let active = true;
    authStore.getState().setRestoring();
    const removeInterceptors = installAuthInterceptors({
      onSession: applySession,
      onRefreshFailure: clearSession,
    });

    void restoreAdminSession()
      .then((session) => {
        if (active) applySession(session);
      })
      .catch(() => {
        if (active) clearSession();
      })
      .finally(() => {
        if (active) setRestored(true);
      });

    return () => {
      active = false;
      removeInterceptors();
    };
  }, [applySession, clearSession]);

  return { restored };
}

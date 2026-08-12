import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authStore } from '../store/auth-store';
import { getResponseStatus } from '../services/auth-api';
import { installAuthInterceptors } from '../services/auth-interceptors';
import { restoreAdminSession } from '../services/auth-session';
import { currentAdminQueryKey, type AuthSession } from '../types/auth';

export function useAuthSession() {
  const queryClient = useQueryClient();
  const [restored, setRestored] = useState(false);
  const [restorationError, setRestorationError] = useState(false);
  const restorationAttempt = useRef(0);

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

  const retryRestoration = useCallback(() => {
    const attempt = ++restorationAttempt.current;
    authStore.getState().setRestoring();
    setRestored(false);
    setRestorationError(false);

    void restoreAdminSession()
      .then((session) => {
        if (attempt !== restorationAttempt.current) return;
        applySession(session);
        setRestored(true);
      })
      .catch((error: unknown) => {
        if (attempt !== restorationAttempt.current) return;
        if (getResponseStatus(error) === 401) {
          clearSession();
          setRestored(true);
          return;
        }
        setRestorationError(true);
      });
  }, [applySession, clearSession]);

  useEffect(() => {
    const removeInterceptors = installAuthInterceptors({
      onSession: applySession,
      onRefreshFailure: clearSession,
    });
    retryRestoration();

    return () => {
      restorationAttempt.current += 1;
      removeInterceptors();
    };
  }, [applySession, clearSession, retryRestoration]);

  return { restored, restorationError, retryRestoration };
}

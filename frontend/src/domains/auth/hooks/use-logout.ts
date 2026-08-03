import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { logoutAdmin } from '../services/auth-api';
import { authStore } from '../store/auth-store';
import { currentAdminQueryKey } from '../types/auth';

export function useLogout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function logout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    try {
      await logoutAdmin();
    } finally {
      authStore.getState().clearSession();
      queryClient.removeQueries({ queryKey: currentAdminQueryKey });
      await navigate('/login', { replace: true });
      setIsLoggingOut(false);
    }
  }

  return { logout, isLoggingOut };
}

import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { authStore } from '../store/auth-store';
import { loginAdmin } from '../services/auth-api';
import { classifyLoginError, type LoginErrorKind } from '../utils/auth-error';
import { currentAdminQueryKey, type LoginRequest } from '../types/auth';

export function useLogin() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<LoginErrorKind | null>(null);

  async function submit(request: LoginRequest) {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setError(null);
    try {
      const session = await loginAdmin(request);
      authStore.getState().setAuthenticated(session.accessToken);
      queryClient.setQueryData(currentAdminQueryKey, session.admin);
      await navigate('/admin', { replace: true });
    } catch (requestError) {
      setError(classifyLoginError(requestError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return { submit, isSubmitting, error };
}

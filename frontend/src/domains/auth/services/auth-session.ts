import type { AuthSession } from '../types/auth';
import { refreshAdminSession } from './auth-api';

let refreshPromise: Promise<AuthSession> | null = null;

export function refreshAdminSessionOnce(): Promise<AuthSession> {
  if (!refreshPromise) {
    refreshPromise = refreshAdminSession().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

export function restoreAdminSession(): Promise<AuthSession> {
  return refreshAdminSessionOnce();
}

import type { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { http } from '@/shared/services/http';
import { authStore } from '../store/auth-store';
import type { AuthSession } from '../types/auth';
import { refreshAdminSessionOnce } from './auth-session';

type RetryableRequestConfig = InternalAxiosRequestConfig & {
  _authRetry?: boolean;
};

type AuthInterceptorOptions = {
  onSession: (session: AuthSession) => void;
  onRefreshFailure: () => void;
};

const excludedPaths = [
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  '/public/',
];

function isExcludedPath(url: string | undefined): boolean {
  return excludedPaths.some((path) => url?.includes(path));
}

export function installAuthInterceptors({
  onSession,
  onRefreshFailure,
}: AuthInterceptorOptions): () => void {
  const requestInterceptor = http.interceptors.request.use((config) => {
    const token = authStore.getState().accessToken;
    if (token && !isExcludedPath(config.url)) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  const responseInterceptor = http.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
      const config = error.config as RetryableRequestConfig | undefined;
      if (
        error.response?.status !== 401 ||
        !config ||
        config._authRetry ||
        isExcludedPath(config.url) ||
        !authStore.getState().accessToken
      ) {
        return Promise.reject(error);
      }

      config._authRetry = true;

      try {
        const session = await refreshAdminSessionOnce();
        onSession(session);
        return http(config);
      } catch (refreshError) {
        onRefreshFailure();
        return Promise.reject(refreshError);
      }
    },
  );

  return () => {
    http.interceptors.request.eject(requestInterceptor);
    http.interceptors.response.eject(responseInterceptor);
  };
}

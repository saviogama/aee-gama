import type {
  AxiosError,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios';
import { http } from './http';

export const SLOW_REQUEST_THRESHOLD_MS = 4_000;

type TrackedRequestConfig = InternalAxiosRequestConfig & {
  _requestActivityId?: number;
};

type Listener = () => void;

let nextRequestId = 0;
const listeners = new Set<Listener>();
const pendingTimers = new Map<number, number>();
const slowRequests = new Set<number>();

function emitChange() {
  listeners.forEach((listener) => listener());
}

function isReadinessProbe(url: string | undefined): boolean {
  return url === '/health' || url?.endsWith('/health') === true;
}

function startTracking(config: TrackedRequestConfig): TrackedRequestConfig {
  if (isReadinessProbe(config.url)) return config;

  const requestId = ++nextRequestId;
  config._requestActivityId = requestId;
  pendingTimers.set(
    requestId,
    window.setTimeout(() => {
      pendingTimers.delete(requestId);
      slowRequests.add(requestId);
      emitChange();
    }, SLOW_REQUEST_THRESHOLD_MS),
  );
  return config;
}

function finishTracking(config: TrackedRequestConfig | undefined) {
  const requestId = config?._requestActivityId;
  if (requestId === undefined) return;

  const timeout = pendingTimers.get(requestId);
  if (timeout !== undefined) {
    window.clearTimeout(timeout);
    pendingTimers.delete(requestId);
  }

  if (slowRequests.delete(requestId)) emitChange();
}

export function subscribeToSlowRequests(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function hasSlowRequests(): boolean {
  return slowRequests.size > 0;
}

export function clearRequestActivity() {
  pendingTimers.forEach((timeout) => window.clearTimeout(timeout));
  pendingTimers.clear();
  if (slowRequests.size > 0) {
    slowRequests.clear();
    emitChange();
  }
}

export function installRequestActivityTracking(): () => void {
  const requestInterceptor = http.interceptors.request.use(startTracking);
  const responseInterceptor = http.interceptors.response.use(
    (response: AxiosResponse) => {
      finishTracking(response.config as TrackedRequestConfig);
      return response;
    },
    (error: AxiosError) => {
      finishTracking(error.config as TrackedRequestConfig | undefined);
      return Promise.reject(error);
    },
  );

  return () => {
    http.interceptors.request.eject(requestInterceptor);
    http.interceptors.response.eject(responseInterceptor);
    clearRequestActivity();
  };
}

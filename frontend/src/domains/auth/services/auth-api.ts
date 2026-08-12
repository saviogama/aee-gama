import type { AxiosResponse } from 'axios';
import { http } from '@/shared/services/http';
import type { Admin, AuthSession, LoginRequest } from '../types/auth';

function readAuthSession(value: unknown): AuthSession {
  const session = value as Partial<AuthSession> | null;
  if (
    !session ||
    typeof session.accessToken !== 'string' ||
    session.tokenType !== 'Bearer' ||
    typeof session.expiresIn !== 'number' ||
    typeof session.admin?.username !== 'string'
  ) {
    throw new Error('Invalid authentication response');
  }

  return session as AuthSession;
}

export async function loginAdmin(request: LoginRequest): Promise<AuthSession> {
  const response = await http.post<unknown>('/auth/login', request);
  return readAuthSession(response.data);
}

export async function refreshAdminSession(): Promise<AuthSession> {
  const response = await http.post<unknown>('/auth/refresh');
  return readAuthSession(response.data);
}

export async function logoutAdmin(): Promise<void> {
  await http.post('/auth/logout');
}

export async function getCurrentAdmin(): Promise<Admin> {
  const response = await http.get<Admin>('/auth/me');
  return response.data;
}

export function getResponseStatus(error: unknown): number | undefined {
  const response = (error as { response?: AxiosResponse }).response;
  return response?.status;
}

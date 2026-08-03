import type { AxiosResponse } from 'axios';
import { http } from '@/shared/services/http';
import type { Admin, AuthSession, LoginRequest } from '../types/auth';

export async function loginAdmin(request: LoginRequest): Promise<AuthSession> {
  const response = await http.post<AuthSession>('/auth/login', request);
  return response.data;
}

export async function refreshAdminSession(): Promise<AuthSession> {
  const response = await http.post<AuthSession>('/auth/refresh');
  return response.data;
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

import { create } from 'zustand';
import type { AuthStatus } from '../types/auth';

type AuthStore = {
  status: AuthStatus;
  accessToken: string | null;
  setRestoring: () => void;
  setAuthenticated: (accessToken: string) => void;
  clearSession: () => void;
};

export const useAuthStore = create<AuthStore>((set) => ({
  status: 'restoring',
  accessToken: null,
  setRestoring: () => set({ status: 'restoring' }),
  setAuthenticated: (accessToken) =>
    set({ status: 'authenticated', accessToken }),
  clearSession: () => set({ status: 'unauthenticated', accessToken: null }),
}));

export const authStore = useAuthStore;

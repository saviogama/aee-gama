import type { components, operations } from '@/shared/api/generated/schema';

export type Admin = components['schemas']['Admin'];
export type AuthSession = components['schemas']['AuthSession'];
export type LoginRequest = components['schemas']['LoginRequest'];
export type Problem = components['schemas']['Problem'];
export type LoginOperation = operations['loginAdmin'];

export type AuthStatus = 'restoring' | 'authenticated' | 'unauthenticated';

export const currentAdminQueryKey = ['auth', 'currentAdmin'] as const;

import { getResponseStatus } from '../services/auth-api';

export type LoginErrorKind = 'invalid-credentials' | 'unexpected';

export function classifyLoginError(error: unknown): LoginErrorKind {
  return getResponseStatus(error) === 401
    ? 'invalid-credentials'
    : 'unexpected';
}

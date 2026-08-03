import axios from 'axios';

export type FieldError = { field: string; message: string };

export function getResponseStatus(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

export function getFieldErrors(error: unknown): FieldError[] {
  if (!axios.isAxiosError(error)) return [];
  const fieldErrors = error.response?.data?.fieldErrors;
  return Array.isArray(fieldErrors) ? fieldErrors : [];
}

export function isNotFound(error: unknown) {
  return getResponseStatus(error) === 404;
}

export function isConflict(error: unknown) {
  return getResponseStatus(error) === 409;
}

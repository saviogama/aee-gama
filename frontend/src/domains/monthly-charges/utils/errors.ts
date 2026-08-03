import axios from 'axios';

export type FieldError = { field: string; message: string };

type Problem = {
  title?: string;
  detail?: string;
  status?: number;
  code?: string;
  fieldErrors?: FieldError[];
};

function problem(error: unknown): Problem | undefined {
  if (!axios.isAxiosError(error)) return undefined;
  return error.response?.data as Problem | undefined;
}

export function getResponseStatus(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

export function getFieldErrors(error: unknown): FieldError[] {
  const fieldErrors = problem(error)?.fieldErrors;
  return Array.isArray(fieldErrors) ? fieldErrors : [];
}

export function isConflict(error: unknown): boolean {
  return getResponseStatus(error) === 409;
}

export function errorMessage(error: unknown, fallback: string): string {
  const value = problem(error);
  return value?.detail || value?.title || fallback;
}

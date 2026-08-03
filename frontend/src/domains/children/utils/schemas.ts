import { z } from 'zod';
import type { ChildFormValues } from '../types/children';

function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export const childSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome da criança.'),
  birthDate: z
    .string()
    .trim()
    .min(1, 'Informe a data de nascimento.')
    .refine(isCalendarDate, 'Informe uma data de nascimento válida.'),
  guardian: z.object({
    name: z.string().trim().min(1, 'Informe o nome do responsável.'),
    phone: z.string().trim().min(8, 'Informe um telefone válido.'),
  }),
}) satisfies z.ZodType<ChildFormValues>;

export type ChildFormSchemaValues = z.infer<typeof childSchema>;

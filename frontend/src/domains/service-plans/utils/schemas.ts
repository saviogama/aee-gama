import { z } from 'zod';
import { businessToday, currentBusinessMonth } from '@/shared/utils/month';
import type {
  ServicePlanFormValues,
  ServicePlanUpdateFormValues,
} from '../types/service-plan';
import { endOfMonth, isCalendarDate } from './dates';

const nonNegativeAmount = /^(?:0|[1-9]\d*)\.\d{2}$/;

export const servicePlanSchema = z.object({
  description: z.string().trim().min(1, 'Informe a descrição do plano.'),
  startDate: z
    .string()
    .trim()
    .min(1, 'Informe a data de início.')
    .refine(isCalendarDate, 'Informe uma data de início válida.')
    .refine(
      (value) => value.slice(0, 7) === currentBusinessMonth(),
      'A data deve pertencer ao mês atual.',
    )
    .refine(
      (value) => value < endOfMonth(value),
      'Não é permitido iniciar um plano no último dia do mês.',
    ),
}) satisfies z.ZodType<ServicePlanFormValues>;

export const servicePlanUpdateSchema = z.object({
  description: z.string().trim().min(1, 'Informe a descrição do plano.'),
  totalAmount: z
    .string()
    .trim()
    .regex(nonNegativeAmount, 'Informe um valor total válido.'),
  sessionDates: z
    .array(z.string().refine(isCalendarDate))
    .refine(
      (dates) => new Set(dates).size === dates.length,
      'Cada dia pode ter somente uma sessão.',
    ),
}) satisfies z.ZodType<ServicePlanUpdateFormValues>;

export function defaultStartDate() {
  const today = businessToday();
  return today < endOfMonth(today) ? today : '';
}

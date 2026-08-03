import { z } from 'zod';
import type {
  ServicePlanFormValues,
  ServicePlanUpdateFormValues,
} from '../types/service-plan';
import { compareMonths, isCalendarDate, isYearMonth } from './dates';

const positiveAmount = /^(?:[1-9]\d*\.\d{2}|0\.(?:\d[1-9]|[1-9]\d))$/;

const common = {
  description: z.string().trim().min(1, 'Informe a descrição do plano.'),
  endMonth: z
    .string()
    .trim()
    .refine(
      (value) => !value || isYearMonth(value),
      'Informe um mês final válido.',
    ),
  plannedSessions: z
    .number({ message: 'Informe as sessões planejadas.' })
    .int('Informe um número inteiro de sessões.')
    .min(1, 'Planeje pelo menos uma sessão.'),
  defaultMonthlyAmount: z
    .string()
    .trim()
    .regex(
      positiveAmount,
      'Informe um valor mensal positivo com duas casas decimais (ex.: 850.00).',
    ),
};

export const servicePlanSchema = z
  .object({
    ...common,
    startDate: z
      .string()
      .trim()
      .min(1, 'Informe a data de início.')
      .refine(isCalendarDate, 'Informe uma data de início válida.'),
  })
  .superRefine((value, context) => {
    if (
      value.endMonth &&
      compareMonths(value.endMonth, value.startDate.slice(0, 7)) < 0
    ) {
      context.addIssue({
        code: 'custom',
        path: ['endMonth'],
        message: 'O mês final não pode ser anterior ao início.',
      });
    }
  }) satisfies z.ZodType<ServicePlanFormValues>;

export const servicePlanUpdateSchema = z
  .object(common)
  .superRefine((value, context) => {
    if (value.endMonth && !isYearMonth(value.endMonth)) {
      context.addIssue({
        code: 'custom',
        path: ['endMonth'],
        message: 'Informe um mês final válido.',
      });
    }
  }) satisfies z.ZodType<ServicePlanUpdateFormValues>;

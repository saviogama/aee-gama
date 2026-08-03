import { z } from 'zod';
import { businessToday } from '@/shared/utils/month';

const positiveAmount = z
  .string()
  .regex(
    /^(?:[1-9]\d*\.\d{2}|0\.(?:\d[1-9]|[1-9]\d))$/,
    'Informe um valor maior que zero com duas casas decimais.',
  );

export const confirmationSchema = z.object({
  effectiveSessions: z.number().int().min(1, 'Informe ao menos uma sessão.'),
  amount: positiveAmount,
});

export const pauseSchema = z.object({
  reason: z
    .string()
    .max(500, 'O motivo deve ter no máximo 500 caracteres.')
    .optional(),
});

export const editSchema = z.object({
  effectiveSessions: z.number().int().min(1, 'Informe ao menos uma sessão.'),
  amount: positiveAmount,
});

const paymentDate = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/, 'Informe uma data válida.')
  .refine((value) => {
    const [year, month, day] = value.split('-').map(Number);
    const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const daysInMonth = [
      31,
      leapYear ? 29 : 28,
      31,
      30,
      31,
      30,
      31,
      31,
      30,
      31,
      30,
      31,
    ][month - 1];
    return day <= daysInMonth;
  }, 'Informe uma data válida.')
  .refine(
    (value) => value <= businessToday(),
    'A data do pagamento não pode ser futura.',
  );

export const paymentSchema = z.object({
  paidOn: paymentDate,
  irreversibleConfirmation: z.literal(true, {
    message: 'Confirme que esta ação é irreversível.',
  }),
});

export type ConfirmationValues = z.infer<typeof confirmationSchema>;
export type PauseValues = z.infer<typeof pauseSchema>;
export type EditValues = z.infer<typeof editSchema>;
export type PaymentValues = z.infer<typeof paymentSchema>;

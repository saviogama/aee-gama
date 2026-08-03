import { z } from 'zod';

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

export const paymentSchema = z.object({
  paidOn: z.string().min(1, 'Informe a data do pagamento.'),
  irreversibleConfirmation: z.literal(true, {
    message: 'Confirme que esta ação é irreversível.',
  }),
});

export type ConfirmationValues = z.infer<typeof confirmationSchema>;
export type PauseValues = z.infer<typeof pauseSchema>;
export type EditValues = z.infer<typeof editSchema>;
export type PaymentValues = z.infer<typeof paymentSchema>;

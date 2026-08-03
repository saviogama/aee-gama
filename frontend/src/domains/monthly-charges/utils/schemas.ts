import { z } from 'zod';

export const confirmationSchema = z.object({
  effectiveSessions: z.number().int().min(1, 'Informe ao menos uma sessão.'),
  amount: z
    .string()
    .min(1, 'Informe o valor.')
    .regex(/^\d+(\.\d{1,2})?$/, 'Use um valor monetário válido.'),
});

export const pauseSchema = z.object({
  reason: z
    .string()
    .max(500, 'O motivo deve ter no máximo 500 caracteres.')
    .optional(),
});

export const editSchema = z.object({
  effectiveSessions: z.number().int().min(1, 'Informe ao menos uma sessão.'),
  amount: z
    .string()
    .min(1, 'Informe o valor.')
    .regex(/^\d+(\.\d{1,2})?$/, 'Use um valor monetário válido.'),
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

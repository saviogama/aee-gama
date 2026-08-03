import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  formatDate,
  formatMoney,
  formatMonth,
  businessToday,
} from '@/shared/utils/month';
import type { useConfirmPayment } from '../hooks/use-monthly-charges';
import type { MonthlyCharge } from '../types/monthly-charge';
import { errorMessage, getFieldErrors, isConflict } from '../utils/errors';
import { paymentSchema, type PaymentValues } from '../utils/schemas';

type PaymentMutation = Pick<
  ReturnType<typeof useConfirmPayment>,
  'data' | 'error' | 'isPending' | 'mutate'
>;

type Props = {
  charge: MonthlyCharge;
  payment: PaymentMutation;
};

export function PaymentConfirmationSection({ charge, payment }: Props) {
  const [reviewing, setReviewing] = useState(false);
  const paymentForm = useForm<PaymentValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { paidOn: businessToday() },
  });
  const paidOn = paymentForm.watch('paidOn') ?? '';
  const paidOnFieldError = getFieldErrors(payment.error).find(
    (item) => item.field === 'paidOn',
  );

  async function beginReview() {
    if (await paymentForm.trigger('paidOn')) setReviewing(true);
  }

  function changeDate() {
    paymentForm.resetField('irreversibleConfirmation');
    setReviewing(false);
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-xl font-semibold">Confirmar pagamento</h2>
      {!reviewing ? (
        <form
          className="mt-4 space-y-3"
          onSubmit={(event) => event.preventDefault()}
        >
          <p className="text-sm text-slate-600">
            O pagamento é integral e torna a cobrança imutável. Um recibo será
            gerado com os dados atuais.
          </p>
          <label className="field-label">
            Data efetiva do pagamento
            <input
              className="field-input"
              type="date"
              max={businessToday()}
              aria-invalid={Boolean(paymentForm.formState.errors.paidOn)}
              {...paymentForm.register('paidOn')}
            />
            {paymentForm.formState.errors.paidOn && (
              <span className="field-error">
                {String(paymentForm.formState.errors.paidOn.message ?? '')}
              </span>
            )}
          </label>
          <button
            type="button"
            className="primary-button"
            onClick={() => void beginReview()}
          >
            Confirmar recebimento integral
          </button>
        </form>
      ) : (
        <form
          className="mt-4 space-y-4"
          onSubmit={paymentForm.handleSubmit((values) =>
            payment.mutate(values),
          )}
        >
          <div
            role="group"
            aria-labelledby="payment-review-heading"
            className="rounded-xl border border-amber-200 bg-amber-50 p-4"
          >
            <h3 id="payment-review-heading" className="font-semibold">
              Revise os dados antes da confirmação irreversível
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <ReviewInfo label="Criança" value={charge.childName} />
              <ReviewInfo
                label="Mês de referência"
                value={formatMonth(charge.referenceMonth)}
              />
              <ReviewInfo
                label="Sessões efetivas"
                value={String(charge.effectiveSessions)}
              />
              <ReviewInfo
                label="Valor total integral"
                value={formatMoney(charge.totalAmount)}
              />
              <ReviewInfo
                label="Vencimento"
                value={formatDate(charge.dueDate)}
              />
              <ReviewInfo
                label="Data efetiva do pagamento"
                value={paidOn ? formatDate(paidOn) : 'Não informada'}
              />
            </div>
            <p className="mt-4 text-sm text-amber-900">
              Um recibo será gerado a partir dos dados atuais desta cobrança.
            </p>
          </div>

          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            <p className="font-semibold">Esta ação é irreversível.</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                O pagamento não poderá ser editado ou revertido no aplicativo.
              </li>
              <li>A cobrança ficará imutável.</li>
              <li>O recibo será gerado com os dados atuais.</li>
              <li>
                Qualquer correção exigirá intervenção direta no banco de dados.
              </li>
            </ul>
          </div>

          <label className="flex items-start gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              className="mt-1"
              aria-describedby="payment-consent-error"
              {...paymentForm.register('irreversibleConfirmation')}
            />
            <span>
              Confirmo que revisei os dados e autorizo o recebimento integral,
              entendendo que esta confirmação não poderá ser desfeita no
              aplicativo.
            </span>
          </label>
          {paymentForm.formState.errors.irreversibleConfirmation && (
            <p id="payment-consent-error" className="field-error">
              {String(
                paymentForm.formState.errors.irreversibleConfirmation.message ??
                  '',
              )}
            </p>
          )}
          {paidOnFieldError && (
            <p role="alert" className="field-error">
              {paidOnFieldError.message}
            </p>
          )}
          {payment.error && (
            <p role="alert" className="status-error">
              {isConflict(payment.error)
                ? 'A cobrança já foi resolvida. Atualize o detalhe.'
                : errorMessage(
                    payment.error,
                    'Não foi possível confirmar o pagamento.',
                  )}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="secondary-button"
              onClick={changeDate}
              disabled={payment.isPending}
            >
              Alterar data
            </button>
            <button
              type="submit"
              className="primary-button"
              disabled={payment.isPending}
            >
              {payment.isPending
                ? 'Confirmando…'
                : 'Confirmar irreversivelmente o recebimento integral'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function ReviewInfo({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-amber-800">{label}</p>
      <p className="mt-1 font-semibold text-amber-950">{value}</p>
    </div>
  );
}

import { Equals, Matches } from 'class-validator';
import type { components } from '../../openapi/generated/schema';

type PaymentInput = components['schemas']['PaymentInput'];

export class PaymentInputDto implements PaymentInput {
  @Matches(/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/)
  paidOn: string;

  @Equals(true)
  irreversibleConfirmation: true;
}

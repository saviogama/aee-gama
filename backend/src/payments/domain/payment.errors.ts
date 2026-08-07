import { UnprocessableEntityException } from '@nestjs/common';

export class PaymentValidationException extends UnprocessableEntityException {
  constructor(field: string, message: string) {
    super({
      title: 'Validation failed',
      status: 422,
      code: 'VALIDATION_ERROR',
      fieldErrors: [{ field, message }],
    });
  }
}

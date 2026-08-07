import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

export class ChildNotFoundException extends NotFoundException {
  constructor() {
    super({ title: 'Child not found', status: 404, code: 'NOT_FOUND' });
  }
}

export class ChildStateConflictException extends ConflictException {
  constructor() {
    super({
      title: 'Child state conflicts with this action',
      status: 409,
      code: 'STATE_CONFLICT',
    });
  }
}

export class FinancialHistoryConflictException extends ConflictException {
  constructor() {
    super({
      title: 'Financial history prevents permanent deletion',
      status: 409,
      code: 'FINANCIAL_HISTORY_CONFLICT',
    });
  }
}

export class ChildValidationException extends UnprocessableEntityException {
  constructor(field: string, message: string) {
    super({
      title: 'Validation failed',
      status: 422,
      code: 'VALIDATION_ERROR',
      fieldErrors: [{ field, message }],
    });
  }
}

import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

export class MonthlyChargeNotFoundException extends NotFoundException {
  constructor() {
    super({
      title: 'Monthly charge not found',
      status: 404,
      code: 'NOT_FOUND',
    });
  }
}

export class MonthlyDecisionPlanNotFoundException extends NotFoundException {
  constructor() {
    super({ title: 'Service plan not found', status: 404, code: 'NOT_FOUND' });
  }
}

export class MonthlyChargeStateConflictException extends ConflictException {
  constructor() {
    super({
      title: 'Monthly charge state conflicts with this action',
      status: 409,
      code: 'STATE_CONFLICT',
    });
  }
}

export class MonthlyDecisionStateConflictException extends ConflictException {
  constructor() {
    super({
      title: 'Monthly service decision already exists',
      status: 409,
      code: 'STATE_CONFLICT',
    });
  }
}

export class MonthlyChargeValidationException extends UnprocessableEntityException {
  constructor(field: string, message: string) {
    super({
      title: 'Validation failed',
      status: 422,
      code: 'VALIDATION_ERROR',
      fieldErrors: [{ field, message }],
    });
  }
}

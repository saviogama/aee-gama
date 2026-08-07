import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

export class ServicePlanNotFoundException extends NotFoundException {
  constructor() {
    super({ title: 'Service plan not found', status: 404, code: 'NOT_FOUND' });
  }
}

export class ServicePlanChildNotFoundException extends NotFoundException {
  constructor() {
    super({ title: 'Child not found', status: 404, code: 'NOT_FOUND' });
  }
}

export class ServicePlanStateConflictException extends ConflictException {
  constructor() {
    super({
      title: 'Service plan state conflicts with this action',
      status: 409,
      code: 'STATE_CONFLICT',
    });
  }
}

export class ActiveServicePlanConflictException extends ConflictException {
  constructor() {
    super({
      title: 'Child already has an active service plan',
      status: 409,
      code: 'ACTIVE_SERVICE_PLAN_CONFLICT',
    });
  }
}

export class ServicePlanValidationException extends UnprocessableEntityException {
  constructor(field: string, message: string) {
    super({
      title: 'Validation failed',
      status: 422,
      code: 'VALIDATION_ERROR',
      fieldErrors: [{ field, message }],
    });
  }
}

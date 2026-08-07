import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import type { components } from '../../openapi/generated/schema';

type Problem = components['schemas']['Problem'];

@Catch()
export class ProblemExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    if (status >= 500) {
      this.logger.error(
        'Unexpected request failure',
        exception instanceof Error ? exception.name : 'UnknownError',
      );
    }
    const responseBody =
      exception instanceof HttpException ? exception.getResponse() : null;
    const problem = this.isProblem(responseBody)
      ? responseBody
      : this.problemFor(status);
    response
      .status(problem.status)
      .type('application/problem+json')
      .send(problem);
  }

  private isProblem(value: unknown): value is Problem {
    if (!value || typeof value !== 'object') return false;
    const candidate = value as Partial<Problem>;
    return (
      typeof candidate.title === 'string' &&
      typeof candidate.status === 'number' &&
      typeof candidate.code === 'string'
    );
  }

  private problemFor(status: number): Problem {
    if (status === HttpStatus.UNAUTHORIZED) {
      return {
        title: 'Authentication is required or invalid',
        status,
        code: 'UNAUTHORIZED',
      };
    }
    if (status === HttpStatus.BAD_REQUEST) {
      return { title: 'Bad request', status, code: 'BAD_REQUEST' };
    }
    if (status === HttpStatus.NOT_FOUND) {
      return { title: 'Resource not found', status, code: 'NOT_FOUND' };
    }
    if (status === HttpStatus.FORBIDDEN) {
      return { title: 'Access is forbidden', status, code: 'FORBIDDEN' };
    }
    if (status === HttpStatus.CONFLICT) {
      return {
        title: 'Request conflicts with current state',
        status,
        code: 'CONFLICT',
      };
    }
    if (status === HttpStatus.UNPROCESSABLE_ENTITY) {
      return { title: 'Validation failed', status, code: 'VALIDATION_ERROR' };
    }
    return {
      title: 'Unexpected server error',
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_SERVER_ERROR',
    };
  }
}

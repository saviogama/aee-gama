import { NotFoundException } from '@nestjs/common';

export class PublicResourceUnavailableException extends NotFoundException {
  constructor() {
    super({
      title: 'Public resource unavailable',
      status: 404,
      code: 'PUBLIC_NOT_FOUND',
    });
  }
}

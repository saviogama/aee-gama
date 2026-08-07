import { NotFoundException } from '@nestjs/common';

export class ReceiptNotFoundException extends NotFoundException {
  constructor() {
    super({ title: 'Receipt not found', status: 404, code: 'NOT_FOUND' });
  }
}

import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import type { components } from '../../openapi/generated/schema';
import { PaymentsService } from '../application/payments.service';
import { PaymentInputDto } from './payment-input.dto';

@Controller('monthly-charges')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post(':monthlyChargeId/payment')
  @HttpCode(HttpStatus.CREATED)
  confirm(
    @Param(
      'monthlyChargeId',
      new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND }),
    )
    id: string,
    @Body() input: PaymentInputDto,
  ): Promise<components['schemas']['PaymentConfirmation']> {
    return this.payments.confirm(id, input);
  }
}

import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { components } from '../../openapi/generated/schema';
import { MonthlyChargesService } from '../application/monthly-charges.service';
import {
  MonthlyChargeUpdateDto,
  MonthlyConfirmationInputDto,
  MonthlyPauseInputDto,
} from './monthly-charge-input.dto';
import {
  ListMonthlyChargesQueryDto,
  PendingMonthlyConfirmationQueryDto,
} from './monthly-charge-query.dto';

const idPipe = new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND });

@Controller()
export class MonthlyDecisionsController {
  constructor(private readonly charges: MonthlyChargesService) {}

  @Get('monthly-confirmations')
  pending(
    @Query() query: PendingMonthlyConfirmationQueryDto,
  ): Promise<components['schemas']['PendingMonthlyConfirmation'][]> {
    return this.charges.pending(query.month);
  }

  @Post('service-plans/:servicePlanId/monthly-confirmations')
  confirm(
    @Param('servicePlanId', idPipe) servicePlanId: string,
    @Body() input: MonthlyConfirmationInputDto,
  ): Promise<components['schemas']['MonthlyCharge']> {
    return this.charges.confirm(servicePlanId, input);
  }

  @Post('service-plans/:servicePlanId/monthly-pauses')
  pause(
    @Param('servicePlanId', idPipe) servicePlanId: string,
    @Body() input: MonthlyPauseInputDto,
  ): Promise<components['schemas']['MonthlyPause']> {
    return this.charges.pause(servicePlanId, input);
  }
}

@Controller('monthly-charges')
export class MonthlyChargesController {
  constructor(private readonly charges: MonthlyChargesService) {}

  @Get()
  list(
    @Query() query: ListMonthlyChargesQueryDto,
  ): Promise<components['schemas']['MonthlyChargePage']> {
    return this.charges.list(query);
  }

  @Get(':monthlyChargeId')
  get(
    @Param('monthlyChargeId', idPipe) id: string,
  ): Promise<components['schemas']['MonthlyCharge']> {
    return this.charges.get(id);
  }

  @Patch(':monthlyChargeId')
  update(
    @Param('monthlyChargeId', idPipe) id: string,
    @Body() input: MonthlyChargeUpdateDto,
  ): Promise<components['schemas']['MonthlyCharge']> {
    return this.charges.update(id, input);
  }

  @Post(':monthlyChargeId/cancel')
  @HttpCode(200)
  cancel(
    @Param('monthlyChargeId', idPipe) id: string,
  ): Promise<components['schemas']['MonthlyCharge']> {
    return this.charges.cancel(id);
  }
}

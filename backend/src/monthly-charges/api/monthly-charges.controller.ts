import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import type { components } from '../../openapi/generated/schema';
import { MonthlyChargesService } from '../application/monthly-charges.service';
import { ListMonthlyChargesQueryDto } from './monthly-charge-query.dto';

const idPipe = new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND });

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

  @Post(':monthlyChargeId/cancel')
  @HttpCode(200)
  cancel(
    @Param('monthlyChargeId', idPipe) id: string,
  ): Promise<components['schemas']['MonthlyCharge']> {
    return this.charges.cancel(id);
  }
}

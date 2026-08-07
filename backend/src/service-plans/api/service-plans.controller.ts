import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import type { components } from '../../openapi/generated/schema';
import { ServicePlansService } from '../application/service-plans.service';
import { ListServicePlansQueryDto } from './list-service-plans-query.dto';
import {
  ServicePlanInputDto,
  ServicePlanUpdateInputDto,
} from './service-plan-input.dto';

const idPipe = new ParseUUIDPipe({ errorHttpStatusCode: HttpStatus.NOT_FOUND });

@Controller('children/:childId/service-plans')
export class ChildServicePlansController {
  constructor(private readonly plans: ServicePlansService) {}

  @Get()
  list(
    @Param('childId', idPipe) childId: string,
    @Query() query: ListServicePlansQueryDto,
  ): Promise<components['schemas']['ServicePlanPage']> {
    return this.plans.list({ childId, ...query });
  }

  @Post()
  create(
    @Param('childId', idPipe) childId: string,
    @Body() input: ServicePlanInputDto,
  ): Promise<components['schemas']['ServicePlan']> {
    return this.plans.create(childId, input);
  }

  @Get('current')
  current(
    @Param('childId', idPipe) childId: string,
  ): Promise<components['schemas']['ServicePlan']> {
    return this.plans.getCurrent(childId);
  }
}

@Controller('service-plans')
export class ServicePlansController {
  constructor(private readonly plans: ServicePlansService) {}

  @Get(':servicePlanId')
  get(
    @Param('servicePlanId', idPipe) id: string,
  ): Promise<components['schemas']['ServicePlan']> {
    return this.plans.get(id);
  }

  @Put(':servicePlanId')
  update(
    @Param('servicePlanId', idPipe) id: string,
    @Body() input: ServicePlanUpdateInputDto,
  ): Promise<components['schemas']['ServicePlan']> {
    return this.plans.update(id, input);
  }

  @Post(':servicePlanId/cancel')
  @HttpCode(200)
  cancel(
    @Param('servicePlanId', idPipe) id: string,
  ): Promise<components['schemas']['ServicePlan']> {
    return this.plans.cancel(id);
  }

  @Post(':servicePlanId/archive')
  @HttpCode(200)
  archive(
    @Param('servicePlanId', idPipe) id: string,
  ): Promise<components['schemas']['ServicePlan']> {
    return this.plans.archive(id);
  }
}

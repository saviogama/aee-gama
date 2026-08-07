import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';
import type { components } from '../../openapi/generated/schema';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const amountPattern = /^(?:[1-9]\d*\.\d{2}|0\.(?:\d[1-9]|[1-9]\d))$/;
const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
type ServicePlanAmount = components['schemas']['ServicePlanAmount'];
type ServicePlanInput = components['schemas']['ServicePlanInput'];
type ServicePlanUpdateInput = components['schemas']['ServicePlanUpdateInput'];

class ServicePlanAmountDto implements ServicePlanAmount {
  @Transform(trim)
  @IsString()
  @Matches(amountPattern)
  amount: string;

  @Equals('BRL')
  currency: 'BRL';
}

class ServicePlanFieldsDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  description: string;

  @IsOptional()
  @Matches(monthPattern)
  endMonth?: string | null;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  plannedSessions: number;

  @ValidateNested()
  @Type(() => ServicePlanAmountDto)
  defaultMonthlyAmount: ServicePlanAmountDto;
}

export class ServicePlanInputDto
  extends ServicePlanFieldsDto
  implements ServicePlanInput
{
  @IsDateString({ strict: true })
  startDate: string;
}

export class ServicePlanUpdateInputDto
  extends ServicePlanFieldsDto
  implements ServicePlanUpdateInput {}

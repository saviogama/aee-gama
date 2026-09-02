import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  Equals,
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsString,
  Matches,
  ValidateNested,
} from 'class-validator';
import type { components } from '../../openapi/generated/schema';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const amountPattern = /^(?:0|[1-9]\d*)\.\d{2}$/;
type NonNegativeAmount = components['schemas']['NonNegativeAmount'];
type ServicePlanInput = components['schemas']['ServicePlanInput'];
type ServicePlanUpdateInput = components['schemas']['ServicePlanUpdateInput'];

class NonNegativeAmountDto implements NonNegativeAmount {
  @Transform(trim)
  @IsString()
  @Matches(amountPattern)
  amount: string;

  @Equals('BRL')
  currency: 'BRL';
}

export class ServicePlanInputDto implements ServicePlanInput {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  description: string;

  @IsDateString({ strict: true })
  startDate: string;
}

export class ServicePlanUpdateInputDto implements ServicePlanUpdateInput {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  description: string;

  @ValidateNested()
  @Type(() => NonNegativeAmountDto)
  totalAmount: NonNegativeAmountDto;

  @IsArray()
  @ArrayMaxSize(31)
  @ArrayUnique()
  @IsDateString({ strict: true }, { each: true })
  sessionDates: string[];
}

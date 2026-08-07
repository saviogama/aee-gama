import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import type { components } from '../../openapi/generated/schema';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const amountPattern = /^(?:[1-9]\d*\.\d{2}|0\.(?:\d[1-9]|[1-9]\d))$/;
const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
type ServicePlanAmount = components['schemas']['ServicePlanAmount'];
type MonthlyConfirmationInput =
  components['schemas']['MonthlyConfirmationInput'];
type MonthlyPauseInput = components['schemas']['MonthlyPauseInput'];
type MonthlyChargeUpdate = components['schemas']['MonthlyChargeUpdate'];

class MonthlyChargeAmountDto implements ServicePlanAmount {
  @Transform(trim)
  @IsString()
  @Matches(amountPattern)
  amount: string;

  @Equals('BRL')
  currency: 'BRL';
}

export class MonthlyConfirmationInputDto implements MonthlyConfirmationInput {
  @Matches(monthPattern)
  referenceMonth: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  effectiveSessions: number;

  @ValidateNested()
  @Type(() => MonthlyChargeAmountDto)
  totalAmount: MonthlyChargeAmountDto;
}

export class MonthlyPauseInputDto implements MonthlyPauseInput {
  @Matches(monthPattern)
  referenceMonth: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  reason?: string | null;
}

export class MonthlyChargeUpdateDto implements MonthlyChargeUpdate {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  effectiveSessions?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => MonthlyChargeAmountDto)
  totalAmount?: MonthlyChargeAmountDto;
}

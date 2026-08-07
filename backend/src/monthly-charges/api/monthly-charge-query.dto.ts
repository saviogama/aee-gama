import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';

const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
const booleanValue = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

export class PendingMonthlyConfirmationQueryDto {
  @Matches(monthPattern)
  month: string;
}

export class ListMonthlyChargesQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  page = 0;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  size = 20;

  @IsOptional()
  @Matches(monthPattern)
  month?: string;

  @IsOptional()
  @IsUUID()
  childId?: string;

  @IsOptional()
  @IsIn(['OPEN', 'PAID', 'CANCELED'])
  status?: 'OPEN' | 'PAID' | 'CANCELED';

  @IsOptional()
  @Transform(booleanValue)
  @IsBoolean()
  overdue?: boolean;

  @IsOptional()
  @Matches(monthPattern)
  paidMonth?: string;

  @IsOptional()
  @IsIn(['dueDate,asc', 'dueDate,desc', 'paidOn,asc', 'paidOn,desc'])
  sort?: 'dueDate,asc' | 'dueDate,desc' | 'paidOn,asc' | 'paidOn,desc';
}

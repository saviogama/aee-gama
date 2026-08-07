import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class ListChildrenQueryDto {
  @Transform(({ value }) => Number(value ?? 0))
  @IsInt()
  @Min(0)
  page = 0;

  @Transform(({ value }) => Number(value ?? 20))
  @IsInt()
  @Min(1)
  @Max(100)
  size = 20;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  query?: string;

  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  archived = false;
}

import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsNotEmpty,
  IsString,
  MinLength,
  ValidateNested,
} from 'class-validator';
import type { components } from '../../openapi/generated/schema';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

type Guardian = components['schemas']['Guardian'];
type ChildInput = components['schemas']['ChildInput'];

class GuardianDto implements Guardian {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  name: string;

  @Transform(trim)
  @IsString()
  @MinLength(8)
  phone: string;
}

export class ChildInputDto implements ChildInput {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsDateString({ strict: true })
  birthDate: string;

  @ValidateNested()
  @Type(() => GuardianDto)
  guardian: GuardianDto;
}

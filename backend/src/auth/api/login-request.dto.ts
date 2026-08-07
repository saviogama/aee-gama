import { IsString, MinLength } from 'class-validator';
import type { components } from '../../openapi/generated/schema';

type LoginRequest = components['schemas']['LoginRequest'];

export class LoginRequestDto implements LoginRequest {
  @IsString()
  username: string;

  @IsString()
  @MinLength(1)
  password: string;
}

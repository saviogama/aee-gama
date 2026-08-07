import { Controller, Get, Header } from '@nestjs/common';
import { readCanonicalOpenApi } from './canonical-open-api';
import { Public } from '../http/security/public.decorator';

@Controller('openapi.yaml')
@Public()
export class OpenApiController {
  @Get()
  @Header('Content-Type', 'application/yaml; charset=utf-8')
  getCanonicalDocument(): string {
    return readCanonicalOpenApi();
  }
}

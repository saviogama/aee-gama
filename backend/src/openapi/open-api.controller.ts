import { Controller, Get, Header } from '@nestjs/common';
import { readCanonicalOpenApi } from './canonical-open-api';

@Controller('openapi.yaml')
export class OpenApiController {
  @Get()
  @Header('Content-Type', 'application/yaml; charset=utf-8')
  getCanonicalDocument(): string {
    return readCanonicalOpenApi();
  }
}

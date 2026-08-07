import type { INestApplication } from '@nestjs/common';
import { SwaggerModule } from '@nestjs/swagger';
import { parseCanonicalOpenApi } from './canonical-open-api';

export function setupOpenApi(app: INestApplication): void {
  SwaggerModule.setup('swagger', app, parseCanonicalOpenApi());
}

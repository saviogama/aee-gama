import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { HealthModule } from './health/health.module';
import { OpenApiModule } from './openapi/open-api.module';
import { setupOpenApi } from './openapi/setup-open-api';

describe('backend bootstrap HTTP surface', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [HealthModule, OpenApiModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    setupOpenApi(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves public health without a database connection', async () => {
    await request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('serves the canonical OpenAPI document and Swagger UI', async () => {
    const contract = await request(app.getHttpServer())
      .get('/api/openapi.yaml')
      .expect(200)
      .expect('Content-Type', /application\/yaml/);
    expect(contract.text).toContain('operationId: getHealth');

    await request(app.getHttpServer()).get('/swagger/').expect(200);
  });

  it('does not expose unconfigured application routes', async () => {
    await request(app.getHttpServer()).get('/api/not-configured').expect(404);
  });
});

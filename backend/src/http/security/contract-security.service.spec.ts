import type { OpenAPIObject } from '@nestjs/swagger';
import { parseCanonicalOpenApi } from '../../openapi/canonical-open-api';
import {
  ContractSecurityService,
  type ContractSecurityRequirement,
} from './contract-security.service';

describe('OpenAPI security matrix', () => {
  const service = new ContractSecurityService();
  const contract = parseCanonicalOpenApi();

  it('matches every operation security declaration', () => {
    for (const [path, pathItem] of Object.entries(contract.paths)) {
      if (!pathItem) continue;
      for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
        const operation = (pathItem as Record<string, unknown>)[method] as
          { security?: Record<string, string[]>[] } | undefined;
        if (!operation) continue;
        const security = operation.security ?? contract.security;
        expect(
          service.requirementFor(
            method,
            `/api${path.replace(/\{[^}]+\}/g, 'fixture')}`,
          ),
        ).toBe(expectedRequirement(security));
      }
    }
  });

  it('keeps unknown configured handlers behind bearer auth', () => {
    expect(service.requirementFor('GET', '/api/uncontracted')).toBe('bearer');
  });
});

function expectedRequirement(
  security: OpenAPIObject['security'],
): ContractSecurityRequirement {
  if (security?.length === 0) return 'public';
  if (
    security?.some((requirement) => 'refreshCookie' in requirement) &&
    !security.some((requirement) => 'bearerAuth' in requirement)
  ) {
    return 'refresh';
  }
  if (
    security?.some((requirement) => 'cronSecret' in requirement) &&
    !security.some((requirement) => 'bearerAuth' in requirement)
  ) {
    return 'cron';
  }
  return 'bearer';
}

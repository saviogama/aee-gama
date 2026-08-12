import { Injectable } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import { parseCanonicalOpenApi } from '../../openapi/canonical-open-api';

export type ContractSecurityRequirement =
  'public' | 'refresh' | 'cron' | 'bearer';

type SecurityRequirementObject = Record<string, string[]>;

type ContractOperation = {
  security?: SecurityRequirementObject[];
};

type RouteSecurity = {
  method: string;
  pattern: RegExp;
  requirement: ContractSecurityRequirement;
};

@Injectable()
export class ContractSecurityService {
  private readonly routes: RouteSecurity[];

  constructor() {
    const contract = parseCanonicalOpenApi();
    this.routes = this.readRoutes(contract);
  }

  requirementFor(
    method: string,
    originalUrl: string,
  ): ContractSecurityRequirement {
    const pathname = new URL(originalUrl, 'http://local').pathname.replace(
      /^\/api(?=\/|$)/,
      '',
    );
    return (
      this.routes.find(
        (route) =>
          route.method === method.toLowerCase() && route.pattern.test(pathname),
      )?.requirement ?? 'bearer'
    );
  }

  private readRoutes(contract: OpenAPIObject): RouteSecurity[] {
    const routes: RouteSecurity[] = [];
    for (const [path, pathItem] of Object.entries(contract.paths)) {
      if (!pathItem) continue;
      for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
        const operation = (pathItem as Record<string, unknown>)[method] as
          ContractOperation | undefined;
        if (!operation) continue;
        routes.push({
          method,
          pattern: this.pathPattern(path),
          requirement: this.classify(operation.security ?? contract.security),
        });
      }
    }
    return routes;
  }

  private classify(
    security: SecurityRequirementObject[] | undefined,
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

  private pathPattern(path: string): RegExp {
    const escaped = path.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
    return new RegExp(`^${escaped.replace(/\{[^}]+\}/g, '[^/]+')}$`);
  }
}

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { OpenAPIObject } from '@nestjs/swagger';
import { parse } from 'yaml';

const contractCandidates = [
  resolve(process.cwd(), '..', 'docs', 'api', 'openapi.yaml'),
  resolve(process.cwd(), 'docs', 'api', 'openapi.yaml'),
];

export function readCanonicalOpenApi(): string {
  for (const path of contractCandidates) {
    try {
      return readFileSync(path, 'utf8');
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') throw error;
    }
  }

  throw new Error(
    'Canonical OpenAPI document not found. Run the backend from the repository root or backend directory.',
  );
}

export function parseCanonicalOpenApi(): OpenAPIObject {
  return parse(readCanonicalOpenApi()) as OpenAPIObject;
}

# ADR 0006: Use Node.js and NestJS for the Backend

Status: Accepted
Date: 2026-08-07

## Context

The initial backend bootstrap used Java 21 and Spring Boot 4. The product now
requires a Node.js backend using NestJS, while preserving the monorepo shape,
the contract-first API workflow, PostgreSQL, and the accepted business-module
boundaries.

The frontend already uses TypeScript and consumes one canonical OpenAPI
contract. A TypeScript backend reduces language/toolchain duplication without
changing the API or domain language.

## Decision

Use Node.js 24 or newer, TypeScript, NestJS 11, and npm for the backend.

- Use the default Express platform unless a future accepted ADR changes it.
- Use NestJS modules as composition and business-module boundaries.
- Use `@nestjs/config` with fail-fast environment validation.
- Use global `class-validator`/`class-transformer` request validation.
- Use PostgreSQL through TypeORM and `@nestjs/typeorm`.
- Use committed TypeORM migrations as the only application-owned schema-change
  mechanism. Keep `synchronize: false` in every environment.
- Use Jest and Supertest for automated tests, ESLint for static analysis, and
  Prettier for formatting.
- Use the backend-local `package.json` and `package-lock.json`; do not add a root
  Node workspace or orchestration layer.
- Keep `docs/api/openapi.yaml` canonical. Swagger UI must render that document,
  not an independently generated controller contract.

## Consequences

### Positive

- Frontend and backend share TypeScript tooling and runtime data-shape concepts.
- NestJS modules map naturally to the accepted business-module architecture.
- One npm lockfile makes the backend toolchain reproducible.
- OpenAPI remains independent of framework decorators and implementation order.

### Negative

- The previous Maven/Spring bootstrap and its generated artifacts are removed.
- TypeORM entities require discipline to remain inside infrastructure layers.
- NestJS Swagger decorators cannot become a second API source of truth.
- Runtime schema synchronization must remain disabled and migrations require
  explicit operational care.

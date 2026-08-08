# Spec 0001: Project Bootstrap

Status: Implemented

## References

- [`../stack.md`](../stack.md)
- [`../api/openapi.yaml`](../api/openapi.yaml)
- [`../adr/0001-frontend-domain-oriented-structure.md`](../adr/0001-frontend-domain-oriented-structure.md)
- [`../adr/0002-frontend-module-boundaries.md`](../adr/0002-frontend-module-boundaries.md)
- [`../adr/0003-separate-frontend-presentation-and-behavior.md`](../adr/0003-separate-frontend-presentation-and-behavior.md)
- [`../adr/0004-backend-modular-structure.md`](../adr/0004-backend-modular-structure.md)
- [`../adr/0005-openapi-contract-first.md`](../adr/0005-openapi-contract-first.md)
- [`../adr/0006-node-nestjs-backend.md`](../adr/0006-node-nestjs-backend.md)

## Goal

Provide a development-ready monorepo containing:

- an independent React frontend;
- an independent Node.js/NestJS backend;
- PostgreSQL through Docker Compose;
- environment-based configuration;
- reproducible build, test, lint, and formatting commands;
- one canonical OpenAPI contract shared by both applications.

## Repository Structure

```text
.
├── backend/
├── frontend/
├── docs/
├── .editorconfig
├── .env.example
├── .gitignore
├── compose.yaml
└── README.md
```

The applications have separate npm manifests and lockfiles. Do not add a root
package manager, workspace, or monorepo orchestration tool.

## Root Requirements

- `.env.example` contains only safe local examples for Compose and the backend.
- `compose.yaml` runs PostgreSQL with a named volume and health check.
- active environment files, dependencies, builds, coverage, and generated
  Storybook output are ignored.
- `README.md` documents prerequisites, setup, startup order, migrations, API
  documentation, and application-local quality commands.

## Frontend Requirements

The frontend remains the React/Vite application defined in
[`../stack.md`](../stack.md) and the accepted frontend ADRs.

The bootstrap must provide:

- npm lockfile and application-local commands;
- TypeScript, Vite, Vitest, ESLint, Prettier, Tailwind, shadcn/ui, and Storybook
  configuration;
- `@/*` mapped to `frontend/src/*` in all relevant tools;
- Zod-validated `VITE_API_URL` configuration;
- a shared Axios instance and TanStack Query provider;
- route composition outside presentation components;
- OpenAPI-derived transport types and a freshness check;
- MSW at the network boundary for local/test/Storybook scenarios;
- tests that do not require a live backend.

Frontend application code must not read `import.meta.env` outside its dedicated
environment module and must not branch on mock mode.

## Backend Requirements

### Toolchain

Create the backend under `backend/` using:

- Node.js 24 or newer;
- TypeScript;
- NestJS 11 with the Express platform;
- npm with a committed `package-lock.json`;
- `@nestjs/config`;
- `class-validator` and `class-transformer`;
- `@nestjs/swagger`;
- `@nestjs/typeorm`, TypeORM, and PostgreSQL;
- Jest, Supertest, ESLint, and Prettier.

### Structure

Use only the structure required by the bootstrap:

```text
backend/
├── src/
│   ├── config/
│   ├── database/
│   │   └── migrations/
│   ├── health/
│   ├── openapi/
│   ├── app.module.ts
│   └── main.ts
├── eslint.config.mjs
├── nest-cli.json
├── package.json
├── package-lock.json
├── prettier.config.mjs
├── tsconfig.build.json
└── tsconfig.json
```

Do not create business modules, entities, repositories, generic layers, or fake
migrations during bootstrap.

### Configuration

Validate configuration at startup. Support at least:

```text
DATABASE_URL
POSTGRES_DB
POSTGRES_USER
POSTGRES_PASSWORD
POSTGRES_HOST
POSTGRES_PORT
DB_SSL
PORT
CORS_ORIGIN
```

- An explicit `DATABASE_URL` must use `postgres://` or `postgresql://` and
  takes precedence for CI and deployments.
- When `DATABASE_URL` is absent locally, derive it from the root
  `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_HOST`, and
  `POSTGRES_PORT` values shared with Docker Compose.
- `POSTGRES_HOST` defaults to `127.0.0.1`; `POSTGRES_PORT` defaults to `5432`
  and must be a valid TCP port.
- `DB_SSL` must be boolean-like and defaults to `false` locally.
- `PORT` defaults to `8080` and must be a valid TCP port.
- `CORS_ORIGIN` is a single validated origin and credentials are allowed for
  the future refresh-cookie flow.
- Exported process variables take precedence over the root `.env`; runtime,
  migration, seed, and materializer commands use the same loading order. The
  backend does not load a second file from `backend/`.
- Secrets and production credentials must not be committed.

### Persistence

- Configure PostgreSQL through TypeORM.
- Keep `synchronize: false` and `migrationsRun: false` in runtime configuration.
- Use committed TypeORM migrations for every application-owned schema change.
- Provide application-local commands to generate, run, and revert migrations.
- No bootstrap command or test may invent application tables.

### HTTP Bootstrap

Provide:

```http
GET /api/health
```

Expected response:

```json
{
  "status": "ok"
}
```

The endpoint is public. Unconfigured routes remain unavailable.

### OpenAPI And Swagger

- `docs/api/openapi.yaml` remains the sole contract source.
- Expose the canonical document at `GET /api/openapi.yaml`.
- Expose Swagger UI at `/swagger` using that parsed document.
- Do not generate or merge a second contract from controller decorators.

### Testing And Quality

Provide backend-local commands for:

- development and production startup;
- production build;
- unit/HTTP tests and coverage;
- linting;
- formatting check/write;
- TypeORM migration generation/run/revert.

Include focused tests proving that:

- invalid required environment configuration fails clearly;
- `GET /api/health` returns the exact public payload;
- the canonical OpenAPI document and Swagger UI are served;
- an unconfigured route returns `404`;
- the default suite does not require PostgreSQL.

## Acceptance Criteria

- The repository contains independent frontend and backend npm applications and
  no root orchestrator.
- `npm ci`, build, tests, lint, and formatting checks succeed in each
  application using the committed lockfiles.
- PostgreSQL is configurable through the documented local Compose service.
- Backend configuration fails fast for an invalid database URL.
- TypeORM schema synchronization is disabled and migrations are the only schema
  evolution path.
- `GET /api/health` returns `{ "status": "ok" }` without authentication.
- Swagger UI renders the checked-in OpenAPI contract.
- Frontend generated API types remain synchronized with that contract.
- No Java, Spring Boot, Maven, JPA, Hibernate, or Flyway bootstrap remains.
- Setup and verification commands are documented from a clean checkout.

## Non-Goals

- business feature implementation;
- application database tables or seed data;
- administrator authentication implementation;
- root workspaces or orchestration;
- CI/CD, deployment, observability, or application containers;
- a framework-generated replacement for the canonical OpenAPI contract.

## Resolved Decisions

- Backend package name: `aee-gama-backend`.
- Package manager: npm.
- HTTP adapter: Express.
- API prefix: `/api`.
- Default port: `8080`.
- Persistence: TypeORM with PostgreSQL and committed migrations.
- Canonical docs: `/api/openapi.yaml` and `/swagger`.

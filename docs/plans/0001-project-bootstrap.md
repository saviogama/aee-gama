# Project Bootstrap Implementation Plan

Status: Implemented
Approval basis: explicit repository migration request on 2026-08-07
Completion date: 2026-08-07

## References

- Specification: `docs/specs/0001-project-bootstrap.md`
- Stack: `docs/stack.md`
- ADRs: `docs/adr/0001-frontend-domain-oriented-structure.md`,
  `docs/adr/0002-frontend-module-boundaries.md`,
  `docs/adr/0003-separate-frontend-presentation-and-behavior.md`,
  `docs/adr/0004-backend-modular-structure.md`,
  `docs/adr/0005-openapi-contract-first.md`,
  `docs/adr/0006-node-nestjs-backend.md`
- Contract: `docs/api/openapi.yaml`, `docs/api/conventions.md`
- Relevant code: root environment/Compose files, `frontend/`, and the replaced
  Spring Boot bootstrap under `backend/`

## Goal

Replace the Java/Spring Boot backend bootstrap with a minimal, reproducible
Node.js/NestJS backend while preserving the existing React frontend,
PostgreSQL, public health contract, and canonical OpenAPI workflow.

## Non-Goals

- Implementing authentication or any business API operation.
- Creating application tables, entities, seed data, or fake migrations.
- Changing frontend behavior or API operation schemas.
- Adding a root npm workspace, application container, CI/CD, or deployment.

## Current State

- The repository started this revision with a Java 21/Spring Boot 4 Maven
  bootstrap containing only health, a security allowlist, datasource settings,
  and Swagger exposure.
- The frontend already implements all planned workflows against the canonical
  OpenAPI document and MSW.
- PostgreSQL Compose configuration is framework-independent and remains valid.
- ADR 0004's business-module boundary is portable to NestJS but contained
  Spring-specific package and component language.

## Assumptions

- Node.js 24 is shared by the two independently managed npm applications.
- NestJS uses Express, TypeORM, Jest, and Supertest as recorded in ADR 0006.
- Bootstrap tests compose only technical modules, so PostgreSQL is not required
  by the default test command.
- Swagger UI parses the checked-in OpenAPI file at runtime; controller
  decorators do not generate another contract.
- CORS accepts one configured frontend origin with credentials enabled because
  the accepted authentication contract uses an HttpOnly refresh cookie.

## Open Decisions

None.

## Proposed Changes

### Architecture and documentation

- Replace Spring-specific stack and ADR language with NestJS module boundaries.
- Record the backend runtime/framework decision in ADR 0006.
- Update bootstrap spec, plan, README, environment examples, prompts, indexes,
  and API convention status.

### Backend toolchain

- Remove Maven wrapper, `pom.xml`, Java source/tests, Spring configuration, and
  the Flyway placeholder.
- Add backend-local npm manifest/lockfile, Nest CLI, TypeScript, Jest, ESLint,
  and Prettier configuration.

### Runtime bootstrap

- Add validated environment configuration for database URL, SSL, port, and
  CORS origin.
- Add TypeORM configuration with schema synchronization and automatic migration
  execution disabled.
- Add health and canonical-OpenAPI technical modules plus Swagger setup.

### Tests and supply chain

- Add focused environment, controller, and HTTP tests that avoid database
  initialization.
- Build, lint, format, test, and audit the installed dependency graph.
- Override only the vulnerable transitive `js-yaml` release required by
  `@nestjs/swagger`, pinning the patched compatible release.

## Contract Changes

- HTTP operation shapes: None.
- Documentation endpoints: canonical OpenAPI moves from the Spring static path
  `/openapi.yaml` to `/api/openapi.yaml`; Swagger UI moves from
  `/swagger-ui.html` to `/swagger`.
- Environment: replace `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` with
  `DATABASE_URL`; add `DB_SSL`, `PORT`, and `CORS_ORIGIN`.
- Persistence tooling: replace Flyway/Hibernate schema controls with TypeORM
  migrations and `synchronize: false`.
- Package/toolchain: replace Maven/Java with backend-local npm/TypeScript.

## Implementation Steps

1. Amend the accepted backend architecture and stack documentation and add ADR 0006. Expected outcome: no accepted architectural text requires Spring.
2. Replace the root/backend environment examples and ignore/editor rules.
   Expected outcome: safe NestJS/PostgreSQL setup without stale build paths.
3. Remove all tracked Maven/Spring files and generated Java artifacts. Expected
   outcome: no Java backend source or wrapper remains.
4. Create the NestJS/npm/TypeScript quality configuration and lockfile. Expected
   outcome: clean reproducible install and application-local commands.
5. Implement fail-fast environment and TypeORM configuration with migrations as
   the only schema path. Expected outcome: invalid configuration fails and
   runtime synchronization remains disabled.
6. Implement `/api/health`, `/api/openapi.yaml`, and `/swagger` using focused
   technical modules. Expected outcome: existing health contract and canonical
   API documentation remain available.
7. Add offline tests for environment validation, health, docs, Swagger, and the
   unconfigured-route boundary.
8. Update the README and bootstrap documents, run the complete verification
   matrix, and record results.

## Verification

| Acceptance criterion                                   | Verification                                                             |
| ------------------------------------------------------ | ------------------------------------------------------------------------ |
| Backend is NestJS/TypeScript with a committed lockfile | Inspect `backend/package.json` and `backend/package-lock.json`; `npm ci` |
| No Java/Spring/Maven bootstrap remains                 | Targeted repository search and tracked-tree inspection                   |
| Environment is validated                               | `backend/src/config/environment.spec.ts`; `npm test`                     |
| TypeORM cannot mutate schema automatically             | Inspect `database.options.ts`; build and lint                            |
| Health response is exact and public                    | Supertest `GET /api/health`                                              |
| Canonical OpenAPI and Swagger are available            | Supertest `GET /api/openapi.yaml` and `/swagger/`                        |
| Unconfigured routes are unavailable                    | Supertest `GET /api/not-configured` expects `404`                        |
| Tests do not require PostgreSQL                        | Run `npm test` with no database service                                  |
| Backend builds and quality checks pass                 | `npm run build`, `npm run lint`, `npm run format:check`                  |
| Installed dependencies have no known vulnerabilities   | `npm audit`                                                              |
| Frontend contract remains current                      | `npm run check:api` from `frontend/`                                     |
| Compose remains valid                                  | `docker compose --env-file .env.example config`                          |

## Risks

- **Canonical contract path depends on repository layout.** Mitigation: resolve
  the contract from both repository-root and backend working directories and
  cover the backend-local command path in HTTP tests.
- **TypeORM could alter schema during startup.** Mitigation: set both
  `synchronize` and `migrationsRun` to false and allow changes only through
  explicit migration commands.
- **Swagger dependencies can introduce parser vulnerabilities.** Mitigation:
  audit the lockfile and pin the patched transitive parser while retaining the
  compatible NestJS Swagger version.
- **Cookie authentication will fail cross-origin without precise CORS.**
  Mitigation: validate one configured origin and enable credentials; avoid a
  wildcard origin.
- **Old generated Java output can look like live code.** Mitigation: remove the
  obsolete `backend/target` tree during migration.

## Expected Files

| Path                                                                           | Action | Reason                                                |
| ------------------------------------------------------------------------------ | ------ | ----------------------------------------------------- |
| `backend/pom.xml`, `backend/mvnw*`, `backend/.mvn/**`                          | Delete | Remove Maven bootstrap                                |
| `backend/src/main/**`, `backend/src/test/**`                                   | Delete | Remove Spring code/config/tests                       |
| `backend/package.json`, `backend/package-lock.json`                            | Create | npm toolchain and reproducible graph                  |
| `backend/{nest-cli.json,tsconfig*.json,eslint.config.mjs,prettier.config.mjs}` | Create | Build/test/quality configuration                      |
| `backend/.env.example`                                                         | Create | Backend-local safe configuration                      |
| `backend/src/{main.ts,app.module.ts}`                                          | Create | NestJS bootstrap/composition root                     |
| `backend/src/config/**`                                                        | Create | Fail-fast environment validation                      |
| `backend/src/database/**`                                                      | Create | TypeORM options, CLI data source, migrations location |
| `backend/src/health/**`                                                        | Create | Public health module and tests                        |
| `backend/src/openapi/**`                                                       | Create | Canonical document and Swagger exposure               |
| `.env.example`, `.gitignore`, `.editorconfig`, `README.md`                     | Modify | Replace Java-era setup and paths                      |
| `docs/stack.md`, `docs/adr/**`, `docs/specs/0001-project-bootstrap.md`         | Modify | Synchronize architecture/specification                |

## Completion Report

### Changes

- Replaced the Spring Boot/Maven bootstrap with NestJS 11, TypeScript, npm,
  TypeORM, Jest, Supertest, ESLint, and Prettier.
- Added validated environment/CORS/database setup, public health, canonical
  OpenAPI serving, Swagger UI, migrations commands, and database-free tests.
- Unified runtime and TypeORM CLI environment loading with exported-variable,
  backend-local, and repository-root precedence.
- Updated all Java/Spring-specific project documentation and recorded ADR 0006.
- Removed obsolete Java source, Maven wrapper/configuration, and generated
  `backend/target` output.
- Pinned patched `js-yaml` 5.2.3 beneath `@nestjs/swagger` after the dependency
  audit identified vulnerable 4.x/5.2.1 releases.

### Verification

- `backend`: `npm ci`, `npm run build`, `npm test` (4 suites, 8 tests),
  `npm run lint`, `npm run format:check`, and `npm audit` (zero known
  vulnerabilities) passed.
- `backend`: the TypeORM CLI loaded the shared environment configuration,
  authenticated against the configured PostgreSQL instance, and completed
  `npm run migration:run` with no pending migrations.
- `frontend`: `npm run check:api` and `npm run build` passed. The complete test
  run passed 75 of 78 tests; three pre-existing payment tests use live
  `businessToday()` while their mock server is fixed at 2026-08-03 and fail when
  executed on 2026-08-07.
- documentation: targeted stale-stack search, all relative Markdown link checks,
  and Prettier checks passed.
- Compose: `docker compose --env-file .env.example config` passed and resolved
  the PostgreSQL 18 service, named volume, and health check.

### Plan Deviations

- The current `@nestjs/swagger` release depended on a vulnerable exact YAML
  parser release. The lockfile uses an npm override to the patched compatible
  version instead of downgrading to another vulnerable Swagger dependency set.

### Unresolved Issues

- The existing frontend payment tests need an injected/fixed business clock to
  stop depending on the wall date; no frontend behavior was changed in this
  backend/documentation migration.

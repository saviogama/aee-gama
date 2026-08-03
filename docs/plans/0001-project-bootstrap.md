# Project Bootstrap Implementation Plan

Status: Implemented
Approval date: 2026-08-03
Revision date: 2026-08-03 (React Router 8.3.0 and React 19.2.7 security migration approved by the user)
Completion date: 2026-08-03
Corrective update date: 2026-08-03

## References

- Specification: `docs/specs/0001-project-bootstrap.md`
- Stack constraints: `docs/stack.md`
- Accepted ADRs:
  - `docs/adr/0001-frontend-domain-oriented-structure.md`
  - `docs/adr/0002-frontend-module-boundaries.md`
  - `docs/adr/0003-separate-frontend-presentation-and-behavior.md`
  - `docs/adr/0004-backend-modular-structure.md`
  - `docs/adr/0005-openapi-contract-first.md`
- API contract and conventions:
  - `docs/api/openapi.yaml`
  - `docs/api/conventions.md`
- Relevant existing code and configuration:
  - `.gitignore`
  - `README.md`
  - `backend/` (currently empty)
  - `frontend/` (currently empty)

## Goal

Produce a minimal development-ready repository with independent React and Spring Boot applications, a healthy PostgreSQL development service, validated environment configuration, a public health endpoint, and documented commands whose build, test, lint, formatting, and Storybook checks pass.

## Non-Goals

- Business domains, use cases, persistence models, repositories, or business database migrations.
- Authentication users, tokens, login flows, or permissive security/CORS rules.
- Frontend stores, forms, feature schemas, reusable design-system components, or domain directories without a concrete use.
- Axios interceptors, retry/error policies, generated API clients, business-operation mocks, or API error conventions. Contract-derived transport types and the bootstrap health mock required by ADR 0005 remain in scope.
- Root package management, monorepo orchestration, CI/CD, deployment, application containers, or observability.

## Current State

- `backend/` and `frontend/` exist but contain no application files.
- The root contains only documentation, a minimal README, and a `.gitignore`; the required root environment template, Compose file, and editor configuration do not exist.
- The accepted frontend ADRs require `app -> domains -> shared` dependency direction, routes outside presentation components, services for HTTP access, and no empty business domains. Bootstrap needs only `app` and `shared` code.
- Accepted ADR 0004 permits the root `health` technical module and requires application-wide security/configuration under `config`; it prohibits empty business modules and generic backend technical layers.
- `docs/api/openapi.yaml` declares `/api` as its server base and bearer authentication by default, but contains no health operation. The required `GET /api/health` therefore has no current OpenAPI operation.
- Accepted ADR 0005 makes `docs/api/openapi.yaml` the contract source of truth, requires generated frontend transport types and network-boundary mocks, and requires the backend to expose Swagger UI. The specification still excludes generated API clients, so bootstrap will generate types only and will not generate client functions.

## Assumptions

- Node.js and npm prerequisites will be documented without adding a root Node manifest.
- npm is the frontend package manager and `frontend/package-lock.json` is the only package-manager lockfile.
- Maven coordinates are `com.aeegama:aee-gama`; Java sources and tests use package `com.aeegama`; `spring.application.name` is `aee-gama`.
- `compose.yaml` uses the major-pinned image `postgres:18`.
- `frontend/.env.example` will contain `VITE_API_URL=http://localhost:8080/api`; developers copy it to an ignored local environment file before running build/dev/Storybook commands.
- Frontend mock activation uses a Zod-validated optional `VITE_ENABLE_MSW` flag that defaults to `false`; tests and Storybook enable MSW explicitly, while components, hooks, and services remain unaware of mock mode.
- Root environment names will separate PostgreSQL image inputs (`POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`) from backend inputs (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`) even when their example values correspond.
- Example credentials are explicitly development-only and non-sensitive; no active `.env` file is committed.
- Backend HTTP tests will use a focused Spring MVC/security test slice so the default suite does not initialize PostgreSQL, Hibernate, or Flyway.
- An empty Flyway migration location is valid at bootstrap because no application-owned tables are required.
- The placeholder route contains Brazilian Portuguese user-facing text, following the accepted rules section of the API conventions.
- The OpenAPI build integration copies the canonical `docs/api/openapi.yaml` into the backend artifact for Swagger UI; no second hand-maintained or controller-generated contract is introduced.
- Swagger UI and its canonical contract resource are explicitly public because ADR 0005 requires interactive documentation and bootstrap defines no user/login mechanism; all other non-health application requests remain denied.

## Open Decisions

None.

## Proposed Changes

### Root development environment

- **Change:** Add `.editorconfig`, `.env.example`, and `compose.yaml`; extend `.gitignore` for frontend/backend local environment variants and generated Storybook output as needed.
- **Reason:** Establish consistent formatting, safe environment setup, ignored secrets, and a persistent healthy PostgreSQL development service.
- **Relevant files:** `.editorconfig`, `.env.example`, `.gitignore`, `compose.yaml`.
- **Constraints:** use `postgres:18`; credentials/database name come from environment variables, data uses a named volume, and Compose contains no application services.

### Frontend application

- **Change:** Scaffold a React 19.2.7 TypeScript Vite application with npm and stable React Router 8.3.0, install only the specified runtime/tooling and ADR-required contract dependencies, and commit `package-lock.json`.
- **Reason:** Provide an independently managed frontend with all required bootstrap capabilities.
- **Relevant files:** `frontend/package.json`, `frontend/package-lock.json`, TypeScript/Vite/Vitest/ESLint/Prettier/Tailwind/PostCSS/shadcn/Storybook configuration, `frontend/index.html`, and `frontend/public/` only if a required non-demo asset exists.
- **Constraints:** no generated Vite/Storybook examples; `@/*` resolves identically in TypeScript, Vite/Vitest, Storybook, and shadcn aliases; ESLint does not duplicate Prettier formatting rules.

- **Change:** Add environment parsing, a shared Axios client, application providers, route definitions, and a minimal placeholder view.
- **Reason:** Prove the application composition and integration seams without creating feature code.
- **Relevant files:** `frontend/src/env.ts`, `frontend/src/shared/services/http.ts`, `frontend/src/app/providers/*`, `frontend/src/app/routes/*`, `frontend/src/app/App.tsx`, `frontend/src/main.tsx`, `frontend/src/styles/*`, `frontend/src/vite-env.d.ts`.
- **Constraints:** only `env.ts` reads `import.meta.env`; the Axios client consumes parsed `VITE_API_URL`; components do not import Axios; `main.tsx` only mounts the composed application; routes remain outside presentation components; no empty `domains/` tree or Zustand store is created.

- **Change:** Configure focused unit/component tests and a minimal Storybook setup with global Tailwind styles and provider decorators.
- **Reason:** Verify route rendering, provider mounting, invalid environment rejection, and a storyless production Storybook build.
- **Relevant files:** `frontend/src/**/*.test.ts(x)`, `frontend/src/test/setup.ts`, `frontend/.storybook/main.ts`, `frontend/.storybook/preview.tsx`.
- **Constraints:** tests are deterministic and offline; environment parsing is exposed as a pure parser for invalid-input tests; no generated demonstration stories/assets remain; one minimal bootstrap smoke story is allowed because Storybook 9 rejects an empty stories list and the specification requires a successful production build without feature stories.

- **Change:** Generate TypeScript transport types from the canonical OpenAPI file and configure MSW at the HTTP boundary with a typed `getHealth` handler for development, tests, and Storybook.
- **Reason:** Satisfy ADR 0005 without generating an API client or introducing mock-specific branches in application code.
- **Relevant files:** `frontend/package.json`, `frontend/src/shared/api/generated/schema.ts`, `frontend/src/shared/api/mocks/*`, `frontend/src/test/setup.ts`, `frontend/.storybook/preview.tsx`.
- **Constraints:** generation reads `docs/api/openapi.yaml`; generated output is never hand-edited; provide separate `generate:api` and non-mutating `check:api` scripts, with the latter failing when output differs from the contract; only the bootstrap health operation receives a handler because business-feature mocks are outside this specification; MSW is activated by environment setup, never conditionals in components/hooks/services.

### Backend application

- **Change:** Create a Java 21 Spring Boot 4.x Maven project with the Maven Wrapper and the specified MVC, validation, JPA/Hibernate, Security, PostgreSQL, Flyway, and test dependencies.
- **Reason:** Provide an independently managed backend that compiles and can start against the development database.
- **Relevant files:** `backend/pom.xml`, `backend/.mvn/wrapper/*`, `backend/mvnw`, `backend/mvnw.cmd`, `backend/src/main/java/com/aeegama/Application.java`.
- **Constraints:** use `com.aeegama:aee-gama` and application name `aee-gama`; include the compatible Swagger UI integration required by ADR 0005; do not add business modules or generic controller/service/repository/entity packages.

- **Change:** Add environment-only datasource configuration, enable Flyway, and set Hibernate DDL behavior to validation/no schema mutation.
- **Reason:** Keep credentials external and make Flyway the sole schema-evolution mechanism.
- **Relevant files:** `backend/src/main/resources/application.yml`, `backend/src/main/resources/db/migration/` (kept available without a fabricated business migration).
- **Constraints:** no committed credentials or production-like defaults; documented commands use the Maven Wrapper.

- **Change:** Implement the health technical module and explicit deny-by-default security configuration.
- **Reason:** Supply the required public readiness signal while preventing accidental endpoint exposure.
- **Relevant files:** `backend/src/main/java/com/aeegama/health/*`, `backend/src/main/java/com/aeegama/config/SecurityConfig.java`.
- **Constraints:** `/api/health`, Swagger UI, and the served canonical OpenAPI resource are explicitly anonymously permitted; all other requests are denied; no users, token handling, login, global permit-all, or global CORS policy.

- **Change:** Add focused MVC/security tests for the health response, anonymous access, and denial of an unmapped/unconfigured path.
- **Reason:** Prove the required health behavior and deny-by-default security policy without requiring PostgreSQL.
- **Relevant files:** `backend/src/test/java/com/aeegama/health/*`, `backend/src/test/java/com/aeegama/config/*`.
- **Constraints:** expected payload is exactly `{ "status": "ok" }`; the default Maven test suite runs with no external services.

### API contract and interactive documentation

- **Change:** Add `getHealth` and its response schema to the OpenAPI document before implementing it; package that canonical document as a Maven resource and point Swagger UI at it.
- **Reason:** Keep the required endpoint, public security exception, and contract source of truth aligned.
- **Relevant files:** `docs/api/openapi.yaml`, `backend/pom.xml`, `backend/src/main/resources/application.yml`.
- **Constraints:** add a `Health` tag and path `/health` because the server URL already supplies `/api`; assign stable `operationId: getHealth`; use `security: []`; define a reusable `HealthResponse` schema whose required string `status` is restricted to `ok`; reference it from the exact `200` `application/json` response; expose that file through Swagger UI without creating an independently generated contract; do not approve or implement unrelated proposed conventions.

### Developer documentation

- **Change:** Replace the placeholder root README with prerequisites, environment-copy/setup instructions, startup order, and every frontend/backend/Compose build, test, lint, format, and Storybook command.
- **Reason:** Make the complete local environment reproducible from a clean checkout.
- **Relevant files:** `README.md`, root/frontend environment examples.
- **Constraints:** all Maven examples use `mvnw`/`mvnw.cmd`; commands remain application-local; no secret values are documented.

## Contract Changes

- **HTTP API:** add the `Health` tag, reusable `HealthResponse` schema, and operation `getHealth` at `/health`, yielding `GET /api/health`, with no authentication and a `200` JSON object requiring `status` whose only value is `"ok"`.
- **Environment:** root adds `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD`; frontend adds required `VITE_API_URL` and optional validated `VITE_ENABLE_MSW` defaulting to `false`.
- **Persistence:** named Docker volume for PostgreSQL data; no application tables or Flyway migration scripts.
- **Configuration:** backend datasource/Flyway/Hibernate/security/Swagger settings, frontend validated build-time configuration, npm OpenAPI type-generation/freshness scripts, and MSW environment setup.
- **Events and external integrations:** None.

## Implementation Steps

1. Update `docs/api/openapi.yaml` first with the `Health` tag, reusable `HealthResponse`, `/health`, stable `operationId: getHealth`, `security: []`, and the exact `200` response; validate the document and confirm the `/api` server base resolves the runtime path to `/api/health`. Required verification: OpenAPI validation and targeted contract inspection.
2. Add root editor, ignore, environment-template, and `postgres:18` Compose configuration. Validate the resolved Compose model and document the named volume/health check. Dependencies: agreed environment variable names. Required verification/documentation: Compose config, service health, README setup inputs.
3. Scaffold the npm frontend manifest and `package-lock.json`, then configure TypeScript, Vite/Vitest, aliasing, Tailwind, shadcn, ESLint, and Prettier. Remove all starter/demo artifacts. Required verification: `npm ci`, lint, formatting check, and production build.
4. Add `generate:api` and non-mutating `check:api` scripts, generate transport types (not a client), and configure MSW with a typed `getHealth` handler at the HTTP boundary for tests, opt-in development, and Storybook. Generate the required browser worker asset. Dependencies: Steps 1 and 3. Required tests/documentation: handler contract test, generated-file freshness check, and documented generation/check commands.
5. Implement frontend environment parsing, HTTP service, shared Query client, providers, router, placeholder route, global styles, and bootstrap entry point. Add offline tests for parsing, provider mounting, and route rendering. Dependencies: Step 3 configuration; mocks remain environment infrastructure and application code has no mock branches.
6. Configure Storybook aliases, global Tailwind import, provider decorators, and MSW loader without demo stories. Verify a production Storybook build with the documented local environment. Dependencies: Steps 3-5.
7. Scaffold the `com.aeegama:aee-gama` backend Maven project and Wrapper with package `com.aeegama` and Spring application name `aee-gama`; add only the specified stack and ADR-required Swagger UI dependency. Verify Java 21 compilation through the Wrapper.
8. Configure datasource environment placeholders, Flyway, and non-mutating Hibernate DDL behavior; add the empty migration location without inventing schema. Configure the build to package the canonical `docs/api/openapi.yaml` and Swagger UI to display it. Dependencies: Steps 1, 2, and 7. Required verification: backend start against Compose and Swagger contract-resource test/check.
9. Implement the root health technical module and explicit Spring Security chain. Permit unauthenticated health, Swagger UI, and canonical contract-resource paths while denying all other requests. Add isolated MVC/security tests for the exact health response, public health access, Swagger access, and deny-by-default behavior. Dependencies: Steps 7-8; unit tests have no database dependency.
10. Complete the README with clean-checkout setup, environment file copying, startup order, API type generation/freshness, Swagger location, and all required frontend/backend/Compose commands. Execute the full verification matrix and remove generated demo or transient files. Dependencies: all preceding steps.

## Verification

All frontend commands use the approved npm package manager.

| Acceptance criterion | Verification |
| --- | --- |
| Independent frontend/backend structure; no root orchestrator; no starter boilerplate or committed secrets | Inspect tracked tree and manifests; `git status --short`; targeted search for `.env`, Vite logos/counters, Storybook demo stories, and root package manifests |
| README contains prerequisites, setup, startup order, and every required command | Review `README.md` against the specification command checklist; follow it from a clean local environment |
| Frontend dependencies and lockfile match the required stack | `cd frontend && npm ci`; inspect `package.json` and committed `package-lock.json` |
| Frontend dev server starts and initial route renders | Start `npm run dev` with documented environment, request/open the local URL, and run the route component test |
| Frontend production build succeeds | `cd frontend && npm run build` |
| Zod rejects invalid `VITE_API_URL`; no other code reads `import.meta.env` | Focused parser test plus `rg -n "import\.meta\.env" frontend/src` |
| Shared Axios client uses validated URL; components do not use Axios | Focused module test or configuration assertion plus `rg -n "axios" frontend/src` review |
| Router, Query client, and application providers are mountable | Focused Vitest/Testing Library route and provider tests |
| Tailwind and shadcn aliases/configuration are consistent | Production build plus inspection of `components.json`, TypeScript, Vite/Vitest, and Storybook aliases |
| Frontend tests, lint, and formatting pass | `cd frontend && npm test -- --run`; `npm run lint`; `npm run format:check` |
| Storybook builds with no feature stories | `cd frontend && npm run build-storybook` |
| OpenAPI-derived types are current and no API client is generated | `cd frontend && npm run check:api`; inspect `generate:api` and generated output for type-only generation |
| MSW implements `getHealth` at the HTTP boundary without application mock branches | Focused handler test against the generated operation type; inspect component/hook/service imports and Storybook/test setup |
| Backend compiles as `com.aeegama:aee-gama` with Java 21 and required stack via Maven Wrapper | `cd backend && ./mvnw verify` (PowerShell: `.\mvnw.cmd verify`); inspect Maven coordinates, package paths, application name, effective dependencies, and toolchain output |
| Backend starts with Compose PostgreSQL; Flyway enabled; Hibernate cannot create/update schema | Start Compose, run backend through Wrapper with root environment values, inspect startup logs, and confirm configured Hibernate DDL mode is non-mutating |
| `GET /api/health` returns public HTTP 200 and exact body | MVC/security tests plus a local unauthenticated HTTP request while backend runs |
| Unconfigured endpoints are denied | Focused MVC/security test requests an unconfigured path and asserts the configured denial status |
| Swagger UI exposes the canonical OpenAPI contract while unrelated paths remain denied | Start backend; request the permitted Swagger UI and packaged contract resource; verify it matches `docs/api/openapi.yaml`; request an unrelated path and assert denial |
| Backend tests require no PostgreSQL by default | Stop Compose and run `cd backend && .\mvnw.cmd test` |
| Compose starts pinned PostgreSQL with named persistence and a passing health check | `docker compose --env-file .env config`; `docker compose --env-file .env up -d`; `docker compose ps`; inspect health status |
| OpenAPI represents the implemented health endpoint | Validate `docs/api/openapi.yaml`; inspect `/health`, `operationId: getHealth`, `security: []`, and exact `200` schema; run the backend health contract test |
| Complete environment is reproducible | Follow the final README from environment-file creation through PostgreSQL, backend, frontend, health request, and shutdown |

## Risks

- **Toolchain version incompatibility:** Spring Boot 4.x requires Java 21+, and React/Vite/Storybook/Tailwind integrations must be selected as a mutually compatible set. Mitigation: resolve versions together in manifests/lockfile and run every production build.
- **Required frontend environment breaks tests or Storybook:** eager environment parsing can fail non-Vite contexts. Mitigation: keep parsing in one module, inject valid test/build values explicitly, and exercise invalid parsing through the pure schema/parser.
- **Spring auto-configuration reaches PostgreSQL during unit tests:** JPA/Flyway dependencies can make broad context tests external-service dependent. Mitigation: use an MVC slice with explicit security/controller imports and reserve full application startup for the Compose verification.
- **Security test ambiguity for unmapped paths:** framework error dispatch can obscure whether denial came from security. Mitigation: assert the configured denial status at a deliberately unpermitted request path and keep the security chain explicit.
- **Empty migration directory is not retained by Git:** directories alone are not tracked. Mitigation: configure the standard location and create it during implementation only if a non-runtime placeholder consistent with repository policy is acceptable; do not fabricate a migration.
- **Canonical contract can diverge from generated types, mocks, or Swagger:** multiple consumers increase synchronization risk. Mitigation: generate types from the checked-in contract, add a freshness check, type the health handler from generated output, and package the same source file for Swagger UI.
- **Swagger exposure broadens the anonymous surface:** interactive docs require public static paths because bootstrap has no authentication. Mitigation: permit only the exact Swagger UI and canonical contract paths, test those exceptions, and retain `denyAll` for every other request.
- **PostgreSQL major changes invalidate an existing named volume:** changing the image major after data exists may prevent startup. Mitigation: choose the intended major before first use and document that the volume is development data.

## Expected Files

| Path | Action | Reason |
| --- | --- | --- |
| `.editorconfig` | Create | Cross-stack editor defaults |
| `.env.example` | Create | Safe Compose/backend environment template |
| `.gitignore` | Modify | Ignore active environment and generated outputs |
| `compose.yaml` | Create | Healthy persistent PostgreSQL development service |
| `README.md` | Modify | Complete local setup and command reference |
| `docs/api/openapi.yaml` | Modify | Add the public health contract |
| `frontend/.env.example` | Create | Document validated frontend configuration |
| `frontend/public/mockServiceWorker.js` | Create (generated) | MSW browser interception required for development and Storybook |
| `frontend/package.json` | Create | Frontend dependencies and scripts |
| `frontend/package-lock.json` | Create | Reproducible npm dependency graph |
| `frontend/{tsconfig*,vite.config.*,eslint.config.*,prettier.config.*,components.json,index.html}` | Create | TypeScript/build/test/quality/shadcn configuration |
| `frontend/.storybook/{main,preview}.*` | Create | Storybook build, aliases, styles, and decorators |
| `frontend/src/app/App.stories.tsx` | Create | Non-feature bootstrap smoke story required for Storybook 9 build |
| `frontend/src/{env.ts,env-parser.ts,main.tsx,vite-env.d.ts}` | Create | Validated environment and application bootstrap |
| `frontend/src/app/**` | Create | App component, route definitions, and providers |
| `frontend/src/shared/services/http.ts` | Create | Shared configured Axios client |
| `frontend/src/shared/api/generated/schema.ts` | Create (generated) | OpenAPI-derived transport types without a generated client |
| `frontend/src/shared/api/mocks/**` | Create | Typed MSW health handler and worker/server setup |
| `frontend/src/styles/**` | Create | Tailwind/global styling entry point |
| `frontend/src/test/**`, `frontend/src/**/*.test.ts(x)` | Create | Testing Library setup and focused tests |
| `backend/pom.xml` | Create | Backend coordinates, dependencies, build configuration |
| `backend/.mvn/wrapper/**`, `backend/mvnw`, `backend/mvnw.cmd` | Create | Repository-owned Maven execution |
| `backend/src/main/java/com/aeegama/Application.java` | Create | `aee-gama` Spring Boot application root |
| `backend/src/main/java/com/aeegama/config/SecurityConfig.java` | Create | Explicit health/docs exceptions and deny-by-default policy |
| `backend/src/main/java/com/aeegama/health/**` | Create | Health endpoint and response model |
| `backend/src/main/resources/application.yml` | Create | Application name, datasource, Flyway, Hibernate, and Swagger configuration |
| `backend/target/classes/static/openapi.yaml` | Generate during build, do not commit | Packaged copy of the canonical contract for Swagger UI |
| `backend/src/main/resources/db/migration/` | Create if retainable without fake migration | Standard Flyway location |
| `backend/src/test/java/com/aeegama/{health,config}/**` | Create | Offline MVC, contract-resource, Swagger, and security verification |

## Completion Report

### Plan Deviations

- React Router was migrated to the fixed stable 8.3.0 release and React/ReactDOM to 19.2.7 after the user approved the security-driven major-version change; route design and public behavior are unchanged.
- Vite and Vitest scripts use `--configLoader runner` because the default Windows esbuild config loader was denied by the execution environment; this does not change application behavior or scope.
- Spring Boot 4 required the dedicated `spring-boot-starter-webmvc-test` test dependency and Boot 4 MVC test imports; this keeps the approved offline test strategy intact.
- The Vite development server is pinned to `127.0.0.1:4173` because Windows reserves the range containing Vite's default port 5173 on the development machine.

### Verification

- `frontend`: `npm ci` — passed; `npm run generate:api` — passed; `npm run check:api` — passed; `npm test -- --run` — passed (6 tests); `npm run build` — passed; `npm run lint` — passed; `npm run format:check` — passed; `npm run build-storybook` — passed; `npm ci --dry-run --ignore-scripts` — passed.
- `frontend`: `npm ls react react-dom react-router --depth=1` — passed with React/ReactDOM 19.2.7 and React Router 8.3.0.
- `frontend`: `npm audit --audit-level=high` — passed with zero vulnerabilities.
- `frontend`: `npm run dev` and `GET http://127.0.0.1:4173` — passed with HTTP 200 after moving off the Windows-reserved port range.
- `backend`: `.\mvnw.cmd test` — passed (3 tests); `.\mvnw.cmd verify` — passed and packaged the canonical OpenAPI resource.
- Compose: `docker compose --env-file .env.example config` — passed and confirmed PostgreSQL 18, named persistence, and healthcheck configuration.
- Contract and repository checks: targeted OpenAPI generation/freshness checks passed; no outdated React or React Router dependency references remain.

### Unresolved Issues

- The Docker Desktop Linux daemon was unavailable, so live PostgreSQL startup, backend-over-Compose HTTP checks, Swagger UI HTTP checks, and the complete end-to-end environment run could not be executed. The offline MVC/security tests and packaged-resource verification passed.

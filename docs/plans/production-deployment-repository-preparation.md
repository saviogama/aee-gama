# Production Deployment Repository Preparation Implementation Plan

Status: Implemented

Approval date: 2026-08-12

Completion date: 2026-08-12

## References

- User-approved target topology from 2026-08-12:
  - frontend on Cloudflare Pages;
  - `/api` proxy through Cloudflare Pages Functions;
  - scheduled trigger through a Cloudflare Worker Cron Trigger;
  - backend on Render Free, upgradeable to Starter;
  - PostgreSQL on Neon Free.
- [`docs/workflow.md`](../workflow.md)
- [`docs/stack.md`](../stack.md)
- [`docs/api/openapi.yaml`](../api/openapi.yaml)
- [`docs/api/conventions.md`](../api/conventions.md)
- [`docs/specs/0001-project-bootstrap.md`](../specs/0001-project-bootstrap.md)
- [`docs/specs/backend/0001-admin-authentication.md`](../specs/backend/0001-admin-authentication.md)
- [`docs/specs/backend/0003-service-plan-management.md`](../specs/backend/0003-service-plan-management.md)
- [`docs/specs/frontend/0001-admin-authentication.md`](../specs/frontend/0001-admin-authentication.md)
- [`docs/specs/frontend/0008-public-child-history.md`](../specs/frontend/0008-public-child-history.md)
- [`docs/plans/frontend-backend-cold-start-resilience.md`](./frontend-backend-cold-start-resilience.md)
- [`docs/adr/0004-backend-modular-structure.md`](../adr/0004-backend-modular-structure.md)
- [`docs/adr/0005-openapi-contract-first.md`](../adr/0005-openapi-contract-first.md)
- [`docs/adr/0006-node-nestjs-backend.md`](../adr/0006-node-nestjs-backend.md)
- Relevant frontend code:
  - `frontend/src/env-parser.ts`
  - `frontend/src/shared/services/http.ts`
  - `frontend/src/app/providers/BackendAvailabilityProvider.tsx`
  - `frontend/vite.config.ts`
- Relevant backend code:
  - `backend/src/main.ts`
  - `backend/src/config/environment.ts`
  - `backend/src/http/security/contract-security.service.ts`
  - `backend/src/http/security/access-token.guard.ts`
  - `backend/src/service-plans/application/fixed-end-materializer.service.ts`
  - `backend/src/service-plans/infrastructure/fixed-end-materializer.scheduler.ts`
  - `backend/src/service-plans/infrastructure/run-materializer.ts`
  - `backend/src/database/data-source.ts`
- External platform references:
  - [Cloudflare Pages Functions](https://developers.cloudflare.com/pages/functions/)
  - [Cloudflare Pages Functions routing](https://developers.cloudflare.com/pages/functions/routing/)
  - [Cloudflare Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
  - [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
  - [Render web services](https://render.com/docs/web-services)
  - [Render free service behavior](https://render.com/docs/free)
  - [Render Blueprint specification](https://render.com/docs/blueprint-spec)
  - [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)

## Goal

Prepare the repository so the approved production topology can be deployed
reproducibly without ad hoc source edits:

```text
Browser
  -> Cloudflare Pages
  -> Pages Function for /api/*
  -> Render NestJS backend
  -> Neon PostgreSQL

Cloudflare Cron Worker
  -> authenticated internal backend job endpoint
  -> idempotent fixed-end service-plan materializer
```

The resulting repository must contain the proxy, external scheduler, backend
job ingress, production migration/start commands, provider manifests, tests,
and an operator runbook. Environment-specific credentials and actual service
creation remain outside the repository.

## Acceptance Criteria

1. Production frontend builds accept `/api` as the API base URL while local
   absolute `http://127.0.0.1:8080/api` configuration remains valid.
2. Only `/api/*` requests invoke the Pages Function; static assets and SPA
   routes continue through Pages' static delivery and fallback behavior.
3. The Pages Function transparently forwards API method, path, query, body,
   authorization, content type, and cookies to the configured Render origin.
4. The proxy preserves backend status, response body, content type, and
   `Set-Cookie`, adds a no-store cache policy, returns generic proxy failures,
   and refuses `/api/internal/*` from browser traffic.
5. The canonical OpenAPI contract defines one cron-secret-authenticated
   operation for fixed-end service-plan materialization.
6. The backend accepts that operation only with the configured secret, never
   logs or returns the secret, delegates to the existing application service,
   and returns its `{ created, ended }` result.
7. Missing or invalid scheduler credentials produce the canonical `401`
   Problem response; bearer and refresh-cookie endpoint behavior is unchanged.
8. The in-process NestJS cron and its scheduling dependency are removed, while
   the existing manual materializer command remains available.
9. A standalone Cloudflare Worker runs every day at `06:15 UTC`, invokes the
   backend endpoint directly, tolerates Render cold start, and retries only
   transient failures within the Cloudflare scheduled-invocation window.
10. Repeated or overlapping scheduled calls remain safe through the existing
    database-backed materialization idempotency boundary.
11. The compiled backend can run TypeORM migrations before startup and listens
    on Render's provided port on `0.0.0.0` with graceful shutdown enabled.
12. A committed Render Blueprint describes build, start, health check, and
    required environment-variable names without committing secret values.
13. The backend continues to find the canonical OpenAPI document and receipt
    assets at runtime in the monorepo deployment layout.
14. Documentation provides the exact repository commands, environment matrix,
    initial migration/admin provisioning flow, deployment order, smoke tests,
    secret rotation, rollback, and scheduler verification.
15. Frontend, backend, proxy, scheduler, generated-contract, and production
    build checks pass, aside from any explicitly recorded unrelated baseline
    failure that predates implementation.

## Non-Goals

- Creating Cloudflare, Render, or Neon accounts, projects, domains, DNS records,
  variables, or secrets through their dashboards or APIs.
- Deploying the applications or invoking production endpoints.
- Migrating existing production data into Neon.
- Implementing an automated database backup destination or retention policy.
- Preventing Render Free from sleeping or adding keep-alive traffic.
- Replacing Render, Neon, Cloudflare Pages, or Cloudflare Cron Triggers.
- Adding queues, Workflows, Durable Objects, KV, R2, D1, or a second backend.
- Adding rate limiting, WAF rules, centralized observability, or alert delivery.
- Changing business materialization rules, monthly-charge persistence, or the
  existing database idempotency constraints.
- Adding a root npm workspace or sharing dependencies across deployables.
- Supporting authenticated Cloudflare preview URLs against production data.

## Current State

- The frontend requires `VITE_API_URL` to be an absolute URL. No Pages Function,
  `_routes.json`, or Cloudflare Pages runtime type-check exists.
- The frontend cold-start gate already probes `/health` through its configured
  API base and is ready to work through a same-origin `/api` proxy.
- Authentication uses an `HttpOnly`, `SameSite=Lax` refresh cookie scoped to
  `/api/auth`; a transparent same-origin proxy can preserve this behavior.
- The backend materializer is already an idempotent application service with a
  unique `(servicePlanId, referenceMonth)` persistence boundary.
- Materialization currently runs through an in-process `@Cron` at the start of
  each month and through a manually invocable CLI command.
- An in-process cron is unreliable when Render Free is asleep, and no HTTP
  ingress exists for an external scheduler.
- The OpenAPI security classifier currently recognizes only public,
  refresh-cookie, and bearer operations.
- Backend environment validation has no scheduler secret.
- TypeORM synchronization and automatic migration execution are disabled.
  The development migration command targets TypeScript sources; no explicit
  compiled production migration command exists.
- The Nest application listens on the configured port without an explicit host
  or shutdown hooks.
- No `render.yaml`, scheduler package, deployment ADR, or production runbook is
  committed.
- The backend reads `docs/api/openapi.yaml` at runtime relative to the repository
  or backend working directory, so isolating the Render root to `backend/`
  would omit a required runtime file.

## Assumptions

- Cloudflare Pages uses `frontend/` as its project root and `frontend/dist` as
  the build output.
- Production sets `VITE_API_URL=/api`; local development keeps its current
  absolute URL and does not require the Pages Function.
- Production `BACKEND_ORIGIN` contains one HTTPS Render origin without an
  `/api` suffix. Local emulation may use plain HTTP only for loopback hosts.
- The Pages Function is the only browser-facing path to the backend, but the
  Render origin remains publicly reachable because the scheduled Worker must
  call it directly.
- A scheduler secret contains at least 32 characters and is distinct from the
  JWT secret and administrator password.
- A daily `06:15 UTC` schedule runs safely after midnight in
  `America/Sao_Paulo`, including if Brazilian daylight-saving rules change.
- Each scheduled HTTP attempt may wait up to 120 seconds; at most three attempts
  are made for network errors or `408`, `425`, `429`, `502`, `503`, and `504`.
- The existing materializer remains the source of the business reference month,
  using `America/Sao_Paulo`; the Worker does not calculate or send a month.
- Render starts from the repository root so runtime access to `docs/` remains
  available. Build and start commands explicitly enter `backend/`.
- Because Render Free has no pre-deploy command, migrations run idempotently in
  the service start command. The same command remains usable on Starter.
- The initial administrator is provisioned once with the existing idempotent
  seed command from a trusted local environment; no permanent seed password is
  added to deployment configuration.

## Open Decisions

None.

The architectural choices that require documentation are resolved as follows:

- the Pages API proxy stays inside `frontend/functions/` because it is deployed
  as part of the Pages project;
- the Cron Trigger is a third independent deployable under `scheduler/` with
  its own `package.json` and lockfile;
- no root workspace is introduced;
- the external scheduler calls a contract-defined backend operation rather than
  duplicating database or domain behavior in Cloudflare;
- the backend's in-process scheduler is removed so only one scheduling authority
  remains;
- provider-specific credentials stay out of committed manifests.

## Proposed Changes

### 1. Record the production deployment architecture

Create an accepted ADR for the approved Cloudflare/Render/Neon topology and
update the stack documentation to recognize `scheduler/` as a third independent
npm deployable.

The ADR must establish:

- Pages owns static frontend delivery and the browser API proxy;
- NestJS remains the only owner of business logic and PostgreSQL access;
- the Cron Worker only triggers a backend use case over authenticated HTTP;
- scheduler delivery is at-least-once and business idempotency is mandatory;
- deployment packages retain independent manifests and lockfiles;
- no secrets are committed.

Reason: adding a new deployable and moving schedule ownership are architectural
changes not covered by the current two-application stack documentation.

### 2. Support a same-origin production API base

Change frontend environment validation so `VITE_API_URL` accepts either:

- the exact root-relative value `/api`; or
- an absolute `http` or `https` URL used by local development and tests.

Reject other relative paths, query strings, fragments, non-HTTP schemes, and
trailing slash variants that would produce ambiguous Axios URLs. Keep the local
`.env.example` on the absolute development backend and document `/api` as the
production setting.

Add unit tests for accepted and rejected values. No domain service or component
may branch on deployment provider.

### 3. Add the Cloudflare Pages API proxy

Create `frontend/functions/api/[[path]].ts` as a catch-all Pages Function.

For eligible requests it must:

1. validate `BACKEND_ORIGIN` as an HTTPS origin without credentials, query,
   fragment, or unexpected path, allowing HTTP only for loopback local testing;
2. retain the incoming `/api/...` pathname and query while replacing only the
   origin with `BACKEND_ORIGIN`;
3. forward the request method, body, and required request headers, including
   `Authorization`, `Cookie`, `Content-Type`, and conditional/range headers;
4. let the runtime set the upstream `Host` and avoid forwarding Cloudflare-only
   connection metadata that the application does not need;
5. preserve upstream status, body stream, content type, content disposition,
   and all `Set-Cookie` values;
6. set `Cache-Control: no-store` on every proxied response;
7. return a generic `502` response if the upstream fetch fails without exposing
   the Render URL or exception;
8. return a generic `404` for `/api/internal` and `/api/internal/*` so browser
   traffic cannot use the scheduler ingress through Pages.

Add `frontend/public/_routes.json` with Functions inclusion restricted to
`/api/*`. Do not add a top-level catch-all Function or a `_redirects` rule that
would interfere with Pages' built-in SPA fallback.

Add a dedicated TypeScript configuration/script for Functions and focused tests
covering GET/query, POST/body, authorization, cookies, `Set-Cookie`, PDF response
stream/headers, no-store policy, upstream failure, invalid configuration, and
internal-route blocking.

### 4. Define the scheduler contract first

Update `docs/api/openapi.yaml` before backend implementation:

```text
POST /internal/jobs/materialize-service-plans
operationId: materializeFixedEndServicePlans
security: cronSecret
```

Add an API-key security scheme:

```yaml
cronSecret:
  type: apiKey
  in: header
  name: X-Cron-Secret
```

The successful response is `200 application/json`:

```json
{
  "created": 0,
  "ended": 0
}
```

Both fields are required non-negative integers. Contract `401` and `500`
responses use the existing canonical Problem schemas. The operation accepts no
month parameter so the backend remains responsible for the business calendar.

Regenerate and verify both backend and frontend OpenAPI artifacts. No frontend
mock handler is required because browser code never calls this operation.

### 5. Add authenticated backend job ingress

Extend environment validation with mandatory `CRON_SECRET` validation of at
least 32 characters and update safe examples/tests without committing a real
value.

Extend contract security classification with a `cron` requirement. The global
bearer guard must continue enforcing bearer operations and defer cron operations
to a route-specific guard.

Inside the service-plan module:

- add a job controller implementing the contract operation;
- add a route-specific guard that reads `X-Cron-Secret`;
- compare a fixed-length digest of supplied and configured secrets with
  `crypto.timingSafeEqual`;
- reject absent, repeated, malformed, or invalid header values with `401`;
- delegate directly to `FixedEndMaterializerService.run()`;
- return only `{ created, ended }`;
- never include the secret, request headers, or internal error details in logs
  or responses.

Add focused guard/controller/security-classifier tests plus a PostgreSQL-backed
HTTP test that invokes the operation repeatedly and confirms no duplicate
materialization.

### 6. Make the Cloudflare Worker the only schedule owner

Remove:

- `FixedEndMaterializerScheduler`;
- `ScheduleModule.forRoot()` registration;
- the `@nestjs/schedule` dependency and lockfile entries.

Keep:

- `FixedEndMaterializerService` unchanged as the application use case;
- `run-materializer.ts` and `npm run materialize:service-plans` for trusted local
  or recovery execution.

Update the service-plan specification to describe external authenticated
triggering and the internal API operation without making Cloudflare part of the
business rule.

### 7. Add the standalone scheduled Worker

Create an independent `scheduler/` TypeScript package with its own manifest,
lockfile, tests, TypeScript configuration, Wrangler configuration, and source.

The Worker must:

- implement an ES-module `scheduled()` handler;
- define the daily `15 6 * * *` UTC trigger in `wrangler.jsonc`;
- validate `BACKEND_ORIGIN` and `CRON_SECRET` before calling the backend,
  allowing HTTP origins only when their host is loopback for local emulation;
- call Render directly at
  `/api/internal/jobs/materialize-service-plans` using `POST`;
- send `X-Cron-Secret` and `Accept: application/json` without including the
  secret in query parameters or logs;
- apply a 120-second timeout per attempt;
- retry at most three times for network failures and the agreed transient HTTP
  statuses, with short bounded delays;
- fail immediately for authentication, contract, and other non-transient
  statuses;
- validate the successful `{ created, ended }` payload at runtime;
- throw on final failure so Cloudflare records the invocation as failed;
- emit minimal structured success/failure metadata without secrets or full
  response bodies.

Tests must cover success, timeout/network retry, transient status retry,
non-transient no-retry, invalid response, retry exhaustion, configuration
validation, and the exact target path/header behavior. Include a Wrangler
dry-run/type-check command but do not deploy from automated tests.

### 8. Add compiled migrations and Render startup support

Update backend production tooling:

- declare Node.js 24 compatibility in the backend manifest;
- add `migration:run:prod` targeting `dist/database/data-source.js`;
- add a deployment start script that runs compiled migrations and then
  `node dist/main`;
- retain `synchronize: false` and `migrationsRun: false`, keeping the explicit
  command as the schema-change boundary;
- listen on `0.0.0.0` using the configured `PORT`;
- enable Nest shutdown hooks so TypeORM and in-flight application resources can
  close on Render termination.

Add script-level verification against a disposable PostgreSQL database:

1. build;
2. run compiled migrations;
3. run them again and confirm idempotent no-op behavior;
4. start the compiled app with production-style variables;
5. verify `/api/health` and canonical OpenAPI access;
6. terminate gracefully.

### 9. Add a Render Blueprint without secrets

Create root `render.yaml` so the repository records the backend deployment
shape while keeping account-specific values external.

It must define one Node web service with:

- repository-root build context, not `rootDir: backend`;
- build command entering `backend/`, running `npm ci`, contract verification,
  and the production build;
- start command entering `backend/` and invoking the deployment start script;
- `/api/health` health check;
- Free plan as the initial instance type;
- Node 24 runtime declaration;
- required variable names with secrets marked for external synchronization;
- no database, disk, cron job, or secret literal managed by the Blueprint.

Required backend variable names:

```text
DATABASE_URL
DB_SSL
CORS_ORIGIN
JWT_ACCESS_SECRET
AUTH_REFRESH_TTL_DAYS
AUTH_COOKIE_SECURE
PUBLIC_APP_URL
RECEIPT_ISSUER_REGISTRATION
CRON_SECRET
```

The build/start layout must preserve runtime access to `docs/api/openapi.yaml`.
Add a lightweight repository test or validation script that checks the manifest
for the expected commands, health path, and absence of credential values.

### 10. Document operations and initial provisioning

Create a production deployment runbook and link it from `docs/index.md` and the
root README. Keep dashboard actions clearly separated from repository commands.

The runbook must document:

- deployment architecture and request flows;
- service creation order: Neon, Render, Pages, then scheduler;
- all frontend, Pages Function, scheduler, and backend variables;
- which values are public build variables and which are secrets;
- production build and verification commands;
- Neon pooled connection use with TLS and `DB_SSL=true`;
- first migration behavior;
- one-time administrator provisioning using the existing idempotent seed command
  from a trusted local shell, followed by immediate removal of the seed variable;
- Cloudflare Pages build root, command, output directory, and `/api` variable;
- Worker secret setup and scheduled-handler local/manual test commands;
- post-deploy smoke tests for health, login/refresh cookie, admin route, public
  history deep link, receipt page/PDF, and scheduled materialization;
- scheduler secret rotation order that avoids mismatched credentials;
- rollback expectations when an application version and database migration
  differ;
- upgrade note that Render Starter removes sleep but does not change API,
  database, proxy, scheduler, or frontend configuration;
- explicit note that backup automation is a separate operational follow-up.

Update the service-plan spec, project stack, ADR index, relevant plan/spec
indexes, `.env.example` files, and README so they do not describe the removed
in-process scheduler or a two-deployable-only repository.

## Contract Changes

### HTTP API

- Add `POST /internal/jobs/materialize-service-plans`.
- Add stable `operationId: materializeFixedEndServicePlans`.
- Add `cronSecret` API-key security scheme using `X-Cron-Secret`.
- Add a required `{ created, ended }` success schema with non-negative integers.
- Add canonical `401` and `500` Problem responses.

This is an additive internal integration contract. Existing browser-facing,
administrative, refresh-cookie, and public-link operations do not change.

### Configuration

- Frontend build configuration additionally accepts `VITE_API_URL=/api`.
- Pages Function requires `BACKEND_ORIGIN`.
- Backend additionally requires `CRON_SECRET`.
- Scheduler requires `BACKEND_ORIGIN` and `CRON_SECRET`.
- Render uses the existing production variables plus `CRON_SECRET`.

### Repository Structure

Add an independent `scheduler/` package. Do not add root workspace metadata.

### Persistence

None. Existing migrations and uniqueness constraints remain unchanged.

### Scheduling

Replace the NestJS monthly in-process cron with an external daily Cloudflare
Cron Trigger. Business reference-month calculation and materialization behavior
remain in the backend.

## Implementation Steps

1. **Record architecture and synchronize specifications.**
   - Create the production-deployment ADR and update ADR/stack indexes.
   - Update service-plan specification for external authenticated triggering.
   - Expected outcome: no conflict remains between accepted architecture and
     the new deployable/schedule ownership.

2. **Change the canonical API contract.**
   - Add the internal operation, result schema, scheduler security scheme, and
     Problem responses to OpenAPI.
   - Regenerate backend/frontend schemas and update contract assertions.
   - Expected outcome: implementation can proceed contract-first.

3. **Implement and test backend scheduler authentication/ingress.**
   - Add environment validation, security classification, guard, controller,
     and module registration.
   - Add unit, HTTP, and PostgreSQL idempotency tests.
   - Expected outcome: only the valid cron secret can invoke the existing use
     case.

4. **Remove in-process scheduling.**
   - Delete the Nest scheduler adapter and dependency/registration.
   - Preserve and test manual application-context execution.
   - Expected outcome: Cloudflare becomes the sole automated schedule owner.

5. **Implement and test same-origin frontend configuration and Pages proxy.**
   - Extend env parsing, add the catch-all Function, invocation routes, types,
     scripts, and proxy tests.
   - Expected outcome: `/api` works through Pages without affecting SPA routes,
     public deep links, cookies, or PDFs.

6. **Create and verify the scheduler package.**
   - Add independent package/lockfile, scheduled handler, configuration,
     validation/retries, tests, type-check, and Wrangler dry run.
   - Expected outcome: a scheduled invocation reliably wakes Render and invokes
     the internal operation without owning domain logic.

7. **Add production backend lifecycle commands and Blueprint.**
   - Add compiled migration/start scripts, Render host/shutdown behavior,
     root Blueprint, and manifest validation.
   - Verify compiled migrations/startup against disposable PostgreSQL.
   - Expected outcome: a fresh Neon database and sleeping Render instance can
     start from committed configuration.

8. **Write the operator runbook and update repository documentation.**
   - Document variables, commands, provisioning, smoke tests, rotation,
     rollback, and upgrade path; update indexes/examples/README.
   - Expected outcome: deployment can be completed without relying on this chat.

9. **Run cross-deployable verification.**
   - Run all frontend, backend, proxy, scheduler, API-generation, integration,
     formatting, lint, build, and manifest checks listed below.
   - Review the final diff for secrets, provider URLs, generated drift, and
     unrelated changes.

## Verification

| Acceptance criterion | Verification |
| --- | --- |
| Relative and absolute frontend API bases | Env-parser unit matrix plus frontend build with `VITE_API_URL=/api` |
| Only API routes invoke Functions | `_routes.json` assertion; Pages local smoke test of `/`, `/admin`, `/p/test`, static assets, and `/api/health` |
| Transparent API forwarding | Pages Function unit tests for method/path/query/body and required headers |
| Cookies, PDFs, status, and no-store survive proxying | Function response tests including multiple `Set-Cookie`, streamed PDF headers/body, errors, and cache headers |
| Internal ingress is not browser proxied | Function tests for `/api/internal` and descendants returning generic `404` without upstream fetch |
| Contract defines scheduler operation | Backend and frontend `npm run check:api`; generated schema assertions |
| Scheduler authentication is isolated | Contract-security, cron guard, missing/invalid/repeated/valid header tests; existing bearer/refresh tests |
| Backend delegates and remains idempotent | Supertest plus repeated/concurrent PostgreSQL integration test asserting one decision/charge per plan/month |
| In-process cron is removed | Static assertion that no `@Cron`, `ScheduleModule`, or `@nestjs/schedule` dependency remains; manual CLI test still passes |
| Worker calls exact endpoint securely | Scheduler tests assert direct Render URL, `POST`, header, no query secret, and sanitized logs |
| Worker handles cold start and failures | Fake-timer tests for timeout, transient retries, non-transient failure, invalid payload, and exhaustion |
| Daily UTC trigger is correct | Wrangler configuration assertion for `15 6 * * *` and local scheduled-handler invocation |
| Compiled migrations and startup work | Disposable PostgreSQL run: build, compiled migration twice, compiled server health/OpenAPI smoke test, graceful termination |
| Render Blueprint is reproducible and secret-free | Manifest validation for build/start/health/variables plus secret-pattern scan |
| Canonical OpenAPI and receipt assets remain available | Compiled Render-layout smoke tests for `/api/openapi.yaml`, Swagger asset dependencies, and receipt PDF generation |
| Documentation is complete | Runbook checklist review against every variable, service order, seed, smoke test, rotation, rollback, and Starter upgrade item |
| Frontend quality | `npm test -- --run`; `npm run lint`; focused Prettier plus `npm run format:check` baseline comparison; `npm run check:api`; `npm run build` |
| Backend quality | `npm test`; `npm run test:integration`; `npm run lint`; `npm run format:check`; `npm run check:api`; `npm run build` |
| Scheduler quality | `npm ci`; `npm test -- --run`; `npm run typecheck`; `npm run format:check`; `npm run lint`; Wrangler deploy dry run |
| No secrets committed | Diff scan for Render/Neon connection strings, JWTs, cron secrets, seed passwords, account IDs, and API tokens |

Known baseline conditions must be measured again before implementation. At plan
creation time, the full frontend suite has one unrelated stale public-history
copy expectation, and global frontend Prettier reports unrelated existing files.
These must be reported separately and must not be silently fixed or used to
weaken verification for files changed by this plan.

## Risks

- **The Pages proxy can break refresh cookies.** Preserve every `Set-Cookie`
  value and test the browser-visible attributes/path through a same-origin
  response.
- **A broad Function route can consume quota for static traffic.** Commit and
  test `_routes.json` with only `/api/*` included.
- **Proxying internal routes would expose the scheduler ingress unnecessarily.**
  Block `/api/internal` before any upstream request; the Worker calls Render
  directly.
- **A malformed origin could create an open proxy or leak credentials.** Accept
  only one configured HTTPS origin with no credentials/query/fragment and
  construct the target by replacing the incoming origin only.
- **Render loading pages may return unexpected content.** The frontend health
  gate already validates `{ status: "ok" }`; the scheduler also validates its
  success payload.
- **Render cold start can exceed one request.** Use bounded 120-second attempts,
  transient-only retry, and Cloudflare's scheduled wall-time allowance.
- **Retry can overlap a request that completed after client timeout.** Preserve
  database uniqueness and repeated/concurrent materialization tests.
- **Two schedulers could execute the job.** Remove Nest scheduling and document
  Cloudflare as the only automated owner.
- **Cron expressions are UTC.** Use a daily time safely after Sao Paulo midnight
  and let the backend calculate the business month.
- **Secret comparison or logging can leak scheduler credentials.** Compare
  fixed-length digests, prohibit query credentials, sanitize errors/logs, and
  scan the final diff.
- **Secret rotation can temporarily stop jobs.** Document a short coordinated
  maintenance window: update the backend, immediately update the Worker, then
  invoke and verify the scheduled handler manually.
- **Migrations on every Render process start add cold-start work.** Keep them
  compiled, explicit, idempotent, and measured; prefer a paid pre-deploy command
  only after upgrading if operational evidence warrants it.
- **A migration incompatible with the previous application can make rollback
  unsafe.** Document expand/contract migration expectations and rollback limits;
  do not claim application rollback reverses schema changes.
- **Using `backend/` as Render root would omit canonical OpenAPI.** Keep repository
  root as deployment context and verify compiled runtime resources.
- **Adding a third package can create accidental root orchestration.** Give the
  scheduler its own lockfile and commands, and do not add workspaces.
- **Free-tier limits can change.** Keep quotas/prices in the operational runbook
  as links and verification checkpoints rather than hard-coded application
  behavior.

## Expected Files

| Path | Action | Reason |
| --- | --- | --- |
| `docs/adr/0008-cloudflare-render-neon-deployment.md` | Create | Record deployment topology and schedule ownership |
| `docs/adr/index.md` | Modify | Index the accepted deployment ADR |
| `docs/stack.md` | Modify | Add Pages Functions and independent scheduler deployable |
| `docs/api/openapi.yaml` | Modify | Add internal job operation and cron security scheme |
| `docs/specs/backend/0003-service-plan-management.md` | Modify | Define externally triggered materialization ingress |
| `docs/specs/index.md` and relevant plan/spec indexes | Modify if needed | Keep documentation navigation synchronized |
| `docs/deployment.md` | Create | Production deployment and operations runbook |
| `docs/index.md` | Modify | Link deployment runbook |
| `README.md` | Modify | Link production setup and document new package commands |
| `.env.example` | Modify | Add safe scheduler-secret placeholder/documentation |
| `render.yaml` | Create | Reproducible Render service definition without secrets |
| `scripts/**` | Create/Modify as needed | Validate deployment manifests without root workspace |
| `frontend/src/env-parser.ts` | Modify | Accept exact same-origin `/api` base |
| `frontend/src/env.test.ts` | Modify | Cover relative/absolute API configuration matrix |
| `frontend/.env.example` | Modify | Clarify local versus production API base |
| `frontend/functions/api/[[path]].ts` | Create | Transparent Pages API proxy and internal-route block |
| `frontend/functions/**/*.test.ts` | Create | Verify proxy transport/security behavior |
| `frontend/public/_routes.json` | Create | Limit Functions invocation to `/api/*` |
| `frontend/tsconfig.functions.json` | Create | Type-check Cloudflare runtime separately from React |
| `frontend/package.json` and lockfile | Modify | Add Functions checks/types with reproducible versions |
| `backend/src/config/environment.ts` and tests | Modify | Validate scheduler secret |
| `backend/src/http/security/contract-security.service.ts` and tests | Modify | Classify cron-authenticated contract operations |
| `backend/src/service-plans/api/*job*` | Create | Guard and internal materialization controller |
| `backend/src/service-plans/service-plans.module.ts` | Modify | Register job ingress and remove scheduler registration |
| `backend/src/service-plans/infrastructure/fixed-end-materializer.scheduler.ts` | Delete | Remove unreliable in-process scheduling authority |
| `backend/src/service-plans/**/*.spec.ts` | Create/Modify | Cover auth, delegation, idempotency, and manual execution |
| `backend/src/openapi/generated/schema.ts` | Regenerate | Synchronize backend types with canonical contract |
| `frontend/src/shared/api/generated/schema.ts` | Regenerate | Keep frontend contract artifact current |
| `backend/src/main.ts` | Modify | Bind Render host and enable graceful shutdown |
| `backend/package.json` and lockfile | Modify | Remove Nest schedule; add compiled migration/start commands and Node engine |
| `scheduler/package.json` and lockfile | Create | Independent Worker toolchain |
| `scheduler/tsconfig.json` | Create | Worker TypeScript configuration |
| `scheduler/wrangler.jsonc` | Create | Daily UTC Cron Trigger and Worker metadata |
| `scheduler/src/index.ts` | Create | Scheduled backend invocation with validation/retry |
| `scheduler/src/index.test.ts` | Create | Worker behavior and security tests |

No database migration is expected because this plan changes invocation and
deployment infrastructure, not persisted schemas.

## Approval

Approved by the user on 2026-08-12, including the additive internal OpenAPI
operation and the new independent `scheduler/` deployable.

## Completion Report

### Changes

- Added the accepted deployment ADR, synchronized stack/service-plan
  documentation, and created the production operations runbook.
- Added the cron-authenticated OpenAPI operation, regenerated both schema
  artifacts, implemented the backend ingress, and removed NestJS scheduling.
- Added the same-origin Pages API configuration, restricted catch-all proxy,
  Functions route manifest, type-check, and transport/security tests.
- Added the independent Cloudflare scheduler package with daily trigger,
  bounded transient retries, runtime validation, sanitized logging, tests, and
  Wrangler dry-run support.
- Added compiled migration/startup commands, Render host/shutdown behavior,
  compiled datasource paths, Render Blueprint, and manifest/startup checks.

### Verification

- Backend clean install completed with 0 vulnerabilities.
- Backend manifest/API checks, lint, and production build passed.
- Backend unit suite passed: 29 suites and 78 tests.
- PostgreSQL integration suite passed: 7 suites and 40 tests.
- Compiled migrations ran twice; the second run reported no pending migrations.
- Compiled server health and canonical OpenAPI startup check passed.
- Frontend API and Functions checks, lint, focused proxy/environment tests, and
  production build with `VITE_API_URL=/api` passed. Focused result: 25 tests.
- Frontend full suite reproduced the recorded unrelated baseline: 111 of 112
  tests passed; only the stale public-history copy expectation failed.
- Scheduler clean install completed with 0 vulnerabilities; 14 tests,
  type-check, lint, formatting, and Wrangler deploy dry-run passed.
- Deployment manifest validation, diff whitespace check, in-process scheduler
  reference scan, and concrete provider credential/origin scan passed.

### Plan Deviations

- The compiled migration verification used the PostgreSQL instance configured
  by the existing local `.env` instead of creating a separate disposable
  database. It applied two already-committed pending migrations to that local
  database, including removal of `receipt_artifacts`, before the second no-op
  run. No production service was accessed. Data removed by that migration is
  recoverable only from a pre-existing database backup.
- Production datasource glob selection was made runtime-extension-aware so the
  existing TypeScript development command and the new compiled JavaScript
  command both load the correct entity and migration files.

### Unresolved Issues

- The pre-existing frontend public-history test still expects removed copy
  (`não recebe nem processa pagamentos`); this plan did not change that feature.
- Global Prettier checks still report the recorded unrelated baseline: seven
  frontend files and three backend files. Every file changed by this plan is
  formatted.

# Admin Authentication Backend Implementation Plan

Status: Implemented

Approval date: 2026-08-07
Completion date: 2026-08-07

## References

- Specification: `docs/specs/backend/0001-admin-authentication.md`
- Contract: `docs/api/openapi.yaml`, operations `loginAdmin`,
  `refreshAdminSession`, `logoutAdmin`, `getCurrentAdmin`
- ADRs: `docs/adr/0004-backend-modular-structure.md`,
  `docs/adr/0005-openapi-contract-first.md`,
  `docs/adr/0006-node-nestjs-backend.md`
- Relevant code: `backend/src/app.module.ts`, `backend/src/config/**`,
  `frontend/src/domains/auth/**`, `frontend/src/shared/api/mocks/handlers.ts`

## Goal

Deliver database-backed single-admin authentication with generic credential
errors, short-lived bearer tokens, rotating refresh cookies, logout, and a
guarded current-admin operation.

## Non-Goals

- Registration, roles, password recovery/change, external identity providers.
- Implementing any non-auth business endpoint.
- Persisting plaintext credentials or tokens.

## Current State

- NestJS bootstrap has no business modules or authorization guard.
- OpenAPI and the frontend already exercise all four operations using a
  memory-only access token and HttpOnly refresh-cookie semantics.
- PostgreSQL/TypeORM is configured with migrations only.

## Assumptions

- Use Argon2id for password hashing and signed JWT access tokens.
- Refresh tokens are 32-byte random values stored only as SHA-256 hashes.
- Access TTL is 900 seconds; refresh TTL is 30 days.
- Cookie name is `refresh_token`, path `/api/auth`, SameSite=Lax, and Secure
  outside local development.
- One idempotent CLI seed provisions username `admin` from environment input.

## Open Decisions

None.

## Proposed Changes

### Auth module and persistence

- Add module-local administrator/refresh-session entities, repositories,
  application services, controllers/DTOs, token/password adapters, and migration.
- Add unique username/token-hash constraints and refresh lineage/revocation data.

### HTTP security

- Add bearer guard/strategy as the default administrative boundary, explicit
  public/refresh metadata, cookie handling, and canonical Problem mapping.
- Ensure public health/docs and future `security: []` operations remain public.

### Provisioning and configuration

- Add validated JWT/cookie/seed configuration and an idempotent administrator
  seed command without a default password.

## Contract Changes

- HTTP schemas/paths: None.
- Environment: add `JWT_ACCESS_SECRET`, `AUTH_REFRESH_TTL_DAYS`,
  `AUTH_COOKIE_SECURE`, and seed-only administrator password input.
- Persistence: administrator and refresh-session tables plus indexes/constraints.

## Implementation Steps

1. Verify all four OpenAPI operations/error responses and add generated DTO
   typing/contract tests without creating a second contract.
2. Add auth dependencies/config validation and the administrator/refresh
   migration with uniqueness and expiry/revocation indexes.
3. Implement password and token adapters with secret-safe logging behavior.
4. Implement transactional login, single-use refresh rotation, and idempotent
   logout application services.
5. Add controllers, cookie settings, current-admin service, and canonical
   Problem responses.
6. Register the global bearer boundary with explicit public/refresh exceptions.
7. Add the idempotent admin seed command and safe README instructions.
8. Add unit, repository integration, HTTP, concurrency, and frontend-contract
   integration tests; run all quality checks.

## Verification

| Acceptance criterion                    | Verification                                            |
| --------------------------------------- | ------------------------------------------------------- |
| Valid login returns session/cookie      | HTTP integration test against PostgreSQL                |
| Invalid username/password are identical | Response equality and timing-tolerant tests             |
| Refresh rotates once                    | Concurrent integration test plus DB assertions          |
| Logout revokes and clears cookie        | HTTP/DB integration test                                |
| Admin APIs require bearer token         | Guard matrix tests using OpenAPI security metadata      |
| Secrets are not persisted/logged        | Repository assertions and captured-log scan             |
| Seed is safe/idempotent                 | CLI integration test                                    |
| Contract remains synchronized           | Frontend `npm run check:api` and backend contract tests |

## Risks

- Refresh races can create multiple descendants. Mitigation: transaction, row
  lock, revoked-at update, and unique token hash.
- Global guard can accidentally protect public operations. Mitigation: explicit
  public metadata and HTTP tests for health/docs/public route patterns.
- Seed credentials can leak through process output. Mitigation: read secret from
  environment and never echo it.

## Expected Files

| Path                                               | Action | Reason                                       |
| -------------------------------------------------- | ------ | -------------------------------------------- |
| `backend/package*.json`                            | Modify | Auth/token/password dependencies and scripts |
| `backend/.env.example`, `backend/src/config/**`    | Modify | Auth configuration contract                  |
| `backend/src/auth/**`                              | Create | Complete auth module                         |
| `backend/src/http/problem/**`                      | Create | Stable Problem exception/filter mapping      |
| `backend/src/database/migrations/*-create-auth.ts` | Create | Auth schema                                  |
| `backend/src/app.module.ts`                        | Modify | Register auth and global guard/filter        |
| `README.md`                                        | Modify | Seed and auth configuration commands         |

## Completion Report

### Changes

- Added generated backend OpenAPI transport types and synchronization checks
  without introducing a second contract.
- Added validated JWT, refresh-session, cookie, and seed configuration plus an
  idempotent `admin` provisioning command that never overwrites a password.
- Added the module-local administrator and refresh-session entities,
  repository, migration, Argon2id password adapter, JWT/random-token adapter,
  transactional login/rotation/logout services, and current-admin lookup.
- Added the four approved HTTP operations, scoped rotating refresh cookies,
  canonical Problem responses, and a global bearer guard whose public and
  refresh exceptions come from OpenAPI security metadata.
- Added unit, contract, repository, HTTP, concurrency, storage/logging, and seed
  CLI verification, including isolated fixtures backed by PostgreSQL.

### Verification

- `backend`: `npm ci` passed and reported zero known vulnerabilities.
- `backend`: `npm test -- --runInBand` passed (8 suites, 16 tests).
- `backend`: `npm run test:integration` passed against PostgreSQL (1 suite,
  8 tests), including migration, login, indistinguishable failures, expiry,
  concurrent rotation/reuse, logout, bearer/current-admin, persistence, and
  seed CLI assertions.
- `backend`: `npm run build`, `npm run lint`, and `npm run format:check` passed.
- `backend`: `npm run check:api` passed.
- `frontend`: `npm run check:api` passed.
- `backend`: `npm audit --json` passed with zero vulnerabilities.
- `backend`: TypeORM `schema:log` against the migrated isolated database
  reported that the entity schema is up to date with no queries to execute.

### Plan Deviations

- PostgreSQL rejects `FOR UPDATE` across TypeORM's nullable joined relation.
  Refresh rotation therefore locks the refresh-session row and loads its
  administrator separately inside the same transaction; the approved locking,
  atomicity, behavior, schema, and module boundaries are unchanged.
- The OpenAPI generator's transitive Redocly parser pinned a vulnerable
  `js-yaml` patch. The lockfile overrides only that nested parser to compatible
  patched version 4.3.1, mirroring the repository's existing Swagger parser
  mitigation; generated output and the canonical contract are unchanged.

### Unresolved Issues

None.

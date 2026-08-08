# Environment Configuration Consolidation Plan

Status: Implemented

Approval date: 2026-08-08
Completion date: 2026-08-08

## References

- Specification: `docs/specs/0001-project-bootstrap.md`
- Stack: `docs/stack.md`
- Relevant code: `compose.yaml`, `backend/src/config/environment-files.ts`,
  `backend/src/config/environment.ts`, `frontend/src/env.ts`

## Goal

Use one local server-side environment file at the repository root for Docker
Compose and the backend, while retaining a separate frontend environment file
containing only public `VITE_*` build-time values.

## Non-Goals

- Changing production secret management.
- Moving the frontend environment into the root file.
- Adding a monorepo task runner or environment management dependency.

## Current State

- The backend loads exported variables, `backend/.env`, and then the root
  `.env`.
- Duplicate backend values can silently diverge between the two files.
- The local database password is repeated in `POSTGRES_PASSWORD` and
  `DATABASE_URL`.

## Assumptions

- Docker Compose and the host-run backend use the same local PostgreSQL
  instance.
- Exported `DATABASE_URL` remains the production and CI override.

## Open Decisions

None.

## Proposed Changes

- Make the root `.env` the only file-backed source for Compose and backend.
- Derive the local `DATABASE_URL` from `POSTGRES_*` variables when an exported
  or root `DATABASE_URL` is absent.
- Make the Compose host port configurable with `POSTGRES_PORT`.
- Delete the backend environment example and remove the backend override from
  documentation and tests.
- Keep `frontend/.env.local` and `frontend/.env.example` limited to `VITE_*`.

## Contract Changes

- `backend/.env` is no longer loaded.
- The root local environment supports `POSTGRES_DB`, `POSTGRES_USER`,
  `POSTGRES_PASSWORD`, `POSTGRES_HOST`, and `POSTGRES_PORT` as the source for a
  derived database URL.
- An explicitly supplied `DATABASE_URL` continues to take precedence.

## Implementation Steps

1. Update backend environment loading, validation, and focused tests.
2. Update Compose and the root environment example.
3. Remove `backend/.env.example` and update setup documentation/specification.
4. Remove the ignored local `backend/.env` after ensuring the active root file
   contains all required backend settings.
5. Run backend tests/build and validate Compose configuration.

## Verification

| Acceptance criterion | Verification |
| --- | --- |
| Backend uses only root file-backed configuration | Environment loader tests |
| Local URL derives from Compose credentials | Environment validation tests |
| Explicit `DATABASE_URL` still wins | Environment validation tests |
| Compose uses the configurable host port | `docker compose --env-file .env.example config` |
| Backend remains buildable | `npm test`, `npm run build`, lint and format checks |

## Risks

- Existing ignored `backend/.env` may mislead developers even after becoming
  inactive. Mitigation: remove the local file and document the new ownership.
- Reserved Windows ports can prevent PostgreSQL startup. Mitigation:
  `POSTGRES_PORT` is configured once in the root environment.

## Expected Files

| Path | Action | Reason |
| --- | --- | --- |
| `.env.example` | Modify | Canonical local server-side template |
| `compose.yaml` | Modify | Share configurable PostgreSQL port |
| `backend/.env.example` | Delete | Remove duplicate backend template |
| `backend/src/config/environment-files.ts` | Modify | Load only the root file |
| `backend/src/config/environment.ts` | Modify | Derive local database URL |
| `backend/src/config/*.spec.ts` | Modify | Verify new configuration contract |
| `README.md` | Modify | Document the simplified workflow |
| `docs/specs/0001-project-bootstrap.md` | Modify | Synchronize the configuration contract |

## Execution Record

### Plan Deviations

- PostgreSQL integration test setup also needed to call the shared database URL
  resolver after the literal local `DATABASE_URL` was removed.

### Verification

- `npm test`: 26 suites and 68 tests passed.
- `npm run lint`: passed with zero warnings.
- `npm run build`: passed.
- `npm run format:check`: passed.
- `docker compose --env-file .env.example config`: passed and published the
  configured `POSTGRES_PORT`.
- Active root configuration probe: produced a valid PostgreSQL URL from the
  root `POSTGRES_*` values with no `backend/.env` present.
- `npm run test:integration`: 7 suites and 39 tests passed using the derived
  local database URL.
- `git diff --check`: passed.

### Unresolved Issues

None.

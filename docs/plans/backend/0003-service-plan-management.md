# Service Plan Management Backend Implementation Plan

Status: Implemented

Approval date: 2026-08-07
Completion date: 2026-08-07

## References

- Specification: `docs/specs/backend/0003-service-plan-management.md`
- Contract: service-plan operations in `docs/api/openapi.yaml`
- Dependencies: `docs/plans/backend/0001-admin-authentication.md`,
  `docs/plans/backend/0002-children-management.md`
- Relevant frontend: `frontend/src/domains/service-plans/**`, service-plan MSW
  handlers/tests
- ADRs: `docs/adr/0004-backend-modular-structure.md`,
  `docs/adr/0005-openapi-contract-first.md`,
  `docs/adr/0006-node-nestjs-backend.md`

## Goal

Implement service-plan lifecycle, anchored calendar rules, atomic first-charge
creation, future-only defaults, and idempotent fixed-end monthly materialization.

## Non-Goals

- Monthly open-ended confirm/pause UI operations (plan 0004).
- Payment/receipt behavior.
- Arbitrary due days, proration, simultaneous active plans.

## Current State

- Children/auth foundations are implemented; no service-plan/charge persistence exists.
- OpenAPI already separates create/update inputs so start date is immutable.
- Monthly charges own financial persistence, requiring an explicit application
  contract without cross-module repository access.

## Assumptions

- Add `@nestjs/schedule` for an idempotent Sao Paulo monthly materialization job.
- Introduce the minimal monthly-decision and monthly-charge persistence owned by
  a monthly-charges module. Its application port creates first and fixed-end
  charges transactionally with plan work; plan 0004 extends this foundation.
- Persist cancellation/end timestamps needed for historical month calculations.

## Open Decisions

None.

## Proposed Changes

- Add service-plan and minimal monthly-decision/monthly-charge entities,
  migrations, and uniqueness indexes.
- Add pure business-calendar functions for anchored end/due dates with leap-year
  tests.
- Implement CRUD/lifecycle use cases and child application-port integration.
- Add a scheduled, manually invocable materializer with retry-safe uniqueness.

## Contract Changes

- HTTP API: None.
- Internal contract: service plan calls monthly-charge decision port for atomic
  charge materialization; children consumes current-plan projection.
- Dependencies: add `@nestjs/schedule`.
- Persistence: service-plan table/indexes/status timestamps plus the minimal
  monthly-decision/monthly-charge tables and unique plan/reference-month
  boundary required for first and fixed-end charges. Monthly pauses and charge
  management remain plan 0004 scope.

## Implementation Steps

1. Add calendar/status domain tests and verify OpenAPI constraints/errors.
2. Create service-plan and minimal monthly-decision/monthly-charge
   migrations/entities/repositories with active-plan and plan/month uniqueness.
3. Implement list/current/detail projections through child ownership.
4. Implement transactional create plus first-charge port call and race tests.
5. Implement future-only update and cancel/archive transitions.
6. Implement idempotent fixed-end materializer and final `ENDED` transition.
7. Register schedule/manual command, controller, guards, and Problem mapping.
8. Add PostgreSQL/HTTP/integration tests and run contract/quality verification.

## Verification

| Acceptance criterion                         | Verification                             |
| -------------------------------------------- | ---------------------------------------- |
| One active plan per child                    | Concurrent create plus unique-index test |
| Anchors clamp correctly                      | Pure leap/short-month test matrix        |
| First charge is atomic                       | Rollback and success integration tests   |
| Updates do not rewrite charges               | Snapshot-before/after DB assertions      |
| Materializer is idempotent/final-month aware | Repeated scheduled-job integration tests |
| Lifecycle transitions are safe               | State-table unit/HTTP tests              |

## Risks

- Cross-module transaction composition can leak repositories. Mitigation:
  explicit application port and transaction context contract.
- Scheduler overlap can duplicate charges. Mitigation: database uniqueness and
  conflict-safe job logic.
- UTC conversion can shift anchors. Mitigation: date-only calendar functions.

## Expected Files

| Path                                                        | Action | Reason                           |
| ----------------------------------------------------------- | ------ | -------------------------------- |
| `backend/package*.json`                                     | Modify | Scheduler dependency             |
| `backend/src/service-plans/**`                              | Create | Service-plan module              |
| `backend/src/monthly-charges/**`                           | Create | Minimal charge materialization owner and port |
| `backend/src/time/business-calendar.ts`                     | Create | Stable date-only calculations    |
| `backend/src/database/migrations/*-create-service-plans.ts` | Create | Plan schema/indexes              |
| `backend/src/database/migrations/*-create-monthly-charges.ts` | Create | Minimal decision/charge schema |
| `backend/src/app.module.ts`                                 | Modify | Register module/scheduler        |
| `backend/src/children/**`                                   | Modify | Current-plan application adapter |

## Completion Report

### Changes

- Added authenticated service-plan list/current/detail/create/update/cancel/archive
  operations using the canonical OpenAPI transport contract and Problem responses.
- Added service-plan persistence, lifecycle timestamps, row-locked transitions,
  and a partial unique index enforcing one active plan per child.
- Added date-only anchored end/due calculations for the Sao Paulo business
  calendar, including leap-year and short-month handling.
- Added the minimal monthly-decision/monthly-charge module and persistence
  foundation required for atomic first charges and immutable snapshots.
- Added an idempotent fixed-end materializer with a unique plan/month decision
  boundary, monthly Sao Paulo schedule, manual command, final-month inclusion,
  and post-final-month `ENDED` transition.
- Bound the children module's current-plan projection through explicit
  application contracts without exporting repositories or persistence models.

### Verification

- `backend`: `npm ci` passed and reported zero known vulnerabilities.
- `backend`: `npm test -- --runInBand` passed (13 suites, 34 tests), covering
  OpenAPI operations, validation, calendar anchors/leap years, and lifecycle
  state behavior.
- `backend`: `npm run test:integration` passed against isolated PostgreSQL
  fixtures (3 suites, 17 tests), including atomic rollback/success, concurrent
  active-plan creation, snapshot immutability, concurrent/repeated
  materialization, final-month handling, and cancellation/archive preservation.
- `backend`: `npm run build`, `npm run lint`, and `npm run format:check` passed.
- `backend`: `npm run check:api` passed.
- `frontend`: `npm run check:api` passed.
- `backend`: `npm audit --json` passed with zero vulnerabilities.
- `backend`: TypeORM `schema:log` against the freshly migrated isolated service
  plan database reported that the entity schema is up to date with no queries
  to execute.

### Plan Deviations

None. The monthly-charge ownership gap was explicitly approved and incorporated
into this plan before implementation resumed; plan 0004 was synchronized to
extend the resulting foundation.

### Unresolved Issues

None.

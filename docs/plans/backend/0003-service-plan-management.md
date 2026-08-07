# Service Plan Management Backend Implementation Plan

Status: Draft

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

- Children/auth foundations are planned; no service-plan/charge persistence exists.
- OpenAPI already separates create/update inputs so start date is immutable.
- Monthly charges own financial persistence, requiring an explicit application
  contract without cross-module repository access.

## Assumptions

- Add `@nestjs/schedule` for an idempotent Sao Paulo monthly materialization job.
- A monthly-decision application port owned by monthly charges creates the first
  and fixed-end charges transactionally with plan work.
- Persist cancellation/end timestamps needed for historical month calculations.

## Open Decisions

None.

## Proposed Changes

- Add service-plan module/entity/migration and partial unique active-plan index.
- Add pure business-calendar functions for anchored end/due dates with leap-year
  tests.
- Implement CRUD/lifecycle use cases and child application-port integration.
- Add a scheduled, manually invocable materializer with retry-safe uniqueness.

## Contract Changes

- HTTP API: None.
- Internal contract: service plan calls monthly-charge decision port for atomic
  charge materialization; children consumes current-plan projection.
- Dependencies: add `@nestjs/schedule`.
- Persistence: service-plan table/indexes/status timestamps.

## Implementation Steps

1. Add calendar/status domain tests and verify OpenAPI constraints/errors.
2. Create migration/entities/repository with active-plan uniqueness.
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
| `backend/src/time/business-calendar.ts`                     | Create | Stable date-only calculations    |
| `backend/src/database/migrations/*-create-service-plans.ts` | Create | Plan schema/indexes              |
| `backend/src/app.module.ts`                                 | Modify | Register module/scheduler        |
| `backend/src/children/**`                                   | Modify | Current-plan application adapter |

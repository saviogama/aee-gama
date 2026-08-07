# Monthly Charge Management Backend Implementation Plan

Status: Implemented

Approval date: 2026-08-07
Completion date: 2026-08-07

## References

- Specification: `docs/specs/backend/0004-monthly-charge-management.md`
- Contract: monthly-confirmation, pause, and charge operations in OpenAPI
- Dependencies: `docs/plans/backend/0001-admin-authentication.md`,
  `docs/plans/backend/0002-children-management.md`,
  `docs/plans/backend/0003-service-plan-management.md`
- Relevant frontend: `frontend/src/domains/monthly-charges/**`, dashboard query
  services, MSW financial handlers/tests
- ADRs: `docs/adr/0004-backend-modular-structure.md`,
  `docs/adr/0005-openapi-contract-first.md`,
  `docs/adr/0006-node-nestjs-backend.md`

## Goal

Implement race-safe monthly decisions and authoritative monthly-charge queries,
snapshots, derived overdue, editing, and irreversible cancellation.

## Non-Goals

- Payment confirmation and receipt generation.
- Partial payments, collection, per-session calculation, reversals.
- Dashboard aggregation beyond reusable query/application contracts.

## Current State

- OpenAPI/frontend define all read/mutation behavior and filter/sort shapes.
- Service-plan plan introduces the charge-materialization port and minimal
  monthly-decision/monthly-charge schema for first/fixed-end charges.
- Pause persistence, pending decisions, administrative charge queries, and
  charge mutations do not yet exist.

## Assumptions

- Represent one plan/month decision in a parent decision table with charge or
  pause detail, providing one database uniqueness boundary.
- Store money as `numeric(14,2)` and map it to decimal strings.
- Use the shared Sao Paulo date-only calendar introduced by plan 0003.
- Plan lifecycle timestamps determine historical month eligibility; a month
  that became pending stays resolvable after later cancellation, while no later
  month becomes pending.
- Deterministic default list ordering is due date then UUID unless `sort` is
  explicitly supplied.

## Open Decisions

None.

## Proposed Changes

- Extend monthly-decision/charge persistence and repositories with pause and
  charge-management behavior.
- Reuse the service-plan charge-materialization application adapter.
- Implement pending derivation/suggestions and confirm/pause transactions.
- Implement allowlisted SQL filters/sorts/page projections and derived overdue.
- Implement open-only patch/cancel with row locks/state conflicts.

## Contract Changes

- HTTP API: None expected; confirm documented `404/409/422/401/500` coverage.
- Persistence: extend the existing monthly-decision/monthly-charge foundation
  and add monthly-pause tables/indexes.
- Internal contracts: materialization, financial-history check, dashboard query,
  and current-plan snapshot inputs.

## Implementation Steps

1. Audit OpenAPI operation/errors and add DTO/Problem contract tests.
2. Extend migrations/entities with pause and charge-management constraints.
3. Reuse and verify the snapshot/due-date materialization service and plan port.
4. Implement pending query and suggestion fallback using prior charge history.
5. Implement concurrent confirm/pause single-winner transactions.
6. Implement list/detail SQL projections, filters, sorts, pagination, overdue.
7. Implement open-only edit/cancel transitions and cross-module eligibility ports.
8. Add unit, PostgreSQL, concurrency, HTTP, numeric/date boundary tests and run
   the full verification matrix.

## Verification

| Acceptance criterion              | Verification                          |
| --------------------------------- | ------------------------------------- |
| Pending/suggestions are correct   | Seeded multi-month query tests        |
| Confirm/pause has one winner      | Parallel transaction integration test |
| Snapshots/due dates are stable    | Domain plus DB assertions             |
| SQL filters/sorts/pages match API | Parameterized repository/HTTP matrix  |
| Overdue boundary is correct       | Injected Sao Paulo clock tests        |
| Paid/canceled are immutable       | State-conflict HTTP/integration tests |
| Numeric precision is exact        | Decimal round-trip/aggregate tests    |

## Risks

- Separate pause/charge uniqueness can race. Mitigation: one parent decision key.
- Dynamic sort can permit SQL injection. Mitigation: enum-to-column mapping only.
- JavaScript numeric coercion can lose money precision. Mitigation: decimal
  strings end to end and PostgreSQL numeric arithmetic.

## Expected Files

| Path                                                          | Action | Reason                             |
| ------------------------------------------------------------- | ------ | ---------------------------------- |
| `backend/src/monthly-charges/**`                              | Create | Monthly financial module           |
| `backend/src/database/migrations/*-extend-monthly-charges.ts` | Create | Pause and charge-management schema |
| `backend/src/service-plans/**`                                | Modify if required | Consume existing materialization port |
| `backend/src/children/**`                                     | Modify | Bind financial-history eligibility |
| `backend/src/app.module.ts`                                   | Modify | Register module                    |

## Completion Report

### Changes

- Added authenticated OpenAPI-backed pending, confirmation, pause, charge list,
  detail, update, and cancellation operations with canonical Problem responses.
- Added monthly-pause persistence, decision/charge query indexes, and one
  plan/month decision boundary shared by concurrent confirmation and pause.
- Added historically eligible open-ended-plan queries, prior serviced-charge
  suggestions with plan-default fallback, immutable confirmation snapshots, and
  anchored following-month due dates through an explicit service-plan contract.
- Added PostgreSQL-side filtering, allowlisted sorting, zero-based pagination,
  exact decimal-string mapping, date-only projections, and injected Sao Paulo
  overdue derivation. Payment and receipt projections remain null until their
  owning approved backend plans are implemented.
- Added row-locked open-only edits and irreversible cancellation, plus the real
  monthly-charge financial-history provider used by child deletion eligibility.
- Added canonical contract coverage and isolated PostgreSQL fixtures for
  pending history, long-pending cancellation, concurrency, snapshots, filters,
  pagination, overdue boundaries, numeric precision, validation, and immutable
  states.

### Verification

- `backend`: `npm run test:integration` passed against isolated PostgreSQL
  fixtures (4 suites, 23 tests), including parallel confirm/pause single-winner
  assertions and the full monthly-charge HTTP/repository matrix.
- `backend`: `npm test -- --runInBand` passed (14 suites, 36 tests).
- `backend`: `npm run build`, `npm run lint`, and `npm run format:check` passed.
- `backend`: `npm run check:api` passed.
- `frontend`: `npm run check:api` passed.
- `backend`: `npm audit --json` passed with zero vulnerabilities.
- `backend`: TypeORM `schema:log` against the migrated isolated monthly-charge
  database reported that the entity schema is up to date with no queries to
  execute.

### Plan Deviations

None.

### Unresolved Issues

None.

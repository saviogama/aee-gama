# Admin Dashboard Backend Implementation Plan

Status: Draft

## References

- Specification: `docs/specs/backend/0007-admin-dashboard.md`
- Contract: `getDashboardSummary`, `listPendingMonthlyConfirmations`,
  `listMonthlyCharges`
- Dependencies: `docs/plans/backend/0001-admin-authentication.md` through
  `docs/plans/backend/0005-payment-confirmation.md`
- Relevant frontend: `frontend/src/domains/dashboard/**`, dashboard tests and
  financial MSW handlers
- ADRs: `docs/adr/0004-backend-modular-structure.md`,
  `docs/adr/0005-openapi-contract-first.md`,
  `docs/adr/0006-node-nestjs-backend.md`

## Goal

Implement precise selected-month dashboard aggregates and reusable bounded
action queries without duplicating financial business rules.

## Non-Goals

- Charts, forecasting, reports/exports, materialized analytics.
- New actionable-list endpoint; existing operations remain authoritative.
- Frontend aggregation of paginated data.

## Current State

- Financial plans define the source entities, money representation, derived
  overdue, pending decisions, and paid date.
- OpenAPI already defines `DashboardSummary` and required list filters/sorts.
- No dashboard module/query service exists.

## Assumptions

- Dashboard is an orchestration/read module depending only on explicit
  application query contracts from service plans/monthly charges/payments.
- Summary aggregates run in a read-only repeatable-read transaction or a single
  SQL statement/CTE for internal consistency.
- No cache is added until measured need exists.

## Open Decisions

None.

## Proposed Changes

- Add dashboard controller/application query service and projections.
- Expose explicit aggregate/query ports from owning modules without exporting
  repositories.
- Implement exact selected reference-month and actual paid-month definitions
  using PostgreSQL numeric/date operations.
- Reuse charge list implementation for overdue/upcoming/recent query shapes.

## Contract Changes

None.

## Implementation Steps

1. Encode metric definitions as named query tests using a multi-month fixture.
2. Add owning-module application query contracts and infrastructure adapters.
3. Implement one consistent summary query and decimal-string response mapping.
4. Validate actionable filter/sort/limit behavior through existing operations.
5. Add authenticated controller and canonical validation/Problem behavior.
6. Add PostgreSQL/HTTP tests for empty/mixed months, cross-month payment,
   cancellation, overdue clock boundary, precision, and query count/performance.

## Verification

| Acceptance criterion                      | Verification                      |
| ----------------------------------------- | --------------------------------- |
| Metric definitions are exact              | Golden multi-month aggregate test |
| Empty month returns zeros                 | HTTP test                         |
| Cross-month payment affects received only | Seeded boundary test              |
| Canceled charge excluded from expected    | Aggregate regression test         |
| Overdue uses Sao Paulo date               | Injected-clock test               |
| Action lists are bounded/server-sorted    | SQL/HTTP assertions               |
| No repository boundary leak               | Import/dependency review          |

## Risks

- Similar-looking reference/payment months can be mixed. Mitigation: named SQL
  expressions and cross-month fixtures.
- Multiple queries can produce inconsistent fields. Mitigation: one statement or
  consistent snapshot.
- Aggregates can scan large tables later. Mitigation: month/status/payment-date
  indexes and query-plan assertions without premature caching.

## Expected Files

| Path                                                      | Action                        | Reason                            |
| --------------------------------------------------------- | ----------------------------- | --------------------------------- |
| `backend/src/dashboard/**`                                | Create                        | Dashboard API/orchestration       |
| `backend/src/{service-plans,monthly-charges,payments}/**` | Modify                        | Explicit query contracts/adapters |
| `backend/src/database/migrations/*-dashboard-indexes.ts`  | Create if query plans require | Read indexes only                 |
| `backend/src/app.module.ts`                               | Modify                        | Register dashboard module         |

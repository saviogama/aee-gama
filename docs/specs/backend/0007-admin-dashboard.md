# Backend Spec 0007: Admin Dashboard

Status: Draft

## References

- [`../../glossary.md`](../../glossary.md)
- [`../../api/openapi.yaml`](../../api/openapi.yaml)
- [`../../api/conventions.md`](../../api/conventions.md)
- [`../../adr/0004-backend-modular-structure.md`](../../adr/0004-backend-modular-structure.md)
- [`../../adr/0005-openapi-contract-first.md`](../../adr/0005-openapi-contract-first.md)
- Frontend behavior: [`../frontend/0002-admin-dashboard.md`](../frontend/0002-admin-dashboard.md)

## Goal

Provide authoritative monthly operational metrics while existing list
operations provide the dashboard's bounded actionable sections.

## API Operations

- `getDashboardSummary`
- Uses `listMonthlyCharges` for actionable lists; it does not duplicate that
  schema.

## Metric Definitions

For selected `month` (`YYYY-MM`):

- `activeServicePlans`: plans whose lifecycle covers the selected reference
  month and which were not canceled before that month;
- `activeServicePlansTrend`: exactly 12 chronological active-plan counts ending
  in the selected reference month, each using the same lifecycle rules as
  `activeServicePlans`;
- `expectedRevenue`: sum of non-canceled charges whose reference month is the
  selected month, plus total amounts from still-active plans in that month that
  have at least one session, a positive amount, and no generated charge. This
  exposes provisional revenue before closing without double counting; canceled
  plans and plans ended without charge contribute zero;
- `receivedRevenue`: sum of payments whose actual `paidOn` month is selected,
  regardless of charge reference month;
- `openCharges`: `OPEN` charges in the selected reference month;
- `overdueCharges`: those selected-month open charges whose due date is before
  the current Sao Paulo business date;
- `paidChargesForMonth`: `PAID` charges whose reference month is selected;

Zero is valid data. Money is aggregated as PostgreSQL numeric and serialized as
a two-decimal BRL string.

## Actionable Query Requirements

- Overdue: selected-month overdue charges sorted `dueDate,asc`.
- Upcoming: first five selected-month `OPEN`, non-overdue charges sorted
  `dueDate,asc`.
- Recent payments: first five charges paid in the selected actual-payment month
  sorted `paidOn,desc`.
- Apply filters/sorts/limits in PostgreSQL and return the standard existing
  operation contracts.

## Security And Consistency

- All operations require administrator bearer authentication.
- Validate month before querying and never coerce invalid values silently.
- `getDashboardSummary` executes its related aggregates against one consistent
  database snapshot so individual fields do not contradict one another.
- The frontend's separate list requests may complete independently; each is
  authoritative for its own query time.

## Acceptance Criteria

- Every metric follows the stated reference-month versus paid-month definition.
- The active-plan trend contains 12 chronological lifecycle-aware points ending
  in the selected month.
- Canceled charges do not contribute expected revenue.
- Empty months return zero-valued valid responses.
- Upcoming/recent list limits and server ordering are deterministic.
- Overdue uses the Sao Paulo business date and is not persisted.
- Tests cover provisional/current-month revenue, post-closing revenue without
  double counting, plans ended without charge, empty/mixed months, cross-month
  payments, canceled exclusions, date boundary, numeric precision, and
  authentication.

## Non-Goals

- chart presentation, forecasting, reports, exports;
- cached/materialized analytics in the initial implementation;
- financial collection or automatic reconciliation.

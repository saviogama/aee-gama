# Backend Spec 0004: Monthly Charge Management

Status: Draft

## References

- [`../../glossary.md`](../../glossary.md)
- [`../../api/openapi.yaml`](../../api/openapi.yaml)
- [`../../api/conventions.md`](../../api/conventions.md)
- [`../../adr/0004-backend-modular-structure.md`](../../adr/0004-backend-modular-structure.md)
- [`../../adr/0005-openapi-contract-first.md`](../../adr/0005-openapi-contract-first.md)
- Frontend behavior: [`../frontend/0005-monthly-charge-management.md`](../frontend/0005-monthly-charge-management.md)

## Goal

Query and resolve immutable monthly financial records created by calendar-month
service-plan closing.

## API Operations

- `listMonthlyCharges`
- `getMonthlyCharge`
- `cancelMonthlyCharge`

## Persistence

- monthly charges uniquely keyed by service plan, with child/plan ownership,
  reference month, description snapshot, effective sessions, decimal BRL
  amount, due date, persisted status, and timestamps.

`OVERDUE` is never persisted. It is derived when status is `OPEN` and due date
is before the current Sao Paulo business date.

## Requirements

### Charge Queries

- List uses zero-based pagination and supports the exact OpenAPI filters:
  reference month, child, status, derived overdue flag, actual paid month, and
  allowlisted sort values.
- Filtering/sorting/pagination happen in PostgreSQL; the server never paginates
  first and sorts in memory.
- Detail includes payment and receipt summaries when present.

### Immutability And Cancellation

- Every charge field is immutable after the closing job creates it.
- Only `OPEN` charges can be canceled. Cancellation is irreversible, retains the
  record for admin queries, clears derived overdue, and never changes the plan.
- Paid or canceled cancellation attempts return `409 STATE_CONFLICT`.

### Due And Overdue

- A charge for a closed month is due on the third calendar day of the following
  month.
- It remains non-overdue on days 1 through 3 and is derived as overdue from
  00:00 on day 4 in `America/Sao_Paulo`.
- No status-transition job is used for overdue behavior.

## Transaction And Concurrency Rules

- Charge creation is owned by the service-plan closing transaction.
- Cancel locks or compares the authoritative charge state; concurrent
  payment/cancellation cannot produce an invalid combination.
- Decimal values use PostgreSQL numeric and string mapping, never JavaScript
  binary floating-point arithmetic.

## Acceptance Criteria

- Charge snapshots and anchored due dates are correct.
- Filters, sorting, pagination, and derived overdue match the contract.
- Open/overdue charges can be paid or canceled but cannot be edited.
- Canceled charges remain administrative history and are excluded publicly.
- Tests cover creation integration, filters, overdue day-3/day-4 boundaries,
  immutability, payment races, and cancellation.

## Non-Goals

- manual charge creation, zero-session charges, partial payments, collection,
  per-session pricing;
- payment/cancellation reversal;
- changing historical session, amount, or service-description snapshots.

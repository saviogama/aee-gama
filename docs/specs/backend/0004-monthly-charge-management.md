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

Create and manage immutable-by-state monthly financial records, including the
monthly confirm/pause decision for open-ended plans.

## API Operations

- `listPendingMonthlyConfirmations`
- `confirmMonthlyService`
- `pauseMonthlyService`
- `listMonthlyCharges`
- `getMonthlyCharge`
- `updateMonthlyCharge`
- `cancelMonthlyCharge`

## Persistence

- monthly service decisions keyed uniquely by service plan/reference month;
- monthly pauses with optional reason and creation time;
- monthly charges with child/plan ownership, reference month, description and
  planned-session snapshots, effective sessions, decimal BRL amount, due date,
  persisted status, and timestamps.

`OVERDUE` is never persisted. It is derived when status is `OPEN` and due date
is before the current Sao Paulo business date.

## Requirements

### Pending Decisions

- A pending item exists for an open-ended plan whose lifecycle covered the
  selected month and which has no charge/pause decision for that month.
- Once a month becomes eligible, it remains discoverable until confirmed or
  paused, including after a later plan cancellation. Months after cancellation
  never become pending.
- Suggest sessions/amount from the most recent earlier serviced charge; fall
  back to current plan defaults when none exists.
- Confirmation requires a historically eligible plan/month, matching reference
  month, at least one effective session, and a strictly positive two-decimal
  BRL amount.
- Confirmation creates one `OPEN` charge using current plan description/planned
  sessions as snapshots and the plan anchor for the following-month due date.
- Pause creates no charge, accepts a nullable reason up to 500 characters, and
  does not end the plan.

### Charge Queries

- List uses zero-based pagination and supports the exact OpenAPI filters:
  reference month, child, status, derived overdue flag, actual paid month, and
  allowlisted sort values.
- Filtering/sorting/pagination happen in PostgreSQL; the server never paginates
  first and sorts in memory.
- Detail includes payment and receipt summaries when present.

### Update And Cancellation

- Only `OPEN` charges can change effective sessions or total amount, including
  after becoming overdue.
- Planned sessions, reference month, due date, plan/child ownership, and service
  description snapshots are immutable.
- Updated effective sessions remain at least one and amount remains positive.
- Only `OPEN` charges can be canceled. Cancellation is irreversible, retains the
  record for admin queries, clears derived overdue, and never changes the plan.
- Paid or canceled mutation attempts return `409 STATE_CONFLICT`.

## Transaction And Concurrency Rules

- Confirmation/pause compete for one unique monthly decision and are atomic.
- Update/cancel lock or compare the authoritative charge state; concurrent
  payment/cancellation cannot produce an invalid combination.
- Decimal values use PostgreSQL numeric and string mapping, never JavaScript
  binary floating-point arithmetic.

## Acceptance Criteria

- Pending derivation and suggestions follow the selected month and history.
- Exactly one confirmation or pause can win for a plan/month.
- Charge snapshots and anchored due dates are correct.
- Filters, sorting, pagination, and derived overdue match the contract.
- Open/overdue charges are editable; paid/canceled charges are immutable.
- Canceled charges remain administrative history and are excluded publicly.
- Tests cover long-pending decisions, fallback suggestions, races, validation,
  filters, overdue boundaries, edits, and cancellation.

## Non-Goals

- zero-session charges, partial payments, collection, per-session pricing;
- payment/cancellation reversal;
- changing historical planned-session or service-description snapshots.

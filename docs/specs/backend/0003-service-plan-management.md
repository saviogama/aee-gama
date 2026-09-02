# Backend Spec 0003: Service Plan Management

Status: Draft

## References

- [`../../glossary.md`](../../glossary.md)
- [`../../api/openapi.yaml`](../../api/openapi.yaml)
- [`../../api/conventions.md`](../../api/conventions.md)
- [`../../adr/0004-backend-modular-structure.md`](../../adr/0004-backend-modular-structure.md)
- [`../../adr/0005-openapi-contract-first.md`](../../adr/0005-openapi-contract-first.md)
- Frontend behavior: [`../frontend/0004-service-plan-management.md`](../frontend/0004-service-plan-management.md)

## Goal

Manage one non-recurring, calendar-month service plan per child, record its
dated sessions and total amount until month-end, and close it idempotently.

## API Operations

- `listServicePlans`
- `createServicePlan`
- `getCurrentServicePlan`
- `getServicePlan`
- `updateServicePlan`
- `cancelServicePlan`
- `archiveServicePlan`
- `closeServicePlans` (internal scheduler integration)

## Persistence

Persist service-plan UUID/child ownership, description, immutable start date,
non-null month-end date, nonnegative two-decimal BRL total amount, status, and
timestamps. Persist session dates as child rows with a unique
`(servicePlanId, sessionDate)` boundary.

Use a database uniqueness strategy that prevents more than one `ACTIVE` plan
per child even under concurrent requests.

## Requirements

### Creation

- Reject archived/unavailable children and a second active plan.
- Require only a nonblank description and valid start date from the current
  `America/Sao_Paulo` business month.
- Allow start days from the first through the penultimate calendar day,
  including dates before or after the current business date.
- Reject every creation attempt made on the month's last business day.
- Derive the immutable end date as the last calendar day of the start month,
  including leap-year February.
- In one transaction, create an active plan with no sessions and BRL 0.00. Do
  not create a monthly charge during plan creation.

### Update And Sessions

- Only an active plan whose end date is on or after the current Sao Paulo
  business date can be updated.
- Start and end dates are immutable.
- A full update replaces the description, nonnegative total amount, and set of
  session dates atomically.
- Every session date must be unique and fall inclusively between the plan start
  and end dates. Dates later than today are valid when still inside the plan.
- Each date represents exactly one effective session; the effective-session
  count is derived from the stored dates.
- After month-end, description, total amount, and sessions are immutable even
  if the closing job has not run yet.

### Lifecycle

- Cancellation changes an editable active plan to `CANCELED`, guarantees that
  no charge will be created, and preserves its administrative history.
- Every non-canceled plan remains active through its end date and becomes
  `ENDED` when the closing job processes it.
- Only `ENDED` or `CANCELED` plans may become `ARCHIVED`.
- Non-archived history includes active, ended, and canceled plans; archived
  history is returned only when requested.

### Month-End Closing

- An idempotent application job processes active plans only after their end
  date has passed.
- An external scheduler invokes the job through a dedicated secret-authenticated
  internal HTTP operation every day at 06:15 UTC (03:15 in Sao Paulo). The
  backend remains responsible for all business-date calculations.
- The application process does not own an in-process automated schedule. A
  trusted manual command remains available for recovery and local operation.
- When the plan has at least one session and a positive total amount, create one
  `OPEN` monthly charge that snapshots description, derived effective sessions,
  total amount, and a due date on day 3 of the following month.
- When sessions are empty or total amount is zero, create no charge and record
  the plan as ended without charge.
- Mark the plan `ENDED` in the same transaction as its optional charge.
- A unique charge-per-plan boundary prevents duplicate charges during retries
  or concurrent workers.
- Date/month logic uses `America/Sao_Paulo` calendar parts, never UTC conversion
  of date-only values.

## Transaction And Concurrency Rules

- Plan update, session replacement, cancellation, closing, and archive lock the
  current plan state and return
  `409 STATE_CONFLICT` for stale/invalid transitions.
- The active-plan uniqueness constraint, unique session date, and unique
  charge-per-plan constraints are the final race-safety boundaries.

## Acceptance Criteria

- A child cannot have two active plans under concurrent creation.
- Current-month and last-day creation rules use Sao Paulo time correctly.
- Month-end dates are correct for 30-day, 31-day, and leap/non-leap February.
- Session replacement is atomic, unique by date, and constrained to plan dates.
- Closing creates at most one immutable charge or ends without charge as
  required, and is idempotent under concurrency.
- Cancellation never creates a charge.
- Tests cover dates, cutoff, concurrency, sessions, zero-value closure,
  charge snapshots, lifecycle, and the closing job.

## Non-Goals

- simultaneous or recurring plans, configurable end month, day proration;
- changing start/end dates after creation or multiple sessions on one day;
- deleting plan history or rewriting closed charges;
- reusable plan templates.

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

Manage the single active service plan of a child, create its first monthly
charge, and preserve immutable monthly snapshots when plan defaults change.

## API Operations

- `listServicePlans`
- `createServicePlan`
- `getCurrentServicePlan`
- `getServicePlan`
- `updateServicePlan`
- `cancelServicePlan`
- `archiveServicePlan`
- `materializeFixedEndServicePlans` (internal scheduler integration)

## Persistence

Persist service-plan UUID/child ownership, description, immutable start date and
due-day anchor, nullable anchored end date, planned sessions, decimal BRL
default amount, status, and timestamps.

Use a database uniqueness strategy that prevents more than one `ACTIVE` plan
per child even under concurrent requests.

## Requirements

### Creation

- Reject archived/unavailable children and a second active plan.
- Require nonblank description, at least one planned session, and a strictly
  positive two-decimal BRL amount.
- `endMonth`, when present, cannot precede the start month.
- Derive end date from the start-day anchor, clamped to the last valid day of
  the end month.
- In one transaction, create the active plan and its first `OPEN` monthly charge
  for the start reference month, copying description, planned/effective
  sessions, amount, and calculated next-month due date.

### Update

- Only active plans can be updated.
- Start date and due-day anchor are immutable.
- Update description, end month, planned sessions, and default amount only for
  later monthly decisions/charges.
- Never rewrite an existing charge or receipt snapshot.

### Lifecycle

- Cancellation changes only an active plan to `CANCELED`, prevents later
  monthly creation, and preserves every existing charge/payment/receipt.
- A fixed-end plan remains active through its anchored end date and becomes
  `ENDED` after its final reference month has been materialized.
- Only `ENDED` or `CANCELED` plans may become `ARCHIVED`.
- Non-archived history includes active, ended, and canceled plans; archived
  history is returned only when requested.

### Fixed-End Monthly Materialization

- An idempotent application job creates each fixed-end plan's monthly charge at
  the beginning of its reference month through the final month.
- An external scheduler invokes the job through a dedicated secret-authenticated
  internal HTTP operation. The backend remains responsible for calculating the
  current `America/Sao_Paulo` reference month.
- The application process does not own an in-process automated schedule. A
  trusted manual command remains available for recovery and local operation.
- The job uses the plan defaults current at materialization time and the same
  snapshot/due-date rules as initial creation.
- A unique `(servicePlanId, referenceMonth)` decision boundary prevents duplicate
  charges during retries or concurrent workers.
- Date/month logic uses `America/Sao_Paulo` calendar parts, never UTC conversion
  of date-only values.

## Transaction And Concurrency Rules

- Creation plus first charge is atomic.
- Updates/cancellation/archive lock the current plan state and return
  `409 STATE_CONFLICT` for stale/invalid transitions.
- The active-plan uniqueness constraint and monthly decision uniqueness are the
  final race-safety boundaries.

## Acceptance Criteria

- A child cannot have two active plans under concurrent creation.
- Anchored end/due dates clamp correctly for short months and leap years.
- The first charge is created atomically with plan creation.
- Later default changes do not alter existing charges.
- Fixed-end monthly materialization is idempotent and includes the final month.
- Cancellation/archive transitions preserve financial history.
- Tests cover validation, anchors, concurrency, snapshots, lifecycle, and the
  monthly job.

## Non-Goals

- simultaneous plans, arbitrary due day, day proration;
- changing the start date/anchor;
- deleting plan history or rewriting charges;
- reusable plan templates.

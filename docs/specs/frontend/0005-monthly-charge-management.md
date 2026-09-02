# Spec 0005: Monthly Charge Management

Status: Draft

## References

- [`../../glossary.md`](../../glossary.md)
- [`../../api/openapi.yaml`](../../api/openapi.yaml)
- [`../../api/conventions.md`](../../api/conventions.md)
- [`../../adr/0001-frontend-domain-oriented-structure.md`](../../adr/0001-frontend-domain-oriented-structure.md)
- [`../../adr/0002-frontend-module-boundaries.md`](../../adr/0002-frontend-module-boundaries.md)
- [`../../adr/0003-separate-frontend-presentation-and-behavior.md`](../../adr/0003-separate-frontend-presentation-and-behavior.md)
- [`../../adr/0005-openapi-contract-first.md`](../../adr/0005-openapi-contract-first.md)

## Goal

Allow the administrator to review and resolve immutable monthly charges created
after service-plan month-end.

## Routes

- monthly-charge sections on the dashboard;
- `/admin/monthly-charges`
- `/admin/monthly-charges/:monthlyChargeId`

## API Operations

- `listMonthlyCharges`
- `getMonthlyCharge`
- `cancelMonthlyCharge`

## Requirements

### Charge Details

Show:

- child;
- service description;
- reference month;
- effective sessions;
- total amount;
- due date;
- current status;
- overdue indicator;
- payment and receipt when present.

### Immutability

- Effective sessions and total amount are read-only snapshots from the closed
  plan for open, overdue, paid, and canceled charges.
- Do not render a charge edit form or derive total from a per-session price.

### Cancellation

- Only unpaid charges can be canceled.
- Cancellation is irreversible and requires confirmation.
- Canceled charges remain visible to the administrator.
- Canceled charges must never be presented as public history.

### Status

- Display open, overdue, paid, and canceled states.
- Every charge is due on day 3 of the month after its reference month.
- Treat overdue as derived from an open charge starting on day 4 in Sao Paulo;
  no visible or background status-transition flow is required.

## Mock Scenarios

- open charge on days 1 through 3;
- overdue charge from day 4;
- paid immutable charge;
- canceled immutable charge;
- cancellation conflict;
- charge snapshot with effective sessions and total amount.

## Acceptance Criteria

- No pending-confirmation or monthly-pause section, action, copy, or request
  remains.
- Effective sessions and total amount are displayed but never editable.
- Day-3 open and day-4 overdue states are correct.
- Cancellation is irreversible and clearly confirmed.
- Tests cover immutable details, overdue derivation, payment entry points, and
  cancellation.

## Non-Goals

- zero-session monthly charges;
- manual monthly confirmation or pause;
- partial payments;
- automatic payment collection;
- per-session price calculation;
- cancellation reversal;
- payment reversal.

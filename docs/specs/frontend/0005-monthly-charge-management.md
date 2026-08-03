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

Allow the administrator to manage monthly charges, confirm continuation of
open-ended service plans, record monthly pauses, and resolve open or overdue
charges.

## Routes

- monthly-charge sections on the dashboard;
- `/admin/monthly-charges`
- `/admin/monthly-charges/:monthlyChargeId`

## API Operations

- `listPendingMonthlyConfirmations`
- `confirmMonthlyService`
- `pauseMonthlyService`
- `listMonthlyCharges`
- `getMonthlyCharge`
- `updateMonthlyCharge`
- `cancelMonthlyCharge`

## Requirements

### Pending Monthly Decisions

For every open-ended active service plan awaiting the selected month:

- show child and service description;
- prefill sessions and amount from the last serviced month;
- allow confirmation with at least one effective session;
- require a strictly positive total amount;
- allow recording a pause with an optional reason;
- keep undecided items pending indefinitely.

A pause does not create a monthly charge or end the service plan.

### Charge Details

Show:

- child;
- service description;
- reference month;
- planned sessions;
- effective sessions;
- total amount;
- due date;
- current status;
- overdue indicator;
- payment and receipt when present.

### Editing

- Planned sessions are read-only historical reference.
- Effective sessions and total amount are editable while unpaid.
- Total amount must remain strictly positive when edited.
- Editing remains allowed after the due date.
- Paid and canceled charges are read-only.
- Do not derive the total from a per-session price.

### Cancellation

- Only unpaid charges can be canceled.
- Cancellation is irreversible and requires confirmation.
- Canceled charges remain visible to the administrator.
- Canceled charges must never be presented as public history.

### Status

- Display open, overdue, paid, and canceled states.
- Treat overdue as derived from an open charge whose due date has passed.

## Mock Scenarios

- pending monthly confirmation;
- confirmation prefilled from a previous serviced month;
- monthly pause;
- open charge before due date;
- overdue editable charge;
- paid immutable charge;
- canceled immutable charge;
- cancellation conflict;
- validation for zero sessions.

## Acceptance Criteria

- Pending open-ended plans can be confirmed or paused.
- Confirmation creates a monthly charge with at least one effective session.
- Planned sessions remain visible and read-only.
- Effective sessions and amount can be edited until payment.
- Overdue unpaid charges remain editable.
- Paid and canceled charges cannot be edited.
- Cancellation is irreversible and clearly confirmed.
- Tests cover confirmation, pause, editing, overdue derivation, and cancellation.

## Non-Goals

- zero-session monthly charges;
- partial payments;
- automatic payment collection;
- per-session price calculation;
- cancellation reversal;
- payment reversal.

# Spec 0004: Service Plan Management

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

Allow the administrator to manage the single active service plan of a child and
its future monthly defaults without changing existing monthly charges.

## Routes

- service-plan section inside `/admin/children/:childId`
- optional focused route `/admin/service-plans/:servicePlanId`

## API Operations

- `createServicePlan`
- `listServicePlans`
- `getCurrentServicePlan`
- `getServicePlan`
- `updateServicePlan`
- `cancelServicePlan`
- `archiveServicePlan`

## Data

- free-text description;
- start date;
- optional end month;
- planned monthly sessions;
- default monthly amount.

The due-day anchor is derived from the start date and is not manually entered.

## Requirements

### Creation

- A child may have at most one active service plan.
- The first monthly charge is created immediately with the service plan.
- Planned sessions must be at least one.
- The default monthly amount must be greater than zero.
- When an end month is provided, the UI must not allow an arbitrary end day.
- The end month must not precede the start month.
- Display the derived final date before submission.
- Display the derived due-date rule before submission.

### End-Date Rule

- The end date preserves the start-day anchor.
- When that day does not exist in the end month, use the month's last valid day.
- The final active month still has its own normal monthly charge.
- Do not calculate charges proportionally by calendar days.

### Editing

- Allow changing planned sessions and default monthly amount for future months.
- Existing monthly charges must remain unchanged.
- Allow editing description and end month while the service plan is active.
- The start date and due-day anchor are immutable after creation.
- Clearly explain when a change affects only future monthly charges.

### Cancellation And Archive

- Cancellation prevents future monthly charges.
- Existing open, overdue, paid, or canceled charges remain unchanged.
- Cancellation is an explicit confirmed action.
- Archiving hides a completed or canceled plan without deleting history.
- Ended and canceled plans remain discoverable through service-plan history until
  archived; archived plans are hidden from the default history view.

## Mock Scenarios

- child without a service plan;
- active fixed-end service plan;
- active open-ended service plan;
- attempt to create a second active service plan;
- future-default update;
- end month with a shorter calendar month;
- cancellation with existing open charges;
- archived plan.

## Acceptance Criteria

- A service plan can be created from child details.
- The UI prevents more than one active plan.
- Start date drives due day and valid end date.
- Planned sessions cannot be zero.
- Future defaults can change without presenting existing charges as changed.
- Cancellation clearly preserves existing financial records.
- Tests cover derived dates, second-plan conflict, future-only updates, and cancellation.

## Non-Goals

- multiple simultaneous active service plans;
- arbitrary due-day selection;
- day-based proration;
- editing historical paid charges;
- automatic service-plan templates.

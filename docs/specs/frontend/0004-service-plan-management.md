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

Allow the administrator to create and manage one non-recurring calendar-month
service plan for a child, including dated sessions and its total amount.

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
- derived month-end date;
- session dates;
- total amount.

## Requirements

### Creation

- A child may have at most one active service plan.
- The creation form contains only description and start date.
- The start date must belong to the current Sao Paulo month and may be any date
  from its first through penultimate day, including a past or future date.
- Creating any plan on the current month's last day is forbidden.
- The UI displays the automatically derived last day of the start month.
- Creation starts with no sessions and total amount BRL 0.00 and does not create
  a charge.
- Do not show an end-month control or recurring-plan hints/copy anywhere.

### Session Calendar And Editing

- After creation, show one calendar for the plan's start month.
- Enable every day from the start date through the last day of that month,
  including future dates. Disable every earlier date and every date outside the
  plan month.
- Clicking an enabled day toggles exactly one session for that date.
- Show the effective-session count derived from selected days; do not provide a
  numeric sessions input.
- Allow editing description and a BRL total amount, which may remain zero.
- Keep calendar, description, and amount changes local until the administrator
  presses Save, then persist them together.
- Start and end dates are immutable after creation.
- Editing is allowed through the complete last day of the month. After that,
  show the plan read-only even before a delayed closing job completes.

### Cancellation And Archive

- Cancellation prevents future monthly charges.
- A canceled plan never creates a charge, regardless of sessions or amount.
- Cancellation is an explicit confirmed action.
- Archiving hides a completed or canceled plan without deleting history.
- Ended and canceled plans remain discoverable through service-plan history until
  archived; archived plans are hidden from the default history view.

## Mock Scenarios

- child without a service plan;
- active monthly plan with no sessions and zero amount;
- active plan with selected past/future dates and a total amount;
- attempt to create a second active service plan;
- current-month validation and last-day creation rejection;
- 30-day, 31-day, leap, and non-leap month ends;
- atomic save and update conflict after the cutoff;
- cancellation with recorded sessions;
- ended plan with and without a generated charge;
- archived plan.

## Acceptance Criteria

- A service plan can be created from child details.
- The UI prevents more than one active plan.
- Start date produces the correct month-end and creation bounds.
- Calendar toggling, one-session-per-date, future dates, save, and read-only
  cutoff are correct.
- Total amount begins at zero and supports nonnegative two-decimal BRL values.
- Cancellation clearly states that no charge will be generated.
- No recurring, end-month, planned-session, or monthly-default UI remains.
- Tests cover date bounds, month ends, calendar selection, save conflicts,
  closure states, second-plan conflict, and cancellation.

## Non-Goals

- multiple simultaneous active service plans;
- recurring plans, configurable end month, arbitrary due day;
- day-based proration;
- multiple sessions per date or editing closed plans/charges;
- automatic service-plan templates.

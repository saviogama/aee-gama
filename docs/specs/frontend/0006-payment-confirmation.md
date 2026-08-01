# Spec 0006: Payment Confirmation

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

Allow the administrator to irreversibly confirm receipt of the full amount of an
open or overdue monthly charge.

## Context

Payment occurs outside the system. This workflow records that the administrator
received it.

## API Operation

- `confirmMonthlyChargePayment`

## Requirements

### Eligibility

- Only open or overdue charges may be paid.
- Canceled or already paid charges cannot enter the workflow.
- The payment amount is always the full current monthly-charge amount.
- Partial payment input must not exist.

### Confirmation

Before submission, show:

- child;
- reference month;
- effective sessions;
- total amount;
- due date;
- selected actual payment date;
- receipt-generation notice.

The administrator must choose the actual payment date.

Allow today or a past date. Do not allow a future date.

Require an explicit irreversible confirmation stating that:

- the payment cannot be edited or reversed in the application;
- the monthly charge becomes immutable;
- a receipt is generated from the current data;
- correction after confirmation requires direct database intervention.

Use a high-friction confirmation appropriate to the risk. Do not rely only on a
generic button label.

### Result

After success:

- show the paid state;
- expose the generated receipt;
- invalidate affected dashboard and monthly-charge queries;
- prevent repeated submission.

## Mock Scenarios

- successful payment today;
- successful past-date payment;
- future-date validation;
- already-paid conflict;
- canceled-charge conflict;
- unexpected server error;
- slow submission preventing duplicates.

## Acceptance Criteria

- Payment confirmation is available only for open or overdue charges.
- The user sees all immutable financial data before confirming.
- Future payment dates are rejected.
- Explicit irreversible consent is required.
- Successful confirmation updates the charge and exposes the receipt.
- Duplicate confirmation is prevented.
- Tests cover eligibility, irreversible warning, date validation, conflict, and success.

## Non-Goals

- payment processing;
- partial payments;
- payment reversal;
- payment editing;
- refunds;
- automatic reconciliation.

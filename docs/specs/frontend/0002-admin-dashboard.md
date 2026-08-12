# Spec 0002: Admin Dashboard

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

Provide an operational monthly overview that lets the administrator identify
what requires attention without unnecessary navigation.

## Route

- `/admin`

## API Operations

- `getDashboardSummary`
- `listPendingMonthlyConfirmations`
- `listMonthlyCharges`

## Requirements

### Period

- Open on the current month.
- Allow navigation to previous and next months.
- Keep the selected month in the URL.
- Format dates and money for `pt-BR`.

### Summary

Display six cards in two desktop rows:

1. active service plans and a 12-month active-plan trend ending in the selected
   month;
2. expected revenue, received revenue, open charge count, and count of charges
   for the selected month already paid.

The trend is operational context for the active-plan metric. Its color indicates
whether the last point increased, decreased, or remained stable against the
previous month. Open charge count includes overdue charges because overdue is a
derived state of an open charge.

### Actionable Content

Display actionable sections in this order:

1. open charges approaching their due date;
2. overdue charges;
3. recent payments;
4. pending monthly confirmations.

Overdue and pending section headings include their direct counts. Upcoming,
overdue, recent-payment, and pending items use neutral, urgent red, positive
green, and pending amber treatments respectively.

Each item must link directly to the relevant child, service plan, or monthly
charge action.

The dashboard should solve common daily work in one screen. Use drawers, dialogs,
or inline actions when they reduce unnecessary page changes without hiding
important context.

### States

Provide clear:

- loading;
- empty;
- partial-data;
- error;
- retry states.

A zero value is valid data and must not appear as a loading or error state.

## Mock Scenarios

- current month with mixed financial states;
- month with no charges;
- pending confirmations;
- overdue charges;
- partial empty sections;
- API failure.

## Acceptance Criteria

- The current month is selected by default.
- Changing the month refreshes all dependent dashboard data.
- Expected and received revenue use their distinct definitions.
- The active-plan trend contains 12 chronological points ending in the selected
  month and clearly communicates increase, decrease, or stability.
- Open charges include overdue charges.
- Pending and overdue work is visible without navigating elsewhere.
- Every actionable item opens the correct workflow.
- The layout is desktop-first and remains usable on smaller screens.
- Tests cover month navigation, empty state, metrics, and actionable sections.

## Non-Goals

- advanced financial reports;
- charts without an operational purpose beyond the active-plan trend;
- exports;
- financial forecasting;
- automatic collection.

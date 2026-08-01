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

Display at least:

- active service plans;
- expected revenue for charges in the selected reference month;
- received revenue for payments actually received in the selected month;
- open charge count;
- overdue charge count;
- count of charges for the selected month already paid;
- pending monthly confirmations.

### Actionable Content

Prioritize:

1. pending monthly confirmations;
2. overdue charges;
3. open charges approaching their due date;
4. recent payments.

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
- Pending and overdue work is visible without navigating elsewhere.
- Every actionable item opens the correct workflow.
- The layout is desktop-first and remains usable on smaller screens.
- Tests cover month navigation, empty state, metrics, and actionable sections.

## Non-Goals

- advanced financial reports;
- charts without an operational purpose;
- exports;
- financial forecasting;
- automatic collection.

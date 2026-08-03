# Monthly Charge Management Implementation Plan

Status: Implemented
Approval date: 2026-08-03
Completion date: 2026-08-03

## References

- Specification: `docs/specs/frontend/0005-monthly-charge-management.md`
- Previously approved plan that introduced the current destination workflow:
  `docs/plans/frontend/0002-admin-dashboard.md`
- Workflow and stack:
  - `docs/workflow.md`
  - `docs/stack.md`
- Domain and API:
  - `docs/glossary.md`
  - `docs/api/conventions.md`
  - `docs/api/openapi.yaml` operations
    `listPendingMonthlyConfirmations`, `confirmMonthlyService`,
    `pauseMonthlyService`, `listMonthlyCharges`, `getMonthlyCharge`,
    `updateMonthlyCharge`, and `cancelMonthlyCharge`
  - `docs/api/openapi.yaml` schemas `PendingMonthlyConfirmation`,
    `MonthlyConfirmationInput`, `MonthlyPauseInput`, `MonthlyPause`,
    `MonthlyChargeSummary`, `MonthlyCharge`, `MonthlyChargeUpdate`,
    `MonthlyChargePage`, `MonthlyChargeStatus`, `Money`, `YearMonth`,
    `Payment`, `ReceiptSummary`, and `Problem`
- Accepted ADRs:
  - `docs/adr/0001-frontend-domain-oriented-structure.md`
  - `docs/adr/0002-frontend-module-boundaries.md`
  - `docs/adr/0003-separate-frontend-presentation-and-behavior.md`
  - `docs/adr/0005-openapi-contract-first.md`
- Relevant code and configuration:
  - `frontend/package.json`
  - `frontend/src/app/routes/AppRoutes.tsx`
  - `frontend/src/domains/auth/components/AdminShell.tsx`
  - `frontend/src/domains/dashboard/components/DashboardPage.tsx`
  - `frontend/src/domains/dashboard/hooks/use-dashboard.ts`
  - `frontend/src/domains/dashboard/index.ts`
  - `frontend/src/domains/monthly-charges/index.ts`
  - `frontend/src/domains/monthly-charges/components/MonthlyChargesPage.tsx`
  - `frontend/src/domains/monthly-charges/components/MonthlyChargeDetailPage.tsx`
  - `frontend/src/domains/monthly-charges/components/MonthlyCharges.stories.tsx`
  - `frontend/src/domains/monthly-charges/hooks/use-monthly-charges.ts`
  - `frontend/src/domains/monthly-charges/services/monthly-charge-api.ts`
  - `frontend/src/domains/monthly-charges/types/monthly-charge.ts`
  - `frontend/src/domains/monthly-charges/utils/schemas.ts`
  - `frontend/src/domains/monthly-charges/monthly-charges.test.tsx`
  - `frontend/src/shared/api/generated/schema.ts`
  - `frontend/src/shared/api/mocks/handlers.ts`
  - `frontend/src/shared/api/mocks/handlers.test.ts`
  - `frontend/src/shared/services/http.ts`
  - `frontend/src/shared/utils/month.ts`
  - `frontend/src/test/setup.ts`

## Goal

Complete and harden the existing Brazilian Portuguese monthly-charge workflow
so an authenticated administrator can resolve each open-ended plan's monthly
decision, browse every charge for the selected reference month, inspect full
charge details, edit open or overdue charges without changing planned-session
history, and irreversibly cancel an unpaid charge. Paid and canceled charges
remain visible but immutable, and all behavior is exercised through the
OpenAPI-aligned HTTP boundary.

## Non-Goals

- Payment confirmation, reversal, partial payment, receipt detail/download, or
  public-history implementation; those belong to specs 0006-0008. Existing
  approved payment controls on charge detail remain intact.
- Service-plan creation, editing, cancellation, or archival.
- Automatic collection, per-session price calculation, or deriving total amount
  from session counts.
- Zero-session charges or reversal of a monthly pause or charge cancellation.
- Backend implementation, advanced financial reporting, bulk actions, exports,
  a new production dependency, or a general-purpose form/data-table framework.

## Current State

- The approved dashboard plan already introduced the protected
  `/admin/monthly-charges` and `/admin/monthly-charges/:monthlyChargeId` routes,
  dashboard links, the `monthly-charges` domain, generated-type-backed response
  aliases, Axios services, TanStack Query hooks, React Hook Form/Zod forms, MSW
  handlers, two integration tests, and basic Storybook entries.
- The selected month is canonicalized in the URL and dashboard pending/charge
  links preserve the month. A `servicePlanId` query parameter focuses a pending
  decision, and a stale identifier recovers to the normal list.
- Confirmation is prefilled from the contracted suggestions and locally rejects
  fewer than one effective session. Pause accepts an optional reason. Successful
  decisions invalidate dashboard, pending, list, and detail query families.
- The charge page currently requests page zero with size 100 and renders no
  pagination controls. Charges beyond that first page are undiscoverable, which
  can violate the requirement that canceled charges remain visible.
- Charge detail displays the required service, month, sessions, amount, due date,
  status, payment, and receipt summary. It exposes edit and cancellation only
  for persisted `OPEN` status, so overdue open charges remain editable and paid
  or canceled charges are read-only.
- Status rendering checks the returned `overdue` flag before persisted status.
  The OpenAPI response already supplies the derived flag, but inconsistent data
  could incorrectly label a paid or canceled charge as overdue. The frontend
  should render overdue only for `OPEN && overdue` and leave derivation itself
  authoritative at the API boundary.
- The forms show generic mutation failures. They do not map contracted field
  errors, distinguish a cancellation/state conflict, reconcile authoritative
  state after a conflict, or provide clear success feedback for edits.
- Service request inputs are handwritten structural types rather than aliases of
  the generated operation request bodies. This weakens ADR 0005's requirement
  that transport models come from OpenAPI.
- The MSW fixtures cover open, overdue, and paid charges, but not a canceled
  detail. They hard-code overdue state, do not implement page metadata beyond a
  sliced first page, and do not enforce zero-session, money, or pause-reason
  validation. Confirmation incorrectly copies `effectiveSessions` into
  `plannedSessions` and creates a same-month due date instead of preserving the
  service-plan snapshot and following-month due-date rule.
- Existing monthly-charge tests only verify focused-decision rendering and the
  separate payment consent rule. They do not execute confirmation, pause, edit,
  overdue, cancellation, conflict, immutable-state, or pagination workflows.
  Stories do not define the mock scenarios required by the specification.
- The OpenAPI operations contain the needed success types and core `409`/`422`
  responses. Error coverage remains incomplete for an unavailable service plan
  or charge, and `pauseMonthlyService` does not document `422` despite the
  request's 500-character reason constraint.
- `Money` permits signed decimal values while the current forms reject negatives
  but allow zero. Neither the specification nor glossary defines whether a
  monthly charge total may be zero, so this cannot be resolved silently.
- ADR 0002 is wrapped in malformed Markdown fencing, but its readable accepted
  dependency direction remains `app -> domains -> shared`. Repairing the ADR is
  unrelated to this feature.

## Assumptions

- The approved URL model remains: `?month=YYYY-MM` selects a reference month and
  an optional `servicePlanId=<uuid>` focuses a pending decision. Missing or
  invalid months are replaced with the current `America/Sao_Paulo` month.
- User-facing text, validation, and errors use Brazilian Portuguese. Code and
  transport names use English; money is a BRL decimal string; calendar dates and
  months are never converted through UTC timestamps.
- The API-provided `overdue` value is authoritative derived data. Presentation
  labels a charge overdue only when `status === "OPEN" && overdue`; it does not
  independently recalculate business status from the browser clock.
- Pending items remain available across navigation and reload until a successful
  confirmation or pause. Closing a focused form is not a decision and sends no
  mutation.
- Confirmation preserves the plan's monthly `plannedSessions` snapshot even
  when the administrator chooses a different effective-session count. A pause
  creates only a pause record and no charge.
- Mutation controls are single-flight. A failure preserves entered values and
  current detail; a state conflict refetches authoritative pending/detail data
  while explaining that another action may have resolved the item.
- Cancellation uses an explicit in-page confirmation step. The API's successful
  canceled charge is cached immediately, then related list/dashboard queries
  are invalidated; there is no optimistic cancellation or undo.
- Existing payment behavior from the approved dashboard plan is regression-only
  context. Monthly-charge changes must not expose payment controls for paid or
  canceled records or alter the payment contract.
- No component, hook, or service branches on mock mode. MSW remains the network
  boundary for development, tests, and Storybook.

## Open Decisions

None. Approval resolves the draft recommendations: monthly charge totals are
strictly positive, and the selected-month list uses URL-backed zero-based
pagination with the existing API page contract.

## Proposed Changes

### Contract and generated transport

- **Change:** Document the approved strictly-positive monthly-charge amount rule
  in the specification and OpenAPI request schemas. Add the
  missing `404` responses for mutations targeting unavailable plans/charges and
  `422` for pause validation, retain `409` for state conflicts, then regenerate
  frontend types.
- **Reason:** Validation and error behavior must be contract-defined before the
  application and network mocks implement it.
- **Relevant files:** `docs/specs/frontend/0005-monthly-charge-management.md`,
  `docs/api/openapi.yaml`, `frontend/src/shared/api/generated/schema.ts`.
- **Applicable constraints:** ADR 0005 contract-first order; stable operation
  IDs; additive error responses; generated transport types; ISO calendar
  values; approved BRL decimal-string representation; no frontend-only schema.

### Monthly-charge services and behavior

- **Change:** Derive request, response, query-parameter, and status types from
  generated operations/components; make list pagination explicit; include page
  in Query keys; centralize cache reconciliation/invalidation; add Problem and
  field-error mapping; and reuse the shared month shift utility.
- **Reason:** Keep transport, React orchestration, and pure behavior separated
  while closing contract drift and first-page-only behavior.
- **Relevant files:** `frontend/src/domains/monthly-charges/{types,services,hooks,utils}/**`
  and `frontend/src/domains/monthly-charges/index.ts`.
- **Applicable constraints:** ADRs 0001-0003; components do not call Axios;
  server state stays in TanStack Query; domain code imports other domains only
  through public barrels; no manually redefined transport models.

### Pending decisions and monthly list

- **Change:** Preserve URL month/focus behavior, suggested prefill, optional
  pause reason, independent loading/error/empty states, and dashboard return
  context. Add the approved page navigation, accessible mutation success/error
  feedback, field-error mapping, and conflict recovery. Keep every persisted
  status visible in the selected month's charge list.
- **Reason:** Complete both decision paths and guarantee discoverability without
  losing the dashboard's direct-action workflow.
- **Relevant files:** `frontend/src/domains/monthly-charges/components/MonthlyChargesPage.tsx`
  and supporting hooks, schemas, services, tests, and stories.
- **Applicable constraints:** At least one effective session; confirmation uses
  suggestions only as editable defaults; pause creates no charge and does not
  end the plan; undecided items remain pending; pagination is server-driven.

### Detail, edit, status, and cancellation

- **Change:** Render overdue only for open charges; preserve all required
  historical/payment/receipt fields; reset and reconcile edit forms from
  authoritative detail; surface field validation and edit success; keep open
  and overdue edits available; and make cancellation confirmation, conflict,
  success, and immutable result explicit.
- **Reason:** Status precedence and concurrent state changes must never expose
  illegal edits or mislabel paid/canceled records.
- **Relevant files:**
  `frontend/src/domains/monthly-charges/components/MonthlyChargeDetailPage.tsx`
  and supporting hooks, schemas, error utilities, tests, and stories.
- **Applicable constraints:** Planned sessions are never submitted; total is not
  calculated from sessions; only `OPEN` is mutable/cancelable; due date does not
  disable editing; cancellation is irreversible; existing payment controls are
  preserved but otherwise out of scope.

### Network mocks, scenarios, and coverage

- **Change:** Give monthly charges an explicit resettable mock state; add
  pending/pause, open, overdue, paid, canceled, conflict, validation, empty, and
  paginated scenarios; derive mock overdue flags from persisted status/due date
  against a fixed business date; preserve planned-session and due-date rules on
  confirmation; and verify every referenced operation at the HTTP boundary.
- **Reason:** Current fixtures can pass shallow UI checks while violating the
  domain and OpenAPI behavior the UI depends on.
- **Relevant files:** `frontend/src/shared/api/mocks/handlers.ts`,
  `frontend/src/shared/api/mocks/handlers.test.ts`, `frontend/src/test/setup.ts`,
  `frontend/src/domains/monthly-charges/monthly-charges.test.tsx`, and
  `frontend/src/domains/monthly-charges/components/MonthlyCharges.stories.tsx`.
- **Applicable constraints:** MSW responses use generated types and documented
  statuses; state resets after every test; a pause adds no charge; cancellation
  does not delete; paid/canceled fixtures remain immutable; no application mock
  branches.

## Contract Changes

- Constrain `MonthlyConfirmationInput.totalAmount` and
  `MonthlyChargeUpdate.totalAmount` to the existing positive BRL amount schema,
  without changing stored/displayed `Money` response shapes.
- Add documented `404 NotFound` responses to `confirmMonthlyService`,
  `pauseMonthlyService`, `updateMonthlyCharge`, and `cancelMonthlyCharge` when
  the target resource is unavailable.
- Add documented `422 ValidationError` to `pauseMonthlyService` for invalid
  input such as a reason longer than 500 characters.
- Add only frontend URL state for pagination:
  `/admin/monthly-charges?month=YYYY-MM&page=<zero-based-page>`; no new API
  parameter is needed.
- Persisted data, events, environment configuration, and external integrations:
  None.

## Implementation Steps

1. Update the specification and OpenAPI validation/error responses, then
   regenerate transport types. **Expected outcome:** the approved total rule and
   all important mutation failures are explicit before code. **Affected files:**
   spec, OpenAPI, generated schema. **Dependencies:** approved plan.
   **Tests/docs:** targeted contract review,
   `npm run generate:api`, and `npm run check:api`.
2. Refactor monthly-charge type aliases and services to use generated operation
   inputs/query parameters, and add typed pagination and Problem mapping.
   **Expected outcome:** no handwritten transport request models remain and
   each service maps exactly to its operation. **Affected modules:** monthly-
   charge types/services/utils. **Dependencies:** Step 1. **Tests:** request path,
   parameters, body, status/error, and decimal mapping tests.
3. Update Query hooks for page-aware keys, canonical URL state, mutation cache
   reconciliation, cross-domain public-key invalidation, and conflict refetch.
   **Expected outcome:** month/page/focus transitions never show stale data and
   successful or concurrent mutations update every operational view. **Affected
   modules:** monthly-charge hooks/barrel and dashboard public key usage.
   **Dependencies:** Step 2. **Tests:** keys, page reset on month change,
   invalidation, authoritative success state, and conflict recovery.
4. Replace the monthly mock shortcuts with contract-valid resettable scenarios
   and page behavior. **Expected outcome:** confirmation snapshots planned
   sessions, effective sessions, amount, and following-month due date correctly;
   pause creates no charge; overdue is derived; all four display states and
   validation/conflict responses are available. **Affected files:** MSW handlers,
   handler tests, test reset setup. **Dependencies:** Step 1. **Tests:** each of
   the seven referenced operations, boundary validation, pagination metadata,
   immutable states, cancellation conflict, and reset isolation.
5. Complete the pending-decision and charge-list UI with the approved pagination,
   accessible feedback, mapped validation, duplicate-submit guards, and stale
   focus/conflict recovery. **Expected outcome:** confirmation and pause can be
   completed from normal or dashboard-focused entry, while closing remains a
   non-decision. **Affected files:** list component, hooks, schemas, tests,
   stories. **Dependencies:** Steps 2-4. **Tests:** prefill from last serviced
   month, zero sessions, amount rule, pause with/without reason, no-charge pause,
   conflict, loading/error/empty, month/page navigation, and all-status pages.
6. Complete charge detail/edit/cancellation behavior and feedback. **Expected
   outcome:** every required field is visible; planned sessions remain read-only;
   open/overdue edits work after due date; paid/canceled controls are absent;
   cancellation requires confirmation and produces an immutable visible record.
   **Affected files:** detail component, hooks, schemas/errors, tests, stories.
   **Dependencies:** Steps 2-4. **Tests:** open, derived overdue, paid, canceled,
   edit success/validation/conflict, no amount derivation, cancellation cancel/
   confirm/single-flight/success/conflict, payment/receipt display regression.
7. Add focused Storybook network scenarios and complete route/dashboard
   regressions, then run the verification matrix. **Expected outcome:** every
   specification mock scenario is inspectable and all acceptance criteria pass
   without auth, dashboard, service-plan, or payment regression. **Affected
   files:** monthly stories/tests and existing route/handler tests as needed.
   **Dependencies:** Steps 4-6. **Documentation:** keep the approved spec,
   contract, and final implementation plan synchronized.

## Verification

All npm commands run from `frontend/` unless stated otherwise.

| Acceptance criterion                                                           | Verification                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pending open-ended plans can be confirmed or paused                            | Integration tests enter from both list and dashboard-focused URLs, submit confirmation and pause, assert exact operation bodies, pending removal, query invalidation, duplicate prevention, and recoverable conflict; handler tests assert pause creates no charge.                 |
| Confirmation creates a monthly charge with at least one effective session      | Form test asserts zero blocks the request and displays Portuguese validation; success test asserts at least one effective session plus preserved planned-session snapshot, chosen amount, reference month, and derived following-month due date; handler bypass test returns `422`. |
| Planned sessions remain visible and read-only                                  | Detail test asserts the planned-session value has no editable control and an edit request contains only effective sessions and total amount.                                                                                                                                        |
| Effective sessions and amount can be edited until payment                      | Open-charge test changes each field independently/together, asserts exact `PATCH`, authoritative success rendering, validation mapping, and no per-session calculation.                                                                                                             |
| Overdue unpaid charges remain editable                                         | Mock derivation test covers `OPEN` before/after the fixed business date; detail test opens an overdue charge, asserts the overdue label and enabled edit/cancel controls, and completes an edit after the due date.                                                                 |
| Paid and canceled charges cannot be edited                                     | Parameterized detail tests assert correct status, payment/receipt when present, and absence of edit/cancel controls and mutation requests for paid/canceled fixtures, even if an inconsistent overdue flag is supplied.                                                             |
| Cancellation is irreversible and clearly confirmed                             | Interaction test asserts no request before confirmation, cancel/back behavior, pending single-flight state, successful immutable canceled result retained in list/detail, and specific `409` conflict recovery with no undo control.                                                |
| Tests cover confirmation, pause, editing, overdue derivation, and cancellation | `npm test -- --run`; monthly domain and MSW handler suites explicitly cover all five workflows plus validation, pagination, reset isolation, and immutable states.                                                                                                                  |
| Contract, generated types, formatting, and existing behavior remain sound      | `npm run check:api`, `npm run lint`, `npm run format:check`, `npm test -- --run`, `npm run build`, `npm run build-storybook`, and repository-root `git diff --check`.                                                                                                               |

## Risks

- **The feature already overlaps approved dashboard and payment work.**
  Mitigation: preserve existing routes, dashboard link contracts, and payment
  controls; change only monthly-charge behavior needed by Spec 0005 and add
  regressions at the overlap.
- **Client and server can disagree about overdue state around midnight.**
  Mitigation: treat the contracted API flag as authoritative, gate it by `OPEN`,
  and test derivation in the mock/API boundary against an explicit Sao Paulo
  business date rather than the browser clock.
- **A mutation can race with payment, cancellation, or another monthly
  decision.** Mitigation: disable duplicate local submissions, keep `409`
  authoritative, refetch current state, remove illegal controls, and explain the
  conflict without retrying an irreversible action automatically.
- **Pagination changes can break dashboard focus or return context.**
  Mitigation: keep month, page, and optional service-plan focus as independent
  URL parameters; reset page only when the selected month changes; cover deep
  links and browser navigation.
- **Stateful MSW scenarios can leak between suites.** Mitigation: one explicit
  monthly-charge reset factory, immutable seed inputs, and reset-isolation tests.
- **The amount decision could silently create a frontend-only business rule.**
  Mitigation: resolve it in the specification/OpenAPI first and generate all
  transport types before application changes.

## Expected Files

Exact component filenames may be split during implementation without changing
the responsibilities or scope described above.

| Path                                                                          | Action             | Reason                                                                    |
| ----------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------- |
| `docs/specs/frontend/0005-monthly-charge-management.md`                       | Modify             | Record the approved total-amount rule.                                    |
| `docs/api/openapi.yaml`                                                       | Modify             | Align amount validation and complete monthly mutation errors.             |
| `frontend/src/shared/api/generated/schema.ts`                                 | Modify (generated) | Synchronize transport types with OpenAPI.                                 |
| `frontend/src/domains/monthly-charges/index.ts`                               | Modify if needed   | Preserve a narrow public page/cache interface.                            |
| `frontend/src/domains/monthly-charges/types/monthly-charge.ts`                | Modify             | Replace or extend aliases with generated operation/component types.       |
| `frontend/src/domains/monthly-charges/services/monthly-charge-api.ts`         | Modify             | Use generated request/query types and page-aware reads.                   |
| `frontend/src/domains/monthly-charges/hooks/use-monthly-charges.ts`           | Modify             | Coordinate URL pagination, queries, mutations, cache, and conflicts.      |
| `frontend/src/domains/monthly-charges/utils/schemas.ts`                       | Modify             | Match approved amount/session/pause validation.                           |
| `frontend/src/domains/monthly-charges/utils/errors.ts`                        | Create             | Map Problem status and field errors without presentation coupling.        |
| `frontend/src/domains/monthly-charges/components/MonthlyChargesPage.tsx`      | Modify             | Complete pending decisions, feedback, status list, and pagination.        |
| `frontend/src/domains/monthly-charges/components/MonthlyChargeDetailPage.tsx` | Modify             | Complete status-safe detail, edit, and irreversible cancellation.         |
| `frontend/src/domains/monthly-charges/components/MonthlyCharges.stories.tsx`  | Modify             | Add every required network-backed scenario.                               |
| `frontend/src/domains/monthly-charges/monthly-charges.test.tsx`               | Modify             | Cover every Spec 0005 workflow and edge case.                             |
| `frontend/src/shared/api/mocks/handlers.ts`                                   | Modify             | Implement contract-valid monthly fixtures, transitions, and pagination.   |
| `frontend/src/shared/api/mocks/handlers.test.ts`                              | Modify             | Verify monthly operations, validation, derivation, and state transitions. |
| `frontend/src/test/setup.ts`                                                  | Modify             | Reset monthly-charge mock state independently.                            |

## Completion Report

### Changes

- Updated the specification and OpenAPI contract for strictly positive monthly
  totals and documented mutation `404`/`422` responses; regenerated transport
  types.
- Implemented generated-type services, URL-backed month/page state, typed
  Problem mapping, cache reconciliation, and conflict refetch behavior.
- Completed pending confirmation/pause, paginated list, status-safe detail/edit,
  and irreversible cancellation workflows with Brazilian Portuguese validation
  and feedback.
- Replaced monthly MSW shortcuts with resettable contract-valid fixtures and
  HTTP-boundary coverage for pending, pause, open, overdue, paid, canceled,
  validation, conflict, empty, and paginated scenarios.
- Added focused integration tests and network-backed Storybook scenarios.

### Verification

All planned verification passed:

- `npm run check:api`
- `npm run lint`
- `npm run format:check`
- `npm test -- --run` (8 files, 51 tests)
- `npm run build`
- `npm run build-storybook`
- repository-root `git diff --check`

The Storybook build required the approved filesystem-access retry because the
initial sandboxed run could not read Storybook's generated cache; the retry
completed successfully.

### Plan Deviations

None. The Storybook retry used broader filesystem access only to complete the
planned verification; it did not change the approved design or scope.

### Unresolved Issues

None.

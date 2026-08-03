# Payment Confirmation Implementation Plan

Status: Implemented

Approval date: 2026-08-03
Completion date: 2026-08-03

## References

- Specification: `docs/specs/frontend/0006-payment-confirmation.md`
- Adjacent receipt scope: `docs/specs/frontend/0007-receipts.md`
- Previously implemented plans:
  - `docs/plans/frontend/0002-admin-dashboard.md`
  - `docs/plans/frontend/0005-monthly-charge-management.md`
- Domain and API:
  - `docs/glossary.md`
  - `docs/api/conventions.md`
  - `docs/api/openapi.yaml` operations `confirmMonthlyChargePayment`,
    `getMonthlyCharge`, `listMonthlyCharges`, and `getDashboardSummary`
  - `docs/api/openapi.yaml` schemas `PaymentInput`, `PaymentConfirmation`,
    `Payment`, `MonthlyCharge`, `Receipt`, `ReceiptSummary`, and `Problem`
- Accepted ADRs:
  - `docs/adr/0001-frontend-domain-oriented-structure.md`
  - `docs/adr/0002-frontend-module-boundaries.md`
  - `docs/adr/0003-separate-frontend-presentation-and-behavior.md`
  - `docs/adr/0005-openapi-contract-first.md`
- Relevant code:
  - `frontend/package.json`
  - `frontend/src/app/routes/AppRoutes.tsx`
  - `frontend/src/domains/dashboard/index.ts`
  - `frontend/src/domains/dashboard/hooks/use-dashboard.ts`
  - `frontend/src/domains/monthly-charges/index.ts`
  - `frontend/src/domains/monthly-charges/components/MonthlyChargeDetailPage.tsx`
  - `frontend/src/domains/monthly-charges/components/MonthlyCharges.stories.tsx`
  - `frontend/src/domains/monthly-charges/hooks/use-monthly-charges.ts`
  - `frontend/src/domains/monthly-charges/services/monthly-charge-api.ts`
  - `frontend/src/domains/monthly-charges/types/monthly-charge.ts`
  - `frontend/src/domains/monthly-charges/utils/errors.ts`
  - `frontend/src/domains/monthly-charges/utils/schemas.ts`
  - `frontend/src/domains/monthly-charges/monthly-charges.test.tsx`
  - `frontend/src/shared/api/generated/schema.ts`
  - `frontend/src/shared/api/mocks/handlers.ts`
  - `frontend/src/shared/api/mocks/handlers.test.ts`
  - `frontend/src/shared/utils/month.ts`
  - `frontend/src/test/setup.ts`

## Goal

Complete the authenticated monthly-charge detail workflow so an administrator
can confirm receipt of the full current amount of an open or overdue charge,
using today or a past actual payment date and explicit irreversible consent.
Success must immediately render the authoritative paid, immutable charge and
the generated receipt result, refresh every affected operational query, and
allow no duplicate confirmation.

## Non-Goals

- Processing money, collecting a partial amount, reconciliation, refunds,
  payment editing, reversal, or correction UI.
- Implementing the receipt detail route, immutable receipt rendering, or PDF
  download from Spec 0007.
- Changing monthly-charge creation, editing, cancellation, list pagination,
  dashboard layout, authentication, backend code, or persisted data.
- Adding a production dependency, generic dialog/form framework, optimistic
  payment state, automatic retries, or mock-specific application branches.

## Current State

- The protected monthly-charge detail route, generated transport schema, Axios
  service, TanStack Query mutation, React Hook Form/Zod form, MSW operation,
  and basic payment consent test already exist from the implemented dashboard
  and monthly-charge plans.
- The detail correctly offers payment only when the contracted persisted status
  is `OPEN`; the API-provided `overdue` flag does not make overdue charges a
  separate persisted state. Paid and canceled details have no mutation controls.
- The page displays child, reference month, effective sessions, amount, due
  date, and payment date, but submission occurs directly from the form rather
  than from one consolidated high-friction review of all immutable data.
- The date input has a browser `max`, but the Zod schema checks only presence.
  A programmatic or unsupported-browser submission can therefore send a future
  date despite the API convention and specification.
- The irreversible checkbox covers editing/reversal, immutability, and receipt
  generation, but omits the specified direct-database-intervention warning.
- Duplicate local clicks are disabled while the mutation is pending. However,
  the MSW handler has no slow scenario and does not reject future dates, so the
  single-flight and validation guarantees are not meaningfully verified.
- On success, `payment.data` hides mutation controls and shows a success notice,
  but the displayed charge still comes from the old detail query. Its status can
  remain visibly open until refetch even though the response includes the
  authoritative paid `monthlyCharge`.
- Success invalidates the dashboard and the entire monthly-charge query family,
  but it does not first install the returned charge in the detail cache. A `409`
  shows feedback without reconciling the detail with the now-authoritative paid
  or canceled state.
- The mock operation returns a contract-shaped `201`, but treats a missing
  charge, invalid consent, paid charge, and canceled charge as the same `409`;
  it lacks `422`, unexpected-error, past-date, repeated-submit, and slow-submit
  coverage. Existing UI coverage only proves that unchecked consent is blocked.
- Spec 0007 owns `/admin/receipts/:receiptId`, `getReceipt`, and PDF download.
  This feature can expose the receipt returned by payment and its summary on the
  paid charge without implementing or linking to a route that does not yet exist.
- ADR 0002 is malformed as an outer Markdown fence, but its readable accepted
  dependency direction remains `app -> domains -> shared`; repairing it is
  unrelated to this feature.

## Assumptions

- `MonthlyCharge.status === "OPEN"` is the sole client eligibility condition;
  `overdue` only changes the label. The server remains authoritative at submit
  time and can return `409` for a concurrent payment or cancellation.
- `businessToday()` is the shared source for the current calendar date in
  `America/Sao_Paulo`. ISO date strings are validated and compared as date-only
  values without UTC timestamp conversion.
- Confirmation always sends only the generated `PaymentInput` fields `paidOn`
  and literal `irreversibleConfirmation: true`; the full current amount is
  displayed from the charge and never entered or recalculated in the form.
- A validation or server failure preserves the selected payment date and never
  retries automatically. Each later network attempt still requires a deliberate
  submit action.
- “Expose the generated receipt” in this feature means show the returned receipt
  identifier/result immediately and retain the receipt summary on the paid
  charge. Navigable online/PDF receipt actions remain Spec 0007 scope.
- User-facing content and accessible feedback use Brazilian Portuguese; code and
  API names remain English.
- MSW continues to intercept the HTTP boundary for development, tests, and
  Storybook, with resettable state between tests.

## Open Decisions

None. Approval resolves the recommendation for a two-stage in-page review with
an explicit consent checkbox and specific final irreversible action label.

## Proposed Changes

### Payment presentation and validation

- **Change:** Extract or isolate the payment section from the charge detail and
  implement the chosen high-friction review. Show every specified immutable
  value, explicitly state that the full amount is being recorded, include all
  four irreversible consequences, and expose no amount input. Validate a
  required, well-formed date no later than Sao Paulo business today in both the
  form schema and native input constraints.
- **Reason:** The current form is incomplete as a final risk review, and native
  input attributes alone cannot enforce the business date rule.
- **Relevant files:** monthly-charge detail/payment component(s),
  `utils/schemas.ts`, shared date utility usage, tests, and stories.
- **Applicable constraints:** ADRs 0001-0003; Brazilian Portuguese copy; date-only
  comparison; presentation delegates mutation/query orchestration to hooks;
  no partial-payment field or independent amount calculation.

### Mutation reconciliation and failures

- **Change:** Keep `PaymentInput` and `PaymentConfirmation` derived from the
  generated operation, make the mutation single-flight, install the successful
  `monthlyCharge` in the detail cache before invalidation, invalidate monthly-
  charge and public dashboard query families, and render the returned paid state
  and receipt result immediately. On `409`, explain that the charge was already
  resolved and refetch authoritative detail so illegal controls disappear. Map
  a `422` `paidOn` field error and provide accessible unexpected-error feedback.
- **Reason:** An irreversible result must never look open or be resubmitted, and
  concurrent server state must replace stale client eligibility.
- **Relevant files:** monthly-charge types, service, hook, error utility, detail/
  payment component, and dashboard/monthly-charge public query-key interfaces.
- **Applicable constraints:** ADRs 0002, 0003, and 0005; generated transport
  models only; components do not call Axios; no optimistic payment or automatic
  mutation retry; cross-domain imports use public barrels.

### Contract-aligned mock scenarios

- **Change:** Type the payment request/response from generated OpenAPI models and
  make the resettable handler enforce required consent, open-state eligibility,
  and non-future dates. Add deterministic today, past-date, paid conflict,
  canceled conflict, validation, unexpected-error, and delayed-success
  scenarios while preserving one payment and receipt identity per success.
- **Reason:** The required UI and duplicate guarantees must be exercised through
  the same HTTP boundary and status semantics as production.
- **Relevant files:** `frontend/src/shared/api/mocks/handlers.ts`, its handler
  tests, test reset setup if needed, and monthly-charge stories.
- **Applicable constraints:** `confirmMonthlyChargePayment` returns `201`, state
  conflicts return `409`, future date validation returns `422`, unexpected
  failure returns `500`, and mocks never leak into application behavior.

### Focused coverage and scenario documentation

- **Change:** Extend route-level tests and network-backed stories for open and
  overdue eligibility, paid/canceled exclusion, complete review data and warning,
  today/past success, future-date rejection, consent, state conflicts,
  unexpected failure, slow single-flight submission, authoritative paid state,
  query invalidation, and receipt exposure.
- **Reason:** Existing coverage exercises only one consent failure and one shallow
  HTTP success.
- **Relevant files:** monthly-charge tests and stories plus shared handler tests.
- **Applicable constraints:** assert observable behavior and request counts;
  preserve test isolation and existing monthly-charge/dashboard regressions.

## Contract Changes

None. `confirmMonthlyChargePayment` already defines the required `PaymentInput`,
`201 PaymentConfirmation`, `409 Conflict`, `422 ValidationError`, `401`, and
`500` responses. The dynamic “not after the business date” rule is already an
accepted API convention and cannot be expressed as a static OpenAPI maximum.
No API schema, route, persisted data, event, configuration, or integration
change is planned.

## Implementation Steps

1. Resolve the irreversible-confirmation interaction and reflect the decision in
   this plan. **Expected outcome:** one approved, testable interaction with no
   material UX ambiguity. **Affected file:** this plan. **Dependencies:** user
   review. **Tests/docs:** update Open Decisions, Proposed Changes, and Expected
   Files if the choice changes component scope.
2. Tighten generated payment aliases and pure validation for required ISO dates
   no later than `businessToday()`. **Expected outcome:** only a contract-valid
   `PaymentInput` can reach the service, including when native constraints are
   bypassed. **Affected modules:** monthly-charge types/service/schema/date use.
   **Dependencies:** Step 1. **Tests:** today, past, future, empty, malformed, and
   literal-consent validation.
3. Implement the approved payment review presentation with all immutable charge
   values, the selected date, receipt notice, complete irreversible warning, and
   no partial/full amount input. **Expected outcome:** only open/overdue charges
   can enter a complete deliberate review; paid/canceled details remain read-
   only. **Affected files:** detail/payment component(s). **Dependencies:** Step 2. **Tests:** eligibility, displayed data, navigation between stages if
   applicable, consent, keyboard semantics, and absence of amount input.
4. Reconcile mutation behavior and failures. **Expected outcome:** a pending
   request is single-flight; success immediately installs and renders the paid
   immutable charge and receipt result before invalidating all dashboard and
   monthly-charge queries; `409` refetches authoritative state; `422` and `500`
   remain clear and retryable only by explicit user action. **Affected modules:**
   monthly-charge hook/error utility/presentation and existing public query keys.
   **Dependencies:** Steps 2-3. **Tests:** request body/count, cache state,
   invalidation, success, repeated click, conflict, validation, and unexpected
   failure.
5. Complete resettable MSW payment behavior and HTTP-boundary tests. **Expected
   outcome:** all specification mock scenarios produce contract-valid state and
   status transitions, and repeated confirmation cannot produce a second
   payment or receipt. **Affected files:** handlers, handler tests, test setup if
   necessary. **Dependencies:** generated contract. **Tests:** today and past
   `201`, future `422` with `paidOn` field error, paid/canceled/repeated `409`,
   delayed success, `500`, response snapshots, and reset isolation.
6. Add focused route integration coverage and Storybook scenarios, then run the
   verification matrix. **Expected outcome:** every acceptance criterion and
   important error/edge case is independently demonstrated without expanding
   into receipt-detail scope. **Affected files:** monthly-charge tests/stories.
   **Dependencies:** Steps 3-5. **Tests/docs:** commands below and desktop/mobile
   visual review of the confirmation states.

## Verification

Commands run from `frontend/` unless otherwise stated.

| Acceptance criterion                                                                  | Verification                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Payment confirmation is available only for open or overdue charges                    | Route tests render open, overdue-open, paid, and canceled fixtures; assert the workflow exists only for persisted `OPEN`, and direct paid/canceled mock submissions return `409`.                                                                                      |
| The user sees all immutable financial data before confirming                          | Integration test reaches the final review and asserts child, reference month, effective sessions, formatted full amount, due date, selected actual payment date, and receipt-generation notice together.                                                               |
| Future payment dates are rejected                                                     | Schema/UI test bypasses the native `max` and asserts no request plus Portuguese feedback; handler test posts a future ISO date and asserts `422` with a `paidOn` field error. Today and a past date each reach `201`.                                                  |
| Explicit irreversible consent is required                                             | Integration test asserts all four consequences, attempts the final action without consent, and verifies no request until explicit consent is supplied.                                                                                                                 |
| Successful confirmation updates the charge and exposes the receipt                    | Delayed-success integration test asserts one request, immediate `PAID`/payment-date/immutable rendering, absent mutation controls, visible returned receipt number, detail-cache replacement, and invalidation/refetch of dashboard and monthly-charge query families. |
| Duplicate confirmation is prevented                                                   | Slow-submission test attempts repeated activation while pending and asserts disabled/busy feedback, exactly one HTTP request, one payment/receipt identity, and no confirmation control after success; handler test asserts a repeated POST returns `409`.             |
| Tests cover eligibility, irreversible warning, date validation, conflict, and success | Run `npm test -- --run`; focused route and handler suites cover each named behavior plus canceled conflict, unexpected error, and reset isolation.                                                                                                                     |
| Contract, code quality, builds, and existing behavior remain sound                    | Run `npm run check:api`, `npm run lint`, `npm run format:check`, `npm test -- --run`, `npm run build`, `npm run build-storybook`, and repository-root `git diff --check`.                                                                                              |

## Risks

- **An irreversible success can be hidden by stale query data.** Mitigation:
  install `PaymentConfirmation.monthlyCharge` synchronously in the detail cache,
  render from that authoritative result, then invalidate all affected views.
- **Browser date behavior varies and local clocks can cross UTC boundaries.**
  Mitigation: validate ISO calendar values against the shared Sao Paulo business
  date without creating timestamps; repeat the rule at the mock/server boundary.
- **A concurrent payment or cancellation can leave illegal controls visible.**
  Mitigation: treat `409` as authoritative, refetch detail, and never retry the
  irreversible mutation automatically.
- **High friction can become inaccessible or unnecessarily punitive.**
  Mitigation: resolve the interaction explicitly, prefer a semantic in-page
  review with normal keyboard flow, and test labels, focus, and disabled state.
- **Receipt exposure can accidentally absorb Spec 0007.** Mitigation: show only
  the returned result/summary in this feature; do not add receipt fetching,
  detail rendering, PDF download, or a dead route link.
- **Stateful slow/conflict mocks can leak across tests.** Mitigation: use explicit
  reset helpers, one-shot scenario overrides where appropriate, and reset-
  isolation tests.

## Expected Files

The extracted payment component implements the approved two-stage interaction;
no unrelated route or receipt-domain file is expected.

| Path                                                                             | Action                         | Reason                                                                                    |
| -------------------------------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------- |
| `docs/plans/frontend/0006-payment-confirmation.md`                               | Create / Modify                | Record the reviewed design and later approval/implementation status.                      |
| `frontend/src/domains/monthly-charges/components/MonthlyChargeDetailPage.tsx`    | Modify                         | Integrate eligibility, authoritative result, and payment review.                          |
| `frontend/src/domains/monthly-charges/components/PaymentConfirmationSection.tsx` | Create                         | Keep the non-trivial review presentation separate from charge-detail composition.         |
| `frontend/src/domains/monthly-charges/hooks/use-monthly-charges.ts`              | Modify                         | Coordinate single-flight mutation, cache replacement, invalidation, and conflict refetch. |
| `frontend/src/domains/monthly-charges/services/monthly-charge-api.ts`            | Modify                         | Reuse a named generated payment request alias.                                            |
| `frontend/src/domains/monthly-charges/types/monthly-charge.ts`                   | Modify if needed               | Expose generated payment input/result aliases within the domain.                          |
| `frontend/src/domains/monthly-charges/utils/schemas.ts`                          | Modify                         | Enforce date and irreversible-consent validation.                                         |
| `frontend/src/domains/monthly-charges/utils/errors.ts`                           | Modify if needed               | Map payment field/conflict errors consistently.                                           |
| `frontend/src/domains/monthly-charges/monthly-charges.test.tsx`                  | Modify                         | Cover all observable confirmation criteria and edge cases.                                |
| `frontend/src/domains/monthly-charges/components/MonthlyCharges.stories.tsx`     | Modify                         | Add network-backed payment states and visual-review scenarios.                            |
| `frontend/src/shared/api/mocks/handlers.ts`                                      | Modify                         | Enforce and simulate contract-valid payment behavior.                                     |
| `frontend/src/shared/api/mocks/handlers.test.ts`                                 | Modify                         | Verify payment statuses, transitions, identities, and reset behavior.                     |
| `frontend/src/test/setup.ts`                                                     | Modify only if needed          | Register any additional reset state introduced by payment scenarios.                      |

## Completion Report

### Changes

- Implemented the approved two-stage in-page payment review with consolidated
  immutable charge data, Sao Paulo date-only validation, explicit consent, and
  the direct-database-correction warning.
- Added generated `PaymentInput` typing, authoritative paid-charge cache
  reconciliation, dashboard/monthly-charge invalidation, conflict refetch, and
  immediate receipt-result exposure.
- Extended MSW payment behavior for validation, state conflicts, delayed
  single-flight submission, and unexpected server errors; added route, handler,
  and Storybook coverage for today, past-date, future-date, conflict, success,
  and duplicate-prevention scenarios.
- Added query-client isolation between tests so paid state cannot leak across
  route cases.

### Verification

All planned verification passed:

- `npm run check:api`
- `npm run lint`
- `npm run format:check`
- `npm test -- --run` — 8 files, 58 tests
- `npm run build`
- `npm run build-storybook`
- repository-root `git diff --check`

The initial sandboxed Storybook build could not read its generated cache. The
same command was rerun with the required filesystem access and completed
successfully.

### Plan Deviations

None.

### Unresolved Issues

None.

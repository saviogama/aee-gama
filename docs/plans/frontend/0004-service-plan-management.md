# Service Plan Management Implementation Plan

Status: Implemented
Approval date: 2026-08-03
Completion date: 2026-08-03

## References

- Specification: `docs/specs/frontend/0004-service-plan-management.md`
- Workflow and stack:
  - `docs/workflow.md`
  - `docs/stack.md`
- Domain and API:
  - `docs/glossary.md`
  - `docs/api/conventions.md`
  - `docs/api/openapi.yaml` operations `listServicePlans`, `createServicePlan`,
    `getCurrentServicePlan`, `getServicePlan`, `updateServicePlan`,
    `cancelServicePlan`, and `archiveServicePlan`
  - `docs/api/openapi.yaml` schemas `ServicePlanInput`, `ServicePlan`,
    `ServicePlanSummary`, `ServicePlanStatus`, `Money`, `YearMonth`, and
    `Problem`
- Accepted ADRs:
  - `docs/adr/0001-frontend-domain-oriented-structure.md`
  - `docs/adr/0002-frontend-module-boundaries.md`
  - `docs/adr/0003-separate-frontend-presentation-and-behavior.md`
  - `docs/adr/0005-openapi-contract-first.md`
- Relevant code and configuration:
  - `frontend/package.json`
  - `frontend/src/app/routes/AppRoutes.tsx`
  - `frontend/src/domains/children/components/ChildDetailPage.tsx`
  - `frontend/src/domains/children/hooks/use-children.ts`
  - `frontend/src/domains/children/services/children-api.ts`
  - `frontend/src/domains/children/types/children.ts`
  - `frontend/src/domains/children/utils/{errors,schemas}.ts`
  - `frontend/src/domains/children/children.test.tsx`
  - `frontend/src/domains/children/components/Children.stories.tsx`
  - `frontend/src/domains/dashboard/index.ts`
  - `frontend/src/domains/monthly-charges/index.ts`
  - `frontend/src/shared/api/generated/schema.ts`
  - `frontend/src/shared/api/mocks/handlers.ts`
  - `frontend/src/shared/api/mocks/handlers.test.ts`
  - `frontend/src/shared/services/http.ts`
  - `frontend/src/shared/utils/month.ts`
  - `frontend/src/test/setup.ts`

## Goal

Add a Brazilian Portuguese service-plan workflow to child details so an
authenticated administrator can create the child's only active plan, understand
the start-date-derived end and due-date rules before submission, update only
future monthly defaults, explicitly cancel future recurrence without changing
existing charges, and archive eligible historical plans without deleting their
history.

## Non-Goals

- More than one simultaneous active plan, bulk plan management, reusable plan
  templates, or automatic plan creation.
- A manually selected due day, an arbitrary end day, calendar-day proration, or
  partial-month pricing.
- Editing, deleting, or implying changes to existing monthly charges, payments,
  or receipts.
- Backend implementation, unrelated child/monthly-charge redesign, a generic
  form framework, or a new production dependency.
- Restoring an archived plan; no unarchive operation exists in the contract.

## Current State

- The protected child-detail route already renders the child's profile, a
  summary card based on nullable `currentServicePlan`, and child/public-link
  actions. It does not fetch full plan data or expose plan actions.
- There is no `service-plans` frontend domain, service-plan route, API service,
  Query hooks, form/schema, mock state, workflow test, or Storybook coverage.
- The generated schema already contains the six specified operation types and
  service-plan transport types. Domain services use the shared Axios client;
  hooks own TanStack Query/cache orchestration; components own presentation;
  deterministic calculations belong in pure domain utilities.
- `ServicePlanInput` is used for both create and full `PUT` update. It requires
  `startDate`, even though the editing requirements name only description, end
  month, planned sessions, and default monthly amount. The contract does not
  say whether an active plan's start date is editable.
- `ServicePlan` returns derived `endDate` and `dueDay`, but not `endMonth`. An
  edit form can derive the selected month from `endDate` without adding a
  duplicate transport field.
- The OpenAPI contract constrains planned sessions to at least one and validates
  year-month syntax. It does not prohibit an end month before the start month,
  and the shared `Money` schema permits negative values.
- Creation documents `409` and `422`; current/detail reads document `404`;
  update documents only `422`; cancellation documents `409`; archive documents
  only success. Root Bearer security applies, but operation-specific `401`,
  unavailable, state-conflict, and `500` responses are incomplete.
- The contract can fetch the current plan for a child or fetch a plan by an
  already-known ID. It provides no child plan-history/list operation. That makes
  a completed or canceled plan undiscoverable after its ID leaves child state,
  so the archive requirement cannot be implemented reliably after reload.
- Creating a plan returns only the plan although it also creates the first
  monthly charge. The UI can acknowledge that side effect and invalidate charge
  queries, but cannot navigate to or identify the new charge from the response.
- Existing children, dashboard, and monthly-charge domains publicly export
  query-key families. Service-plan mutations must invalidate those views because
  plan creation/cancellation changes child and dashboard state, and creation
  adds a charge.
- Shared month utilities already format ISO dates/months and BRL money. The
  anchored end-date calculation is service-plan-specific and belongs in that
  domain rather than the shared utility module.
- ADR 0002 is malformed as an outer Markdown code fence, but its readable
  accepted rule still requires app/domain/shared direction and public module
  boundaries. This plan does not repair unrelated ADR formatting.

## Assumptions

- User-facing labels, explanations, validation, confirmations, and errors use
  Brazilian Portuguese while transport and code terms remain English.
- ISO dates and year-months are treated as calendar values; anchored-date logic
  uses integer calendar calculations and never converts date-only values through
  UTC timestamps.
- The derived final date uses the start day in the selected end month, clamped
  to that month's last valid day. The due-date explanation says each monthly
  charge is due on that anchor in the following month, also clamped to the last
  valid day.
- `endDate` is converted to an edit-form `endMonth` by taking its `YYYY-MM`
  prefix. A null `endDate` represents an open-ended plan.
- Archived children keep the existing read-only action policy: the plan section
  may display historical state but does not create, edit, cancel, or archive a
  plan from an archived child detail page.
- Cancellation and archive use explicit in-page confirmation panels consistent
  with existing child actions. Pending mutations disable duplicate submission;
  failures preserve rendered data and allow retry.
- Creation and plan-state mutations reconcile the service-plan cache and
  invalidate children, dashboard, and monthly-charge query families through
  their public barrels. Components do not import another domain's internals.
- No optimistic financial-state mutation is used. Existing charge cache entries
  remain intact until their authoritative queries refetch.
- The optional focused route is not added unless the historical-plan discovery
  decision below makes it reachable and useful; the required child-detail
  section remains the primary workflow.

## Open Decisions

None. Approval resolves the recommendations as follows: add a child
service-plan history operation with archived filtering and include the focused
route; make `startDate` immutable through a separate update request schema;
reject an end month before the start month; require a strictly positive default
monthly amount; and approve the UUID, BRL decimal-string money, status, Problem,
and complete service-plan error-response conventions before regeneration.

## Proposed Changes

### Contract and generated transport

- **Change:** After decisions are approved, synchronize the specification and
  API conventions, update service-plan input/validation/history/error contracts,
  and regenerate frontend API types.
- **Reason:** The UI, MSW handlers, and tests need one approved source for plan
  lifecycle, validation, discovery, and errors.
- **Relevant files:** `docs/specs/frontend/0004-service-plan-management.md`,
  `docs/api/conventions.md`, `docs/api/openapi.yaml`, and
  `frontend/src/shared/api/generated/schema.ts`.
- **Applicable constraints:** ADR 0005; stable `operationId` values; generated
  transport types only; UUID identifiers; ISO calendar values; BRL decimal
  strings; no frontend-only contract variants.

### Service-plan domain boundary

- **Change:** Add a `service-plans` domain with a public barrel, generated-type
  aliases, HTTP services, stable Query keys, mutation hooks, form-only Zod
  validation, problem mapping, and pure anchored-date helpers.
- **Reason:** Separate transport, React behavior, calculations, and rendering in
  the structure required by ADRs 0001-0003.
- **Relevant files:** `frontend/src/domains/service-plans/{components,hooks,services,types,utils}/**`
  and `frontend/src/domains/service-plans/index.ts`.
- **Applicable constraints:** Components do not call Axios; utilities are pure;
  server state stays in TanStack Query; the domain imports only shared modules
  and public interfaces from affected domains.

### Child-detail plan section and forms

- **Change:** Replace the child detail summary card with a service-plan section
  that loads authoritative plan state, shows explicit loading/unavailable/error
  states, presents no-plan creation, active fixed/open-ended details, and edit
  mode. Use one form for description, creation-only start date, optional month
  input, planned sessions, and BRL amount.
- **Reason:** Child details are the required entry point and must prevent a
  second active plan while making date/due derivations visible before submit.
- **Relevant files:** service-plan components/hooks/utilities,
  `frontend/src/domains/children/components/ChildDetailPage.tsx`, tests, and
  stories.
- **Applicable constraints:** End month uses `type="month"` or equivalent and
  never accepts a day; planned sessions is at least one; approved amount/order
  rules run locally and remain server-enforced; server `409` remains
  authoritative for concurrent second-plan creation.

### Future-only update, cancellation, and archive behavior

- **Change:** Explain before editing and after success that description/end and
  defaults apply prospectively and existing charges are unchanged. Add a
  cancellation confirmation that explicitly preserves open, overdue, paid, and
  canceled charges. Expose archive only for approved eligible statuses and hide
  archived records according to the resolved discovery contract.
- **Reason:** Financial-history preservation is the core safety boundary of the
  feature.
- **Relevant files:** service-plan presentation/hooks/services, shared mock
  state, workflow tests, and stories.
- **Applicable constraints:** No existing charge object is rewritten by update,
  cancellation, or archive; cancellation prevents future charge generation;
  archive is not deletion; conflicts retain current UI state.

### Routing, mocks, stories, and cache integration

- **Change:** Extend resettable MSW state and handlers for the approved plan
  operations and every specified scenario. If history discovery is approved,
  add the protected focused route and route export. Invalidate service-plan,
  child, dashboard, and monthly-charge queries after lifecycle changes.
- **Reason:** The frontend must exercise production behavior at the HTTP
  boundary and reflect plan changes across existing operational views.
- **Relevant files:** `frontend/src/shared/api/mocks/handlers.ts`,
  `frontend/src/shared/api/mocks/handlers.test.ts`, `frontend/src/test/setup.ts`,
  service-plan tests/stories, domain barrels, and conditionally
  `frontend/src/app/routes/AppRoutes.tsx`.
- **Applicable constraints:** MSW owns mock behavior with no application mock
  branches; mutable state resets after every test; protected-route/session
  behavior remains unchanged; archived fixtures remain historically fetchable
  only as the approved contract allows.

## Contract Changes

- Added `listServicePlans` with an `archived` filter for non-archived
  operational history and direct historical discovery.
- Added `ServicePlanUpdateInput` so `startDate` and its due-date anchor are
  immutable during updates.
- Added positive BRL amount validation and the cross-field rule that an end
  month cannot precede the start month.
- Completed service-plan Problem responses for authentication, not found,
  conflict, validation, and unexpected failures; regenerated the frontend
  schema from OpenAPI.
- Added the protected `/admin/service-plans/:servicePlanId` route backed by
  `getServicePlan`. No persisted schema, event, environment, or external
  integration change was made.

## Implementation Steps

1. Resolve all open decisions; update the specification, API conventions, and
   OpenAPI contract; regenerate the frontend schema. **Expected outcome:** plan
   discovery, start-date immutability, validation, status eligibility, and error
   behavior are approved and generated before code. **Dependencies:** explicit
   user/contract approval. **Tests/docs:** `npm run generate:api`,
   `npm run check:api`, and targeted contract review.
2. Add service-plan generated aliases, operation-backed services, Query keys,
   hooks/mutation invalidation, problem mapping, form schema, money mapping, and
   anchored-date utilities. **Expected outcome:** typed behavior boundaries
   exist without presentation or mock logic. **Dependencies:** Step 1.
   **Tests:** pure date/month edge cases, validation, service paths/bodies,
   error mapping, cache updates, and invalidation.
3. Add deterministic resettable service-plan fixtures and MSW handlers for no
   plan, active fixed-end, active open-ended, second-active conflict,
   future-default update, shorter end month, cancellation with existing open
   charges, and archived history. **Expected outcome:** all approved operations
   and lifecycle transitions are available at the HTTP boundary. **Dependencies:**
   Step 1. **Tests:** response/status shapes, first-charge creation, unchanged
   historical charges, future recurrence stopping, archive visibility, and
   reset isolation.
4. Implement the child-detail service-plan section with explicit request states,
   plan status/details, and no-plan create action. **Expected outcome:** the
   child route is the primary discoverable workflow and never offers a second
   active plan from known state. **Dependencies:** Steps 2-3. **Tests/stories:**
   no-plan, fixed/open-ended, archived-child read-only, load/error/retry, and
   server conflict after a concurrent create.
5. Implement the reusable create/edit form with creation-only start date,
   optional end-month control, sessions and amount validation, derived final
   date, and due-date explanation rendered before submission. **Expected
   outcome:** arbitrary end days, zero sessions, invalid calendar ordering, and
   the approved invalid money values never submit. **Dependencies:** Steps 2-4.
   **Tests/stories:** valid/invalid dates, leap year, days 29-31 clamping,
   open-ended input, field/server errors, pending submission, and success.
6. Implement active-plan editing with future-only copy and cache reconciliation.
   **Expected outcome:** only approved editable fields are sent, existing charge
   displays/data remain unchanged, and subsequent months use the new defaults in
   mocks. **Dependencies:** Steps 2-5. **Tests/stories:** prefill, future-only
   explanation, changed defaults/end month, unchanged start/historical charge,
   validation, success, and recoverable failure.
7. Implement cancellation confirmation and eligible archive behavior. **Expected
   outcome:** no mutation occurs before confirmation; cancellation stops future
   generation while every existing charge remains unchanged; archive hides but
   does not delete history. **Dependencies:** resolved discovery contract and
   Steps 2-6. **Tests/stories:** confirmation/cancel path, duplicate prevention,
   cancellation conflict/failure, all preserved charge statuses, ended/canceled
   eligibility, archive success/failure, and archived plan.
8. If approved, add the focused protected route backed by `getServicePlan` and
   the history entry points that make it reachable. **Expected outcome:** a
   reloadable plan URL supports historical detail/actions without weakening the
   child-detail workflow. **Dependencies:** historical discovery decision and
   Steps 2-7. **Tests/stories:** deep link, not found/retry, protected routing,
   and status-appropriate actions.
9. Complete handler contract tests, service-plan workflow tests, child-detail
   regression coverage, and Storybook scenarios; run the verification matrix.
   **Expected outcome:** every acceptance criterion and important state/error is
   covered with no auth, children, dashboard, or monthly-charge regression.
   **Dependencies:** all applicable prior steps. **Documentation:** keep the
   approved spec/contract synchronized with final behavior.

## Verification

All npm commands run from `frontend/` unless stated otherwise.

| Acceptance criterion                                                                   | Verification                                                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A service plan can be created from child details                                       | Integration test opens a child with no plan, submits the valid form once, asserts the contracted create body, returned active state, first-charge side effect in MSW, and invalidation of child/dashboard/charge views.      |
| The UI prevents more than one active plan                                              | Active-plan test asserts no create control; race test returns `409`, preserves the form/page, and renders specific conflict guidance without creating another plan.                                                          |
| Start date drives due day and valid end date                                           | Pure utility tests cover same-month anchors, days 29-31, February leap/non-leap years, and month-end clamping; form tests assert the final date and following-month due rule before submit and no arbitrary end-day control. |
| Planned sessions cannot be zero                                                        | Zod/form test enters zero, asserts Portuguese validation and no request; handler test returns `422` for a bypassed invalid request.                                                                                          |
| Future defaults can change without presenting existing charges as changed              | Edit test asserts future-only copy and approved request fields; MSW transition test snapshots existing charges before/after update and verifies only a later generated charge uses new sessions/amount.                      |
| Cancellation clearly preserves existing financial records                              | Confirmation test names preservation, makes no request before confirmation, snapshots open/overdue/paid/canceled charges, cancels, and verifies unchanged records plus no later generated charges.                           |
| Tests cover derived dates, second-plan conflict, future-only updates, and cancellation | `npm test -- --run` includes named utility, handler, and service-plan workflow cases for each required behavior and all specification mock scenarios.                                                                        |
| Archive hides eligible plans without deleting history                                  | Pending discovery-contract tests assert only ended/canceled plans can archive, operational history hides the archived item, and direct approved historical retrieval still returns unchanged data.                           |
| API types and mocks match the approved contract                                        | `npm run check:api`; handler tests exercise every approved service-plan path, status, response body, error media type, lifecycle transition, and reset.                                                                      |
| Existing behavior and quality remain intact                                            | `npm run lint`, `npm run format:check`, `npm test -- --run`, `npm run build`, `npm run build-storybook`, and repository-root `git diff --check`.                                                                             |
| Presentation remains usable and accessible                                             | Review focused stories at desktop and 320px; tests use semantic labels/roles, keyboard-operable month/form/confirmation controls, visible focus, associated errors, and announced async feedback.                            |

## Completion Report

### Changes delivered

- Added the service-plan domain with OpenAPI-backed services, typed aliases,
  query/mutation hooks, pure date helpers, Zod form validation, and Portuguese
  error mapping.
- Added child-detail create/edit/cancel/history UI, archived-child read-only
  behavior, focused historical-plan route, archive confirmation, and
  Storybook scenarios.
- Extended OpenAPI and regenerated transport types for history discovery,
  immutable-start updates, positive BRL amounts, ordering validation, and
  complete service-plan error responses.
- Added resettable MSW network handlers and contract/workflow tests covering
  first-charge creation, active-plan conflicts, date derivation, future-only
  updates, cancellation preservation, and archive transitions.

### Verification results

- `npm run check:api` — passed.
- `npm run lint` — passed.
- `npm run format:check` — passed.
- `npm test -- --run` — passed (8 files, 42 tests).
- `npm run build` — passed (Vite emitted the repository's existing large-chunk
  warning).
- `npm run build-storybook` — passed after rerunning outside the sandbox; the
  initial sandbox attempt was blocked by Storybook cache access permissions.
- `git diff --check` — passed (only Git line-ending warnings were reported).

### Plan deviations

None. The approved contract decisions were implemented as recorded above, and
mock behavior remains at the MSW network boundary.

### Unresolved issues

None.

## Risks

- **Archive can become unreachable after reload.** Mitigation: resolve historical
  discovery in the API contract before implementing archive or the focused
  route; do not rely on transient mutation cache.
- **A full update can change the due anchor or imply history changed.**
  Mitigation: approve an immutable start date and update-specific request shape;
  allowlist submitted fields and assert historical charges are byte-for-byte
  unchanged in mock tests.
- **Frontend and backend anchored-date calculations can diverge.** Mitigation:
  document one rule, test leap years and short months at both form utility and
  mock boundary, and render backend-derived `endDate`/`dueDay` after success.
- **Creation/update/cancellation can leave cross-domain views stale.**
  Mitigation: invalidate public child, dashboard, monthly-charge, and plan query
  families; avoid optimistic mutation of financial records.
- **A client-only active-plan check can race.** Mitigation: hide creation from
  known active state but retain and explicitly handle the API `409` as the final
  authority.
- **Signed or locale-parsed money can produce incorrect request values.**
  Mitigation: resolve the amount bound, normalize a form-only decimal value to
  the generated BRL Money shape, and test comma/decimal/error behavior without
  JavaScript floating-point arithmetic for persisted values.
- **Stateful MSW scenarios can leak between tests.** Mitigation: deterministic
  fixture factories, one exported reset function wired into test setup, and
  transition/reset tests.
- **Cross-domain cache imports can erode module boundaries.** Mitigation: expose
  only stable query keys/components through domain barrels and never import
  another domain's internal module.

## Expected Files

Exact component filenames may be consolidated during implementation without
changing the approved responsibilities, behavior, routes, or scope.

| Path                                                           | Action                           | Reason                                                                    |
| -------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------- |
| `docs/specs/frontend/0004-service-plan-management.md`          | Modify after decisions           | Record approved lifecycle and validation behavior.                        |
| `docs/api/conventions.md`                                      | Modify after decisions if needed | Approve conventions consumed by this feature.                             |
| `docs/api/openapi.yaml`                                        | Modify after decisions           | Stabilize service-plan discovery, inputs, constraints, and errors.        |
| `frontend/src/shared/api/generated/schema.ts`                  | Modify (generated)               | Synchronize approved transport types and operations.                      |
| `frontend/src/domains/service-plans/index.ts`                  | Create                           | Expose plan UI and stable public query interfaces.                        |
| `frontend/src/domains/service-plans/components/**`             | Create                           | Render section, forms, confirmations, optional focused page, and stories. |
| `frontend/src/domains/service-plans/hooks/**`                  | Create                           | Coordinate Query, form, route, and mutation behavior.                     |
| `frontend/src/domains/service-plans/services/**`               | Create                           | Implement approved OpenAPI operations through shared Axios.               |
| `frontend/src/domains/service-plans/types/**`                  | Create                           | Alias generated transport and define form-only view values.               |
| `frontend/src/domains/service-plans/utils/**`                  | Create                           | Validate forms, calculate anchored dates, map money, and map Problems.    |
| `frontend/src/domains/service-plans/service-plans.test.tsx`    | Create                           | Cover end-to-end service-plan workflows and acceptance criteria.          |
| `frontend/src/domains/children/components/ChildDetailPage.tsx` | Modify                           | Compose the required plan section inside child details.                   |
| `frontend/src/domains/children/children.test.tsx`              | Modify                           | Preserve and extend child-detail integration coverage.                    |
| `frontend/src/app/routes/AppRoutes.tsx`                        | Modify if focused route approved | Add protected plan deep links.                                            |
| `frontend/src/shared/api/mocks/handlers.ts`                    | Modify                           | Add resettable plan/charge lifecycle fixtures and handlers.               |
| `frontend/src/shared/api/mocks/handlers.test.ts`               | Modify                           | Verify approved plan contracts and financial invariants.                  |
| `frontend/src/test/setup.ts`                                   | Modify                           | Reset service-plan mock state between tests.                              |

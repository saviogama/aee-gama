# Admin Dashboard and Destination Workflows Implementation Plan

Status: Implemented
Approval date: 2026-08-03
Completion date: 2026-08-03

## References

- Primary specification: `docs/specs/frontend/0002-admin-dashboard.md`
- Destination workflow specifications:
  - `docs/specs/frontend/0005-monthly-charge-management.md`
  - `docs/specs/frontend/0006-payment-confirmation.md`
- Supporting route context only:
  - `docs/specs/frontend/0003-children-management.md`
  - `docs/specs/frontend/0004-service-plan-management.md`
- Workflow and stack:
  - `docs/workflow.md`
  - `docs/stack.md`
- Domain and API:
  - `docs/glossary.md`
  - `docs/api/conventions.md`
  - `docs/api/openapi.yaml` operations `getDashboardSummary`,
    `listPendingMonthlyConfirmations`, `confirmMonthlyService`,
    `pauseMonthlyService`, `listMonthlyCharges`, `getMonthlyCharge`,
    `updateMonthlyCharge`, `cancelMonthlyCharge`, and
    `confirmMonthlyChargePayment`
- Accepted ADRs:
  - `docs/adr/0001-frontend-domain-oriented-structure.md`
  - `docs/adr/0002-frontend-module-boundaries.md`
  - `docs/adr/0003-separate-frontend-presentation-and-behavior.md`
  - `docs/adr/0005-openapi-contract-first.md`
- Relevant code and configuration:
  - `frontend/package.json`
  - `frontend/src/app/routes/AppRoutes.tsx`
  - `frontend/src/app/providers/query-client.ts`
  - `frontend/src/domains/auth/index.ts`
  - `frontend/src/domains/auth/components/AdminShell.tsx`
  - `frontend/src/domains/auth/auth.test.tsx`
  - `frontend/src/shared/services/http.ts`
  - `frontend/src/shared/api/generated/schema.ts`
  - `frontend/src/shared/api/mocks/handlers.ts`
  - `frontend/src/shared/api/mocks/handlers.test.ts`
  - `frontend/src/test/setup.ts`
  - `frontend/src/styles/index.css`
  - `frontend/.storybook/preview.tsx`

## Goal

Replace the authenticated `/admin` placeholder with a desktop-first,
responsive operational dashboard in Brazilian Portuguese. Keep the selected
reference month in `?month=YYYY-MM`, default it from the current
`America/Sao_Paulo` business month, refresh all dependent data when it changes,
and present the contracted summary and prioritized work with explicit loading,
empty, partial-data, error, and retry states.

Provide the destination workflows required by dashboard actions:

- `/admin/monthly-charges?month=YYYY-MM` for the selected-month charge list and
  pending monthly decisions;
- `/admin/monthly-charges?month=YYYY-MM&servicePlanId=<uuid>` to focus and open
  a specific pending confirmation or pause workflow;
- `/admin/monthly-charges/:monthlyChargeId` for charge details, allowed unpaid
  edits, cancellation, payment confirmation, and paid/canceled read-only state.

## Non-Goals

- The child CRUD, public-link, or full service-plan management workflows from
  specs 0003 and 0004.
- Receipt detail/PDF routes from spec 0007; a successful payment displays the
  generated receipt result supplied by `confirmMonthlyChargePayment`, and paid
  charge detail exposes the contracted receipt summary.
- Advanced reports, forecasting, exports, automatic collection, partial
  payments, payment reversal/editing, cancellation reversal, or purposeless
  charts.
- Redesigning authentication/session behavior or the authenticated shell beyond
  what is required to host these routes.
- Persisting month or server state outside the URL/TanStack Query, adding a
  client-state store, adding a production dependency, or creating a general
  design system/data-access abstraction.

## Current State

- `/admin` is protected by `AdminShell` but renders the auth domain's static
  `AdminLandingPage`. No dashboard or monthly-charge domain and no destination
  workflow routes exist.
- The shared Axios client, authentication interceptors, TanStack Query provider,
  MSW test/development boundary, Storybook MSW loader, Tailwind, React Hook Form,
  and Zod are available. No new dependency is required.
- Generated transport types cover the referenced operations. Dashboard summary
  contains all seven metrics. Pending confirmations contain child/service-plan
  identifiers and suggested values, but not the service description required by
  the monthly-decision workflow.
- `MonthlyChargeSummary` contains child/charge identifiers, reference month,
  amount, due date, persisted status, and derived overdue state.
  `MonthlyCharge` adds service description, session counts, payment, and receipt.
- The current worktree already contains the previously approved additive
  contract work for `listMonthlyCharges`: actual-payment-month filtering,
  server-side `dueDate`/`paidOn` sorting, nullable `paidOn` summary data, and
  consistent dashboard read errors. Generated types reflect those additions.
- Mutation operations already model the necessary business behavior:
  confirmation and pause return `201`; edit returns the updated charge;
  cancellation returns the canceled charge; payment confirmation returns the
  updated charge, payment, and receipt. Their error responses are not yet
  consistently documented for authenticated/unexpected failures.
- Existing MSW handlers implement only health and authentication. Components,
  hooks, and services have no mock-specific branches.
- ADR 0002 is malformed as an outer Markdown code fence, but its accepted
  dependency direction is readable as `app -> domains -> shared`. This plan
  follows that direction and does not repair unrelated documentation.

## Assumptions

- The recommendations accepted with the earlier plan remain decisions:
  open/overdue counts and lists use the selected charge reference month; the
  upcoming section shows the five nearest non-overdue open charges sorted by
  due date; recent payments are the five payments actually received in the
  selected month sorted by `paidOn` descending.
- `/admin?month=YYYY-MM` and `/admin/monthly-charges?month=YYYY-MM` are canonical.
  Missing or invalid month values are replaced with the current Sao Paulo month;
  previous/next navigation has no artificial date bound.
- Calendar-month/date parsing and arithmetic operate on calendar parts, never
  UTC timestamps. User-facing dates, money, statuses, errors, and accessible
  labels use Brazilian Portuguese and BRL.
- Dashboard summary and actionable sections are independent TanStack queries.
  Successful sections remain visible when a sibling fails; a total initial
  failure has a page retry; zero and empty arrays/pages are valid success.
- Summary metrics come only from `getDashboardSummary`; the frontend does not
  aggregate paginated financial data or parse decimal money using binary
  floating-point arithmetic.
- Dashboard items use React Router links:
  - pending confirmation -> selected-month charge list with `servicePlanId`;
  - overdue/upcoming/recent paid charge -> charge detail by
    `monthlyChargeId`, with `month` retained as return context.
- The charge-list route contains both the selected-month list and pending
  monthly decisions because spec 0005 assigns both responsibilities to the
  monthly-charge workflow. When `servicePlanId` is present, the matching
  pending item is focused and its confirmation/pause panel opens; an unavailable
  or no-longer-pending identifier shows a recoverable notice and the normal
  list, not a blank page.
- Confirmation starts with the contracted suggested sessions/amount; pause has
  an optional reason. Successful actions invalidate pending, list, and dashboard
  queries for the affected month and remove the resolved pending item.
- Charge detail is editable only when status is `OPEN`, including overdue open
  charges. Planned sessions remain read-only. Paid and canceled charges expose
  no edit, cancel, or payment submission controls.
- Cancellation requires an explicit irreversible confirmation. Payment requires
  an actual date no later than the Sao Paulo business date and explicit
  high-friction irreversible consent; duplicate mutation submission is disabled.
- A dashboard or list route never uses client-side sorting to compensate for
  pagination. The API returns bounded, server-sorted actionable slices.

## Open Decisions

None.

## Proposed Changes

### API contract and generated transport

- **Change:** Preserve the existing worktree additions for dashboard list
  filtering/sorting and read errors. Add `serviceDescription` to
  `PendingMonthlyConfirmation`; document `401` and reusable `500` responses on
  all referenced monthly-decision, detail, edit, cancellation, and payment
  operations where absent; regenerate frontend transport types.
- **Reason:** Every included workflow and failure state must be contract-defined
  before services, mocks, and tests depend on it.
- **Relevant files:** `docs/api/openapi.yaml`,
  `frontend/src/shared/api/generated/schema.ts`.
- **Applicable constraints:** ADR 0005 contract-first order; additive approved
  changes only; transport models are generated; ISO dates/months, decimal-string
  money, BRL, existing identifiers/statuses, and `Problem` errors are preserved.

### Dashboard domain

- **Change:** Add a `dashboard` domain with a public barrel,
  generated-type-backed read services, stable query keys, TanStack Query hooks,
  URL-month coordination, pure calendar/formatting utilities, and presentation
  for month navigation, seven metrics, and prioritized actionable sections.
- **Reason:** Keep dashboard API access, React behavior, deterministic utilities,
  and rendering separated under ADRs 0001-0003.
- **Relevant files:** `frontend/src/domains/dashboard/{components,hooks,services,types,utils}/**`,
  `frontend/src/domains/dashboard/index.ts`.
- **Applicable constraints:** Components do not call Axios; hooks own Router and
  Query integration; domain internals import only shared code; app composition
  imports the public barrel; no client-side financial aggregation or mock mode.

- **Change:** Fetch summary, pending, overdue, upcoming-open, and recent-payment
  sections independently using month/filter-specific keys. Expose local and
  page retries and partial-data state without replacing valid zero/empty data.
- **Reason:** Month navigation and partial failure behavior must remain correct
  even with delayed or out-of-order responses.
- **Relevant files:** dashboard services, hooks, utilities, components, and tests.
- **Applicable constraints:** No placeholder data from a different month;
  canceled charges are excluded; actionable slices are server-filtered/sorted.

### Monthly-charge destination domain

- **Change:** Add a `monthly-charges` domain with public route components,
  generated-type-backed services for all included reads/mutations, TanStack
  Query hooks and invalidation keys, React Hook Form/Zod schemas, pure date/money
  helpers where domain-specific, and presentation components.
- **Reason:** Dashboard actions must open complete focused workflows rather than
  missing routes or inert placeholders.
- **Relevant files:** `frontend/src/domains/monthly-charges/{components,hooks,services,types,utils}/**`,
  `frontend/src/domains/monthly-charges/index.ts`.
- **Applicable constraints:** Do not duplicate generated transport types;
  components contain no infrastructure calls; form schemas validate UI input
  without redefining API response models; mutations invalidate dashboard and
  monthly-charge query keys through public domain APIs without reverse imports.

- **Change:** Implement `/admin/monthly-charges` with canonical month navigation,
  pending monthly decisions, filtered monthly-charge list, loading/empty/error/
  retry states, and focused `servicePlanId` behavior. Confirmation uses suggested
  values with at least one effective session; pause accepts an optional reason.
- **Reason:** This is the direct destination for pending dashboard work and the
  selected-month operational list defined by spec 0005.
- **Relevant files:** monthly-charge list/decision components, hooks, services,
  form schemas, route tests, and stories.
- **Applicable constraints:** Resolve pending items only through
  `confirmMonthlyService`/`pauseMonthlyService`; preserve month in the URL;
  display service description; prevent duplicate submission; surface validation,
  conflict, unexpected, and no-longer-pending states.

- **Change:** Implement `/admin/monthly-charges/:monthlyChargeId` with complete
  contracted detail, status/overdue presentation, unpaid edit, irreversible
  cancellation, and the payment-confirmation workflow. On payment success show
  the returned receipt result and paid immutable state.
- **Reason:** Overdue, upcoming, and recent-payment dashboard items require one
  correct charge action destination.
- **Relevant files:** monthly-charge detail/edit/cancel/payment components,
  hooks, services, schemas, tests, and stories.
- **Applicable constraints:** Planned sessions are read-only; effective sessions
  are at least one; total is not derived per session; future payment dates and
  partial-payment inputs do not exist; paid/canceled controls are absent;
  irreversible actions require explicit consent and are single-flight.

### Routing and authenticated shell

- **Change:** Replace `AdminLandingPage` with `DashboardPage` at the protected
  `/admin` index and add protected child routes `monthly-charges` and
  `monthly-charges/:monthlyChargeId` under `AdminShell`. Remove the auth-domain
  placeholder export/story.
- **Reason:** Make every approved dashboard link resolve to an implemented
  workflow while preserving the existing session boundary.
- **Relevant files:** `frontend/src/app/routes/AppRoutes.tsx`, auth shell/barrel/
  tests/stories, dashboard and monthly-charge public barrels.
- **Applicable constraints:** Preserve root/login/catch-all redirects and logout;
  app imports domain barrels; no unauthenticated workflow rendering.

### Network mocks, stories, and tests

- **Change:** Add generated-type-backed MSW handlers and resettable fixtures for
  dashboard scenarios plus pending confirmation/pause, open/overdue edit,
  cancellation, paid/canceled read-only detail, payment success/conflicts,
  validation, slow mutation, unavailable detail, partial failures, and API
  failure. Add focused stories that override the network boundary.
- **Reason:** Development, tests, and Storybook must execute the same OpenAPI
  operations without mock behavior in application modules.
- **Relevant files:** shared mock handlers/tests/reset setup and dashboard/
  monthly-charge stories and integration tests.
- **Applicable constraints:** Preserve health/auth behavior and reset state;
  responses match generated contracts; no new dependency or mock branches.

## Contract Changes

- **Already present in the worktree and retained:**
  - `listMonthlyCharges.paidMonth` actual-payment-month filter;
  - `listMonthlyCharges.sort` values `dueDate,asc`, `dueDate,desc`, `paidOn,asc`,
    and `paidOn,desc`;
  - nullable `MonthlyChargeSummary.paidOn`;
  - consistent `401`/`500` dashboard read responses.
- **Additional HTTP API changes:**
  - require `PendingMonthlyConfirmation.serviceDescription`;
  - add documented `401 Unauthorized` and `500 InternalServerError` responses
    where absent on `confirmMonthlyService`, `pauseMonthlyService`,
    `getMonthlyCharge`, `updateMonthlyCharge`, `cancelMonthlyCharge`, and
    `confirmMonthlyChargePayment`; preserve their existing success, validation,
    conflict, and not-found responses.
- **Frontend URLs:**
  - `/admin?month=YYYY-MM` dashboard state;
  - `/admin/monthly-charges?month=YYYY-MM` selected-month list/decisions;
  - optional `servicePlanId=<uuid>` focuses a pending decision;
  - `/admin/monthly-charges/:monthlyChargeId?month=YYYY-MM` charge workflow with
    return-month context.
- **Persisted data, events, environment configuration, and external
  integrations:** None.

## Implementation Steps

1. Update `docs/api/openapi.yaml` with the remaining approved destination-
   workflow fields/errors while preserving existing dashboard contract edits;
   regenerate `frontend/src/shared/api/generated/schema.ts`. Expected outcome:
   every used success/error and displayed field is generated before application
   code. Dependencies: none. Verification: targeted contract inspection,
   `npm run generate:api`, and `npm run check:api`.
2. Add shared-by-contract query-key/invalidation interfaces exposed through the
   dashboard and monthly-charge public barrels without cross-domain internal
   imports. Add pure month/date/money utilities in the owning domain. Expected
   outcome: strict `YYYY-MM` canonicalization, Sao Paulo current date/month,
   rollover-safe navigation, deterministic `pt-BR` labels, and mutation
   invalidation that respects module boundaries. Tests: invalid months, year/
   leap boundaries, future payment dates, zero money, and query-key isolation.
3. Add dashboard read services and hooks for summary, pending, overdue,
   upcoming-open, and recent-payment queries. Expected outcome: every query uses
   approved filters/sorts and month-specific keys; partial and total failures
   expose correct retries; out-of-order old-month results never appear as the
   selected month. Dependencies: Steps 1-2. Tests: request parameters, loading,
   empty, zero, partial/full error, retries, navigation, and stale responses.
4. Build dashboard month navigation, metric grid, prioritized actionable lists,
   skeletons, empty/error/partial states, and responsive page. Expected outcome:
   all seven metrics and four operational sections are scannable, accessible,
   Portuguese, and usable from desktop to 320px. Dependencies: Step 3. Tests/
   stories: all specified mock scenarios, semantic controls/statuses, links,
   keyboard behavior, and responsive review.
5. Add monthly-charge services, query/mutation hooks, form schemas, and state
   invalidation for list, pending decision, detail, edit, cancel, and payment.
   Expected outcome: all destination behavior uses generated contracts and the
   shared Axios boundary; mutations are single-flight and refresh dashboard,
   list, pending, and detail state. Dependencies: Steps 1-2. Tests: request/
   response mapping, invalidation, conflict/error mapping, and duplicate guards.
6. Implement `/admin/monthly-charges` with canonical month navigation, pending
   decisions, charge list, and `servicePlanId` focus. Expected outcome: a pending
   dashboard link opens the matching prefilled confirmation/pause workflow;
   success removes it and exposes the created charge or pause result; stale IDs
   recover to the list. Dependencies: Step 5. Tests: confirmation validation and
   success, pause, conflict, empty states, focused query parameter, retry, and
   month preservation.
7. Implement `/admin/monthly-charges/:monthlyChargeId` with full detail,
   eligibility-controlled edit/cancel/payment actions, irreversible confirmations,
   payment-date validation, and success receipt result. Expected outcome: open/
   overdue charges remain editable/payable, paid/canceled charges are immutable,
   and every dashboard charge link lands on the correct item. Dependencies:
   Step 5. Tests: detail states, planned/effective sessions, edit, overdue,
   cancellation, paid/canceled immutability, payment consent/date/conflict/
   duplicate/success, receipt exposure, unavailable, and return-month context.
8. Compose dashboard and destination routes under `AdminShell`, remove the auth
   placeholder, and update existing auth/route assertions. Expected outcome:
   authentication behavior is unchanged and no dashboard action reaches the
   catch-all. Dependencies: Steps 4, 6, and 7. Tests: protected direct navigation,
   login redirect, every action target, logout, and browser history.
9. Extend MSW handlers/reset support and handler contract tests for all dashboard
   and destination operations/scenarios; add focused Storybook stories. Expected
   outcome: browser development, tests, and stories use only network-level mocks
   aligned to OpenAPI. Dependencies: Step 1; can proceed alongside Steps 3-8.
10. Run the complete verification matrix and visually review desktop and 320px
    stories. Expected outcome: generated contract freshness, focused behavior,
    existing auth regression coverage, lint/format, tests, production build, and
    Storybook build all pass. Documentation: synchronize only approved route/API
    behavior.

## Verification

All commands run from `frontend/` unless otherwise stated.

| Acceptance criterion                                                         | Verification                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Current month is selected by default                                         | Freeze time around a Sao Paulo boundary; open dashboard and charge list without `month`; assert canonical URL, heading, and all request months                                                                      |
| Month changes refresh all dependent dashboard data                           | Navigate previous/next across a year boundary and browser history; assert URL, every dependent request/content, and absence of stale-month data                                                                     |
| Expected and received revenue retain distinct definitions                    | Supply different decimal-string metrics; assert distinct Portuguese labels/BRL values and recent-payment filtering by actual `paidMonth`                                                                            |
| Pending and overdue work is visible on the dashboard                         | Mixed-state integration test asserts visible sections and priority order without navigation                                                                                                                         |
| Every actionable dashboard item opens the correct workflow                   | Pending link opens `/admin/monthly-charges` with matching month/service plan and visible decision form; overdue/upcoming/paid links open matching charge detail with return month; assert none hits catch-all       |
| Dashboard states distinguish loading, empty, partial, error, retry, and zero | Independently delay, empty, and fail operations; assert skeleton/status, successful sibling preservation, local/page retry requests, and visible zero metrics                                                       |
| Dashboard is desktop-first and usable on smaller screens                     | Review required stories at desktop and 320px for reading order, wrapping, focus, touch targets, and horizontal overflow; Testing Library asserts semantic/keyboard controls                                         |
| Pending plans can be confirmed or paused                                     | Route tests cover suggested prefill, minimum sessions, confirmation-created charge, optional-reason pause, conflict, duplicate prevention, query invalidation, and focused/stale `servicePlanId`                    |
| Charge details and editing obey status rules                                 | Tests assert all contracted fields, planned sessions read-only, open/overdue edits, no per-session derivation, and absent edit controls for paid/canceled charges                                                   |
| Cancellation is explicit and irreversible                                    | Tests require confirmation, cover success/conflict/single-flight behavior, and assert canceled immutable state                                                                                                      |
| Payment is eligible, explicit, date-safe, and single-flight                  | Tests cover open/overdue eligibility, displayed immutable data, future-date rejection, irreversible consent, conflict, duplicate prevention, successful paid state, dashboard/list invalidation, and receipt result |
| Empty, unavailable, validation, conflict, and unexpected errors are clear    | Network integration tests cover list/pending/detail/mutation variants with accessible Portuguese feedback and retry where safe                                                                                      |
| API types and mocks follow the contract                                      | `npm run check:api`; handler tests exercise every referenced operation, approved filter/sort, success/error, pagination, and reset scenario                                                                         |
| Existing behavior and quality remain intact                                  | `npm run lint`, `npm run format:check`, `npm test -- --run`, `npm run build`, and `npm run build-storybook`                                                                                                         |

## Risks

- **Destination scope can expand into unrelated child/service-plan/receipt
  features.** Mitigation: implement only the two monthly-charge routes and the
  actions reached from dashboard items; keep specs 0003, 0004, and 0007 out of
  scope.
- **Cross-domain cache invalidation can violate module boundaries.** Mitigation:
  expose stable public query-key/invalidation helpers from domain barrels and
  keep internal imports private.
- **Independent queries can mix months during navigation.** Mitigation:
  month-specific keys, no cross-month placeholder data, and out-of-order tests.
- **Client sorting can hide urgent paginated records.** Mitigation: use only
  contract-defined server filtering/sorting and bounded slices.
- **Irreversible mutations can be submitted incorrectly or twice.** Mitigation:
  eligibility checks, explicit consent, disabled pending controls, and conflict/
  duplicate tests; server remains authoritative.
- **Calendar values can drift through UTC conversion.** Mitigation: calendar-
  part arithmetic plus Sao Paulo boundary/leap/future-date tests.
- **Stateful MSW fixtures can leak across tests.** Mitigation: deterministic
  factories, explicit reset, and existing server lifecycle.

## Expected Files

Exact component filenames may be consolidated during implementation without
changing responsibilities, routes, behavior, or scope.

| Path                                                            | Action             | Reason                                                             |
| --------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------ |
| `docs/api/openapi.yaml`                                         | Modify             | Complete approved dashboard/destination contract fields and errors |
| `frontend/src/shared/api/generated/schema.ts`                   | Modify (generated) | Synchronize transport types                                        |
| `frontend/src/app/routes/AppRoutes.tsx`                         | Modify             | Compose dashboard, charge list/decision, and charge detail routes  |
| `frontend/src/domains/auth/components/AdminShell.tsx`           | Modify             | Remove obsolete landing placeholder while preserving shell         |
| `frontend/src/domains/auth/index.ts`                            | Modify             | Remove obsolete placeholder export                                 |
| `frontend/src/domains/auth/auth.test.tsx`                       | Modify             | Update auth boundary assertions for the dashboard                  |
| `frontend/src/domains/auth/components/Auth.stories.tsx`         | Modify             | Remove obsolete landing story                                      |
| `frontend/src/domains/dashboard/index.ts`                       | Create             | Expose dashboard page and public cache contract                    |
| `frontend/src/domains/dashboard/components/**`                  | Create             | Dashboard metrics, navigation, sections, states, and stories       |
| `frontend/src/domains/dashboard/hooks/**`                       | Create             | URL/query coordination and partial retries                         |
| `frontend/src/domains/dashboard/services/**`                    | Create             | Contracted dashboard reads                                         |
| `frontend/src/domains/dashboard/types/**`                       | Create             | Generated aliases and view-only state                              |
| `frontend/src/domains/dashboard/utils/**`                       | Create             | Calendar and formatting helpers                                    |
| `frontend/src/domains/dashboard/dashboard.test.tsx`             | Create             | Dashboard unit/integration coverage                                |
| `frontend/src/domains/monthly-charges/index.ts`                 | Create             | Expose route pages and public cache contract                       |
| `frontend/src/domains/monthly-charges/components/**`            | Create             | List, decisions, detail, edit/cancel/payment, states, and stories  |
| `frontend/src/domains/monthly-charges/hooks/**`                 | Create             | Route/query/form/mutation coordination                             |
| `frontend/src/domains/monthly-charges/services/**`              | Create             | Contracted reads and mutations                                     |
| `frontend/src/domains/monthly-charges/types/**`                 | Create             | Generated aliases and view-only state                              |
| `frontend/src/domains/monthly-charges/utils/**`                 | Create             | Validation/error/date helpers                                      |
| `frontend/src/domains/monthly-charges/monthly-charges.test.tsx` | Create             | Destination workflow unit/integration coverage                     |
| `frontend/src/shared/api/mocks/handlers.ts`                     | Modify             | Add network handlers and stateful fixtures                         |
| `frontend/src/shared/api/mocks/handlers.test.ts`                | Modify             | Verify new handlers against contracts                              |
| `frontend/src/test/setup.ts`                                    | Modify if needed   | Reset dashboard/monthly-charge mock state                          |
| `frontend/src/styles/index.css`                                 | Modify if needed   | Add only shared focus/form/layout primitives genuinely reused      |

## Completion Report

### Changes

- Added the contract-first dashboard and monthly-charge domain services,
  hooks, generated-type aliases, validation schemas, route pages, and stories.
- Replaced the authenticated admin placeholder with the monthly dashboard and
  added the selected-month charge list, focused pending-decision workflow, and
  charge detail/edit/cancel/payment routes.
- Added resettable MSW network fixtures and handlers for all approved dashboard
  and monthly-charge operations, including success, empty, partial, conflict,
  and unavailable states.
- Updated the OpenAPI contract and regenerated frontend transport types.

### Verification Results

- `npm run generate:api` — passed.
- `npm run check:api` — passed.
- `npm run lint` — passed.
- `npm run format:check` — passed.
- `npm test -- --run` — passed: 6 files, 25 tests.
- `npm run build` — passed.
- `npm run build-storybook` — passed with elevated filesystem access; the
  sandbox-only attempt failed before compilation on Storybook's cache manager
  bundle path.
- `git diff --check` — passed (only expected line-ending warnings).

### Plan Deviations

None.

### Unresolved Issues

None.

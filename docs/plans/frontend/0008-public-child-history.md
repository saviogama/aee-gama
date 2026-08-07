# Public Child History Implementation Plan

Status: Implemented

Approval date: 2026-08-03
Completion date: 2026-08-03

## References

- Specification: `docs/specs/frontend/0008-public-child-history.md`
- Dependency specifications and implemented plans:
  - `docs/specs/frontend/0003-children-management.md`
  - `docs/plans/frontend/0003-children-management.md`
  - `docs/specs/frontend/0007-receipts.md`
  - `docs/plans/frontend/0007-receipts.md`
- Domain and API:
  - `docs/glossary.md`
  - `docs/api/conventions.md`
  - `docs/api/openapi.yaml` operations `getPublicChildHistory`,
    `getPublicReceipt`, and `downloadPublicReceiptPdf`
  - `docs/api/openapi.yaml` schemas `PublicChildHistory`,
    `PublicMonthlyCharge`, `PublicPaidMonthlyCharge`, `Receipt`,
    `ReceiptSummary`, `Money`, and `Problem`
- Accepted ADRs:
  - `docs/adr/0001-frontend-domain-oriented-structure.md`
  - `docs/adr/0002-frontend-module-boundaries.md`
  - `docs/adr/0003-separate-frontend-presentation-and-behavior.md`
  - `docs/adr/0005-openapi-contract-first.md`
- Relevant code and configuration:
  - `frontend/package.json`
  - `frontend/src/app/App.test.tsx`
  - `frontend/src/app/providers/AppProviders.tsx`
  - `frontend/src/app/providers/AuthSessionProvider.tsx`
  - `frontend/src/app/routes/AppRoutes.tsx`
  - `frontend/src/domains/auth/hooks/use-auth-session.ts`
  - `frontend/src/domains/auth/services/auth-interceptors.ts`
  - `frontend/src/domains/children/components/PublicLinkPanel.tsx`
  - `frontend/src/domains/receipts/**`
  - `frontend/src/shared/api/generated/schema.ts`
  - `frontend/src/shared/api/mocks/handlers.ts`
  - `frontend/src/shared/api/mocks/handlers.test.ts`
  - `frontend/src/shared/services/http.ts`
  - `frontend/src/shared/utils/month.ts`
  - `frontend/src/styles/index.css`
  - `frontend/src/test/setup.ts`
  - `frontend/.storybook/preview.tsx`

## Goal

Provide an unauthenticated, mobile-first Brazilian Portuguese experience at
`/p/:publicToken` where a guardian can see the named child's current open and
overdue charges, browse paid history newest first, and open or download only
receipts owned by that token's child. Invalid, revoked, replaced, or
ownership-mismatched access must reveal no resource-existence details.

## Non-Goals

- Guardian accounts, login, PINs, verification codes, link expiration, or any
  administrative-session requirement.
- Payment collection, payment links, cancellation, disputes, editing, or any
  other mutation from the public area.
- Contact details, documents, internal notes, administrator-account data,
  service-plan management, or canceled-charge display.
- Frontend receipt or PDF generation, receipt mutation, or a generic download
  framework.
- Backend implementation, a new dependency, an authenticated-area redesign, or
  unrelated receipt/children/style cleanup.

## Current State

- The three public operations and generated transport types exist. Each public
  operation explicitly has `security: []`, returns its success representation,
  and uses the same generic `PublicNotFound` response for `404`. No public
  operation documents an unexpected-error response.
- `PublicChildHistory` exposes `openCharges`, `overdueCharges`, and
  `paidCharges`. It cannot carry guardian phone, documents, notes,
  administrator data, service-plan management data, or canceled statuses, so
  the public view can render from one allowlisted response rather than querying
  administrative resources.
- The specification describes one current open charge and requires paid history
  in reverse chronological order, but the contract permits any number of open
  charges and defines no array ordering. It also does not define whether
  “reverse chronological” means payment date, due date, or reference month.
- The specification names only `/p/:publicToken`. It requires online receipt
  access but does not select an in-page dialog or a nested, deep-linkable public
  receipt route.
- `AppProviders` mounts `AuthSessionProvider` above the entire router. Every
  route therefore waits for an `/auth/refresh` attempt, and installed auth
  interceptors attach an available bearer token to all paths except three auth
  paths. A public deep link is not presently independent of auth bootstrap or
  admin credentials.
- The authenticated receipt domain already demonstrates JSON receipt queries,
  blob PDF downloads, progress/error feedback, snapshot formatting, and
  browser object-URL cleanup. Importing its internals from a new public domain
  would violate the accepted domain boundaries, while moving receipt-specific
  presentation into `shared` would make shared code business-specific.
- Existing shared utilities correctly format BRL, ISO date-only values as
  `dd/MM/yyyy`, and reference months in `pt-BR`. The shared Axios client,
  TanStack Query, React Router, MSW, Storybook integration, Tailwind, and
  Testing Library are available; no dependency is needed.
- Existing MSW state models children/public links, monthly charges, immutable
  receipts, and receipt PDFs, but has no public history/receipt handlers,
  token-to-child authorization, revoked/replaced-token cases, or public tests.
- ADR 0002 is malformed as an outer Markdown fence, but its readable accepted
  dependency direction remains `app -> domains -> shared`. Repairing the ADR is
  unrelated to this feature.

## Assumptions

- Public history is a new `public-history` domain. It uses only the three
  public operations and generated aliases; it never reads child, guardian,
  monthly-charge, service-plan, admin, or authenticated receipt endpoints.
- A route token and `ReceiptSummary.id` are opaque transport values used only
  in URLs/API calls. Neither is rendered, logged, persisted by the frontend, or
  placed in analytics. The user-visible receipt identity is `receiptNumber`.
- The public history service explicitly suppresses credentials, and public API
  paths are excluded from bearer injection and auth-refresh retry as defense in
  depth. Public route composition also avoids mounting session restoration.
- History and receipt queries use `retry: false`. A generic retry control is an
  explicit user action, avoiding repeated token-bearing requests and keeping
  failure behavior deterministic.
- A malformed or missing token, a `404`, an invalid/revoked/replaced link, and a
  receipt that does not belong to the linked child all render the same generic
  unavailable presentation. Unexpected/network errors use a distinct generic,
  retryable failure state but never render backend `detail`, identifiers, or
  existence hints.
- The page explains in plain Portuguese that it is a read-only record supplied
  by the administrator and does not receive or process payments.
- Empty open, overdue, and paid arrays are valid successful states. The page
  keeps the child/guardian heading and gives each empty section concise copy;
  it does not collapse a valid empty response into unavailable.
- The public receipt renders the immutable `Receipt` snapshot, including its
  business/professional identity and signature fallback. “Administrator data”
  means admin-account and internal operational data, not the professional
  identification contractually required on the receipt.
- PDF downloads follow the existing blob/object-URL lifecycle, use a sanitized
  filename based on `receiptNumber`, do not retry automatically, and expose an
  indeterminate/determinate accessible progress state as response metadata
  permits.
- Tests use deliberately distinct fixture values for sensitive fields and
  opaque identifiers so absence assertions cannot pass accidentally.

## Open Decisions

None. Approval resolved the three decisions as follows: `openCharges` contains
at most one current non-overdue charge; the API owns deterministic ordering
(overdue by due date ascending, paid by payment date descending with reference
month descending as the tie-breaker); and online receipts use the nested
`/p/:publicToken/receipts/:receiptId` route.

## Proposed Changes

### Contract clarification and generated types

- **Change:** Record the approved open-charge cardinality, array ordering, paid
  chronology, and public receipt route in the specification/OpenAPI contract;
  add documented `500` responses to all three public operations; regenerate
  frontend transport types.
- **Reason:** ADR 0005 requires cardinality, ordering, routing expectations, and
  important errors to be stable before the UI and mocks depend on them.
- **Relevant files:** `docs/specs/frontend/0008-public-child-history.md`,
  `docs/api/openapi.yaml`, `frontend/src/shared/api/generated/schema.ts`.
- **Applicable constraints:** Explicit contract approval; `security: []` and
  generic `PublicNotFound` remain unchanged; transport types are generated, not
  manually redefined.

### Public-only route and HTTP boundary

- **Change:** Move admin session restoration/interceptor lifetime behind an
  authenticated-area route boundary, register public history and approved
  receipt routes as siblings outside it, exclude `/public/` API calls from auth
  interception, and issue public requests without credentials.
- **Reason:** A public deep link must neither wait for nor depend on a refresh
  session, and an existing admin token/cookie must not alter its semantics.
- **Relevant files:** `frontend/src/app/providers/AppProviders.tsx`,
  `frontend/src/app/providers/AuthSessionProvider.tsx`,
  `frontend/src/app/routes/AppRoutes.tsx`, auth interceptors/tests, public
  service/tests.
- **Applicable constraints:** Preserve login/root/admin redirects and admin
  refresh behavior; public routes never enter `AdminShell`; Axios remains the
  HTTP mechanism; no component performs network calls.

### Public history domain and presentation

- **Change:** Add a domain barrel, generated-model aliases, a public API
  service, stable token-scoped query keys/hooks, and a primarily presentational
  page. Render identity, explicit current/open, overdue, and paid sections in
  priority order with amount, appropriate dates, empty/loading/failure states,
  receipt actions, the no-payment disclaimer, and responsive light styling.
- **Reason:** Keep network/Router/Query behavior separate from an accessible,
  mobile-first view while rendering only the allowlisted public response.
- **Relevant files:** new `frontend/src/domains/public-history/**`, route
  composition, focused global styles only if reusable primitives are needed.
- **Applicable constraints:** ADRs 0001-0003 and 0005; Portuguese copy, BRL,
  calendar-safe dates, semantic headings/lists, 320px minimum support, desktop
  responsiveness, visible keyboard focus, no canceled/sensitive/internal data.

### Public online receipt and PDF access

- **Change:** Within `public-history`, add the approved online receipt route,
  immutable snapshot presentation, token-and-receipt scoped query, history-back
  link, and public PDF download behavior. Put open/download actions on every
  paid item; the receipt page may repeat the download action for continuity.
- **Reason:** Receipt authorization depends on both opaque values and cannot use
  the authenticated receipt endpoints or admin UI state.
- **Relevant files:** public-history components/hooks/services/types/tests and
  stories.
- **Applicable constraints:** Always call `getPublicReceipt` and
  `downloadPublicReceiptPdf` with both encoded path values; treat any `404` as
  the same unavailable state; never fall back to `getReceipt`; no cross-domain
  import from receipt internals; no frontend PDF generation.

### Contract-aligned public mocks

- **Change:** Extend resettable MSW state with public handlers that resolve an
  active token to exactly one child, derive only that child's non-canceled
  charge history, and authorize receipts/PDFs by both active token and child
  ownership. Model valid/open, overdue, paid, no-current, empty-paid,
  invalid/revoked/replaced, cross-child receipt, unavailable receipt, delayed,
  and unexpected-failure cases.
- **Reason:** Privacy, revocation, replacement, ownership, and filtering must be
  exercised at the HTTP boundary with the production operation shapes.
- **Relevant files:** shared handlers, handler tests, test reset setup, and
  public Storybook scenarios.
- **Applicable constraints:** Generic identical `404` status/body for every
  unavailable public resource; no mock-only branches in application code;
  response contains no fields outside the public/receipt schemas; existing
  child link and immutable receipt state remain authoritative.

### Focused tests, stories, and visual review

- **Change:** Add route-level network-backed tests and Storybook scenarios for
  every specified state at mobile and desktop widths, including privacy
  absence assertions, ordering, receipt ownership, PDF lifecycle/progress, and
  public access when refresh is unavailable or an admin session exists.
- **Reason:** The highest risks are accidental authentication coupling and
  sensitive-data leakage, which require boundary-level assertions in addition
  to presentation checks.
- **Relevant files:** public-history test/story files, app/auth tests, shared
  handler tests, and test setup.
- **Applicable constraints:** Do not assert implementation-only internals;
  intercept requests to verify no Authorization header/credentials dependence;
  preserve all existing admin route/session tests.

## Contract Changes

- Clarify `PublicChildHistory.openCharges` according to Open Decision 1.
- Define overdue and paid array ordering and the paid chronology/tie-breaker
  according to Open Decision 2.
- Add the approved frontend public receipt route to the specification; API paths
  and operation IDs remain unchanged.
- Add reusable `InternalServerError` (`500`) responses to
  `getPublicChildHistory`, `getPublicReceipt`, and
  `downloadPublicReceiptPdf`; retain the privacy-preserving `PublicNotFound`
  response and `security: []`.
- Frontend routing gains the public receipt URL if approved. No persisted data,
  mutation, event, configuration, or external-integration change is planned.

## Implementation Steps

1. Resolve the three open decisions; update the specification and OpenAPI
   descriptions/schema/error responses, regenerate the frontend schema, and
   verify freshness. **Outcome:** public cardinality, ordering, receipt
   navigation, and failures are contract-defined. **Dependencies:** explicit
   decisions and contract approval. **Tests/docs:** targeted contract review and
   `npm run check:api`.
2. Refactor app composition so public routes render outside the auth session
   boundary; explicitly exclude public API paths from token injection/refresh
   and send their requests without credentials. **Outcome:** `/p/...` renders
   and fetches without `/auth/refresh`, bearer state, or admin shell, while all
   admin/login behavior remains unchanged. **Dependencies:** Step 1 route
   decision. **Tests:** public deep link with failed/valid refresh fixtures,
   header/request inspection, admin redirect/restore regression tests.
3. Add public-history generated aliases, services for all three operations,
   token-scoped query keys/hooks, error classification, and PDF download
   lifecycle. **Outcome:** JSON, privacy-preserving failures, explicit retries,
   and binary download behavior have typed non-rendering boundaries.
   **Dependencies:** Steps 1-2. **Tests:** encoded parameters, exact public
   endpoints, retry policy, no credentials/auth retry, progress, filename,
   one download, URL revocation, and failure recovery.
4. Add resettable public MSW fixtures and handlers integrated with current child
   links, charges, and receipts. **Outcome:** active tokens return only owned,
   non-canceled data and every invalid/revoked/replaced/ownership mismatch has
   one indistinguishable response. **Dependencies:** Step 1. **Tests:** response
   shapes/order/cardinality, empty states, canceled exclusion, lifecycle token
   invalidation, cross-child denial, repeated stable PDF, failure, and reset
   isolation.
5. Implement the mobile-first history page and `/p/:publicToken` route with
   identity, prioritized charge sections, dates/money, receipt actions, empty
   states, generic unavailable/error states, retry, and no-payment disclaimer.
   **Outcome:** valid and empty public histories are readable without training
   on 320px and desktop layouts. **Dependencies:** Steps 1-4. **Tests/stories:**
   open, overdue, ordered paid, no-current, empty-paid, loading, unavailable,
   retryable failure, receipt URLs, responsive semantics, and sensitive-field
   absence.
6. Implement the approved public receipt page/dialog and PDF actions entirely
   inside the public-history domain. **Outcome:** every paid item opens its
   immutable online receipt and downloads only an owned PDF, with clear pending
   and failure feedback. **Dependencies:** Steps 1, 3-5. **Tests/stories:** full
   snapshot, signature image/fallback, history return, direct deep link,
   missing/mismatched receipt, successful repeated download, progress, failure,
   and no opaque ID/internal-data display.
7. Run the complete verification matrix and review representative stories at
   320px and desktop widths. **Outcome:** contract freshness, privacy,
   accessibility, responsive presentation, existing admin workflows, build,
   and Storybook remain sound. **Dependencies:** all previous steps.
   **Documentation:** retain approved decisions in the spec, contract, and
   approved plan.

## Verification

All commands run from `frontend/` unless otherwise stated.

| Acceptance criterion                                                          | Verification                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A valid link opens child history without authentication                       | Route test opens `/p/:publicToken` with refresh unavailable, asserts history renders, no login/admin shell appears, no refresh is requested, and public requests contain no bearer authorization                  |
| Current, overdue, and paid information are clearly separated                  | Accessible DOM and story checks assert ordered section headings, correct amount/date labels, approved array ordering, and distinct empty states                                                                   |
| Canceled charges never appear                                                 | Public handler test seeds an owned canceled admin charge and excludes it from the response; page test asserts its unique month, amount, and description are absent                                                |
| Every paid item can open and download its receipt                             | Multi-item route test asserts each paid item has token-scoped online/PDF actions; handler/service tests verify both path values, child ownership, stable PDF bytes, progress, failure, and object-URL cleanup     |
| Invalid and revoked tokens use one generic unavailable state                  | Handler equality tests cover invalid, revoked, replaced, malformed, and cross-child receipt access; route tests assert identical Portuguese presentation with no existence hint or backend detail                 |
| No contact, document, administrator, or internal data is exposed              | Fixtures include unique sensitive values; response/DOM absence assertions and targeted source review confirm only `PublicChildHistory`/`Receipt` allowlisted fields render and opaque route IDs are not displayed |
| The page is usable on mobile and desktop                                      | Storybook visual/interaction review at 320px and desktop checks reading order, no horizontal overflow, tap targets, focus visibility, receipt layout, long names/descriptions, and loading/error/empty states     |
| Tests cover valid history, empty states, privacy behavior, and receipt access | `npm test -- --run`; inspect named public-history, app/auth, and handler suites for all specified mock scenarios and acceptance paths                                                                             |
| Formatting and terminology follow the specification                           | Tests assert Brazilian Portuguese copy, `R$` formatting, `dd/MM/yyyy`, reference-month labels, and the read-only/no-payment explanation                                                                           |
| API types and mocks follow the approved contract                              | `npm run check:api`; handler tests exercise all three public operations, approved cardinality/order, generic `404`, documented `500`, and reset isolation                                                         |
| Existing behavior and quality remain intact                                   | `npm run lint`, `npm run format:check`, `npm test -- --run`, `npm run build`, `npm run build-storybook`, and repository-root `git diff --check`                                                                   |

## Risks

- **Public requests could inherit admin auth behavior.** Mitigation: route-scope
  session restoration, exclude public paths from auth interceptors, suppress
  credentials, and assert request/refresh behavior with both authenticated and
  unauthenticated fixtures.
- **A privacy state could disclose token, child, or receipt existence.**
  Mitigation: one generic `404` contract/body/view, no backend-detail rendering,
  no automatic retries, ownership checks at the mock/API boundary, and equality
  tests across invalid/revoked/replaced/mismatched cases.
- **History order/cardinality could differ between mocks and backend.**
  Mitigation: resolve and document invariants before implementation, use
  deterministic fixtures, and test the handler response as well as rendered
  order.
- **Receipt reuse could break domain boundaries or leak admin-only UI.**
  Mitigation: implement the small public-specific receipt composition in the
  public-history domain, reuse only domain-independent shared formatters, and
  assert absence of admin navigation/internal identifiers.
- **Long names, descriptions, or many paid charges could degrade mobile use.**
  Mitigation: wrapping card/list layout, semantic streaming list rather than a
  wide table, representative long/multi-item stories, and 320px review.
- **Stateful public-link/receipt mocks could leak across tests.** Mitigation:
  deterministic fixture factories, explicit reset in shared setup, and
  invalidation/reset-isolation tests.

## Expected Files

Exact public-history component filenames may be consolidated during
implementation without changing responsibilities, routes, behavior, or scope.

| Path                                                                 | Action                 | Reason                                                                          |
| -------------------------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------- |
| `docs/specs/frontend/0008-public-child-history.md`                   | Modify after decisions | Record approved open-charge, ordering, and public receipt route behavior        |
| `docs/api/openapi.yaml`                                              | Modify after decisions | Define approved cardinality/order and public unexpected-error responses         |
| `frontend/src/shared/api/generated/schema.ts`                        | Modify (generated)     | Synchronize approved public transport types                                     |
| `frontend/src/app/providers/AppProviders.tsx`                        | Modify                 | Keep router/query composition while moving auth restoration off public routes   |
| `frontend/src/app/providers/AuthSessionProvider.tsx`                 | Modify if needed       | Support the authenticated route boundary without changing session semantics     |
| `frontend/src/app/routes/AppRoutes.tsx`                              | Modify                 | Add public history/receipt routes outside admin authentication                  |
| `frontend/src/app/App.test.tsx`                                      | Modify                 | Verify public composition and preserve root/login behavior                      |
| `frontend/src/domains/auth/services/auth-interceptors.ts`            | Modify                 | Exclude public API operations from bearer injection and auth retry              |
| `frontend/src/domains/auth/auth.test.tsx`                            | Modify                 | Preserve admin session behavior and verify public exclusions                    |
| `frontend/src/domains/public-history/index.ts`                       | Create                 | Expose only public route components/query contracts through the domain boundary |
| `frontend/src/domains/public-history/types/public-history.ts`        | Create                 | Alias generated public operation/schema types and view-only state               |
| `frontend/src/domains/public-history/services/public-history-api.ts` | Create                 | Implement credential-free history, receipt, and PDF operations                  |
| `frontend/src/domains/public-history/hooks/**`                       | Create                 | Coordinate token-scoped queries, Router state, retry, and PDF lifecycle         |
| `frontend/src/domains/public-history/components/**`                  | Create                 | Render public history, receipt, states, actions, and Storybook scenarios        |
| `frontend/src/domains/public-history/public-history.test.tsx`        | Create                 | Cover public routes, content, privacy, empty/error states, and receipts         |
| `frontend/src/shared/api/mocks/handlers.ts`                          | Modify                 | Add resettable token/ownership-aware public operation handlers                  |
| `frontend/src/shared/api/mocks/handlers.test.ts`                     | Modify                 | Verify public filtering, order, privacy equality, ownership, and PDF contracts  |
| `frontend/src/test/setup.ts`                                         | Modify                 | Reset public mock scenario/state controls between tests                         |
| `frontend/src/styles/index.css`                                      | Modify if needed       | Add only genuinely shared focus/responsive primitives                           |

## Completion Report

### Changes

- Clarified the public-history specification and OpenAPI contract with one
  current open charge, deterministic charge ordering, the nested public receipt
  route, and documented `500` responses; regenerated the frontend API types.
- Isolated public routes from admin session restoration and bearer injection,
  added credential-free public services, and implemented the `public-history`
  domain with history, receipt, and PDF-download views.
- Added privacy-preserving token/child/receipt authorization to resettable MSW
  handlers, including valid, empty, canceled-exclusion, revoked/replaced,
  mismatched, unavailable, delayed, and failure scenarios.
- Added route-level tests, network contract tests, Storybook stories, and
  responsive/print-compatible public receipt presentation.

### Verification

Passed:

- `npm run check:api`
- `npm run lint`
- `npm run format:check`
- `npm test -- --run` — 10 files, 78 tests
- `npm run build`
- `npm run build-storybook` (required elevated filesystem access for Storybook's
  generated cache)
- `git diff --check`
- Prettier checks for the modified plan and specification documents

The required in-app-browser desktop/mobile visual review was attempted, but the
browser security policy blocked navigation to the local Storybook URL. Automated
Storybook compilation and all route/interaction tests passed.

### Plan Deviations

None.

### Unresolved Issues

- In-app-browser visual inspection remains unverified because local Storybook
  navigation was blocked by the browser security policy.

# Receipts Implementation Plan

Status: Implemented

Approval date: 2026-08-03
Completion date: 2026-08-03

Superseded in part on 2026-08-12 by
`docs/plans/backend/0010-simplify-receipt-issuer.md`: receipt consumers now use
the scalar `issuerRegistration`; `ProfessionalSnapshot` and
`signatureImageUrl` were removed from the canonical API.

## References

- Specification: `docs/specs/frontend/0007-receipts.md`
- Dependency specification and implemented plan:
  - `docs/specs/frontend/0006-payment-confirmation.md`
  - `docs/plans/frontend/0006-payment-confirmation.md`
- Domain and API:
  - `docs/glossary.md`
  - `docs/api/conventions.md`
  - `docs/api/openapi.yaml` operations `getReceipt`,
    `downloadReceiptPdf`, `getMonthlyCharge`, and
    `confirmMonthlyChargePayment`
  - `docs/api/openapi.yaml` schemas `Receipt`, `ReceiptSummary`,
    `ProfessionalSnapshot`, `MonthlyCharge`, `PaymentConfirmation`, `Money`,
    and `Problem`
- Accepted ADRs:
  - `docs/adr/0001-frontend-domain-oriented-structure.md`
  - `docs/adr/0002-frontend-module-boundaries.md`
  - `docs/adr/0003-separate-frontend-presentation-and-behavior.md`
  - `docs/adr/0005-openapi-contract-first.md`
- Relevant code:
  - `frontend/package.json`
  - `frontend/src/app/routes/AppRoutes.tsx`
  - `frontend/src/domains/auth/components/AdminShell.tsx`
  - `frontend/src/domains/monthly-charges/index.ts`
  - `frontend/src/domains/monthly-charges/components/MonthlyChargeDetailPage.tsx`
  - `frontend/src/domains/monthly-charges/hooks/use-monthly-charges.ts`
  - `frontend/src/domains/monthly-charges/services/monthly-charge-api.ts`
  - `frontend/src/domains/monthly-charges/types/monthly-charge.ts`
  - `frontend/src/domains/monthly-charges/monthly-charges.test.tsx`
  - `frontend/src/domains/monthly-charges/components/MonthlyCharges.stories.tsx`
  - `frontend/src/shared/api/generated/schema.ts`
  - `frontend/src/shared/api/mocks/handlers.ts`
  - `frontend/src/shared/api/mocks/handlers.test.ts`
  - `frontend/src/shared/services/http.ts`
  - `frontend/src/shared/utils/month.ts`
  - `frontend/src/styles/index.css`
  - `frontend/src/test/setup.ts`

## Goal

Add a protected `/admin/receipts/:receiptId` destination where an administrator
can read the immutable snapshot of a receipt and explicitly download the
backend-provided PDF. Every paid monthly-charge detail must link to that
destination. The page must remain clear on mobile and in print, must expose no
internal identifiers or administrative notes, and must provide explicit
loading, unavailable, downloading, and download-failure feedback.

## Non-Goals

- Receipt editing, cancellation, numbering-sequence management, fiscal invoice
  issuance, or frontend PDF generation.
- Creating, regenerating, or otherwise mutating a receipt from the receipt page.
- Public child-history or public receipt routes from Spec 0008.
- Changing payment confirmation, monthly-charge immutability, authentication,
  backend implementation, or persisted data except for the contract
  clarification required by the open decisions below.
- A generic document/download framework, a new dependency, or unrelated shell,
  monthly-charge, mock, or styling cleanup.

## Current State

- The authenticated admin router and shell exist, but there is no receipts
  domain or `/admin/receipts/:receiptId` route.
- A paid `MonthlyCharge` carries a nullable `ReceiptSummary`. The monthly-charge
  detail shows its `receiptNumber` as text after an existing payment or a newly
  confirmed payment, but does not link to a receipt route.
- `getReceipt` returns the generated `Receipt` model and
  `downloadReceiptPdf` returns `application/pdf`; both inherit the global Bearer
  security requirement and declare `404`. The shared Axios client and TanStack
  Query provider are already available.
- The generated `Receipt` includes child name, guardian name, reference month,
  effective sessions, service description, money, payment date, professional
  snapshot, and optional signature-image URL. It therefore supports the
  financial snapshot without reading current child, guardian, service-plan, or
  professional endpoints.
- `ProfessionalSnapshot` is only an arbitrary map (`[key: string]: unknown`).
  It supplies no required field names or labels that a contract-first frontend
  can safely render. `ReceiptSummary` also does not distinguish the route token
  from the user-visible random receipt identity. These are material contract
  gaps under ADR 0005.
- The specification requires a signature or signature image while its mock
  scenarios explicitly include an absent optional image. Neither the
  specification nor contract defines the non-image presentation.
- The shared MSW state creates a complete `Receipt` in a payment response but
  stores only `ReceiptSummary` on the paid charge. There are no `getReceipt` or
  `downloadReceiptPdf` handlers, immutable receipt store, download scenarios,
  receipt tests, or receipt stories.
- Shared date, reference-month, and BRL money formatters already avoid UTC date
  conversion and can be reused. The admin shell and global styles have no print
  treatment.
- ADR 0002 is malformed as an outer Markdown fence, but its readable accepted
  dependency direction remains `app -> domains -> shared`; repairing that ADR
  is unrelated to this feature.

## Assumptions

- The admin page reads only the `Receipt` returned by `getReceipt`; it never
  combines receipt fields with current editable resource queries or route
  state. This is the client-side immutability boundary.
- `ReceiptSummary.id` remains the opaque route parameter and is used only in
  URLs and API calls. Pending the open identity decision, the plan recommends
  `receiptNumber` as the user-visible immutable random receipt identity.
- The frontend does not retry `getReceipt` or PDF download automatically. A
  later attempt requires an explicit user action.
- “Download progress” means an accessible pending/downloading state for the
  whole request and, when Axios receives a total byte count, a determinate
  percentage. The UI does not promise a percentage when `Content-Length` is
  unavailable.
- The successful PDF response is downloaded as a browser `Blob` with a stable,
  sanitized filename based on the visible receipt identity; the object URL is
  revoked after activation. The frontend does not inspect or alter PDF content.
- A missing or malformed route parameter follows the same unavailable state as
  a `404` and offers navigation back to monthly charges without revealing API
  details.
- User-facing content and accessible status messages use Brazilian Portuguese;
  API/code names remain English.
- MSW remains the network-boundary implementation for development, tests, and
  Storybook and resets receipt state between tests.

## Open Decisions

Resolved by approval on 2026-08-03:

- `ProfessionalSnapshot` has required `name` and nullable `registration`
  fields; these are the semantic business/professional identification fields
  rendered by the receipt.
- `receiptNumber` is the random, user-visible receipt identity. `id` remains an
  opaque route/API token and is never rendered as receipt content.
- `signatureImageUrl` takes precedence. When it is absent, the receipt renders
  the immutable professional `name` as the typed signature fallback.

## Proposed Changes

### Contract clarification and generated transport types

- **Change:** Apply the three approved decisions, replace the opaque
  `ProfessionalSnapshot` with the explicit `name`/`registration` schema, document the two
  receipt-identity fields, and encode the approved signature fallback semantics
  in the receipt schema descriptions/requirements. Regenerate the frontend API
  types before application work.
- **Reason:** The receipt cannot be rendered exhaustively or safely while its
  required identification, displayed identity, and non-image signature are
  undefined.
- **Relevant files:** `docs/api/openapi.yaml`,
  `frontend/src/shared/api/generated/schema.ts`, and this plan if the approved
  decision changes scope.
- **Applicable constraints:** ADR 0005; breaking contract changes require
  explicit approval; generated transport models are not manually redefined.

### Receipt domain, route, and presentation

- **Change:** Add a receipts domain with generated-model aliases, an Axios
  service for JSON and blob responses, TanStack Query/React behavior hooks, and
  a primarily presentational receipt page/view. Register the protected admin
  route and expose only the domain page through its public barrel. Render every
  approved snapshot field, the displayed receipt identity, image-or-approved
  fallback signature, loading state, and a clear unavailable state.
- **Reason:** This follows the domain structure and presentation/behavior split
  while ensuring the view consumes only the immutable receipt operation.
- **Relevant files:** new `frontend/src/domains/receipts/**`,
  `frontend/src/app/routes/AppRoutes.tsx`, shared formatters by import only.
- **Applicable constraints:** ADRs 0001-0003 and 0005; `app -> domains -> shared`;
  no component-level Axios; no current-profile API reads; no internal IDs or
  notes; Brazilian Portuguese copy; accessible responsive markup.

### Paid-charge integration

- **Change:** Replace the paid monthly-charge detail's receipt text with one
  consistent link using `visibleCharge.receipt`, so both an already-paid query
  result and a just-confirmed payment result reach
  `/admin/receipts/:receiptId` without exposing the route token as copy.
- **Reason:** Every paid monthly-charge detail must provide receipt access, not
  only the immediate payment-success state.
- **Relevant files:** monthly-charge detail component and its focused tests/
  stories.
- **Applicable constraints:** The monthly-charges domain must not import receipt
  internals; it may construct the app route from its own contracted
  `ReceiptSummary`. No public receipt navigation is included.

### Backend PDF download behavior

- **Change:** Implement an explicit download mutation/action that requests the
  authenticated `downloadReceiptPdf` operation as a blob, reports pending and
  determinate progress when available, triggers one file download, revokes the
  temporary URL, and retains clear retryable failure feedback. Disable only the
  duplicate download action while a request is pending.
- **Reason:** The backend owns stable PDF generation; the frontend must neither
  regenerate content nor leave download status ambiguous.
- **Relevant files:** receipt service, hook, component, tests, and stories.
- **Applicable constraints:** ADRs 0003 and 0005; no automatic retry; no frontend
  PDF library; use the same `receiptId` and visible identity for every attempt;
  avoid logging or rendering binary content.

### Contract-aligned receipt mocks

- **Change:** Add a resettable immutable receipt store keyed by receipt ID plus
  network handlers for `getReceipt` and `downloadReceiptPdf`. Payment creates
  and stores one full snapshot; later receipt reads and repeated PDF downloads
  return that stored identity/content even if editable mock profiles change.
  Support complete, missing-image, unavailable, PDF-success, and PDF-failure
  scenarios through network handlers rather than application branches.
- **Reason:** The mock boundary must demonstrate snapshot immutability and every
  specified scenario with the production operation shapes.
- **Relevant files:** shared MSW handlers, handler tests, and reset setup if a
  new exported reset function is needed.
- **Applicable constraints:** ADR 0005; JSON `200`/`404` and PDF `200`/`404`
  contract behavior; stable receipt/PDF content per ID; no mock-only branches in
  hooks, services, or components.

### Print, responsive, and scenario coverage

- **Change:** Add restrained receipt layout and print rules that suppress admin
  navigation and interactive/download feedback on paper while preserving all
  receipt content. Add route-level tests and network-backed Storybook scenarios
  for complete, no-image, unavailable, successful download, and failed download
  states at desktop/mobile widths.
- **Reason:** The receipt must be understandable on desktop, mobile, and paper,
  and visual/error states need reviewable fixtures.
- **Relevant files:** receipt components/stories/tests,
  `frontend/src/domains/auth/components/AdminShell.tsx`, and
  `frontend/src/styles/index.css`.
- **Applicable constraints:** No printed internal identifiers, administrative
  chrome, notes, buttons, or transient status; preserve semantic reading order
  and accessible live feedback online.

## Contract Changes

- `ProfessionalSnapshot` changes from an arbitrary object to required `name`
  plus nullable `registration` fields.
- `ReceiptSummary.id` and `receiptNumber` descriptions must document the
  approved route-token/display-identity semantics and the randomness expected
  for the visible receipt identity.
- `Receipt.signatureImageUrl` and the professional-name field description must
  document the approved image/fallback signature behavior.
- Regenerate `frontend/src/shared/api/generated/schema.ts` after the reviewed
  OpenAPI edit.
- No endpoint path, HTTP method, persisted data, event, configuration, or
  integration change is otherwise planned. The PDF remains backend-generated
  `application/pdf`.

## Implementation Steps

1. Resolve the approved receipt-content and identity decisions in this plan.
   **Expected outcome:** `ProfessionalSnapshot.name` and nullable
   `registration` are the contract fields, `receiptNumber` is the rendered
   identity, and the professional name is the image-missing signature fallback.
   **Affected file:** this plan. **Dependencies:** user approval. **Tests/docs:**
   recheck the specification, glossary, proposed changes, verification, and
   expected files against the decisions.
2. Clarify and approve the receipt schemas in OpenAPI, then regenerate and
   verify frontend transport types. **Expected outcome:** professional fields,
   display identity, and signature fallback are statically available from the
   API source of truth. **Affected files:** OpenAPI and generated schema.
   **Dependencies:** Step 1 and explicit contract approval. **Tests/docs:** run
   API generation/check and inspect required/nullable generated properties.
3. Add the receipts domain service and types derived directly from `getReceipt`
   and `downloadReceiptPdf`. **Expected outcome:** authenticated JSON fetch and
   progress-aware blob download are isolated from React and presentation.
   **Affected modules:** receipt types/services. **Dependencies:** Step 2 and
   shared Axios client. **Tests:** service behavior is exercised through MSW in
   later integration tests; verify blob/content type and progress callback.
4. Add query/download hooks and the protected admin route. **Expected outcome:**
   route parameters drive a non-retrying receipt query; download state and
   object-URL lifecycle are coordinated outside components; invalid/missing IDs
   reach the unavailable view. **Affected modules:** receipt hooks/public barrel
   and app routes. **Dependencies:** Step 3. **Tests:** loading, `200`, `404`,
   invalid parameter, progress, repeat-after-completion, and error/retry states.
5. Build the receipt page/view from only the fetched snapshot. **Expected
   outcome:** all required approved content is readable on desktop/mobile;
   optional image and approved fallback both work; route/internal IDs and notes
   are absent; the explicit PDF action has accessible status. **Affected files:**
   receipt components and formatters by import. **Dependencies:** Steps 1 and 4.
   **Tests:** every field, formatting, image/fallback, absence assertions,
   loading/unavailable, and download feedback.
6. Link every paid monthly-charge detail to the receipt destination. **Expected
   outcome:** pre-existing and newly confirmed paid states expose the same
   receipt link and non-paid states do not. **Affected files:** monthly-charge
   detail, tests, and stories. **Dependencies:** registered route and existing
   `ReceiptSummary`. **Tests:** paid fixture, successful payment result, link
   target/copy, and open/canceled absence.
7. Implement immutable receipt and PDF mock operations with deterministic
   reset/scenario controls. **Expected outcome:** payment stores one full
   snapshot; current profile edits cannot alter it; repeated reads/downloads
   preserve identity/content; unavailable and download failures are selectable
   at the HTTP boundary. **Affected files:** handlers, handler tests, and test
   reset setup if needed. **Dependencies:** Step 2. **Tests:** contract-shaped
   JSON/PDF responses, snapshot isolation, repeated identity/bytes, `404`,
   failure, and reset isolation.
8. Add print/responsive treatment, route integration coverage, and Storybook
   scenarios, then run the verification matrix. **Expected outcome:** all
   acceptance criteria and named mock scenarios are independently demonstrated
   without entering public-receipt scope. **Affected files:** receipt tests and
   stories, admin shell, global print styles, and monthly-charge regression
   coverage. **Dependencies:** Steps 4-7. **Tests/docs:** commands and visual
   checks below.

## Verification

Commands run from `frontend/` unless otherwise stated.

| Acceptance criterion                                                        | Verification                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Paid monthly charges link to their receipt                                  | Route tests load an already-paid charge and complete a new payment, then assert the visible receipt link uses `receipt.id` in `/admin/receipts/:receiptId` while showing only the approved display identity; open and canceled charges expose no link.                                                                                |
| The online receipt contains all required snapshot fields                    | Receipt integration tests assert the approved professional fields, child, guardian, reference month, effective sessions, service description, formatted BRL amount, payment date, visible random receipt identity, and image-or-approved fallback signature. They also assert route/internal IDs and administrative notes are absent. |
| Current profile edits do not appear as changes to the receipt               | Handler test creates/captures a receipt, mutates the available current child/guardian fixture, and asserts later `getReceipt` responses retain the original snapshot. UI test renders deliberately divergent current and receipt data and asserts only receipt values appear.                                                         |
| Repeated PDF downloads preserve the same receipt identity                   | Handler test downloads the same receipt twice and compares content type, bytes, and embedded/test fixture identity; UI test performs two completed actions with the same receipt ID/filename and asserts no frontend receipt/PDF generation request or identity change.                                                               |
| Loading, unavailable, and download-error states are clear                   | Route tests use delayed JSON/PDF, `404`, and failed PDF handlers to assert Portuguese accessible loading/downloading/progress, unavailable navigation, failure, and explicit retry behavior without duplicate pending requests.                                                                                                       |
| Tests cover rendering, immutable snapshot use, and PDF download behavior    | Run `npm test -- --run`; focused receipt, monthly-charge, and handler suites cover every named behavior and mock scenario.                                                                                                                                                                                                            |
| Receipt remains restrained and understandable on desktop, mobile, and paper | Build Storybook and visually inspect complete/no-image/unavailable/download-success/download-failure scenarios at desktop and 320 px width; use browser print preview to confirm receipt content remains while admin chrome, download action, and transient feedback are hidden.                                                      |
| Contract, quality, build, and existing behavior remain sound                | Run `npm run check:api`, `npm run lint`, `npm run format:check`, `npm test -- --run`, `npm run build`, `npm run build-storybook`, and repository-root `git diff --check`.                                                                                                                                                             |

## Risks

- **Opaque or underspecified snapshots cause guessed receipt content.**
  Mitigation: resolve the OpenAPI professional, identity, and signature decisions
  before implementation; derive application types only after regeneration.
- **Current editable data can leak into an immutable receipt.** Mitigation: the
  receipt page calls only `getReceipt`, the mock stores a deep independent
  snapshot at payment time, and tests mutate current fixtures after capture.
- **Binary downloads can leak object URLs or create duplicate files.**
  Mitigation: keep URL creation/activation/revocation in one behavior path,
  disable duplicate pending activation, and test cleanup plus repeated serial
  downloads.
- **Download percentage is not always computable.** Mitigation: always expose an
  accessible downloading state, show determinate progress only when total bytes
  are reported, and never present a fabricated percentage.
- **External signature images may fail or be unsuitable for print.** Mitigation:
  provide the approved text fallback, meaningful alt text, constrained sizing,
  and a no-image scenario; do not block the rest of the receipt on image load.
- **Global print rules can affect unrelated pages.** Mitigation: scope print
  selectors/classes to explicit admin chrome and receipt containers and inspect
  an existing non-receipt page after the change.
- **Receipt work can absorb public-history scope.** Mitigation: implement only
  authenticated operations and the admin route; keep presentation suitable for
  later reuse without adding public adapters, routes, or token behavior.

## Expected Files

The approved professional fields are `name` and nullable `registration`; no
backend application file is expected.

| Path                                                                          | Action           | Reason                                                                                              |
| ----------------------------------------------------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------- |
| `docs/plans/frontend/0007-receipts.md`                                        | Create / Modify  | Record the reviewed plan, decisions, approval, implementation status, and completion report.        |
| `docs/api/openapi.yaml`                                                       | Modify           | Define renderable immutable professional identification and receipt identity/signature semantics.   |
| `frontend/src/shared/api/generated/schema.ts`                                 | Regenerate       | Synchronize generated receipt transport types with the approved contract.                           |
| `frontend/src/app/routes/AppRoutes.tsx`                                       | Modify           | Register the protected receipt-detail route.                                                        |
| `frontend/src/domains/receipts/index.ts`                                      | Create           | Expose the receipts domain page through its public boundary.                                        |
| `frontend/src/domains/receipts/types/receipt.ts`                              | Create           | Alias generated receipt operation/schema types for domain use.                                      |
| `frontend/src/domains/receipts/services/receipt-api.ts`                       | Create           | Implement generated-contract JSON and backend PDF calls.                                            |
| `frontend/src/domains/receipts/hooks/use-receipt.ts`                          | Create           | Coordinate receipt query, download progress, failure, and browser file lifecycle.                   |
| `frontend/src/domains/receipts/components/ReceiptPage.tsx`                    | Create           | Compose route/query/download states and immutable receipt presentation.                             |
| `frontend/src/domains/receipts/components/ReceiptView.tsx`                    | Create if useful | Keep the complete receipt layout independently renderable/testable without speculative abstraction. |
| `frontend/src/domains/receipts/components/Receipts.stories.tsx`               | Create           | Provide network-backed complete, no-image, unavailable, and download scenarios.                     |
| `frontend/src/domains/receipts/receipts.test.tsx`                             | Create           | Cover route, rendering, immutability boundary, download, error, and accessibility behavior.         |
| `frontend/src/domains/monthly-charges/components/MonthlyChargeDetailPage.tsx` | Modify           | Link existing and newly generated paid receipt summaries to the receipt route.                      |
| `frontend/src/domains/monthly-charges/monthly-charges.test.tsx`               | Modify           | Verify paid-charge receipt access and non-paid absence.                                             |
| `frontend/src/domains/monthly-charges/components/MonthlyCharges.stories.tsx`  | Modify if needed | Keep the paid-charge visual scenario aligned with navigable receipt access.                         |
| `frontend/src/shared/api/mocks/handlers.ts`                                   | Modify           | Store immutable full receipts and implement JSON/PDF operations and scenarios.                      |
| `frontend/src/shared/api/mocks/handlers.test.ts`                              | Modify           | Verify receipt snapshot, response, repeated-download, error, and reset contracts.                   |
| `frontend/src/test/setup.ts`                                                  | Modify if needed | Reset separately introduced receipt scenario/state controls.                                        |
| `frontend/src/domains/auth/components/AdminShell.tsx`                         | Modify           | Mark admin chrome/layout for scoped print suppression.                                              |
| `frontend/src/styles/index.css`                                               | Modify           | Add receipt-scoped print treatment.                                                                 |

## Completion Report

### Changes

- Clarified the OpenAPI receipt snapshot contract with immutable professional
  `name`/`registration` fields, receipt identity semantics, and signature
  fallback behavior; regenerated the frontend transport types.
- Added the protected receipts domain and `/admin/receipts/:receiptId` route,
  immutable online snapshot rendering, responsive/print treatment, and
  progress-aware backend PDF download with retryable failure feedback.
- Linked existing and newly confirmed paid monthly charges to their receipt
  destination without exposing the opaque route token as receipt content.
- Added resettable MSW receipt/PDF operations and immutable snapshot fixtures,
  plus route, handler, monthly-charge, and Storybook scenario coverage.

### Verification

Passed:

- `npm run check:api`
- `npm run lint`
- `npm run format:check`
- `npm test -- --run` — 9 files, 66 tests
- `npm run build`
- `npm run build-storybook` (after rerunning with required filesystem access)
- repository-root `git diff --check`

The browser-based desktop/mobile/print visual check could not be executed:
the in-app browser security policy denied access to the local Storybook server.

### Plan Deviations

None.

### Unresolved Issues

- Visual browser inspection remains unverified because local Storybook access was
  blocked by the browser security policy; automated Storybook build and route
  tests passed.

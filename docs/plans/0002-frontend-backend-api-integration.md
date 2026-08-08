# Frontend-to-Backend API Integration Plan

Status: Implemented
Approval date: 2026-08-07
Completion date: 2026-08-07

## References

- Workflow: `docs/workflow.md`
- Stack: `docs/stack.md`
- Contract: `docs/api/openapi.yaml`, `docs/api/conventions.md`
- Frontend specifications: `docs/specs/frontend/0001-admin-authentication.md`
  through `docs/specs/frontend/0008-public-child-history.md`
- Backend specifications: `docs/specs/backend/0001-admin-authentication.md`
  through `docs/specs/backend/0008-public-child-history.md`
- ADRs: `docs/adr/0001-frontend-domain-oriented-structure.md`,
  `docs/adr/0002-frontend-module-boundaries.md`,
  `docs/adr/0003-separate-frontend-presentation-and-behavior.md`,
  `docs/adr/0004-backend-modular-structure.md`,
  `docs/adr/0005-openapi-contract-first.md`,
  `docs/adr/0006-node-nestjs-backend.md`
- Frontend runtime: `frontend/src/main.tsx`, `frontend/src/env-parser.ts`,
  `frontend/src/shared/services/http.ts`, `frontend/.env.example`
- Frontend API consumers: `frontend/src/domains/*/services/*.ts`,
  `frontend/src/domains/*/hooks/*.ts`
- Frontend mocks: `frontend/src/shared/api/mocks/**`,
  `frontend/src/test/setup.ts`, `frontend/.storybook/**`
- Backend runtime: `backend/src/main.ts`, `backend/src/app.module.ts`,
  `backend/src/*/api/*.controller.ts`, `backend/src/*/infrastructure/**`
- Environment and operation guide: `backend/.env.example`, `README.md`
- Known baseline: `docs/plans/0001-project-bootstrap.md`

## Goal

Make the real NestJS/PostgreSQL API the authoritative data source for normal
local development and every production build of the React application. All 34
API operations used by the frontend must reach the backend, preserve
authentication and public-access behavior, and remain correct after reload.

Keep MSW only as an explicit development opt-in and as the isolated boundary
for automated frontend tests and Storybook. No component, hook, or domain
service should require a mock-specific branch.

## Non-Goals

- Copying the synthetic MSW fixture records into PostgreSQL.
- Removing MSW from frontend tests, Storybook, or explicitly requested isolated
  frontend development.
- Redesigning screens or changing business behavior.
- Changing OpenAPI operations, response schemas, database schemas, or backend
  domain rules.
- Adding a second HTTP client, generated API client, end-to-end framework, or
  deployment platform.
- Running migration smoke tests against production or a developer's primary
  application database.

## Current State

- The audited working copy has `frontend/.env.local` with
  `VITE_ENABLE_MSW=true`. Consequently, browser requests are intercepted by the
  stateful handlers in `frontend/src/shared/api/mocks/handlers.ts` and do not
  prove backend integration.
- The tracked `frontend/.env.example` already defaults
  `VITE_ENABLE_MSW=false`, and `frontend/src/env-parser.ts` also defaults the
  flag to false.
- `frontend/src/main.tsx` statically imports the browser worker and honors the
  flag in every Vite mode. A production build made while an ignored/local
  environment enables MSW can therefore include and start the mock runtime.
- All application data access already crosses the shared Axios client in
  `frontend/src/shared/services/http.ts`. Components do not call Axios and do
  not contain mock-mode branches. Searches outside mocks, tests, and stories
  found no application fixture arrays or hardcoded domain records.
- Static TypeScript/OpenAPI comparison found exactly 34 unique frontend HTTP
  method/path pairs and 34 non-health OpenAPI operations, with no missing or
  extra pair.
- Static controller/OpenAPI comparison found all 35 contract operations,
  including health, implemented by NestJS controllers. The only extra
  controller route is the canonical document at `GET /api/openapi.yaml`.
- Backend application modules use TypeORM repositories and PostgreSQL queries;
  no production mock repository or in-memory fixture implementation was found.
- The standard URLs are inconsistent for cookie-based authentication:
  Vite/CORS/public links use `127.0.0.1`, while `frontend/.env.example`, the
  active local frontend configuration, and parts of `README.md` use
  `localhost` for the API. A refresh cookie with `SameSite=Lax` must not depend
  on cross-site requests between those two host names.
- The PostgreSQL container was healthy during the audit. The backend HTTP
  process was not running, so live browser integration was not claimed.
- Backend verification passed: 26 unit suites/64 tests, 7 isolated PostgreSQL
  suites/39 tests, contract synchronization, build, lint, and format check.
- Frontend contract synchronization, build, lint, and format check passed.
  The full frontend suite passed 75 of 78 tests; three payment workflow tests
  failed because the UI uses the real Sao Paulo business date while the MSW
  payment validator is frozen at `2026-08-03`. This pre-existing clock drift is
  also recorded in `docs/plans/0001-project-bootstrap.md`.

### Audited Operation Matrix

| Slice                                    | Operations consumed by the frontend                                                                                                                                                                      | Frontend service                                         | Backend controller                                                                         |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Authentication                           | `loginAdmin`, `refreshAdminSession`, `logoutAdmin`, `getCurrentAdmin`                                                                                                                                    | `domains/auth/services/auth-api.ts`                      | `auth/api/auth.controller.ts`                                                              |
| Dashboard                                | `getDashboardSummary`                                                                                                                                                                                    | `domains/dashboard/services/dashboard-api.ts`            | `dashboard/api/dashboard.controller.ts`                                                    |
| Children                                 | `listChildren`, `createChild`, `getChild`, `updateChild`, `deleteChild`, `archiveChild`, `getChildPublicLink`, `regenerateChildPublicLink`, `revokeChildPublicLink`                                      | `domains/children/services/children-api.ts`              | `children/api/children.controller.ts`                                                      |
| Service plans                            | `listServicePlans`, `createServicePlan`, `getCurrentServicePlan`, `getServicePlan`, `updateServicePlan`, `cancelServicePlan`, `archiveServicePlan`                                                       | `domains/service-plans/services/service-plan-api.ts`     | `service-plans/api/service-plans.controller.ts`                                            |
| Monthly decisions, charges, and payments | `listPendingMonthlyConfirmations`, `confirmMonthlyService`, `pauseMonthlyService`, `listMonthlyCharges`, `getMonthlyCharge`, `updateMonthlyCharge`, `cancelMonthlyCharge`, `confirmMonthlyChargePayment` | `domains/monthly-charges/services/monthly-charge-api.ts` | `monthly-charges/api/monthly-charges.controller.ts`, `payments/api/payments.controller.ts` |
| Administrative receipts                  | `getReceipt`, `downloadReceiptPdf`                                                                                                                                                                       | `domains/receipts/services/receipt-api.ts`               | `receipts/api/receipts.controller.ts`                                                      |
| Public history and receipts              | `getPublicChildHistory`, `getPublicReceipt`, `downloadPublicReceiptPdf`                                                                                                                                  | `domains/public-history/services/public-history-api.ts`  | `public-history/api/public-history.controller.ts`                                          |

The dashboard additionally reuses `listPendingMonthlyConfirmations` and
`listMonthlyCharges`; these are counted once in the 34-operation total.

## Assumptions

- Normal local development uses `http://127.0.0.1:4173` for the frontend and
  `http://127.0.0.1:8080/api` for the backend.
- Existing operation contracts and backend domain implementations are the
  intended source of truth; this work exposes integration defects but does not
  redefine business requirements.
- Real-API smoke verification uses a disposable PostgreSQL database and
  disposable domain records.
- The ignored `frontend/.env.local` is an operator setting, not a tracked
  deliverable. It must be changed or recreated locally during verification.
- `frontend/public/mockServiceWorker.js` may remain available for explicit
  development mocks. Production application JavaScript must not initialize or
  include the stateful mock handlers.

## Open Decisions

None. The request selects the real backend as the runtime data source, while
ADR 0005 and the accepted API conventions require keeping network-level mocks
for development scenarios, tests, and Storybook.

## Proposed Changes

### Runtime data-source selection

- Change `frontend/src/main.tsx` so browser MSW is loaded through a dynamic
  import only when both `import.meta.env.DEV` and `VITE_ENABLE_MSW` are true.
- Keep `VITE_ENABLE_MSW=false` as the tracked and parser default.
- Ensure normal development with the documented environment starts the React
  tree without registering or activating MSW, and ensure production ignores a
  stale local `VITE_ENABLE_MSW=true` value.
- Keep the Node MSW server in Vitest and the Storybook loader unchanged.

### Local origin, credentials, and documentation

- Standardize the documented local API URL on
  `http://127.0.0.1:8080/api`, matching Vite's host, `CORS_ORIGIN`, and
  `PUBLIC_APP_URL`.
- Preserve Axios `withCredentials: true` for refresh-cookie operations and the
  explicit credential opt-out for public operations.
- Document how to select real API versus explicit mock mode, how to clear a
  previously registered worker/site data, and the required backend migration
  and administrator-seed steps.
- Verify login, reload/refresh, bearer attachment, retry after one `401`, and
  logout with the browser rather than treating a successful login response as
  sufficient cookie validation.

### Stable frontend regression baseline

- Make the payment tests and MSW payment validator use the same current or
  injected Sao Paulo business date instead of comparing the live UI date to a
  frozen `2026-08-03` payment boundary.
- Generate the future-date test value relative to that business date.
- Retain fixed dates only where they intentionally define deterministic mock
  scenarios such as overdue ordering.
- Require all 78 current frontend tests to pass before attributing any later
  failure to real-API integration.

### Contract and endpoint coverage

- Do not rewrite the 34 existing service calls: they already match the
  canonical methods and paths and use generated OpenAPI transport types.
- Re-run frontend-call/OpenAPI and controller/OpenAPI coverage checks after the
  bootstrap/configuration change; the expected result remains 34/34 frontend
  operations and 35/35 backend operations with no missing or extra contract
  route.
- Run both generated-schema synchronization checks so request/response drift
  fails before browser smoke verification.

### Real-API smoke verification

- Use a disposable migrated PostgreSQL database and a seeded disposable admin.
- Start the backend and frontend with matching `127.0.0.1` hosts and MSW
  disabled, then confirm in browser network inspection that requests are not
  served by `mockServiceWorker.js`.
- Exercise the operation matrix through the actual UI in dependency order:
  authentication; child CRUD/link lifecycle; plan lifecycle; monthly
  confirmation/pause/charge lifecycle; payment and immutable administrative
  receipt; public history and owned public receipt.
- Use separate disposable records for irreversible delete, archive, cancel,
  payment, link regeneration, and link revocation cases.
- Reload relevant pages and restore the session to prove that displayed data
  is persisted and not retained only in TanStack Query, Zustand, or memory.
- Verify JSON errors, PDF content type/download, public no-credential access,
  and private bearer protection for the corresponding operations.

## Contract Changes

- OpenAPI operations and schemas: None.
- Database schema and persisted data: None.
- Frontend environment semantics: `VITE_ENABLE_MSW` is honored only by the Vite
  development runtime; normal local and all production runtime paths use the
  backend.
- Local integration URL: standardize the tracked example and documentation
  from `localhost` to `127.0.0.1` for the API.
- Test fixtures: no fixture data is migrated; only payment-date clock handling
  changes to remove wall-clock drift.

## Implementation Steps

1. **Restore a deterministic frontend baseline.** Update the payment workflow
   tests and MSW payment validation clock so future-date, successful payment,
   and slow duplicate-submission cases agree on the Sao Paulo business date.
   Expected outcome: all existing frontend tests pass before runtime switching.
   Affected files: `frontend/src/domains/monthly-charges/monthly-charges.test.tsx`
   and `frontend/src/shared/api/mocks/handlers.ts`. Dependencies: None. Tests:
   the three currently failing payment cases plus the full Vitest suite.
2. **Make production and standard development fail safe to the backend.** Gate
   a dynamic browser-worker import on Vite development mode and the explicit
   MSW flag; leave Vitest and Storybook integration at their dedicated entry
   points. Expected outcome: a production build cannot activate stateful
   handlers even when an ignored local file says `true`, and standard dev with
   `false` sends Axios requests to the configured API. Affected files:
   `frontend/src/main.tsx` and, only if required for a focused assertion,
   `frontend/src/env.test.ts`. Dependencies: Step 1. Tests: environment default,
   production build with a stale true flag, and built-JavaScript search for
   handler fixture markers.
3. **Align local origins and operating instructions.** Change the tracked
   frontend API example and README URLs to `127.0.0.1`, document real-API
   startup as the default, document explicit mock opt-in, and clarify worker
   cleanup. Update the accepted frontend-integration convention if needed so
   it distinguishes normal real-API development from optional mock scenarios.
   Expected outcome: CORS, refresh cookies, public links, and Axios use one host
   identity. Affected files: `frontend/.env.example`, `README.md`, and
   `docs/api/conventions.md`. Dependencies: Step 2. Tests: environment parsing,
   URL review, and browser cookie/network inspection.
4. **Reconfirm every contract route statically.** Compare all service-layer
   HTTP calls with OpenAPI method/path pairs and all NestJS controller
   decorators with OpenAPI. Expected outcome: 34/34 frontend operations and
   35/35 backend operations, with only the documented canonical-OpenAPI
   infrastructure route outside the business contract. Affected files: None
   unless the audit uncovers drift. Dependencies: Steps 2-3. Tests:
   frontend/backend `check:api`, TypeScript builds, and the operation matrix in
   this plan.
5. **Run the real-API smoke matrix on disposable state.** Create/use a dedicated
   test database, run migrations and admin seed, start both applications with
   MSW disabled, and execute every slice in the audited matrix through the UI.
   Capture request method, path, status, credential mode, and persisted result
   for each operation. Expected outcome: no request is fulfilled by MSW; all
   admin/public workflows use NestJS/PostgreSQL and survive reload. Affected
   files: no source changes unless a concrete integration defect is found.
   Dependencies: Steps 1-4. Tests: browser network/cookie inspection, persisted
   reload checks, PDF downloads, and backend isolated PostgreSQL suites.
6. **Resolve discovered integration defects without changing the contract.**
   Fix only defects proven by Step 5 in the owning frontend service/hook or
   backend module, add focused regression tests, and stop for plan revision if
   any fix requires an OpenAPI, schema, dependency, architecture, or scope
   change. Expected outcome: the real-API matrix is fully green with no
   mock-specific application branch. Dependencies: Step 5. Tests: focused
   regression plus the complete verification matrix below.
7. **Complete documentation and final verification.** Record the executed
   operation matrix, commands/results, deviations, and unresolved issues; set
   this plan to `Implemented` only after all checks pass. Expected outcome: a
   future developer can start the real stack from the repository instructions
   without chat context. Dependencies: Steps 1-6.

## Verification

| Acceptance criterion                                      | Verification                                                                                                                                                                             |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Normal local frontend uses the backend                    | Run Vite with documented `.env.local` (`VITE_ENABLE_MSW=false`); browser Network shows requests to `http://127.0.0.1:8080/api` and none fulfilled by a service worker                    |
| Production cannot activate stateful mocks                 | Build while a stale local MSW flag is true; inspect built JavaScript for `setupWorker`, `mock-access-token`, and fixture names; load the build and confirm real API traffic              |
| All frontend operations map to the contract               | Static service-call/OpenAPI comparison reports 34 frontend calls, 34 expected non-health operations, zero missing, and zero extra; `frontend: npm run check:api`                         |
| Every contract operation has a backend route              | Static controller/OpenAPI comparison reports 35 controller contract routes, 35 operations, zero missing; extra infrastructure route is only `/openapi.yaml`; backend contract tests pass |
| Authentication works across the browser boundary          | Login; inspect refresh `Set-Cookie`; reload to call refresh; verify bearer-protected `getCurrentAdmin`; exercise one `401` refresh/retry; logout; confirm later refresh is `401`         |
| Child and public-link data are persisted                  | Through the UI cover list/create/get/update/delete/archive/link read/regenerate/revoke using disposable records; reload after mutations and verify old public tokens fail                |
| Service-plan data is persisted                            | Cover list/create/current/get/update/cancel/archive, including a second-plan conflict and reload after each lifecycle transition                                                         |
| Monthly decisions and charges are persisted               | Cover pending list, confirm, pause, charge list/detail/update/cancel, filters/pagination, derived overdue, state conflicts, and reload                                                   |
| Payment and receipts use the backend                      | Confirm a disposable payment once; verify duplicate conflict, paid immutable state, administrative receipt JSON/PDF, stable repeat download, and persisted reload                        |
| Public history uses the backend without admin credentials | Open valid history and owned JSON/PDF receipt in a clean browser context; verify revoked/replaced/invalid/mismatched access is the same generic `404` and no private fields appear       |
| Frontend mock regressions remain isolated and green       | `frontend: npm test -- --run`; all current 78 tests pass; Storybook stories still use the MSW loader                                                                                     |
| Backend persistence remains green                         | `backend: npm test -- --runInBand`; `backend: npm run test:integration`; all suites use isolated test databases                                                                          |
| Both applications pass quality checks                     | In each application: `npm run check:api`, `npm run build`, `npm run lint`, `npm run format:check`                                                                                        |
| Documentation matches the operating behavior              | Follow `README.md` from a clean environment and reach real login/API without enabling MSW                                                                                                |

## Risks

- **A stale ignored `.env.local` can silently re-enable mocks.** Mitigation:
  make MSW development-only and explicit, keep the tracked default false, and
  verify the actual browser Network source.
- **`localhost` and `127.0.0.1` can break `SameSite=Lax` refresh behavior.**
  Mitigation: use one host literal for frontend, API, CORS, and public URLs, and
  verify refresh/logout cookies in a real browser.
- **A previously registered worker can confuse verification.** Mitigation:
  clear/unregister the worker before the smoke matrix and confirm no response
  is marked as service-worker fulfilled.
- **Fixed mock dates drift from the real business date.** Mitigation: share or
  inject the Sao Paulo test clock for payment validation while retaining fixed
  dates only for intentionally frozen scenarios.
- **Irreversible operations can contaminate useful data.** Mitigation: use a
  dedicated disposable database and separate records for delete, archive,
  cancel, payment, and token lifecycle checks.
- **Contract alignment does not prove browser integration.** Mitigation: keep
  static 34/35-operation audits and require the real browser smoke matrix with
  persistence and credential checks.
- **An integration defect may require a contract or schema change.** Mitigation:
  stop and revise this plan/contract instead of silently broadening Step 6.

## Expected Files

| Path                                                            | Action                                | Reason                                                                            |
| --------------------------------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------------- |
| `docs/plans/0002-frontend-backend-api-integration.md`           | Create, then modify on completion     | Self-contained migration plan and execution record                                |
| `frontend/src/main.tsx`                                         | Modify                                | Load browser MSW only for explicit Vite development mock mode                     |
| `frontend/.env.example`                                         | Modify                                | Use the same local host identity as Vite/CORS and keep MSW disabled               |
| `frontend/src/domains/monthly-charges/monthly-charges.test.tsx` | Modify                                | Remove hardcoded future-date drift from payment workflow tests                    |
| `frontend/src/shared/api/mocks/handlers.ts`                     | Modify                                | Align mock payment validation with the frontend/backend business date             |
| `frontend/src/env.test.ts`                                      | Modify if needed                      | Assert the real-API/default and production-safe environment behavior              |
| `README.md`                                                     | Modify                                | Document real-backend startup, URLs, mock opt-in, and worker cleanup              |
| `docs/api/conventions.md`                                       | Modify                                | Clarify normal real-API development versus explicit mock scenarios                |
| `frontend/src/domains/*/services/*.ts`                          | Modify only if Step 5 proves a defect | Preserve already aligned calls; fix only demonstrated integration drift           |
| `frontend/src/domains/*/hooks/*.ts`                             | Modify only if Step 5 proves a defect | Fix only demonstrated query/cache/auth integration behavior                       |
| `backend/src/**`                                                | Modify only if Step 5 proves a defect | Fix only demonstrated backend integration behavior without contract/schema change |

## Implementation Record

The implementation was completed on 2026-08-07. Normal Vite development now
uses the NestJS API at `http://127.0.0.1:8080/api`, and browser MSW is loaded
only by an explicit development opt-in. Production builds ignore a stale
`VITE_ENABLE_MSW=true` process or local setting because the worker import is
guarded by `import.meta.env.DEV` and is dynamically loaded.

The ignored local operator file was set to `VITE_ENABLE_MSW=false` for the
verification run. It is intentionally not a tracked deliverable.

### Executed Operation Matrix

The matrix was exercised through the real React UI against a migrated,
dedicated PostgreSQL database. Direct read-only HTTP checks supplemented the UI
for exact authentication status and PDF headers.

| Slice                         | Operations verified                                                                                                                                                       | Persisted/browser evidence                                                                                                                                                                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication                | `loginAdmin`, `refreshAdminSession`, `getCurrentAdmin`, `logoutAdmin`                                                                                                     | Login succeeded; reload restored the cookie-backed session; rotating the disposable backend JWT secret forced one protected request through `401`, refresh, and retry; logout followed by reload returned to login; an anonymous private request returned `401`. |
| Dashboard                     | `getDashboardSummary`                                                                                                                                                     | The dashboard reloaded with three active plans, one paid charge, and `R$ 450,00` received from PostgreSQL.                                                                                                                                                       |
| Children                      | `listChildren`, `createChild`, `getChild`, `updateChild`, `deleteChild`, `archiveChild`, `getChildPublicLink`, `regenerateChildPublicLink`, `revokeChildPublicLink`       | Created, edited, searched, deleted, and archived separate records; the archived filter survived navigation; regenerated and revoked tokens immediately produced the same unavailable public state.                                                               |
| Service plans                 | `listServicePlans`, `createServicePlan`, `getCurrentServicePlan`, `getServicePlan`, `updateServicePlan`, `cancelServicePlan`, `archiveServicePlan`                        | Created anchored plans, updated future defaults without changing an existing charge, canceled and archived plans, and reloaded persisted states.                                                                                                                 |
| Monthly decisions and charges | `listPendingMonthlyConfirmations`, `confirmMonthlyService`, `pauseMonthlyService`, `listMonthlyCharges`, `getMonthlyCharge`, `updateMonthlyCharge`, `cancelMonthlyCharge` | Confirmed one pending month, paused a separate month, edited and canceled separate charges, and reloaded the database-backed list/detail states.                                                                                                                 |
| Payment                       | `confirmMonthlyChargePayment`                                                                                                                                             | Confirmed one irreversible `R$ 450,00` payment, generated one immutable receipt, and reloaded the paid state. Duplicate/state-conflict behavior remained covered by the PostgreSQL integration suite.                                                            |
| Administrative receipts       | `getReceipt`, `downloadReceiptPdf`                                                                                                                                        | The UI rendered the receipt snapshot; the authenticated PDF returned `200`, `Content-Type: application/pdf`, and a `%PDF` signature.                                                                                                                             |
| Public history and receipts   | `getPublicChildHistory`, `getPublicReceipt`, `downloadPublicReceiptPdf`                                                                                                   | Valid history and the owned receipt loaded without admin credentials; replaced and revoked tokens returned the generic unavailable state; the public PDF returned `200`, `application/pdf`, and `%PDF`.                                                          |

The disposable state contained four children after the explicit deletion, one
archived child, three service plans, four monthly charges, one payment, one
receipt, and three active public links. The database was removed after the
verification run.

### Integration Defects Resolved

1. The public receipt raw query returned PostgreSQL `date` data as an ISO
   timestamp, producing a malformed visible date. The public receipt repository
   now casts `paid_on` to text at the query boundary, and the PostgreSQL test
   asserts the exact `YYYY-MM-DD` contract value.
2. Canceling a service plan left the previous active-plan query value visible
   until reload because a `404` refetch retained stale data. The cancellation
   mutation now clears the current-plan cache immediately and retains the
   existing invalidations. The frontend test asserts that the active actions
   disappear and the create action returns without reload.

### Verification Results

- Frontend: 10 suites and 78 tests passed; `check:api`, production build, lint,
  and format check passed.
- Backend: 26 suites and 64 unit tests passed; 7 PostgreSQL suites and 39
  integration tests passed; `check:api`, build, lint, and format check passed.
- Static coverage: 34 frontend method/path pairs matched all 34 non-health
  OpenAPI operations; 35 controller routes matched all 35 OpenAPI operations.
  The only extra controller route remained `GET /openapi.yaml`.
- Production safety: a build run with `VITE_ENABLE_MSW=true` transformed 337
  modules and contained none of `setupWorker`, `mock-access-token`, fixture
  names, or `MOCK_BUSINESS_DATE` in its JavaScript assets.
- Live browser: all application records came from the dedicated PostgreSQL
  database; browser logs contained Vite/React messages and no MSW activation
  message.

### Deviations and Unresolved Issues

- `frontend/src/shared/api/mocks/handlers.test.ts` was also updated because its
  direct payment-handler test used the same frozen future date as the workflow
  test.
- Backend receipt and frontend service-plan cache files were modified only for
  the two defects proven by the real-API smoke matrix, as allowed by Step 6.
- No OpenAPI, database schema, dependency, or architectural change was needed.
- No unresolved issue remains for this plan.

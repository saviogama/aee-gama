# Admin Authentication Implementation Plan

Status: Implemented
Approval date: 2026-08-03
Completion date: 2026-08-03

## References

- Specification: `docs/specs/frontend/0001-admin-authentication.md`
- Workflow and stack:
  - `docs/workflow.md`
  - `docs/stack.md`
- Domain and API:
  - `docs/glossary.md`
  - `docs/api/conventions.md`
  - `docs/api/openapi.yaml` operations `loginAdmin`, `refreshAdminSession`,
    `logoutAdmin`, and `getCurrentAdmin`
- Accepted ADRs:
  - `docs/adr/0001-frontend-domain-oriented-structure.md`
  - `docs/adr/0002-frontend-module-boundaries.md`
  - `docs/adr/0003-separate-frontend-presentation-and-behavior.md`
  - `docs/adr/0005-openapi-contract-first.md`
- Relevant code and configuration:
  - `frontend/package.json`
  - `frontend/src/main.tsx`
  - `frontend/src/app/App.tsx`
  - `frontend/src/app/App.test.tsx`
  - `frontend/src/app/App.stories.tsx`
  - `frontend/src/app/providers/AppProviders.tsx`
  - `frontend/src/app/providers/query-client.ts`
  - `frontend/src/app/routes/AppRoutes.tsx`
  - `frontend/src/shared/services/http.ts`
  - `frontend/src/shared/api/generated/schema.ts`
  - `frontend/src/shared/api/mocks/handlers.ts`
  - `frontend/src/shared/api/mocks/handlers.test.ts`
  - `frontend/src/shared/api/mocks/browser.ts`
  - `frontend/src/shared/api/mocks/server.ts`
  - `frontend/src/test/setup.ts`
  - `frontend/src/styles/index.css`
  - `frontend/.storybook/preview.tsx`

## Goal

Provide a Brazilian Portuguese login experience and authenticated `/admin`
application shell for the single administrator. Access tokens remain only in
memory, refresh-cookie sessions survive reloads, protected requests receive at
most one refresh-and-retry attempt, and logout always removes local access.

## Non-Goals

- Registration, multiple administrators, password recovery, password change,
  or role-based authorization.
- Backend authentication implementation, token format or lifetime changes,
  refresh-cookie issuance policy, or CORS configuration.
- Dashboard or other administrative feature content beyond a minimal shell
  landing state.
- Persisting access tokens or administrator session data in browser storage.
- A general design-system expansion or unrelated route, provider, API, and
  bootstrap refactoring.

## Current State

- The frontend has application, shared API, test, and Storybook foundations but
  no business domain directory or authentication behavior.
- Routing currently renders a bootstrap page at `/` and redirects every unknown
  route there. There is no `/login`, `/admin`, protected-route guard, or
  session-restoration gate.
- `AppProviders` composes TanStack Query and `BrowserRouter`. The shared Axios
  instance has only a base URL: it does not send cookie credentials, attach a
  bearer token, refresh on `401`, or coordinate concurrent refreshes.
- Generated OpenAPI transport types already include all four referenced
  operations. `loginAdmin` and `refreshAdminSession` return `AuthSession`, which
  contains the access token, expiry, and administrator. `getCurrentAdmin`
  returns the same administrator separately.
- The OpenAPI contract declares bearer authentication globally, makes login
  public, and secures refresh/logout with the `refresh_token` cookie. Login and
  refresh document `401`; no authentication operation documents a `5xx`
  response.
- MSW currently implements only `getHealth`. Tests start/reset the MSW server at
  the HTTP boundary; application code has no mock-specific branches.
- Existing dependencies already provide Axios, Zustand, TanStack Query, React
  Hook Form, Zod, MSW, and Testing Library, so no production dependency is
  required. Storybook does not currently start MSW or support story-level
  handler scenarios; add the compatible `msw-storybook-addon` development
  integration for the specification's mock-state review.
- ADR 0002's accepted dependency direction is readable as `app -> domains ->
  shared`, but its file is malformed as an outer Markdown code fence. This plan
  follows the stated rule and does not repair unrelated documentation.

## Assumptions

- Access-token expiry is detected reactively from an authenticated request's
  `401`, rather than by decoding the token or scheduling from `expiresIn`.
- One refresh attempt means one retry per failed request. Concurrent `401`
  responses share one in-flight refresh operation so a rotating refresh cookie
  is not used multiple times.
- Login and refresh endpoints are never intercepted into recursive refresh
  attempts. Logout clears local state and redirects in a `finally` path even if
  its API call fails.
- The Axios client sends credentials for API requests so the browser can accept
  and return the `HttpOnly` refresh cookie; application code never reads the
  cookie.
- Authentication state has explicit `restoring`, `authenticated`, and
  `unauthenticated` phases so neither protected content nor the login form
  flashes before initial restoration completes.
- The root and unknown routes redirect according to authentication state;
  successful login always opens `/admin`, without preserving an attempted deep
  link because the specification does not require return-to behavior.
- The login form starts with username `admin`, requires both fields, retains the
  username, and clears the password after every completed attempt.
- User-facing copy is Brazilian Portuguese. The Apple-like direction is
  implemented as a restrained light layout with system typography, generous
  spacing, subtle borders/shadows, clear focus states, and accessible semantic
  controls rather than a new component library.
- Domain form validation may use a Zod schema, while request/response transport
  types continue to come only from the generated OpenAPI file.
- The memory-only access token and authentication lifecycle use a small Zustand
  store because interceptors need framework-independent synchronous access.
  The administrator returned in `AuthSession` is server state and is seeded
  into a TanStack Query `currentAdmin` cache entry after login or refresh, then
  removed on logout/session failure.
- `getCurrentAdmin` is not called by this feature because `AuthSession` already
  supplies the same administrator after every operation that establishes a
  session. Its generated type and MSW handler remain available for future
  profile revalidation.
- Development MSW credentials are exactly `admin` / `admin`. They are mock data,
  are not displayed as production guidance, and do not add environment
  configuration.
- Unexpected authentication failures are represented by an OpenAPI `500`
  response using the existing `Problem` schema. The deterministic mock body is
  `{ "title": "Unexpected server error", "status": 500, "code":
  "INTERNAL_SERVER_ERROR" }`; frontend copy does not expose its detail.

## Open Decisions

None.

## Proposed Changes

### Authentication domain

- **Change:** Add an `auth` domain with a public barrel, generated-type-backed
  API service, a memory-only Zustand token/lifecycle store, a TanStack Query
  administrator cache, login/session/logout hooks, interceptor/session
  coordination, form validation, and presentation components.
- **Reason:** Encapsulate authentication behavior and keep API calls, React
  orchestration, validation, and rendering separated under ADRs 0001-0003.
- **Relevant files:** `frontend/src/domains/auth/{components,hooks,services,store,utils}/**`,
  `frontend/src/domains/auth/index.ts`.
- **Applicable constraints:** Domain internals import only shared code; app code
  imports the domain through its public barrel; components contain no Axios
  calls or non-trivial session effects; transport models are not redefined;
  administrator server state is not duplicated in Zustand.

- **Change:** Implement a focused login form with username/password validation,
  disabled/loading submission, generic invalid-credential feedback, unexpected
  error feedback, and unconditional password clearing after an attempt.
- **Reason:** Meet the login and UI requirements without leaking which
  credential failed.
- **Relevant files:** authentication components, hooks, form schema, component
  tests, and focused stories for the required UI states.
- **Applicable constraints:** Accessible labels, error announcement, focus
  visibility, Portuguese copy, and no password persistence.

### Session and HTTP integration

- **Change:** Make API requests credentialed, attach the in-memory bearer token
  to authenticated requests, and install a single refresh-and-retry response
  policy that excludes login, refresh, and logout, marks a request after one
  retry, shares an in-flight refresh, and ejects interceptors when its owner
  unmounts. `getCurrentAdmin` remains eligible for normal protected-request
  refresh behavior if a future feature calls it.
- **Reason:** Support the refresh cookie and expired access tokens without token
  persistence, retry loops, duplicate refresh rotation, or leaked interceptors.
- **Relevant files:** `frontend/src/shared/services/http.ts`, authentication
  services/store/hooks, and focused service tests.
- **Applicable constraints:** Shared code must not import the auth domain. The
  auth domain may configure the shared client, and app composition owns setup.

- **Change:** Add a session provider/gate that performs one idempotent refresh
  attempt on initial load, stores the returned session on success, and clears
  state on `401` or other restoration failure.
- **Reason:** Restore refresh-cookie sessions before routing protected content
  and remain safe under React Strict Mode.
- **Relevant files:** `frontend/src/app/providers/AppProviders.tsx`, a focused
  app provider module, authentication session hook/service, and tests.
- **Applicable constraints:** No cookie or token browser storage; restoration
  and interceptor refresh use the same single-flight operation.

### Routing and authenticated shell

- **Change:** Replace the bootstrap route with `/login`, a guarded `/admin`
  layout and index landing state, authentication-aware root/catch-all redirects,
  and logout control displaying the current administrator.
- **Reason:** Make admin routes inaccessible until restoration/authentication
  succeeds and provide the shell required by downstream frontend specs.
- **Relevant files:** `frontend/src/app/routes/AppRoutes.tsx`, route tests,
  authentication shell/login components, and replacement authentication
  stories; delete `frontend/src/app/App.stories.tsx`.
- **Applicable constraints:** App routes compose domain exports; unauthenticated
  users never render protected children; loading is explicit; redirects use
  replacement navigation.

### Network mocks and tests

- **Change:** Add stateful authentication handlers for all four referenced
  operations and reusable scenario overrides for valid `admin` / `admin` login,
  invalid credentials, the contracted `500`, successful refresh,
  invalid/expired refresh, and successful logout. Configure Storybook's MSW
  loader and replace the obsolete bootstrap story with focused login/session
  stories using those handlers.
- **Reason:** Develop and verify the same HTTP operations without mock branches
  in application code.
- **Relevant files:** `frontend/package.json`, `frontend/package-lock.json`,
  `frontend/src/shared/api/mocks/handlers.ts`, authentication mock support,
  `handlers.test.ts`, component/route/service tests,
  `frontend/.storybook/preview.tsx`, and authentication stories.
- **Applicable constraints:** Handlers use generated operation transport types,
  model cookie/session state at the network boundary, reset mutable mock state
  between tests, and preserve the health handler.

### Styling

- **Change:** Extend global styles only for application-wide light-theme and
  form/focus defaults; keep page-specific styling with the relevant
  authentication presentation.
- **Reason:** Deliver the requested focused visual treatment without creating a
  speculative design system.
- **Relevant files:** `frontend/src/styles/index.css` and authentication
  components.
- **Applicable constraints:** Responsive from the existing 320px minimum,
  readable contrast, visible keyboard focus, reduced-motion-safe transitions,
  and no unrelated visual redesign.

## Contract Changes

- **HTTP API:** Add reusable component response `InternalServerError` with
  status semantics `500`, media type `application/problem+json`, and schema
  `Problem`; reference it as response `500` from `loginAdmin`,
  `refreshAdminSession`, `logoutAdmin`, and `getCurrentAdmin`. The representative
  authentication error code is `INTERNAL_SERVER_ERROR`. Regenerate
  `frontend/src/shared/api/generated/schema.ts`. No successful response schema
  or authentication scheme changes.
- **Client integration:** The existing Axios instance will send cookie
  credentials and add `Authorization: Bearer <memory token>` when authenticated.
- **Persisted data:** None. Access token and administrator state are explicitly
  memory-only; the refresh token remains an API-managed `HttpOnly` cookie.
- **Configuration:** Storybook gains MSW initialization and its loader; no
  production or mock-credential environment variables are added.
- **Events and external integrations:** None.

## Implementation Steps

1. Update `docs/api/openapi.yaml` first with reusable
   `InternalServerError`/`Problem` responses for all four authentication
   operations, regenerate transport types, and verify freshness. Expected
   outcome: the required unexpected-server-error scenario is contract-defined
   before mocks or frontend behavior depend on it. Affected files: OpenAPI
   contract and generated schema. Tests/documentation: targeted operation and
   response inspection plus `npm run check:api`.
2. Add the auth service types from generated operations, credentialed HTTP
   configuration, memory-only token/lifecycle store, TanStack Query
   `currentAdmin` cache contract, and single-flight refresh coordinator.
   Install bearer/request and one-refresh/response interceptors through auth
   composition without reversing `app -> domains -> shared`. Expected outcome:
   requests authenticate in memory, concurrent expiry produces one refresh,
   and failed refresh clears the token, lifecycle, and administrator cache.
   Login/refresh seed `currentAdmin` from `AuthSession`; no application request
   calls `getCurrentAdmin`. Tests: service/interceptor/cache tests for token
   attachment, login/refresh/logout exclusion, protected-operation retry,
   concurrency, cache seed/removal, and cleanup.
3. Implement idempotent initial session restoration and compose it in the app
   providers. Expected outcome: refresh success authenticates before protected
   rendering; missing/expired refresh resolves to unauthenticated; Strict Mode
   does not rotate twice. Dependencies: Step 2. Tests: provider/session tests for
   success, failure, loading, and duplicate-mount safety.
4. Implement the Zod/React Hook Form login behavior and focused presentation.
   Expected outcome: required fields block submission, `401` shows one generic
   credentials error, other failures show an unexpected error, submission is
   single-flight, success stores the session and navigates to `/admin`, and the
   password is cleared after every completed attempt. Dependencies: Steps 1-2.
   Tests: validation, success, invalid credentials, unexpected error, duplicate
   click, and password clearing.
5. Replace the bootstrap routing with the login route, protected admin layout,
   minimal admin landing state, root/catch-all redirects, and logout behavior.
   Expected outcome: protected routes never render without authentication;
   restored/logged-in sessions enter the shell; logout calls the API, clears
   locally even on API failure, and replaces navigation with `/login`.
   Dependencies: Steps 2-4. Tests: direct protected navigation, restoration
   loading/failure, authenticated login redirect, logout success/failure, and
   prevention of logged-in access to `/login`.
6. Expand MSW with isolated, resettable auth-session state, handlers for all
   four operations, fixed development credentials `admin` / `admin`, and every
   specified scenario. Add the Storybook MSW integration/loader and replace the
   bootstrap story with focused login/session/shell stories. Expected outcome:
   development, tests, and Storybook use the production HTTP boundary with no
   application mock branches. Dependencies: Step 1. Tests: handler-level
   status/body/session expectations and state reset; verify the unused
   `getCurrentAdmin` handler directly and preserve health tests.
7. Apply the restrained light styling and run the complete focused verification
   matrix. Expected outcome: the UI has explicit accessible loading/error
   states at mobile and desktop widths and all contract, unit, integration,
   quality, and production-build checks pass. Documentation: update the spec or
   API conventions only for explicitly approved contract/behavior decisions.

## Verification

All commands run from `frontend/` unless otherwise stated.

| Acceptance criterion | Verification |
| --- | --- |
| Unauthenticated users cannot access admin routes | Testing Library route test opens `/admin` with failed/no refresh, asserts the restoration state first, then `/login`, and asserts protected shell content never rendered |
| Valid credentials open the admin application | Login integration test submits `admin` / `admin`, asserts one `loginAdmin` request, `currentAdmin` cache seeding, password clearing, navigation to `/admin`, and authenticated shell content |
| Invalid credentials display a generic error | Login test returns `401`, asserts the same generic Portuguese message without username/password diagnosis, asserts password is empty, and checks no refresh request occurred |
| A valid refresh session restores access after reload | Provider/route test starts at `/admin` with no access token and a valid refresh mock, asserts one effective refresh operation and authenticated shell rendering |
| A failed refresh returns the user to login | Provider/interceptor tests cover initial invalid refresh and an authenticated request whose single refresh fails; assert state clearing, replacement navigation, and no retry loop |
| Logout ends the local session | Shell test asserts `logoutAdmin` is called with credentials, token/admin state is cleared, and `/login` is shown; a second test asserts local logout still completes when the API fails |
| Tests cover login, route protection, refresh failure, and logout | `npm test -- --run`; inspect named focused suites for each required behavior |
| Required fields are validated and duplicate submission is prevented | Form tests submit blanks and rapid repeated clicks; assert field errors, zero requests for invalid input, and one request while pending |
| Loading, invalid-credentials, and unexpected-error states are explicit | Component/integration tests assert accessible status/alert text for session restoration, pending login, `401`, and contracted `500 INTERNAL_SERVER_ERROR` responses |
| No password remains after failed or completed attempts | Login tests inspect the password input after `401`, unexpected error, and success |
| Access token remains only in memory and refresh uses the cookie | Focused service tests assert bearer injection and `withCredentials`; targeted review/search confirms no auth use of `localStorage`, `sessionStorage`, direct cookie access, or persisted Zustand middleware; tests assert administrator data resides in TanStack Query rather than Zustand |
| An expired access token receives only one refresh attempt | Interceptor test returns `401`, verifies one shared refresh and one original-request retry; repeated `401` clears state without another refresh; concurrent-request test verifies single-flight behavior |
| OpenAPI types and MSW operations remain aligned | `npm run check:api`; targeted OpenAPI assertions verify `500 -> InternalServerError -> Problem` for all four auth operations; handler tests exercise login, refresh, logout, `getCurrentAdmin`, contracted `500`, and existing health behavior |
| Session establishment avoids a redundant administrator request | Login and reload tests assert `loginAdmin`/`refreshAdminSession` seed `currentAdmin` directly and that no `getCurrentAdmin` request occurs; its handler is verified independently |
| Mock scenarios work in Storybook at the HTTP boundary | `npm run build-storybook`; review focused stories for loading, invalid credentials, unexpected error, restored session, and authenticated shell/logout with MSW enabled |
| UI and repository quality remain production-ready | `npm run build`; `npm run lint`; `npm run format:check`; `npm run build-storybook`; manual keyboard and responsive review at narrow and desktop widths |

## Risks

- **Refresh races or loops:** Concurrent `401` responses or retrying auth
  endpoints can consume a rotating cookie repeatedly. Mitigation: one shared
  refresh promise, per-request retry marker, explicit endpoint exclusions, and
  concurrency/second-`401` tests.
- **React Strict Mode duplicate restoration:** Development effect replay can
  make two refresh calls. Mitigation: reuse the single-flight restoration
  operation and test provider mounting under Strict Mode.
- **Auth interceptor lifecycle leaks:** Reinstalling interceptors can duplicate
  headers, refreshes, and redirects across tests/hot reload. Mitigation: return
  and exercise an eject/cleanup function owned by app composition.
- **Cookie integration differs by deployment origin:** `withCredentials` is
  necessary but backend CORS and `SameSite`/`Secure` attributes determine
  cross-origin success. Mitigation: keep frontend behavior explicit and record
  backend cookie/CORS verification as an integration prerequisite rather than
  silently broadening this frontend scope.
- **Contract/mock divergence for server errors:** The new reusable `500`
  response can diverge from generated types, mocks, or the eventual backend.
  Mitigation: change OpenAPI first, regenerate, type every handler, assert the
  exact response reference on all four operations, and use the existing
  `Problem` schema without defining a second error model.
- **Storybook integration compatibility:** Adding an MSW Storybook development
  adapter can conflict with the installed Storybook/MSW majors. Mitigation:
  choose a compatible version in the lockfile and require both focused story
  execution and a production Storybook build.
- **Malformed accepted ADR file:** ADR 0002 can render as a code block even
  though its rule is legible. Mitigation: follow its explicit dependency
  direction; repair the ADR only in separately approved documentation work.

## Expected Files

Exact auth-domain filenames may be consolidated during implementation when a
smaller structure preserves the responsibilities below; no empty directories
or pass-through abstractions should be created.

| Path | Action | Reason |
| --- | --- | --- |
| `docs/plans/frontend/0001-admin-authentication.md` | Modify | Record approval and implementation results through the workflow |
| `docs/api/openapi.yaml` | Modify | Add reusable `InternalServerError` and reference it from all four authentication operations |
| `frontend/package.json` | Modify | Add the Storybook/MSW development integration |
| `frontend/package-lock.json` | Modify | Lock the added development integration reproducibly |
| `frontend/src/shared/api/generated/schema.ts` | Regenerate | Keep transport types synchronized with the added `500` responses |
| `frontend/src/shared/services/http.ts` | Modify | Enable credentialed cookie requests while remaining domain-independent |
| `frontend/src/shared/api/mocks/handlers.ts` | Modify | Add authentication operations and scenarios while preserving health |
| `frontend/src/shared/api/mocks/handlers.test.ts` | Modify | Verify authentication handlers and resettable session state |
| `frontend/src/domains/auth/index.ts` | Create | Publish the auth domain's supported app-facing API |
| `frontend/src/domains/auth/components/**` | Create | Login, session-state, and authenticated-shell presentation |
| `frontend/src/domains/auth/hooks/**` | Create | React form, session restoration, login, and logout orchestration |
| `frontend/src/domains/auth/services/**` | Create | Generated-type-backed API calls and interceptor/refresh coordination |
| `frontend/src/domains/auth/store/**` | Create | Memory-only token/lifecycle state and synchronous interceptor access; no administrator server state |
| `frontend/src/domains/auth/utils/**` | Create | Pure form validation and error classification |
| `frontend/src/domains/auth/**/*.test.ts(x)` | Create | Focused service, hook, and component verification |
| `frontend/src/domains/auth/**/*.stories.tsx` | Create | Review explicit UI and mock states at the HTTP boundary |
| `frontend/src/app/providers/AppProviders.tsx` | Modify | Compose session restoration/interceptor ownership |
| `frontend/src/app/providers/AuthSessionProvider.tsx` | Create | Own session restoration and interceptor lifecycle in app composition |
| `frontend/src/app/routes/AppRoutes.tsx` | Modify | Define login, protected admin, and auth-aware fallback routes |
| `frontend/src/app/App.test.tsx` | Modify | Replace bootstrap assertions with route/session integration coverage |
| `frontend/src/app/App.stories.tsx` | Delete | Remove the obsolete bootstrap-route story replaced by auth stories |
| `frontend/src/styles/index.css` | Modify | Add only global light-theme, form, and accessibility defaults |
| `frontend/.storybook/preview.tsx` | Modify | Initialize MSW and install its Storybook loader |
| `frontend/.storybook/main.ts` | Modify | Register the Storybook MSW addon required by the installed v3 integration |

## Completion Report

### Changes

- Added the approved `InternalServerError` response to all four authentication
  operations and regenerated OpenAPI transport types.
- Added the `auth` domain with memory-only Zustand token/lifecycle state,
  TanStack Query administrator state, generated-type-backed services, form
  validation, session restoration, single-flight refresh/retry handling, and
  logout cleanup.
- Replaced bootstrap routing with `/login`, protected `/admin`, and an
  authenticated shell with Brazilian Portuguese loading and error states.
- Added stateful network-boundary MSW handlers and tests for all authentication
  operations and required scenarios.
- Added Storybook MSW integration and focused authentication stories.

### Verification

- `frontend`: `npm ci` — passed.
- `frontend`: `npm run generate:api` — passed.
- `frontend`: `npm run check:api` — passed.
- `frontend`: `npm test -- --run` — passed (17 tests).
- `frontend`: `npm run build` — passed.
- `frontend`: `npm run lint` — passed.
- `frontend`: `npm run format:check` — passed.
- `frontend`: `npm run build-storybook` — passed with elevated filesystem access
  required for Storybook's manager child process.
- Browser smoke/responsive interaction could not connect to the local Vite
  listener from the in-app browser, even after binding Vite to all local
  interfaces. Login, route-protection, refresh-failure, logout, loading, and
  error behavior is covered by the automated component/integration tests and
  successful Storybook build; responsive interaction remains unverified.

### Plan Deviations

- The installed `msw-storybook-addon` v3 exposes the CSF3 loader through
  `msw-storybook-addon/csf3` and requires addon registration in
  `.storybook/main.ts`; the approved Storybook/MSW scope is unchanged.

### Unresolved Issues

- Manual browser smoke and responsive interaction remain unverified because of
  the local-browser network isolation described above. No application or
  contract verification failures remain.

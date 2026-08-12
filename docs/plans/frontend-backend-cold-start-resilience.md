# Frontend Backend Cold-Start Resilience

Status: Implemented

Completion date: 2026-08-12

## References

- User discussion and implementation request from 2026-08-12.
- [`docs/specs/frontend/0001-admin-authentication.md`](../specs/frontend/0001-admin-authentication.md)
- [`docs/specs/frontend/0008-public-child-history.md`](../specs/frontend/0008-public-child-history.md)
- [`docs/api/openapi.yaml`](../api/openapi.yaml), especially `GET /health` and `HealthResponse`.
- [`docs/adr/0001-frontend-domain-oriented-structure.md`](../adr/0001-frontend-domain-oriented-structure.md)
- [`docs/adr/0002-frontend-module-boundaries.md`](../adr/0002-frontend-module-boundaries.md)
- [`docs/adr/0003-separate-frontend-presentation-and-behavior.md`](../adr/0003-separate-frontend-presentation-and-behavior.md)
- [`docs/adr/0005-openapi-contract-first.md`](../adr/0005-openapi-contract-first.md)

## Goal

Make the frontend tolerate a sleeping free-tier backend without appearing frozen or incorrectly treating temporary backend unavailability as an invalid user session.

The experience must cover both entry paths:

- an unauthenticated visitor opening a public history or receipt link; and
- an administrator opening or returning to the authenticated application.

It must also provide lightweight feedback when a later API request wakes the backend again after the initial page load.

## Success Criteria

1. On a fresh application load, no public-history or authentication request is sent until the existing `GET /health` endpoint confirms that the backend is ready.
2. While readiness is being checked, every route displays an accessible full-screen loading experience instead of route-specific content or a blank page.
3. The initial screen immediately shows a short, non-technical loading message and a simple animation that makes continued activity clear.
4. The readiness process keeps retrying transient or malformed responses within a total 90-second attempt budget, then presents a recoverable error with a manual retry action.
5. A successful manual retry proceeds to the originally requested URL without navigation loss.
6. API requests made after initial readiness show a non-blocking global indicator only when they remain pending for more than 4 seconds; local skeletons and mutation feedback remain unchanged.
7. Concurrent slow requests keep the indicator visible until all tracked requests finish, including failed requests.
8. A `401` during session restoration still clears the invalid session and opens the login flow. Network errors and `5xx` responses do not clear session state and instead offer a restoration retry.
9. Existing public-link privacy, receipt access, authentication, and API-contract behavior remain unchanged.

## Non-Goals

- Preventing the Render service from sleeping or adding an external keep-alive job.
- Moving the backend, database, scheduler, or frontend to another provider.
- Adding offline data access, service-worker caching, optimistic public-history data, or stale receipt storage.
- Replacing feature-level skeletons, button loading states, errors, or retry behavior.
- Adding a generic global error handler for every API failure.
- Changing the health endpoint, backend bootstrap sequence, or OpenAPI contract.
- Explaining cold starts, servers, infrastructure providers, startup timing, or other technical concepts to the end user.
- Displaying precise startup progress, estimated seconds remaining, or a countdown.

## Current State

- `AuthSessionProvider` blocks only administrative routes while the refresh-token restoration request is pending.
- `useAuthSession` currently clears authentication state for every restoration error, so a transport failure or `5xx` is indistinguishable from an invalid refresh token.
- Public routes are mounted outside `AuthSessionProvider`; they immediately request their own resources and show a small route-local loading message.
- The shared Axios client has no cross-cutting request-activity reporting.
- `GET /health` is public, is represented in the generated frontend schema, and is already mocked by MSW.
- The backend establishes its TypeORM connection before Nest starts listening, so a successful health response is a sufficient readiness signal for the current architecture.

## Assumptions And Defaults

- The Cloudflare frontend continues proxying `/api/*` to the Render backend, so the browser calls `/api/health` through the same origin and path family used by the application API.
- One extra health request on page load is acceptable because it intentionally wakes and verifies the backend before route data is requested.
- A readiness attempt lasts at most 90 seconds. The first request is immediate; subsequent transient failures are retried every 2 seconds within that same budget.
- The later global slow-request indicator uses a 4-second threshold. The initial readiness animation appears immediately and does not change to technical explanatory copy over time.
- Health responses are accepted only when the runtime payload is exactly compatible with `{ "status": "ok" }`; an HTML loading page or malformed `200` response is treated as transient.
- The existing requested URL remains in React Router/browser state while the readiness screen is displayed; no redirect is introduced.
- Thresholds are constants in the relevant frontend module, not new environment variables, until operational evidence shows a need for configuration.

## Proposed Changes

### 1. Gate application routes on backend readiness

Add a `BackendAvailabilityProvider` at the application-composition level, above route rendering and therefore above both public pages and `AuthSessionProvider`.

The provider owns three UI states:

- `checking`: readiness attempts are in progress;
- `available`: normal route rendering is allowed; and
- `unavailable`: the 90-second attempt budget was exhausted and a manual retry is offered.

Readiness behavior:

1. Start a health attempt immediately when the application mounts.
2. Call `GET /health` through a small shared service based on the existing Axios client and generated `HealthResponse` type.
3. Validate the response body at runtime.
4. On a transport error, timeout, non-success response, or malformed body, wait 2 seconds and retry while the 90-second total budget remains.
5. Abort active requests and timers when the provider unmounts or when a new manual attempt replaces the previous one.
6. Render the application children only after a valid health response.
7. On manual retry, reset the attempt budget but preserve the current browser URL.

The `/health` request uses its own timeout/budget handling. The shared Axios client will not receive a blanket 90-second timeout because ordinary feature requests already own their local failure behavior.

### 2. Add a simple, accessible readiness presentation

Create shared presentational components for checking and unavailable states. They must match the existing visual language without importing domain-specific modules.

The checking screen must:

- fill the application viewport;
- immediately display a short, familiar message such as `Carregando…`;
- include a simple, continuous visual animation so the page does not appear frozen;
- keep all copy understandable to a non-technical user;
- use `role="status"` and polite live-region semantics;
- respect reduced-motion preferences; and
- avoid fake percentages, countdowns, provider names, infrastructure terminology, or time estimates.

The unavailable screen must:

- state in plain language that the content could not be loaded at that moment;
- offer a primary `Tentar novamente` action;
- keep the user on the same URL; and
- avoid exposing provider names, raw Axios errors, URLs, tokens, or stack traces.

### 3. Report later slow requests without blocking the page

Add a small request-activity service around the shared Axios instance. Each eligible request receives an internal identifier and a 4-second timer.

- Requests completed before the threshold never affect global UI.
- A request still pending after the threshold enters the slow-request set.
- Response and error interceptors always clear its timer and identifier.
- The indicator remains visible while the slow-request set is non-empty.
- Health readiness probes are excluded because the full-screen readiness UI already represents them.
- Interceptors are registered and ejected with the application lifecycle so React Strict Mode and tests do not accumulate duplicate handlers.

Render a compact, non-modal global indicator with similarly simple copy, such as `Carregando…`. It must not prevent navigation or interaction, mention infrastructure, or replace local query skeletons, download states, form submission states, or feature errors.

### 4. Separate invalid authentication from temporary unavailability

Refine session restoration so its outcomes are explicit:

- successful refresh: authenticate as today;
- `401`: clear the persisted session and finish restoration as unauthenticated;
- network, timeout, malformed response, or `5xx`: preserve the current session data, keep protected content blocked, and show a recoverable restoration error;
- manual restoration retry: call refresh again without reloading or changing the requested route.

The shared readiness gate should normally absorb the first cold start before the refresh request. This authentication distinction remains necessary for failures that happen immediately afterward or while an already-open tab is restored.

The existing refresh-token interceptor behavior for ordinary protected requests remains unchanged. The new request-activity interceptor must coexist with it without initiating refreshes, rewriting responses, or clearing authentication.

### 5. Synchronize mocks and documentation

- Keep the default MSW health response immediate so unrelated tests remain fast.
- Add test controls for delayed, malformed, failed, and subsequently successful health responses.
- Update the authentication specification with the distinction between invalid sessions and recoverable restoration unavailability.
- Update the public-history specification to state that public routes participate in application readiness before fetching private-by-token resources.
- Do not change the OpenAPI document because the implementation reuses its existing health operation.

## Contract Changes

None.

The implementation consumes the existing public `GET /health` operation and generated `HealthResponse`. No endpoint, payload, status code, authentication rule, or generated API artifact changes.

## Implementation Steps

1. Add runtime health-response validation and the bounded readiness-attempt service.
2. Add checking and unavailable shared presentational components with a simple loading animation, non-technical copy, and accessible semantics.
3. Add `BackendAvailabilityProvider` to `AppProviders` so it gates all routes, including public links.
4. Add shared slow-request tracking to the Axios lifecycle and render its non-blocking indicator at the application level.
5. Refine session restoration to distinguish `401` from transient failures and add a retry path to `AuthSessionProvider`.
6. Extend MSW health controls and add focused provider, request-activity, routing, and authentication tests.
7. Update frontend specifications `0001` and `0008` to match the implemented behavior.
8. Run the focused and full frontend verification commands, then review the production build output.

## Verification

| Area | Check |
| --- | --- |
| Public initial load | Open `/p/:publicToken` with health delayed. Confirm the full-screen readiness UI appears and the history request is not sent until health succeeds. |
| Public receipt deep link | Open `/p/:publicToken/receipts/:receiptId` with health delayed. Confirm the URL is preserved and receipt loading starts after readiness. |
| Administrative initial load | Open a protected route with persisted session data. Confirm refresh is not called before health succeeds. |
| Loading presentation | Confirm the initial message and animation appear immediately, remain non-technical throughout the wait, and respect reduced-motion preferences. |
| Readiness recovery | Simulate transient failures followed by a valid response within 90 seconds. Confirm the requested route mounts automatically. |
| Readiness exhaustion | Advance the full attempt budget. Confirm the recoverable unavailable screen appears and manual retry starts a fresh attempt. |
| Payload validation | Return HTML or an invalid JSON shape with status `200`. Confirm application routes remain gated and the response is retried. |
| Slow-request threshold | Resolve a normal API request before 4 seconds and confirm no global indicator appears; keep it pending beyond 4 seconds and confirm the indicator appears. |
| Concurrent requests | Delay two eligible requests, resolve them separately, and confirm the indicator disappears only after both finish. |
| Error cleanup | Reject a tracked request and confirm the global indicator is cleared while the feature-level error remains responsible for feedback. |
| Session invalidation | Return `401` from refresh and confirm the stored session is cleared and login is rendered. |
| Session availability failure | Return a network error or `503` from refresh and confirm the session is preserved, protected content remains blocked, and retry is offered. |
| Accessibility | Query status/live-region semantics, keyboard-activate retry actions, and verify reduced-motion styling. |
| Regression | Run `npm test -- --run`, `npm run lint`, `npm run format:check`, `npm run check:api`, and `npm run build` from `frontend/`. |

## Risks And Mitigations

- **A successful HTTP response may contain a proxy/provider loading page.** Validate the health payload at runtime instead of relying only on status `200` or TypeScript types.
- **Repeated probes may create unnecessary load.** Use one immediate request and a fixed 2-second interval only during the bounded readiness window; this application's traffic is intentionally very low.
- **Global interceptors may be registered more than once in Strict Mode.** Return and call interceptor eject functions and cover remounts in tests.
- **Concurrent request completion may hide the indicator too early.** Track request identifiers in a set instead of using a single boolean.
- **Authentication may still be cleared on infrastructure failures.** Restrict session clearing during restoration to a confirmed `401` and test both transport and `5xx` paths.
- **A global loading screen can mask an invalid public token temporarily.** This is intentional: the application must first reach the backend before it can distinguish an invalid token from an unavailable server.
- **The 90-second budget may be shorter than an exceptional platform outage.** Present a manual retry rather than keeping the user in an indefinite loading state.

## Expected Files

Likely new files:

- `frontend/src/shared/services/backend-availability.ts`
- `frontend/src/shared/services/request-activity.ts`
- `frontend/src/shared/components/BackendLoadingScreen.tsx`
- `frontend/src/shared/components/BackendUnavailableScreen.tsx`
- `frontend/src/shared/components/SlowRequestIndicator.tsx`
- `frontend/src/app/providers/BackendAvailabilityProvider.tsx`
- focused test files alongside the provider, services, and components

Likely modified files:

- `frontend/src/app/providers/AppProviders.tsx`
- `frontend/src/shared/services/http.ts`
- `frontend/src/app/providers/AuthSessionProvider.tsx`
- `frontend/src/domains/auth/hooks/use-auth-session.ts`
- `frontend/src/shared/api/mocks/handlers.ts`
- `frontend/src/app/App.test.tsx`
- `frontend/src/domains/auth/**/*.test.tsx`
- `docs/specs/frontend/0001-admin-authentication.md`
- `docs/specs/frontend/0008-public-child-history.md`

No backend or OpenAPI file is expected to change.

## Approval And Completion

Approved by the user on 2026-08-12.
Implemented on 2026-08-12 without backend or OpenAPI changes.

# Render Free Health Wake Recovery

Status: Implemented

Approval date: 2026-11-27

Completion date: 2026-11-27

## References

- Deployment architecture in [`ADR 0008`](../adr/0008-cloudflare-render-neon-deployment.md).
- Implemented readiness behavior in [`Frontend Backend Cold-Start Resilience`](./frontend-backend-cold-start-resilience.md).
- Production configuration in [`Deployment Runbook`](../deployment.md).

## Goal

Restore automatic startup on Render Free when the Pages proxy receives a hibernation rate limit on `GET /api/health`. The application becomes available when `GET /api/health` through Pages returns the valid health response.

## Non-Goals

- Paid hosting, periodic traffic, or a new service.
- Changes to authentication, session cookies, domain routes, or the cron schedule.
- Changes to the NestJS health response or OpenAPI contract.

## Current State

On 2026-11-27, three requests to `/api/health` through Pages received `429` with `x-render-routing: hibernate-rate-limited` after the idle window, including a request 104 seconds after the first. A subsequent direct request to the Render health endpoint returned `200`, followed by a `200` through Pages. The HTML supplied for an earlier failure identified a managed challenge on the Render hostname. A separate unauthenticated direct `GET` with the production Pages `Origin` returned `200` with `Access-Control-Allow-Origin: https://aee-gama.pages.dev` while the instance was awake.

## Assumptions

- The deployed Pages Function can use its existing `BACKEND_ORIGIN` to construct the public health URL.
- The direct health request may also be limited or challenged. The production cold-start check is required to establish whether the browser can wake the instance in the affected conditions.

## Open Decisions

None. The approved exception allows an anonymous, one-time request to the public `GET /api/health` at the configured origin during an affected readiness attempt.

## Proposed Changes

- In the Pages Function, identify upstream `429` responses to `GET /api/health` that carry `x-render-routing: hibernate-rate-limited` or `cf-mitigated: challenge`. For those responses with an HTTPS upstream, add `X-Health-Wake-Url` containing the health URL derived from the existing validated backend origin. Remove any upstream-supplied value of this header before returning the response. Preserve the status and no-store behavior.
- In the frontend readiness loop, use the header at most once per readiness attempt. Accept only an HTTPS URL with the exact `/api/health` path and without credentials, search, or fragment. Use an anonymous `GET` without cookies, authorization, or referrer. Reject redirects and bound this request to 65 seconds within the existing 90-second attempt, reserving time to recheck Pages. Continue with the ordinary same-origin readiness loop after completion, failure, or the direct request's timeout. Respect cancellation of the readiness attempt.
- Update ADR 0008 and the deployment runbook once the decision is approved. Describe the exception and the production verification procedure. The existing backend origin setting supplies both URLs.

## Contract Changes

The Pages health proxy may add `X-Health-Wake-Url` for a qualifying upstream `429`. The NestJS API and persisted data have no changes.

## Implementation Steps

1. Document the approved exception in ADR 0008 and the deployment runbook.
2. Add the narrowly scoped response metadata to the Pages Function and cover its scope and origin derivation in the existing proxy tests.
3. Implement the one-time direct request in the existing readiness service. Cover success, failure, cancellation and timeout in the existing readiness tests.
4. Run the focused checks, deploy through the established release process, and verify the browser path from an idle production service.

## Verification

| Acceptance criterion | Verification |
| --- | --- |
| Only the Pages proxy can advertise a wake URL and only for the affected health response | Proxy tests for hibernation and challenge `429`, ordinary `429`, other API paths, and an upstream-supplied header |
| One direct wake attempt, without credentials or referrer, followed by another Pages health check | Readiness tests with a qualifying error followed by a valid same-origin response and with consecutive qualifying errors |
| The 90-second budget, cancellation, and retry screen still apply | Readiness tests with a failed or stalled direct request, an invalid URL, and a canceled attempt, plus provider tests |
| Production loads an original route after Render Free is idle | After at least 15 minutes of inactivity, open the site in a browser. If the initial Pages response is the relevant `429`, observe the direct health request and subsequent valid response via Pages. Record the route, timing, and outcome. A warm `200` alone leaves this check pending. |
| Frontend and Pages Function compile | Run focused Vitest tests, `npm run check:functions`, and the production frontend build |

## Risks

- A client can also receive a challenge from the Render origin. The direct request remains bounded, and the existing Pages readiness and recoverable error states still apply.
- Production verification needs a cold instance and a reproduced rate limit. Another request can wake the instance before the test starts.

## Expected Files

| Path | Action | Reason |
| --- | --- | --- |
| `docs/adr/0008-cloudflare-render-neon-deployment.md` | Modify | Record the approved exception |
| `docs/deployment.md` | Modify | Describe production recovery and verification |
| `frontend/functions/api/[[path]].ts` | Modify | Produce scoped wake metadata |
| `frontend/functions/api/[[path]].test.ts` | Modify | Verify metadata and proxy scope |
| `frontend/src/shared/services/backend-availability.ts` | Modify | Attempt the anonymous wake request |
| `frontend/src/shared/services/backend-availability.test.ts` | Modify | Verify recovery, budget and cancellation |

## Implementation Verification

- The 39 focused frontend and Pages tests passed with Node 24.11.1.
- The Pages Function type check, OpenAPI check, focused lint and formatting, and production frontend build passed.
- The full frontend suite had one failure in the current-month service-plan test and 125 passes. The same failure was reproduced against the pre-change `2b0fa66` source. That test submits a fixed September 2026 date as the current month.
- Cloudflare Pages and Render deployed `6321d5f`. At 13:48 BRT, more than 15 minutes after the Render deploy completed, the production browser test began at `/`. It recorded two Pages health requests and one direct Render health request, then displayed the login screen without a reload or external wake request. A follow-up request to the Pages health endpoint returned `200` with `{ "status": "ok" }`.

## Plan Deviations

None.

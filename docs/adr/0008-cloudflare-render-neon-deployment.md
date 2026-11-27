# ADR 0008: Deploy Through Cloudflare, Render, and Neon

Status: Accepted
Date: 2026-08-12

Updated: 2026-11-27

## Context

The application has very low traffic and should operate at zero or near-zero
cost. Render Free can suspend the NestJS process, making its in-process cron
unreliable. The browser also needs a stable same-origin API path so refresh
cookies and public deep links work independently from the backend hostname.

## Decision

Use three independent deployables:

- `frontend/`: React static assets on Cloudflare Pages, with a Pages Function
  proxying only `/api/*` to Render;
- `backend/`: the single NestJS business application on Render, connected to
  Neon PostgreSQL;
- `scheduler/`: a Cloudflare Worker Cron Trigger that invokes an authenticated,
  idempotent backend operation.

NestJS remains the only owner of business rules and database access. The Worker
does not calculate reference months or materialize records itself. Scheduled
delivery is at-least-once, so the existing database uniqueness boundary remains
the final duplicate-prevention mechanism.

The browser proxy must not expose `/api/internal/*`. The Worker calls the Render
origin directly with a dedicated secret. Automated scheduling exists only in
Cloudflare; the NestJS in-process cron is removed while its manual command is
preserved.

The browser starts readiness checks through Pages. If the Render ingress returns
a hibernation or challenge `429` for `GET /api/health`, Pages may advertise the
public Render health URL. The browser may send one anonymous health request
directly to that URL per readiness attempt and then check readiness again
through Pages. The Pages response remains the readiness signal for opening
the application.

Each deployable owns its package manifest and lockfile. Do not add a root npm
workspace. Credentials and provider-specific secret values remain outside Git.

## Consequences

### Positive

- Static frontend and scheduled triggering can remain available while Render
  sleeps.
- Browser application requests and refresh cookies use one application origin.
- Scheduling can wake Render and retry without duplicating business logic.
- Render can move from Free to Starter without changing application contracts.
- Each deployable remains independently buildable and testable.

### Negative

- Production spans three providers and requires coordinated secret rotation.
- The Render origin remains publicly reachable and must protect internal ingress
  cryptographically.
- Pages proxy behavior, especially cookies and binary responses, requires
  transport-level tests.
- Render Free startup executes idempotent migration checks before serving.

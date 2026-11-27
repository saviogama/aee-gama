# Production Deployment Runbook

## Topology

Production uses three independently deployed repository packages and one
managed database:

```text
Browser -> Cloudflare Pages -> Pages Function /api/* -> Render -> Neon
Cloudflare Cron Worker -------------------------------> Render -> Neon
```

Pages serves the React application and proxies browser API traffic. The
scheduled Worker calls Render directly; `/api/internal` is deliberately blocked
by the browser proxy. Render remains the only owner of business logic and Neon
is the only production database.

## Configuration Matrix

| Service | Variable | Classification | Production value or purpose |
| --- | --- | --- | --- |
| Pages build | `VITE_API_URL` | Public build value | Exact value `/api` |
| Pages build | `VITE_ENABLE_MSW` | Public build value | `false` |
| Pages Function | `BACKEND_ORIGIN` | Runtime configuration | Render HTTPS origin, without `/api` or trailing path |
| Render | `DATABASE_URL` | Secret | Neon pooled PostgreSQL connection string |
| Render | `DB_SSL` | Runtime configuration | `true` |
| Render | `CORS_ORIGIN` | Runtime configuration | Canonical Pages HTTPS origin |
| Render | `JWT_ACCESS_SECRET` | Secret | At least 32 random characters |
| Render | `CRON_SECRET` | Secret | A distinct value of at least 32 random characters |
| Render | `AUTH_REFRESH_TTL_DAYS` | Runtime configuration | `30`, unless policy changes |
| Render | `AUTH_COOKIE_SECURE` | Runtime configuration | `true` |
| Render | `PUBLIC_APP_URL` | Runtime configuration | Canonical Pages HTTPS origin |
| Render | `RECEIPT_ISSUER_REGISTRATION` | Private configuration | Optional issuer registration text |
| Scheduler | `BACKEND_ORIGIN` | Runtime configuration | Same Render HTTPS origin |
| Scheduler | `CRON_SECRET` | Secret | Exactly the same scheduler secret configured on Render |

`VITE_*` variables are embedded in the frontend bundle and are not secrets.
Do not connect Cloudflare preview deployments to production unless their
origins are intentionally allowed by the backend.

## Local Release Verification

Use Node.js 24. Run these commands from each package before deployment:

```text
cd backend
npm ci
npm run check:api
npm run check:deployment
npm test
npm run build

cd ../frontend
npm ci
npm run check:api
npm run check:functions
npm test -- --run
VITE_API_URL=/api VITE_ENABLE_MSW=false npm run build

cd ../scheduler
npm ci
npm test -- --run
npm run typecheck
npm run lint
npm run format:check
npm run deploy:dry-run
```

On PowerShell, set the two `VITE_*` environment variables before the frontend
build instead of prefixing the command.

With a disposable PostgreSQL database and all backend variables exported, run
`npm run migration:run:prod` twice and then `npm run check:production-start`.
The second migration run must report no pending migrations; the startup check
probes the compiled health and canonical OpenAPI endpoints and terminates the
test process.

## Deployment Order

### 1. Neon

1. Create the production PostgreSQL project and database.
2. Copy the pooled connection string, not the direct connection string, into a
   password manager.
3. Keep TLS enabled and set Render's `DB_SSL=true`.
4. Restrict or rotate the database credential if it is ever exposed.

Automated backups and an external retention destination are a separate
operational follow-up; this repository does not configure them.

### 2. Render

Create a Blueprint from the repository-root [`render.yaml`](../render.yaml).
Keep the repository root as the service context: the backend reads the
canonical OpenAPI document from `docs/` at runtime.

Supply every environment entry marked `sync: false` in the Blueprint. Generate
the JWT and cron secrets independently. The start command runs compiled TypeORM
migrations before starting the application; a second start is an idempotent
no-op when no migration is pending. Wait until `/api/health` is healthy before
continuing.

Provision the initial administrator once from a trusted local clone. Export the
same production variables required by the backend, set the Neon pooled
`DATABASE_URL`, set `DB_SSL=true`, and then run:

```powershell
cd backend
$adminCredential = Get-Credential -UserName admin -Message "Initial administrator password"
$env:ADMIN_SEED_PASSWORD = $adminCredential.GetNetworkCredential().Password
npm run seed:admin
Remove-Item Env:ADMIN_SEED_PASSWORD
```

The seed is idempotent and does not change an existing administrator password.
Never store `ADMIN_SEED_PASSWORD` in Render or a committed file.

### 3. Cloudflare Pages

Connect the repository with these build settings:

| Setting | Value |
| --- | --- |
| Root directory | `frontend` |
| Build command | `npm ci && npm run check:api && npm run check:functions && npm run build` |
| Build output directory | `dist` |
| Node version | `24` |

Set `VITE_API_URL=/api`, `VITE_ENABLE_MSW=false`, and the runtime Function
variable `BACKEND_ORIGIN` to the Render origin. The committed `_routes.json`
limits Function invocations to `/api/*`; SPA routes continue to use Pages'
static fallback.

During initial readiness, Pages may attach `X-Health-Wake-Url` to a Render
hibernation or challenge `429` for `GET /api/health`. It derives the URL from
the existing `BACKEND_ORIGIN`. The browser can make one anonymous request to
that URL during the 90-second readiness attempt. The application opens once
`/api/health` through Pages returns `{ "status": "ok" }`.

### 4. Cloudflare Scheduler

From `scheduler/`, authenticate Wrangler for the intended Cloudflare account.
Configure the Render origin without an `/api` suffix and store the cron secret
without adding either value to `wrangler.jsonc`:

```text
npx wrangler secret put BACKEND_ORIGIN
npx wrangler secret put CRON_SECRET
npm run deploy:dry-run
npx wrangler deploy
```

The committed trigger is `15 6 * * *` (06:15 UTC daily). To exercise the
scheduled handler locally, provide local variables through an ignored Wrangler
development file, run `npx wrangler dev --test-scheduled`, and request the
generated `/__scheduled` endpoint. Do not put the cron secret in the URL or
shell history.

To validate the deployed trigger without waiting for the daily schedule,
temporarily change the cron to `* * * * *`, deploy, and run
`npx wrangler tail --format pretty`. Confirm a `service_plan_closing_completed` log,
then immediately restore `15 6 * * *` and deploy again. Never commit or leave
the per-minute trigger deployed. Logs must not contain secrets or response-body
data.

## Post-deployment Smoke Tests

Run these checks through the public Pages origin unless noted otherwise:

1. Open `/`, an admin deep link, and a known public `/p/{token}` deep link.
2. Confirm the ordinary loading animation survives the first sleeping-backend
   request and eventually renders the page.
3. Request `/api/health` and confirm `{ "status": "ok" }`.
4. Sign in, refresh the page, and confirm the secure refresh cookie keeps the
   session without being readable by JavaScript.
5. Open an authenticated administration page and a public history page.
6. Open a receipt page and download its PDF; verify filename, content type, and
   contents.
7. Confirm `/api/internal/jobs/close-service-plans` through Pages returns
   `404` without invoking the backend.
8. Exercise the Worker with the temporary per-minute trigger documented above,
   confirm a successful log, restore the daily trigger, then verify that a
   repeated invocation does not duplicate monthly charges or plan-end
   decisions.
9. Confirm Render serves `/api/openapi.yaml` and `/swagger` from the deployed
   repository layout.

To verify recovery from a hibernation `429`, let the Render Free instance idle
for at least 15 minutes before opening a site route with the browser's Network
panel recording. If the initial Pages health check returns `429` with
`X-Health-Wake-Url`, confirm that the browser makes one direct health request
without credentials, then receives a valid health response through Pages and
opens the original route. If the first health check succeeds, repeat after
another idle window to exercise the recovery path.

## Rotation, Rollback, and Upgrades

To rotate `CRON_SECRET`, schedule a short maintenance window. Update Render
first, wait for a healthy restart, immediately update the Worker secret, and
manually invoke the scheduled handler. Requests made between the two updates
will return `401` and will not change data.

Application rollback does not reverse a database migration. Schema changes
must follow expand/contract sequencing so both the previous and next application
versions can run during rollback. If a migration is destructive or incompatible,
prepare and test an explicit recovery migration before release.

Moving Render from Free to Starter removes service sleep and improves first
request latency. It does not require changes to the API, Neon database, Pages
proxy, scheduler, frontend configuration, or repository layout.

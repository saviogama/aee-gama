# AEE Gestão

Development bootstrap for the AEE management application. The repository is a
monorepo with independently managed `frontend/` and `backend/` npm applications.

## Prerequisites

- Node.js 24 or newer and npm.
- Docker Desktop with Docker Compose.

The frontend uses React, Vite, TypeScript, React Router, TanStack Query, Axios,
Zustand, Zod, Tailwind CSS, shadcn/ui, React Hook Form, Vitest, Testing Library,
ESLint, Prettier, and Storybook.

The backend uses TypeScript, NestJS 11, Express, TypeORM, PostgreSQL, Jest,
Supertest, ESLint, and Prettier. A third independent `scheduler/` package hosts
the Cloudflare scheduled Worker used in production.

## Environment setup

Copy the safe example files before starting the applications:

```powershell
Copy-Item .env.example .env
Copy-Item frontend/.env.example frontend/.env.local
```

The root `.env` is the single local server-side configuration source. Docker
Compose, backend runtime, migrations, and seeds all use it. The backend derives
its local database URL from `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`,
`POSTGRES_HOST`, and `POSTGRES_PORT`; an explicitly exported `DATABASE_URL`
still takes precedence for CI and deployments.

`frontend/.env.local` is intentionally separate because its `VITE_*` values are
public build-time configuration. Normal development consumes the real backend
with `VITE_ENABLE_MSW=false`; set it to `true` only for explicit frontend-only
development with network-level mocks. Production builds never activate the
browser mock runtime, even if an ignored local file still contains
`VITE_ENABLE_MSW=true`.

When switching an existing browser from mock mode to the real API, stop the
frontend, set `VITE_ENABLE_MSW=false`, unregister `mockServiceWorker.js` under
the browser's Application/Service Workers tools (or clear the site's data),
then restart and reload the page.

For backend startup and TypeORM commands, variables already exported in the
terminal take precedence over the root `.env`. The backend does not load a
second environment file from `backend/`.

Active environment files are ignored by Git. Do not commit real credentials.

`JWT_ACCESS_SECRET` must be at least 32 random characters.
`AUTH_REFRESH_TTL_DAYS` defaults to 30. Keep `AUTH_COOKIE_SECURE=false` only
for local HTTP development; deployments served over HTTPS must set it to
`true`.

`CRON_SECRET` must also contain at least 32 random characters and must be
different from the JWT secret and administrator password.

## Start PostgreSQL

```text
docker compose --env-file .env up -d
docker compose ps
```

Wait for the `postgres` service to report `healthy`. Stop it with:

```text
docker compose --env-file .env down
```

If port `5432` is unavailable on Windows, change `POSTGRES_PORT` once in the
root `.env`; both Compose and the backend will use the new host port.

## Start the backend

Run from `backend/`:

```text
npm ci
npm run migration:run
npm run seed:admin
npm run start:dev
```

Provision the initial `admin` account after migrations. In an interactive
terminal, `npm run seed:admin` securely asks for the password twice and does not
echo it. The password must contain at least 5 characters. The command is
idempotent and never changes an existing administrator password.

For non-interactive automation, supply the password only through the seed
process environment:

```powershell
$adminCredential = Get-Credential -UserName admin -Message "Initial administrator password"
$env:ADMIN_SEED_PASSWORD = $adminCredential.GetNetworkCredential().Password
npm run seed:admin
Remove-Item Env:ADMIN_SEED_PASSWORD
```

The development API defaults to `http://127.0.0.1:8080/api`. Keep the same host
literal as the frontend so the `SameSite=Lax` refresh cookie remains first
party.

- Health: `GET http://127.0.0.1:8080/api/health`
- Canonical OpenAPI: `http://127.0.0.1:8080/api/openapi.yaml`
- Swagger UI: `http://127.0.0.1:8080/swagger`

The backend reads the canonical `docs/api/openapi.yaml`; it does not generate a
second contract from controllers.

## Start the frontend

Run from `frontend/`:

```text
npm ci
npm run dev
```

Open `http://127.0.0.1:4173`. The explicit port avoids Windows-reserved port
ranges that can include Vite's default port 5173. With the example environment,
the frontend sends every application request to the real backend.

## Frontend commands

Run these from `frontend/`:

```text
npm run dev
npm run build
npm test -- --run
npm run lint
npm run format:check
npm run format
npm run storybook
npm run build-storybook
npm run generate:api
npm run check:api
```

`generate:api` regenerates transport types from `docs/api/openapi.yaml`.
`check:api` verifies that the committed generated types are current. No
generated API client is used. MSW intercepts HTTP only at the network boundary
for Vitest, Storybook, or explicit development mock mode.

## Backend commands

Run these from `backend/`:

```text
npm run start:dev
npm run build
npm run start:prod
npm run check:deployment
npm test
npm run test:cov
npm run lint
npm run format:check
npm run format
npm run check:api
npm run seed:admin
npm run migration:run
npm run migration:revert
```

`npm run start:deploy` runs compiled migrations and then starts the compiled
server. It is the Render startup command and is not needed during ordinary
local development.

## Scheduler commands

Run these from `scheduler/`:

```text
npm ci
npm test -- --run
npm run typecheck
npm run lint
npm run format:check
npm run deploy:dry-run
```

The scheduler is an independently deployed Cloudflare Worker. It calls the
backend's authenticated materialization job and does not contain domain or
database logic.

## Production deployment

The supported production topology is Cloudflare Pages and Pages Functions,
Render, Neon PostgreSQL, and a Cloudflare Cron Worker. Follow the complete
[`docs/deployment.md`](docs/deployment.md) runbook for configuration,
provisioning, deployment order, smoke tests, secret rotation, and rollback.

Generate a named migration after changing entities:

```text
npm run migration:generate -- src/database/migrations/<MigrationName>
```

TypeORM runtime synchronization is disabled. Every application-owned schema
change must be represented by a committed migration.

The default backend test suite exercises configuration, health, the canonical
OpenAPI resource, and Swagger without requiring PostgreSQL.

## Repository guidance

Architecture, API conventions, feature specifications, and the implementation
workflow are documented under `docs/`. Backend specifications are under
`docs/specs/backend/`; their implementation plans are under
`docs/plans/backend/`.

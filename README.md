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
Supertest, ESLint, and Prettier.

## Environment setup

Copy the safe example files before starting the applications:

```powershell
Copy-Item .env.example .env
Copy-Item frontend/.env.example frontend/.env.local
```

The root `.env` supplies Docker Compose and default backend values. An optional
`backend/.env`, copied from `backend/.env.example`, may override those backend
defaults for one developer without duplicating Compose configuration.
`frontend/.env.local` supplies `VITE_API_URL`; enable `VITE_ENABLE_MSW` only
when the frontend should use its network-level mocks.

For backend startup and TypeORM commands, variables already exported in the
terminal take precedence, followed by `backend/.env`, then the root `.env`.

Active environment files are ignored by Git. Do not commit real credentials.

`JWT_ACCESS_SECRET` must be at least 32 random characters.
`AUTH_REFRESH_TTL_DAYS` defaults to 30. Keep `AUTH_COOKIE_SECURE=false` only
for local HTTP development; deployments served over HTTPS must set it to
`true`.

## Start PostgreSQL

```text
docker compose --env-file .env up -d
docker compose ps
```

Wait for the `postgres` service to report `healthy`. Stop it with:

```text
docker compose --env-file .env down
```

## Start the backend

Run from `backend/`:

```text
npm ci
npm run migration:run
npm run seed:admin
npm run start:dev
```

Provision the initial `admin` account after migrations. Supply its password
only through the seed process environment; the command is idempotent and never
changes an existing administrator password. This PowerShell example avoids
putting the password in shell history:

```powershell
$adminCredential = Get-Credential -UserName admin -Message "Initial administrator password"
$env:ADMIN_SEED_PASSWORD = $adminCredential.GetNetworkCredential().Password
npm run seed:admin
Remove-Item Env:ADMIN_SEED_PASSWORD
```

The development API defaults to `http://localhost:8080/api`.

- Health: `GET http://localhost:8080/api/health`
- Canonical OpenAPI: `http://localhost:8080/api/openapi.yaml`
- Swagger UI: `http://localhost:8080/swagger`

The backend reads the canonical `docs/api/openapi.yaml`; it does not generate a
second contract from controllers.

## Start the frontend

Run from `frontend/`:

```text
npm ci
npm run dev
```

Open `http://127.0.0.1:4173`. The explicit port avoids Windows-reserved port
ranges that can include Vite's default port 5173.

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
generated API client is used. MSW intercepts HTTP only at the network boundary.

## Backend commands

Run these from `backend/`:

```text
npm run start:dev
npm run build
npm run start:prod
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

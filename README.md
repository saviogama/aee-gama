# AEE Gestão

Development bootstrap for the AEE management application. The repository is a
monorepo with independently managed `frontend/` and `backend/` applications.

## Prerequisites

- Node.js 24 or newer and npm.
- Java 21.
- Docker Desktop with Docker Compose.

The frontend uses React 19.2.7, Vite, TypeScript, React Router 8.3.0, TanStack Query,
Axios, Zustand, Zod, Tailwind CSS, shadcn/ui, React Hook Form, Vitest,
Testing Library, ESLint, Prettier, and Storybook. The backend uses Java 21,
Spring Boot 4, Spring MVC, Spring Security, Spring Data JPA, Hibernate,
Flyway, and PostgreSQL.

## Environment setup

Copy the safe example files before starting an application:

```text
copy .env.example .env
copy frontend\.env.example frontend\.env.local
```

The root `.env` supplies PostgreSQL and backend values. It is ignored by Git.
The frontend `.env.local` supplies `VITE_API_URL`; set `VITE_ENABLE_MSW=true`
only when local development, tests, or Storybook should use the network-level
MSW health mock.

## Start PostgreSQL

```text
docker compose --env-file .env up -d
docker compose ps
```

Wait for the `postgres` service to report `healthy` before starting the
backend. Stop it with `docker compose --env-file .env down`.

## Start the backend

Set the backend variables in the terminal that will run Maven. PowerShell:

```powershell
$env:DB_URL = "jdbc:postgresql://localhost:5432/aee_gama"
$env:DB_USERNAME = "aee_gama"
$env:DB_PASSWORD = "local_development_only"
.\backend\mvnw.cmd -f backend\pom.xml spring-boot:run
```

On macOS/Linux, export the same three variables and run:

```bash
./backend/mvnw -f backend/pom.xml spring-boot:run
```

The public health endpoint is `GET http://localhost:8080/api/health`. Swagger
UI is available at `http://localhost:8080/swagger-ui.html` and displays the
canonical `docs/api/openapi.yaml` contract.

## Start the frontend

```text
cd frontend
npm ci
npm run dev
```

Open `http://127.0.0.1:4173`. The initial route is `/`. The explicit port
avoids Windows-reserved port ranges that can include Vite's default port 5173.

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
generated API client is used. MSW intercepts HTTP at the network boundary.

## Backend commands

Run these from `backend/` (PowerShell uses `mvnw.cmd`):

```text
./mvnw test
./mvnw verify
./mvnw spring-boot:run
```

The default test suite uses MVC slices and does not require PostgreSQL. The
application uses Flyway for schema migrations and disables Hibernate schema
creation and updates.

## Repository guidance

Architecture, API conventions, feature specifications, and the implementation
workflow are documented under `docs/`. The approved bootstrap plan is
`docs/plans/0001-project-bootstrap.md`.

# Spec 0001: Project Bootstrap

Status: Draft

## References

- [`../stack.md`](../stack.md)
- [`../adr/0001-frontend-domain-oriented-structure.md`](../adr/0001-frontend-domain-oriented-structure.md)
- [`../adr/0002-frontend-module-boundaries.md`](../adr/0002-frontend-module-boundaries.md)
- [`../adr/0003-separate-frontend-presentation-and-behavior.md`](../adr/0003-separate-frontend-presentation-and-behavior.md)

## Goal

Bootstrap a clean, development-ready monorepo containing:

- a React frontend;
- a Spring Boot backend;
- PostgreSQL through Docker Compose;
- environment-based configuration;
- working build, test, lint, and formatting commands.

The result must contain only the structure and infrastructure required to begin feature development.

## Repository Structure

```text
.
├── backend/
├── frontend/
├── docs/
├── .editorconfig
├── .env.example
├── .gitignore
├── compose.yaml
└── README.md
```

The frontend and backend are independently managed applications.

Do not add a root package manager or monorepo orchestration tool.

## Root Requirements

### Environment Template

Provide a root `.env.example` containing the variables required by Docker Compose and the backend.

Values must be safe examples and must not contain real credentials.

### Documentation

The root `README.md` must document:

- prerequisites;
- environment setup;
- how to start PostgreSQL;
- how to start the backend;
- how to start the frontend;
- build, test, lint, and formatting commands.

## Frontend Requirements

Create the frontend under `frontend/` using:

- React 19.2.7;
- Vite;
- TypeScript;
- React Router v8.3.0 (stable);
- TanStack Query;
- Axios;
- Zustand;
- Zod;
- Tailwind CSS;
- shadcn/ui;
- React Hook Form;
- Vitest;
- Testing Library;
- ESLint;
- Prettier;
- Storybook.

Commit the selected package-manager lockfile.

### Structure

Use the minimum initial structure:

```text
frontend/
├── .env.example
├── .storybook/
├── public/
├── src/
│   ├── app/
│   │   ├── providers/
│   │   ├── routes/
│   │   └── App.tsx
│   ├── shared/
│   │   ├── services/
│   │   └── utils/
│   ├── styles/
│   ├── env.ts
│   ├── main.tsx
│   └── vite-env.d.ts
├── components.json
├── eslint.config.*
├── index.html
├── package.json
├── prettier.config.*
├── tsconfig.json
└── vite.config.*
```

Create additional directories only when required by actual code.

Do not create empty business domains during bootstrap.

### Application Composition

The initial application must:

- start through Vite;
- render a minimal placeholder route;
- define routes outside presentation components;
- provide a shared TanStack Query client;
- compose application-wide providers under `app/providers`;
- keep `main.tsx` limited to application bootstrap.

### Environment Configuration

Define and validate frontend environment variables through Zod.

At minimum, support:

```text
VITE_API_URL
```

Invalid required configuration must fail with a clear error during startup or build.

Application code must not access `import.meta.env` outside the environment configuration module.

### HTTP Client

Provide a shared Axios client configured with the validated API URL.

Components must not use Axios directly.

Do not add interceptors, authentication handling, retry policies, or error normalization during bootstrap.

### Imports

Configure the alias:

```text
@/*
```

It must resolve to `frontend/src/*` in:

- TypeScript;
- Vite;
- Vitest;
- Storybook.

Configure shadcn/ui aliases consistently with the frontend ADRs:

- shared UI components under `@/shared/components/ui`;
- shared utilities under `@/shared/utils`.

### Styling

Configure Tailwind CSS and shadcn/ui.

Keep global styles under `src/styles`.

Remove generated logos, demo assets, example counters, and other Vite starter content.

### Testing

Configure Vitest with Testing Library and DOM matchers.

Include focused tests proving that:

- the root application route renders;
- application providers can be mounted;
- environment parsing rejects invalid required configuration.

Tests must not require the backend or external network access.

### Code Quality

Provide commands for:

- development;
- production build;
- tests;
- linting;
- formatting check;
- formatting write;
- Storybook development;
- Storybook production build.

ESLint and Prettier must not define conflicting formatting rules.

### Storybook

Configure Storybook for the Vite application with:

- project aliases;
- Tailwind global styles;
- required application decorators.

Remove generated demonstration stories and assets.

The Storybook production build must succeed even when no feature stories exist.

## Backend Requirements

Create the backend under `backend/` using:

- Java 21;
- Spring Boot 4.x;
- Maven Wrapper;
- Spring MVC;
- Spring Validation;
- Spring Data JPA;
- Hibernate;
- Spring Security;
- PostgreSQL;
- Flyway.

Use the Maven Wrapper for every documented Maven command.

### Structure

Use a minimal package structure:

```text
backend/
├── .mvn/
├── src/
│   ├── main/
│   │   ├── java/<base-package>/
│   │   │   ├── Application.java
│   │   │   ├── config/
│   │   │   └── health/
│   │   └── resources/
│   │       ├── db/migration/
│   │       └── application.yml
│   └── test/
│       └── java/<base-package>/
├── mvnw
├── mvnw.cmd
└── pom.xml
```

Do not create business modules, generic layers, repositories, entities, or services without an actual feature requirement.

### Configuration

Configure the datasource through environment variables.

At minimum, support:

```text
DB_URL
DB_USERNAME
DB_PASSWORD
```

Do not commit credentials or provide production-like default secrets.

Use Flyway as the only mechanism for application-owned schema migrations.

Disable automatic Hibernate schema creation and updates.

### Health Endpoint

Provide:

```http
GET /api/health
```

Expected response:

```json
{
  "status": "ok"
}
```

The endpoint must not require authentication.

### Security

Include Spring Security with a minimal explicit configuration.

During bootstrap:

- allow unauthenticated access to `/api/health`;
- deny access to endpoints not explicitly allowed;
- do not add users, tokens, or login flows;
- do not add permissive global security rules;
- do not add permissive global CORS configuration.

### Testing

Include focused tests proving that:

- `/api/health` returns HTTP 200 and the expected response;
- `/api/health` is publicly accessible;
- an unconfigured endpoint is not publicly exposed.

The default test suite must not require a running PostgreSQL instance unless a test explicitly covers database integration.

## Development Database

Provide `compose.yaml` with a PostgreSQL service.

The service must:

- use a pinned major PostgreSQL version;
- read credentials and database name from environment variables;
- persist data in a named volume;
- expose a health check;
- avoid hard-coded real credentials.

Docker Compose is responsible only for development infrastructure.

Frontend and backend application containers are out of scope.

## Acceptance Criteria

### Repository

- The repository contains independent `frontend/` and `backend/` applications.
- Required setup and commands are documented in the root README.
- No secrets or active environment files are committed.
- No generated starter examples or unrelated boilerplate remain.

### Frontend

- Dependencies match `docs/stack.md`.
- The development server starts successfully.
- The production build succeeds.
- The application renders its initial route.
- Environment variables are validated through Zod.
- The shared Axios client uses the validated API URL.
- TanStack Query and React Router are configured.
- Tailwind CSS and shadcn/ui are configured.
- Tests pass.
- Linting and formatting checks pass.
- The Storybook production build succeeds.

### Backend

- The project compiles with Java 21 through Maven Wrapper.
- Dependencies match `docs/stack.md`.
- The application starts against the Docker Compose PostgreSQL service.
- Flyway is enabled.
- Hibernate schema generation is disabled.
- `/api/health` returns the expected public response.
- Other endpoints are denied unless explicitly configured.
- Tests pass.

### Development Environment

- Docker Compose starts a healthy PostgreSQL instance.
- Backend configuration is supplied through environment variables.
- A developer can start the complete local environment by following the README.

## Non-Goals

This bootstrap does not include:

- business features or domain modules;
- authentication or authorization flows;
- database entities or business tables;
- API error-handling conventions;
- state stores without a concrete use case;
- forms or schemas without a concrete use case;
- reusable design-system components;
- generated API clients;
- CI/CD pipelines;
- deployment infrastructure;
- frontend or backend Docker images;
- observability or production monitoring;
- speculative abstractions.

## Open Decisions

### Frontend Package Manager

Select one package manager and commit its lockfile.

Recommended default: `npm`.

### Java Project Coordinates

Define before implementation:

- Maven `groupId`;
- Maven `artifactId`;
- Java base package;
- application name.

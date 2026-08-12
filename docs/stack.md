# Technology Stack

## Purpose

This document lists the technologies currently used by the project.

Use accepted ADRs for architectural decisions, usage patterns, and constraints. Use project manifests and configuration files as the source of truth for exact versions.

## Repository Structure

```text
backend/
frontend/
scheduler/
```

The project is maintained as a monorepo with independent frontend, backend, and
scheduled-trigger npm applications. There is no root npm workspace.

## Production Hosting

- Cloudflare Pages serves frontend static assets.
- Cloudflare Pages Functions proxy the same-origin `/api/*` path.
- A standalone Cloudflare Worker owns the external Cron Trigger.
- Render runs the NestJS web service.
- Neon provides PostgreSQL.

## Frontend

### Core

- React 19.2.7
- TypeScript
- Vite
- React Router v8.3.0 (stable)

### Data And State

- TanStack Query for server state
- Axios for HTTP requests
- Zustand for client state
- Zod for runtime validation and schema definition

### UI And Forms

- Tailwind CSS
- shadcn/ui
- React Hook Form
- Storybook

### Testing And Quality

- Vitest
- Testing Library
- ESLint
- Prettier

## Backend

### Core

- Node.js 24 or newer
- TypeScript
- NestJS 11
- npm

Use the committed `backend/package-lock.json` and `npm ci` for reproducible
installs. The frontend and backend remain independently managed npm
applications; there is no root workspace or monorepo orchestrator.

### NestJS Modules

- `@nestjs/platform-express` for HTTP
- `@nestjs/config` for validated environment configuration
- `class-validator` and `class-transformer` for request validation
- `@nestjs/swagger` for Swagger UI backed by the canonical OpenAPI document
- `@nestjs/typeorm` and TypeORM for persistence

### Persistence

- PostgreSQL
- TypeORM migrations for versioned database changes

Database schema changes must be introduced through committed TypeORM migrations.
Runtime schema synchronization is forbidden.

### Testing And Quality

- Jest
- Supertest
- ESLint
- Prettier

## Development Environment

- Docker Compose provides local development dependencies and infrastructure.
- Application configuration and secrets must be supplied through environment variables.
- Secrets and environment-specific credentials must not be committed to the repository.

## Dependency Guidelines

- Prefer existing dependencies before introducing new ones.
- Add dependencies only when required by the approved scope.
- Do not introduce competing libraries for responsibilities already covered by this stack without an accepted architectural decision.
- Keep frontend and backend dependency versions in their respective manifests.
- Keep scheduler dependency versions in its own manifest and lockfile.

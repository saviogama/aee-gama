# Technology Stack

## Purpose

This document lists the technologies currently used by the project.

Use accepted ADRs for architectural decisions, usage patterns, and constraints. Use project manifests and configuration files as the source of truth for exact versions.

## Repository Structure

```text
backend/
frontend/
```

The project is maintained as a monorepo with independent frontend and backend applications.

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

- Java 21
- Spring Boot 4.x
- Maven Wrapper

Use the included Maven Wrapper instead of relying on a system Maven installation.

### Spring Modules

- Spring MVC
- Spring Validation
- Spring Data JPA
- Hibernate
- Spring Security

### Persistence

- PostgreSQL
- Flyway for versioned database migrations

Database schema changes must be introduced through Flyway migrations.

## Development Environment

- Docker Compose provides local development dependencies and infrastructure.
- Application configuration and secrets must be supplied through environment variables.
- Secrets and environment-specific credentials must not be committed to the repository.

## Dependency Guidelines

- Prefer existing dependencies before introducing new ones.
- Add dependencies only when required by the approved scope.
- Do not introduce competing libraries for responsibilities already covered by this stack without an accepted architectural decision.
- Keep frontend and backend dependency versions in their respective manifests.

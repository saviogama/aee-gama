# ADR 0004: Organize Backend by Business Module

Status: Accepted
Date: 2026-08-01
Amended: 2026-08-07 for the NestJS migration

## Context

Organizing backend code primarily by technical type, using global directories
such as `controller`, `service`, `repository`, and `entity`, spreads each
business capability across the application.

The backend should make features easy to locate, understand, modify, and test
without requiring broad repository exploration.

## Decision

Organize the NestJS application primarily by business module.

The application remains a single deployable NestJS service.

```text
src/
├── app.module.ts
├── main.ts
├── config/
├── database/
├── health/
└── <business-module>/
    ├── api/
    ├── application/
    ├── domain/
    ├── infrastructure/
    └── <business-module>.module.ts
```

Create modules and internal directories only when required by actual code.

Do not create empty modules or layers during bootstrap.

### Application Root

`AppModule` is the composition root. `main.ts` contains only process/bootstrap
concerns and must not contain business behavior.

Application-wide configuration belongs in `config`.

Technical capabilities such as health checks, canonical OpenAPI serving, and
database configuration may have root modules when they do not belong to a
business domain.

### Business Modules

Each business capability belongs to a dedicated module under the root package.

A module owns its HTTP endpoints, use cases, business rules, persistence, and
external integrations.

Do not create global application packages such as:

- `controllers`;
- `services`;
- `repositories`;
- `entities`;
- `dtos`;
- `mappers`.

### Module Responsibilities

#### `api`

Contains inbound interfaces, including:

- NestJS controllers;
- request DTOs and response mapping;
- HTTP validation;
- mapping between HTTP contracts and application inputs.

Controllers must delegate behavior to the application layer.

Controllers must not access repositories or contain business rules.

#### `application`

Contains application use cases and orchestration.

It is responsible for:

- coordinating domain behavior;
- defining use-case inputs and outputs;
- coordinating repositories and external services;
- defining transaction boundaries when persistence is involved.

#### `domain`

Contains business concepts and rules that do not depend on HTTP or application
bootstrap configuration.

Domain code must not depend on controllers or HTTP request and response models.

Do not create domain abstractions when the feature has no domain behavior.

#### `infrastructure`

Contains technical implementations, including:

- TypeORM repositories and entities;
- persistence mapping and migration-facing details;
- external API clients;
- adapters for infrastructure services.

Infrastructure details must not leak into HTTP contracts.

### Module Boundaries

Code outside a module must not access its repositories, persistence models, or
other internal implementation details.

Cross-module interaction must occur through an explicit application-level
contract exposed by the target module.

Avoid circular module dependencies.

NestJS modules export only explicit application-level providers needed by other
modules. Do not export repositories or entities as a shortcut around the
boundary.

Move orchestration involving multiple modules to an explicit application
service rather than allowing modules to depend freely on each other.

### Shared Code

Do not create a generic `common`, `shared`, or `utils` package during bootstrap.

Code may become shared only when it represents a stable, domain-independent
concept used by multiple modules.

Duplication alone is not sufficient reason to create shared abstractions.

## Consequences

### Positive

- Feature code remains colocated.
- Module ownership and dependencies remain visible.
- Internal persistence details stay encapsulated.
- Features can evolve without creating global technical layers.

### Negative

- Similar technical structures may exist in multiple modules.
- Module boundaries require consistent enforcement.
- Cross-module use cases may require explicit orchestration.

# ADR 0004: Organize Backend by Business Module

Status: Accepted
Date: 2026-08-01

## Context

Organizing backend code primarily by technical type, using global directories
such as `controller`, `service`, `repository`, and `entity`, spreads each
business capability across the application.

The backend should make features easy to locate, understand, modify, and test
without requiring broad repository exploration.

## Decision

Organize the Spring Boot application primarily by business module.

The application remains a single deployable Spring Boot service.

```text
<base-package>/
├── Application.java
├── config/
├── health/
└── <module>/
    ├── api/
    ├── application/
    ├── domain/
    └── infrastructure/
```

Create modules and internal directories only when required by actual code.

Do not create empty modules or layers during bootstrap.

### Application Root

`Application.java` must remain in the root package so that Spring component
scanning covers the application packages.

Application-wide configuration belongs in `config`.

Technical capabilities such as health checks may have their own root module
when they do not belong to a business domain.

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

- Spring MVC controllers;
- request and response models;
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

- Spring Data JPA repositories;
- persistence mapping;
- external API clients;
- adapters for infrastructure services.

Infrastructure details must not leak into HTTP contracts.

### Module Boundaries

Code outside a module must not access its repositories, persistence models, or
other internal implementation details.

Cross-module interaction must occur through an explicit application-level
contract exposed by the target module.

Avoid circular module dependencies.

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

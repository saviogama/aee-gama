## `docs/adr/0002-frontend-module-boundaries.md`

````md
# ADR 0002: Enforce Frontend Module Boundaries

Status: Accepted
Date: 2026-08-01

## Context

A domain-oriented directory structure is ineffective when modules can freely
import internal files from other domains or when shared code depends on
business-specific behavior.

Explicit dependency rules are required to preserve domain encapsulation.

## Decision

Frontend dependencies must follow this direction:

```text
app ───────→ domains ───────→ shared
 │                            ↑
 └────────────────────────────┘
```
````

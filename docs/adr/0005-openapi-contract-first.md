# ADR 0005: Use OpenAPI as the API Contract

Status: Proposed
Date: 2026-08-01

## Context

The frontend will be implemented before the backend and must be developed
against stable API behavior.

Mocks, frontend types, backend endpoints, and Swagger documentation must not
evolve as separate definitions.

## Decision

Use an OpenAPI document under `docs/api/openapi.yaml` as the contract between
frontend and backend.

API changes start in the OpenAPI document and are reviewed before either
application implements them.

The contract must define:

- stable `operationId` values;
- authentication requirements;
- request and response schemas;
- required and nullable fields;
- validation constraints;
- status codes;
- error responses;
- pagination where applicable.

Frontend specifications reference operations by `operationId` and do not copy
API schemas.

Frontend API types are generated from the OpenAPI contract. Application code
must not manually redefine transport models.

Frontend mocks intercept HTTP requests at the network boundary and implement the
same OpenAPI operations. Components, hooks, and services must not contain
mock-specific branches.

The backend must implement the approved contract and expose Swagger UI for
interactive documentation.

## Workflow

For an API-affecting change:

1. Update the OpenAPI contract.
2. Review and approve the contract change.
3. Regenerate frontend API types.
4. Update frontend network mocks and tests.
5. Implement or update the backend.
6. Verify both applications against the contract.

## Consequences

### Positive

- Frontend work does not depend on backend availability.
- Mock removal requires configuration changes instead of UI rewrites.
- Transport types have one source of truth.
- Contract differences are detected before integration.

### Negative

- Contract changes require an explicit review step.
- Generated files must remain synchronized.
- Mocks can still diverge if contract verification is not enforced.

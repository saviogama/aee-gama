# API Conventions

Status: Draft

This document defines accepted API rules and records unresolved contract
decisions.

## Accepted Rules

### Contract

- The OpenAPI document is the API source of truth.
- API and code names use English.
- User-facing frontend content uses Brazilian Portuguese.
- Every operation has a stable and unique `operationId`.
- Frontend specs reference `operationId` values instead of duplicating schemas.
- Breaking contract changes require explicit approval.

### Dates And Time

- Calendar dates use ISO `YYYY-MM-DD`.
- Reference months use ISO `YYYY-MM`.
- The business timezone is `America/Sao_Paulo`.
- A future payment date is invalid.
- Date-only business values must not be converted through UTC timestamps.

### Authentication

- Administrative endpoints use a Bearer access token.
- Session renewal uses a refresh token in an `HttpOnly` cookie.
- Public-link endpoints do not require authentication.
- Invalid public links return a generic response that does not reveal whether a
  child exists.

### Frontend Integration

- API transport types are generated from OpenAPI.
- Axios is the shared HTTP client.
- TanStack Query manages server state.
- MSW intercepts the HTTP boundary for development, tests, and Storybook.
- Components, hooks, and services must not branch on mock mode.

## Proposed Decisions Requiring Approval

The draft OpenAPI contract uses the following proposals. They are not accepted
until explicitly approved.

### OpenAPI Version

Proposed: OpenAPI `3.1.0`.

### Identifiers

Proposed:

- internal resource identifiers use UUID strings;
- public-link tokens and receipt identifiers use random opaque strings;
- opaque identifiers must not expose sequential business data.

### Money

Proposed:

```json
{
  "amount": "850.00",
  "currency": "BRL"
}
```

Rationale:

- decimal strings avoid binary floating-point ambiguity;
- currency remains explicit;
- frontend formatting remains deterministic.

### Errors

Proposed error object:

```json
{
  "type": "https://example.invalid/problems/validation-error",
  "title": "Validation failed",
  "status": 422,
  "detail": "One or more fields are invalid.",
  "code": "VALIDATION_ERROR",
  "fieldErrors": [
    {
      "field": "guardian.phone",
      "message": "Invalid phone number."
    }
  ]
}
```

Proposed rules:

- use one error shape across endpoints;
- use stable machine-readable `code` values;
- include `fieldErrors` only for field validation;
- do not expose stack traces or internal exception messages.

### Pagination

Proposed:

- use page-based pagination for administrative lists;
- request parameters: `page`, `size`, and optional `sort`;
- page numbers start at zero;
- responses include `items`, `page`, `size`, `totalItems`, and `totalPages`;
- public child history is not paginated in the initial scope.

### Persisted Statuses

Proposed service-plan statuses:

- `ACTIVE`
- `ENDED`
- `CANCELED`
- `ARCHIVED`

Proposed monthly-charge statuses:

- `OPEN`
- `PAID`
- `CANCELED`

`OVERDUE` is derived when the charge is `OPEN` and its due date is before the
current business date.

### HTTP Semantics

Proposed:

- `200` for successful reads and updates;
- `201` for resource creation;
- `204` for logout and actions without response content;
- `400` for malformed requests;
- `401` for missing or invalid authentication;
- `403` for authenticated but forbidden access;
- `404` for unavailable resources and invalid public links;
- `409` for state conflicts, such as deleting a record with financial history;
- `422` for valid requests that violate field or business validation.

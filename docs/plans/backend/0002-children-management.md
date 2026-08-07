# Children Management Backend Implementation Plan

Status: Draft

## References

- Specification: `docs/specs/backend/0002-children-management.md`
- Contract: `docs/api/openapi.yaml`, children/public-link operations
- Dependencies: `docs/specs/backend/0001-admin-authentication.md`,
  `docs/plans/backend/0001-admin-authentication.md`
- ADRs: `docs/adr/0004-backend-modular-structure.md`,
  `docs/adr/0005-openapi-contract-first.md`,
  `docs/adr/0006-node-nestjs-backend.md`
- Relevant frontend: `frontend/src/domains/children/**`,
  `frontend/src/shared/api/mocks/handlers.ts`

## Goal

Implement authenticated child/guardian CRUD, server-side discovery,
archive/delete rules, and cryptographically safe single-link lifecycle.

## Non-Goals

- Multiple guardians, unarchive, merge/import, guardian login.
- Public-history projection (backend spec 0008).
- Service-plan internals beyond an application-level current-plan projection.

## Current State

- Contract and frontend call nine child operations; backend has none.
- Auth plan establishes the administrative guard and Problem mapping.
- Financial and service-plan tables do not yet exist, so deletion/current-plan
  integration must be expressed as explicit contracts for later modules.

## Assumptions

- Child and guardian use separate tables with a unique guardian child ID.
- Public tokens contain at least 128 bits of cryptographic entropy.
- `PUBLIC_APP_URL` builds returned `/p/{token}` links.
- Search uses PostgreSQL case-insensitive matching and deterministic name/ID
  ordering.

## Open Decisions

None.

## Proposed Changes

- Add the `children` module with API/application/domain/infrastructure slices.
- Add child, guardian, and public-link migration with one-to-one/one-active-link
  constraints.
- Add application ports for current-plan projection and financial-history
  eligibility; provide conservative initial adapters until owning modules land.
- Implement paginated search, atomic create/update/delete/archive, and token
  generation/regeneration/revocation.

## Contract Changes

- HTTP API: None expected; verify complete `401/404/409/422/500` responses.
- Environment: add `PUBLIC_APP_URL`.
- Persistence: child, guardian, and public-link tables/indexes.

## Implementation Steps

1. Reconcile child schemas/errors with OpenAPI and add transport contract tests.
2. Create persistence migration/entities/repositories and module boundary ports.
3. Implement validation and paginated active/archived search.
4. Implement atomic child+guardian+link creation, detail, and profile update.
5. Implement race-safe delete eligibility and archive lifecycle.
6. Implement secret-safe public-link read/regenerate/revoke behavior.
7. Wire controller/guard/Problem responses and explicit cross-module providers.
8. Add unit, PostgreSQL integration, concurrency, HTTP, and privacy/log tests.

## Verification

| Acceptance criterion               | Verification                                   |
| ---------------------------------- | ---------------------------------------------- |
| Child/guardian created together    | Transactional repository/HTTP test             |
| Search/filter/page are server-side | Seeded PostgreSQL query tests                  |
| One guardian/active link enforced  | Constraint and concurrency tests               |
| Financial history blocks delete    | Port-backed HTTP `409` test                    |
| Archive preserves history          | Integration test and FK assertions             |
| Old link invalidates immediately   | Concurrent regenerate/revoke tests             |
| Receipt snapshots remain untouched | Cross-module contract test once receipts exist |

## Risks

- Token disclosure in logging. Mitigation: route redaction and no entity dumps.
- Future module FKs can invalidate delete assumptions. Mitigation: explicit
  eligibility port plus restrictive database foreign keys.
- `canDelete` can race. Mitigation: recheck inside the delete transaction.

## Expected Files

| Path                                                   | Action                                       | Reason                     |
| ------------------------------------------------------ | -------------------------------------------- | -------------------------- |
| `backend/src/children/**`                              | Create                                       | Children module            |
| `backend/src/database/migrations/*-create-children.ts` | Create                                       | Child/guardian/link schema |
| `backend/src/config/**`, `backend/.env.example`        | Modify                                       | Public app URL             |
| `backend/src/app.module.ts`                            | Modify                                       | Register module            |
| `docs/api/openapi.yaml`                                | Modify only if audit finds missing responses | Contract-first correction  |

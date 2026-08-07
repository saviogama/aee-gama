# Backend Spec 0002: Children Management

Status: Implemented

## References

- [`../../glossary.md`](../../glossary.md)
- [`../../api/openapi.yaml`](../../api/openapi.yaml)
- [`../../api/conventions.md`](../../api/conventions.md)
- [`../../adr/0004-backend-modular-structure.md`](../../adr/0004-backend-modular-structure.md)
- [`../../adr/0005-openapi-contract-first.md`](../../adr/0005-openapi-contract-first.md)
- Frontend behavior: [`../frontend/0003-children-management.md`](../frontend/0003-children-management.md)

## Goal

Persist and manage a child, their single embedded guardian, archive/delete
eligibility, and the child's single active public link.

## API Operations

- `listChildren`
- `createChild`
- `getChild`
- `updateChild`
- `deleteChild`
- `archiveChild`
- `getChildPublicLink`
- `regenerateChildPublicLink`
- `revokeChildPublicLink`

## Persistence

- `children`: UUID, name, birth date, archived flag, timestamps.
- `guardians`: one-to-one child ownership, name, phone, timestamps.
- `public_links`: child ownership, cryptographically random opaque token,
  active/revoked state, creation/replacement timestamps.

Enforce one guardian per child and at most one active public link per child with
database constraints, not only application checks.

## Requirements

### Create, Read, Update, List

- Create child, guardian, and initial active public link in one transaction.
- Trim names/phone and validate the OpenAPI date and required-field contract.
- A child birth date cannot be in the future in the Sao Paulo business date.
- Update only current child/guardian profile fields; never modify financial or
  receipt snapshots.
- List is zero-based page-paginated, filters active-only or archived-only, and
  searches child names case-insensitively after trimming the query.
- `currentServicePlan` reports the current active plan through an explicit
  application-level query contract; the children module does not access another
  module's repository.
- `canDelete` is authoritative at read time but deletion rechecks eligibility.

### Delete And Archive

- Permanent deletion is allowed only when no financial history exists.
- Financial history includes any monthly charge, payment, or receipt reachable
  from the child, regardless of current archive/status state.
- An ineligible delete returns `409 FINANCIAL_HISTORY_CONFLICT` without changes.
- Eligible deletion removes the child, guardian, public link, and any
  non-financial dependent plan data in one transaction.
- Archiving is irreversible in this scope, preserves all history, and returns
  `409 STATE_CONFLICT` when already archived.
- Archived children remain readable/editable but link/delete/archive mutations
  return `409 STATE_CONFLICT` because no restore workflow exists.

### Public Links

- Tokens use a cryptographically secure random source, are unguessable, unique,
  opaque, and never sequential.
- Link URLs use the configured public frontend base URL and `/p/{token}`.
- Regeneration creates a new token and invalidates the old one atomically.
- Revocation invalidates the current token immediately and returns
  `active: false`, `shortUrl: null`, preserving the last creation timestamp.
- Public tokens must not be written to routine request/application logs.

## Transaction And Concurrency Rules

- Create, eligible delete, archive, regenerate, and revoke are transactional.
- Concurrent regenerations cannot leave two active links.
- Delete eligibility is checked under a lock/constraint-safe transaction so a
  concurrent financial record cannot be orphaned.

## Acceptance Criteria

- CRUD/list/filter/search responses match the OpenAPI schemas and pagination.
- One child always has exactly one guardian.
- Creation also creates one active public link.
- Archived records are excluded from the default list and retain history.
- Financial history blocks permanent deletion with the expected conflict code.
- Regeneration/revocation invalidate prior public access immediately.
- Tests cover validation, pagination/search, concurrent link rotation, archive,
  delete eligibility, and receipt-snapshot isolation.

## Non-Goals

- multiple guardians, guardian accounts, child documents/email;
- unarchive, merge, bulk import/export;
- editing receipt snapshots;
- public-link expiry, PIN, password, or verification code.

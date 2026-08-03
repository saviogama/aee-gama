# Spec 0003: Children Management

Status: Draft

## References

- [`../../glossary.md`](../../glossary.md)
- [`../../api/openapi.yaml`](../../api/openapi.yaml)
- [`../../api/conventions.md`](../../api/conventions.md)
- [`../../adr/0001-frontend-domain-oriented-structure.md`](../../adr/0001-frontend-domain-oriented-structure.md)
- [`../../adr/0002-frontend-module-boundaries.md`](../../adr/0002-frontend-module-boundaries.md)
- [`../../adr/0003-separate-frontend-presentation-and-behavior.md`](../../adr/0003-separate-frontend-presentation-and-behavior.md)
- [`../../adr/0005-openapi-contract-first.md`](../../adr/0005-openapi-contract-first.md)

## Goal

Allow the administrator to create, find, edit, archive, or delete a child and
their single guardian through one cohesive workflow.

## Routes

- `/admin/children`
- `/admin/children/new`
- `/admin/children/:childId`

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

## Data

### Child

- full name;
- birth date.

### Guardian

- full name;
- phone number.

The guardian is edited inside the child form and has no independent CRUD.

## Requirements

### List

- Support name search.
- Hide archived children by default.
- The archived filter shows archived children only; the default shows active
  children only.
- Show whether the child has an active service plan.
- Provide direct access to details and creation.

### Create And Edit

- Use React Hook Form with Zod validation.
- Validate required names, birth date, and phone number.
- Create the child and guardian in one submission.
- A successful creation automatically has a generated public link.
- Editing current data must not alter receipt snapshots.

### Public Link

From the child details, allow the administrator to:

- copy the active link;
- see when it was created;
- regenerate it after an irreversible-action confirmation;
- revoke it after confirmation.

Regeneration and revocation must explain that the previous link stops working
immediately.

### Delete Or Archive

- Offer permanent deletion only when allowed by the API.
- When financial history prevents deletion, guide the administrator to archive.
- Archiving must preserve history and remove the child from default lists.
- Archived children remain editable for profile corrections, while public-link
  and delete/archive controls are read-only because this scope has no restore
  operation.

## Mock Scenarios

- populated and empty child list;
- successful creation and update;
- field validation errors;
- child with and without financial history;
- delete conflict requiring archive;
- active, regenerated, and revoked public links;
- unavailable child.

## Acceptance Criteria

- A child and guardian can be created in one form.
- A child can have only one embedded guardian.
- List search and archived filtering work.
- Public-link copy, regeneration, and revocation are available from child details.
- Irreversible link actions require clear confirmation.
- Delete conflicts are handled without losing data.
- Receipt snapshots are not treated as editable child data.
- Tests cover form validation, creation, editing, archive fallback, and link actions.

## Non-Goals

- multiple guardians;
- guardian accounts;
- document or email fields;
- bulk import;
- merging children.

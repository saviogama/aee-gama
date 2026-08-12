# Receipts Backend Implementation Plan

Status: Implemented

Approval date: 2026-08-07
Completion date: 2026-08-07

Superseded in part on 2026-08-12 by
`docs/plans/backend/0009-on-demand-receipt-pdfs.md`: receipt downloads now
generate PDFs from the persisted snapshot and no longer read stored bytes or
hashes. The historical completion report below describes the prior design.

Superseded in part on 2026-08-12 by
`docs/plans/backend/0010-simplify-receipt-issuer.md`: the external and persisted
receipt shape now contains only optional `issuerRegistration` as issuer
snapshot metadata; professional name and signature URL fields were removed.

## References

- Specification: `docs/specs/backend/0006-receipts.md`
- Contract: `getReceipt`, `downloadReceiptPdf` in OpenAPI
- Dependencies: `docs/plans/backend/0005-payment-confirmation.md`
- Relevant frontend: `frontend/src/domains/receipts/**`, receipt MSW tests
- ADRs: `docs/adr/0004-backend-modular-structure.md`,
  `docs/adr/0005-openapi-contract-first.md`,
  `docs/adr/0006-node-nestjs-backend.md`

## Goal

Expose authenticated snapshot-only receipt JSON and stable PDF downloads from
the immutable receipt capability created with payment confirmation.

## Non-Goals

- Receipt creation timing, already owned by payment plan 0005.
- Mutation/deletion/regeneration with different data.
- Public receipt authorization, implemented in plan 0008.

## Current State

- Payment plan creates receipt snapshot, random identities, stored PDF bytes,
  and content hash through a receipts application contract.
- OpenAPI receipt operations have `404` but omit explicit `401` and `500`
  responses expected by the global administrative security conventions.

## Assumptions

- Stream stored PDF bytes without materializing a second generated document.
- Safe filename is derived from allowlisted receipt-number characters and uses a
  fallback when sanitization is empty.
- Verify stored content hash before serving and fail generically on mismatch.

## Open Decisions

None.

## Proposed Changes

- Extend receipts module with authenticated query/download application services,
  controllers, response mapping, filename/header logic, and repository reads.
- Add insert/read-only repository interfaces and hash verification.
- Complete contract error responses and tests.

## Contract Changes

- Add explicit `401 Unauthorized` and `500 InternalServerError` responses to
  `getReceipt` and `downloadReceiptPdf`; regenerate/check frontend types.
- Persistence/environment: None beyond plan 0005.

## Implementation Steps

1. Update OpenAPI receipt error responses and generated types first.
2. Implement snapshot-only repository projection and authenticated get use case.
3. Implement hash-checked PDF streaming with exact media/disposition/length headers.
4. Add controllers, guard, not-found and pre-stream generic error mapping.
5. Restrict receipt persistence adapters to insert/read application operations.
6. Add unit, PostgreSQL, HTTP, header/byte stability, corruption, and later-edit
   regression tests; run all checks.

## Verification

| Acceptance criterion                 | Verification                                  |
| ------------------------------------ | --------------------------------------------- |
| JSON is persisted snapshot only      | SQL projection and mutation-regression test   |
| PDF is stable and valid              | Repeated byte/hash/header tests               |
| No internal ID/note leakage          | Response allowlist assertions                 |
| Auth/not-found/errors match contract | HTTP matrix                                   |
| Receipt cannot mutate through app    | Compile-time port review and repository tests |
| Frontend types remain current        | `frontend/npm run check:api`                  |

## Risks

- Error after response streaming starts can corrupt PDF semantics. Mitigation:
  validate existence/hash before headers/body.
- Filename injection. Mitigation: strict allowlist and quoted safe fallback.
- Repository joins can reintroduce mutable data. Mitigation: receipt-table-only
  projection for response fields.

## Expected Files

| Path                                      | Action           | Reason                            |
| ----------------------------------------- | ---------------- | --------------------------------- |
| `docs/api/openapi.yaml`, generated schema | Modify           | Receipt error contract            |
| `backend/src/receipts/**`                 | Modify/Create    | Read/download API                 |
| `backend/src/app.module.ts`               | Modify if needed | Final receipt module registration |

## Completion Report

### Changes

- Added authenticated `getReceipt` and `downloadReceiptPdf` controllers backed
  only by persisted receipt snapshot and artifact records.
- Added an insert/read-only receipt repository port and TypeORM adapter with an
  explicit receipt-column projection and no mutable application operations.
- Added SHA-256 verification before PDF headers/body, exact stored-byte
  downloads, safe filenames, and explicit content type, disposition, and length
  headers.
- Added the approved receipt `401` and `500` OpenAPI responses and regenerated
  backend/frontend transport types.
- Added contract, unit, projection, HTTP, immutable-snapshot, repeat-download,
  header, authentication, not-found, and corruption regression tests.

### Verification

- `backend`: `npm test -- --runInBand` passed (22 suites, 56 tests).
- `backend`: `npm run test:integration` passed against isolated migrated
  PostgreSQL fixtures (5 suites, 29 tests).
- `backend`: `npm run build`, `npm run lint`, and `npm run format:check` passed.
- `backend`: `npm run check:api` passed.
- `frontend`: `npm run check:api` passed.

### Plan Deviations

None.

### Unresolved Issues

None.

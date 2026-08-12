# On-Demand Receipt PDFs Implementation Plan

Status: Implemented

Approval date: 2026-08-12
Completion date: 2026-08-12

## References

- Specifications:
  - `docs/specs/backend/0005-payment-confirmation.md`
  - `docs/specs/backend/0006-receipts.md`
  - `docs/specs/backend/0008-public-child-history.md`
- Contract: receipt JSON/PDF operations in `docs/api/openapi.yaml`
- Accepted ADRs:
  - `docs/adr/0004-backend-modular-structure.md`
  - `docs/adr/0005-openapi-contract-first.md`
  - `docs/adr/0006-node-nestjs-backend.md`
- Relevant implementation:
  - `backend/src/receipts/**`
  - `backend/src/payments/application/payments.service.ts`
  - `backend/src/public-history/application/public-history.service.ts`
  - `backend/src/database/migrations/1786420800000-create-payments-receipts.ts`
  - receipt/payment/public-history PostgreSQL integration tests
- Superseded persistence design:
  - `docs/plans/backend/0005-payment-confirmation.md`
  - `docs/plans/backend/0006-receipts.md`
  - `docs/plans/backend/0008-public-child-history.md`
  - `docs/plans/receipt-layout-refresh.md`

## Goal

Remove persisted PDF binaries and hashes from PostgreSQL. Keep the immutable
receipt data snapshot as the only stored receipt representation and generate
the current PDF layout from that snapshot whenever an authenticated or
ownership-authorized public download is requested. Existing receipts must
therefore receive the current PDF layout automatically without a binary
backfill.

## Non-Goals

- Changing receipt JSON/PDF endpoint paths, response schemas, authorization,
  download filenames, or frontend behavior.
- Making receipt financial snapshots mutable.
- Adding object storage, a PDF cache, background jobs, or layout-version tables.
- Retaining or migrating historical PDF bytes after the artifact table is
  dropped.

## Current State

- Payment confirmation generates a PDF inside the payment transaction and
  stores its bytes and SHA-256 hash with the receipt snapshot.
- PostgreSQL table `receipt_artifacts` has one `bytea` PDF and hash per receipt.
- Authenticated and public downloads read those bytes, verify the hash, and
  return the stored artifact without invoking the PDF generator.
- Receipt rows already contain every business value needed to regenerate the
  PDF, plus `created_at`, although current repository projections omit that
  timestamp.
- The PDF generator is deterministic when given the same snapshot, receipt
  creation time, bundled signature, and deployed layout implementation.

## Assumptions

- Receipt snapshot content and identity remain immutable; only the rendered PDF
  presentation may change after a deployment.
- `receipts.created_at` is the PDF metadata timestamp, preserving deterministic
  repeat downloads within a deployed layout version.
- Dropping `receipt_artifacts` and its stored bytes is intentionally destructive
  and authorized by the user's explicit removal request. The migration rollback
  may recreate the empty schema but cannot restore deleted binary data.
- The small PDF is generated synchronously per download. No cache is introduced
  until measured demand demonstrates a need.

## Open Decisions

None.

## Proposed Changes

### Architectural decision and source-of-truth documentation

- Add an accepted ADR establishing receipt snapshots, not rendered files, as
  the durable source of truth and on-demand generation as the PDF strategy.
- Update receipt/payment/public-history specifications and mark stored-artifact
  sections in prior implementation plans as superseded.
- Clarify OpenAPI descriptions without changing any operation or schema shape,
  then regenerate both transport schema files.

### Database removal

- Add a TypeORM migration that drops `receipt_artifacts`, including its binary
  data, hash, index, and foreign key.
- Delete `ReceiptArtifactEntity` and remove it from the receipts module and all
  integration-test entity lists/fixtures.
- Keep the original create migration unchanged as migration history; the new
  forward migration removes the table from existing databases.

### Receipt creation and download

- Stop generating PDFs during payment confirmation. `ReceiptWriter.create`
  returns only the persisted receipt snapshot, and the repository inserts only
  the receipt row.
- Include `createdAt` in internal receipt repository projections while keeping
  the external `Receipt` contract unchanged.
- For authenticated downloads, load the receipt snapshot, load the bundled
  signature, and call `createReceiptPdf` using the persisted creation time.
- For public downloads, retain token/child/receipt authorization first, then
  generate the PDF from that authorized snapshot using the same path.
- Remove artifact lookup, SHA-256 verification, and artifact-specific failure
  branches.

### Tests

- Replace artifact-count/corruption/rollback cases with assertions that payment
  confirmation persists no binary artifact and does not depend on PDF
  generation.
- Verify authenticated and public downloads generate valid current-layout PDFs
  for pre-existing receipt rows and remain deterministic for repeated requests.
- Update repository/unit tests for snapshot-only persistence and on-demand
  generation; preserve authorization, headers, identity, and not-found cases.
- Render a generated existing-receipt PDF and inspect the complete page against
  the approved reference layout.

## Contract Changes

- Persistence: drop table `receipt_artifacts` and permanently delete its stored
  PDF bytes/hashes.
- Internal application ports: remove artifact records and artifact repository
  methods; add receipt creation time to internal read records.
- HTTP/OpenAPI shapes: none. The same endpoints continue returning the same JSON
  and `application/pdf` responses.
- Behavioral contract: layout changes apply to all future downloads, including
  receipts created before the deployment.

## Implementation Steps

1. Record the architectural decision and synchronize specifications/contract
   descriptions. Expected outcome: durable receipt snapshots and on-demand PDFs
   are the documented source of truth; stored-artifact rules are superseded.
2. Add the forward migration that drops `receipt_artifacts`, delete its entity,
   and remove module/test registrations. Expected outcome: migrated databases
   contain no PDF binary table or associated hash/index/foreign key.
3. Simplify receipt creation ports/service/repository to persist only the
   receipt snapshot. Expected outcome: payment confirmation no longer performs
   PDF I/O or returns internal PDF/hash values.
4. Implement one shared on-demand generation path from the stored snapshot and
   `created_at`, used by authenticated and public authorized downloads.
   Expected outcome: old and new receipts use the current deployed layout while
   repeated downloads within that version remain deterministic.
5. Rewrite focused and PostgreSQL integration coverage, run migrations/checks,
   generate and visually inspect a representative existing-receipt PDF, and
   clean QA intermediates.

## Verification

| Acceptance criterion                                                 | Verification                                                                                                                              |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Database stores no PDF bytes or hashes                               | Run migrations against PostgreSQL; assert `to_regclass('receipt_artifacts') IS NULL` and no artifact entity remains                       |
| Payment confirmation stores only payment and receipt snapshot        | Payments unit/PostgreSQL tests assert successful atomic payment/receipt creation without PDF generation or artifact rows                  |
| Authenticated downloads generate current PDF from any stored receipt | Receipt service/controller and PostgreSQL tests seed a receipt row without an artifact and assert valid A4 `%PDF` bytes/current layout    |
| Public downloads preserve ownership authorization                    | Public-history PostgreSQL tests cover owned PDF success and invalid/revoked/mismatched generic `404`                                      |
| Repeated downloads are deterministic within one layout version       | Download the same snapshot twice and compare bytes while using persisted `created_at`                                                     |
| Layout remains visually correct                                      | Render a generated PDF with Poppler and inspect full-page alignment, wrapping, signature, and legibility                                  |
| Repository and contracts remain healthy                              | Backend full Jest, lint, build, focused Prettier, migration run/revert/run on disposable DB if available, and backend/frontend API checks |

## Risks

- On-demand generation shifts cost from PostgreSQL storage to request CPU.
  Mitigation: the receipt is a small one-page document; defer caching until
  actual download volume warrants it.
- A missing bundled signature or generator failure now fails only that download,
  not payment confirmation. Mitigation: production build asset checks and
  focused PDF generation tests.
- Dropping the table irreversibly deletes historical PDF bytes. Mitigation: the
  immutable receipt rows retain all business content and can immediately
  regenerate the current layout; no binary preservation is in scope by explicit
  user direction.

## Expected Files

| Path                                                                                    | Action     | Reason                                                    |
| --------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------- |
| `docs/plans/backend/0009-on-demand-receipt-pdfs.md`                                     | Create     | Approved implementation record                            |
| `docs/plans/backend/index.md`                                                           | Modify     | Index the plan                                            |
| `docs/adr/0007-on-demand-receipt-pdfs.md`                                               | Create     | Record the architectural strategy                         |
| `docs/adr/index.md`                                                                     | Modify     | Index the ADR                                             |
| `docs/specs/backend/0005-payment-confirmation.md`                                       | Modify     | Remove PDF work from payment transaction                  |
| `docs/specs/backend/0006-receipts.md`                                                   | Modify     | Define on-demand downloads                                |
| `docs/specs/backend/0008-public-child-history.md`                                       | Modify     | Define authorized on-demand public PDFs                   |
| `docs/plans/backend/0005-payment-confirmation.md`                                       | Modify     | Mark artifact design superseded                           |
| `docs/plans/backend/0006-receipts.md`                                                   | Modify     | Mark stored-byte design superseded                        |
| `docs/plans/backend/0008-public-child-history.md`                                       | Modify     | Mark stored public artifact design superseded             |
| `docs/plans/receipt-layout-refresh.md`                                                  | Modify     | Mark creation-time generation superseded                  |
| `docs/api/openapi.yaml`                                                                 | Modify     | Clarify on-demand generation descriptions                 |
| `backend/src/openapi/generated/schema.ts`                                               | Regenerate | Synchronize backend contract comments                     |
| `frontend/src/shared/api/generated/schema.ts`                                           | Regenerate | Synchronize frontend contract comments                    |
| `backend/src/database/migrations/*-drop-receipt-artifacts.ts`                           | Create     | Drop binary artifact storage                              |
| `backend/src/receipts/infrastructure/receipt-artifact.entity.ts`                        | Delete     | Remove binary entity                                      |
| `backend/src/receipts/receipts.module.ts`                                               | Modify     | Remove artifact registration                              |
| `backend/src/receipts/application/receipt-writer.ts`                                    | Modify     | Return snapshot only                                      |
| `backend/src/receipts/application/receipt-repository.ts`                                | Modify     | Remove artifact port and expose creation time internally  |
| `backend/src/receipts/application/receipts.service.ts`                                  | Modify     | Generate PDFs on download                                 |
| `backend/src/receipts/infrastructure/typeorm-receipt.repository.ts`                     | Modify     | Persist/read snapshot only                                |
| `backend/src/receipts/**/*.spec.ts`                                                     | Modify     | Cover on-demand generation                                |
| `backend/src/{payments,public-history,dashboard,monthly-charges}/**/*.postgres-spec.ts` | Modify     | Remove artifact fixtures/entities and verify new behavior |

## Completion Record

### Changes

- Added accepted ADR 0007 establishing the immutable receipt snapshot as the
  only durable receipt source and on-demand PDF generation as the rendering
  strategy.
- Added migration `1786593600000-drop-receipt-artifacts.ts`, which permanently
  drops the `receipt_artifacts` table and all stored PDF bytes/hashes; its
  rollback recreates only an empty legacy table.
- Deleted `ReceiptArtifactEntity`, removed artifact repository ports/module
  registration, and simplified receipt creation to persist only the receipt
  snapshot and creation timestamp.
- Authenticated and public downloads now generate the current PDF layout from
  the authorized stored snapshot. Public ownership is resolved before any PDF
  or signature work.
- Updated PostgreSQL fixtures/tests, specifications, superseded plans, OpenAPI
  descriptions, and both generated transport schemas.

### Verification

- Backend unit suite: `npm test -- --runInBand` passed 27 suites and 72 tests.
- Backend PostgreSQL integration suite: `npm run test:integration` passed 7
  suites and 38 tests, including the forward migration, absence of the artifact
  table, payment without PDF I/O, authenticated/public generation, ownership,
  and deterministic repeated downloads.
- Backend `npm run lint` and `npm run build` passed; focused Prettier checks
  passed for all changed backend code files.
- Backend and frontend `generate:api` and `check:api` passed.
- Generated an A4 PDF through the compiled `ReceiptsService.download` path from
  a stored snapshot with no artifact, reopened it with Poppler, rendered it at
  144 DPI, and visually confirmed the approved header, payment statement,
  bundled signature, margins, wrapping, and absence of clipping/overlap.

### Plan Deviations

None.

### Unresolved Issues

None. The destructive migration is committed and verified against disposable
PostgreSQL integration databases; deployment must run the normal TypeORM
migration command against each target database.

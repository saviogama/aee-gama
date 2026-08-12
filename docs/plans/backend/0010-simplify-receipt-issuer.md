# Receipt Issuer Simplification Implementation Plan

Status: Implemented

Approval date: 2026-08-12
Completion date: 2026-08-12

## References

- Specifications:
  - `docs/specs/backend/0005-payment-confirmation.md`
  - `docs/specs/backend/0006-receipts.md`
  - `docs/specs/backend/0008-public-child-history.md`
  - `docs/specs/frontend/0007-receipts.md`
  - `docs/specs/frontend/0008-public-child-history.md`
- Contract: `Receipt` and receipt operations in `docs/api/openapi.yaml`
- Accepted ADRs:
  - `docs/adr/0004-backend-modular-structure.md`
  - `docs/adr/0005-openapi-contract-first.md`
  - `docs/adr/0006-node-nestjs-backend.md`
  - `docs/adr/0007-on-demand-receipt-pdfs.md`
- Relevant implementation:
  - `backend/src/config/environment.ts`
  - `backend/src/receipts/**`
  - `backend/src/payments/application/payments.service.ts`
  - `frontend/src/domains/receipts/**`
  - `frontend/src/domains/public-history/**`
  - `frontend/src/shared/api/mocks/handlers.ts`

## Goal

Remove obsolete professional-name and remote-signature metadata from the receipt
API, configuration, application model, and database. Preserve only the optional
issuer registration snapshot, keep the fixed `AEE Gama` presentation, and reduce
per-download overhead without caching rendered PDFs or changing their approved
layout.

## Non-Goals

- Changing receipt routes, authorization, financial snapshot fields, receipt
  identity, download headers, or the approved web/PDF presentation.
- Making receipt rows mutable or restoring persisted PDF artifacts.
- Adding PDF/object caching, background generation, remote signature fetching,
  new dependencies, or speculative abstractions.
- Preserving backward compatibility for removed environment variables, API
  fields, or database column names.

## Current State

- `Receipt` exposes a required `professional` object containing a name that no
  current presentation uses and an optional `signatureImageUrl` that no current
  presentation uses.
- Receipt rows persist `professional_name`, `professional_registration`, and
  `signature_image_url`; only the registration remains visible in the online
  receipt.
- Environment validation still requires `PROFESSIONAL_NAME` and validates a
  remote signature URL even though issuer name and signature are now bundled,
  fixed presentation concerns.
- `SignatureImageLoader` reads and validates the same bundled PNG for every PDF
  download.
- `ReceiptWriter.create` wraps the created receipt in a one-property
  `CreatedReceipt` object, and PDF amount/month formatters are recreated for
  every request.

## Assumptions

- The issuer display name remains the literal `AEE Gama` in both online receipt
  surfaces and the PDF.
- The issuer registration remains optional deployment configuration and is
  copied into each immutable receipt as `issuerRegistration`.
- Existing `professional_registration` values must be preserved by renaming the
  column; existing professional names and signature URLs may be discarded
  because no supported presentation or generation path consumes them.
- The bundled signature is immutable for the lifetime of a running process, so
  one validated in-memory load per process is sufficient.

## Open Decisions

None.

## Proposed Changes

### API and presentation contract

- Replace `Receipt.professional` and `Receipt.signatureImageUrl` with the
  required nullable scalar `Receipt.issuerRegistration`.
- Delete the now-unused `ProfessionalSnapshot` schema and generated frontend
  alias.
- Update authenticated/public receipt components, fixtures, stories, mocks, and
  tests to read `issuerRegistration`; keep literal `AEE Gama` and no online
  signature section.

### Configuration and receipt creation

- Replace the three `PROFESSIONAL_*` variables with the single optional
  `RECEIPT_ISSUER_REGISTRATION` variable in validated configuration and
  `.env.example`.
- Delete the one-purpose professional configuration wrapper and read the single
  validated registration value through Nest's existing `ConfigService` in the
  receipt service.
- Persist and return the registration directly; remove all professional-name
  and signature-URL branches.
- Make `ReceiptWriter.create` return `Receipt` directly and simplify the payment
  confirmation caller accordingly.

### Persistence

- Add a forward TypeORM migration that renames
  `professional_registration` to `issuer_registration` and drops
  `professional_name` and `signature_image_url`.
- Keep historical migrations unchanged and update the entity/repository
  projections to the final schema.
- Provide a reversible schema `down` migration; discarded name/URL values are
  intentionally not recoverable and are recreated only with neutral defaults.

### PDF hot path

- Memoize the promise that reads and validates bundled `sig.png` in the
  singleton loader so concurrent first downloads share one read and later
  downloads perform no signature-file I/O.
- Hoist the immutable Brazilian number/month formatters to module scope.
- Keep full PDF generation on every authorized download, preserving ADR 0007
  and deterministic bytes within a deployed layout version.

### Documentation

- Amend ADR 0007 to record minimized issuer snapshot metadata and one-time
  bundled-signature loading.
- Synchronize backend/frontend receipt specifications and mark obsolete
  professional/signature metadata in earlier plans as superseded.

## Contract Changes

- HTTP/OpenAPI: remove `Receipt.professional` and
  `Receipt.signatureImageUrl`; add required nullable
  `Receipt.issuerRegistration`; remove `ProfessionalSnapshot`.
- Configuration: remove `PROFESSIONAL_NAME`, `PROFESSIONAL_REGISTRATION`, and
  `PROFESSIONAL_SIGNATURE_IMAGE_URL`; add optional
  `RECEIPT_ISSUER_REGISTRATION`.
- Persistence: drop `receipts.professional_name` and
  `receipts.signature_image_url`; rename
  `receipts.professional_registration` to `receipts.issuer_registration`.
- Internal ports: `ReceiptWriter.create` returns the receipt directly; receipt
  records contain `issuerRegistration` only.
- Deployment: environments that need the displayed registration must rename
  the variable before deploying this change and run the new migration.

## Implementation Steps

1. Update `docs/api/openapi.yaml` first and amend ADR 0007/specifications to
   define the minimized issuer contract and signature-loading behavior.
   Regenerate backend/frontend schemas and verify contract checks.
2. Simplify environment validation, example configuration, receipt module,
   receipt writer/service, and payment caller. Update focused unit tests so the
   created API snapshot contains only `issuerRegistration`.
3. Add the forward database migration and update the receipt entity/repository
   plus PostgreSQL fixtures/assertions. Verify registration values survive the
   rename and removed columns no longer exist.
4. Update both online receipt surfaces, frontend transport alias, network mocks,
   stories, and tests for the new scalar field without changing presentation.
5. Memoize bundled-signature loading and hoist PDF formatters. Extend tests for
   concurrent/successive loader calls and unchanged deterministic PDF output.
6. Run formatting, API synchronization, unit/integration suites, lint, and
   builds. Generate a representative PDF, render its complete page with
   Poppler, inspect it against the approved layout, then remove QA intermediates.
7. Mark superseded professional/signature metadata in earlier implementation
   plans and record verification results, deviations, and completion in this
   plan.

## Verification

| Acceptance criterion                                                            | Verification                                                                                                                                                        |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Receipt API contains no unused professional name or signature URL               | Backend/frontend API generation and contract checks; focused response tests assert `issuerRegistration` and absence of removed fields                               |
| Existing registration snapshots survive migration                               | Run migration on disposable PostgreSQL data and assert the old registration value appears in `issuer_registration`                                                  |
| Database contains no obsolete issuer/signature columns                          | Query `information_schema.columns` after migration and cover migration run/revert/run                                                                               |
| Deployment configuration has one receipt issuer variable                        | Environment unit tests cover trimmed value and null default; repository-wide search finds no active `PROFESSIONAL_*` references outside historical migrations/plans |
| Payment confirmation returns the simplified receipt directly                    | Payments and receipts unit/PostgreSQL tests cover atomic creation and exact contract response                                                                       |
| Web receipts retain `AEE Gama`, optional registration, and no signature section | Authenticated/public frontend tests and stories cover populated/null registration and absence of signature UI                                                       |
| Signature file is read once per process                                         | Loader unit test covers concurrent and repeated calls using a single `readFile` invocation and identical validated result                                           |
| PDF layout and bytes remain correct                                             | PDF unit tests verify deterministic output/text/page count; render a generated A4 PDF and inspect full-page layout/signature visually                               |
| Applications remain healthy                                                     | Backend and frontend format checks, full unit tests, PostgreSQL integration tests, lint, builds, and API checks pass                                                |

## Risks

- This is a breaking API and deployment-configuration change. Mitigation: update
  the canonical OpenAPI contract first, regenerate both clients, change all
  in-repository consumers atomically, and document the environment rename.
- Dropped professional-name/signature-URL data cannot be restored by migration
  rollback. Mitigation: the values are unused; rollback recreates compatible
  columns with neutral values, while registration data is preserved.
- Memoizing the loader means a replaced signature file is not observed until
  process restart. Mitigation: the signature is a versioned deployment asset,
  so restart-on-deploy is the intended lifecycle.
- Contract simplification could accidentally alter PDF layout. Mitigation: the
  PDF generator does not consume the removed fields and must pass byte/content
  tests plus full-page visual QA.

## Expected Files

| Path                                                                                                                              | Action     | Reason                                               |
| --------------------------------------------------------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------- |
| `docs/plans/backend/0010-simplify-receipt-issuer.md`                                                                              | Create     | Approved implementation record                       |
| `docs/plans/backend/index.md`                                                                                                     | Modify     | Index the plan                                       |
| `docs/adr/0007-on-demand-receipt-pdfs.md`                                                                                         | Modify     | Record minimized snapshot and one-time asset loading |
| `docs/api/openapi.yaml`                                                                                                           | Modify     | Define the simplified Receipt contract               |
| `docs/specs/backend/0005-payment-confirmation.md`                                                                                 | Modify     | Simplify receipt snapshot requirements               |
| `docs/specs/backend/0006-receipts.md`                                                                                             | Modify     | Remove obsolete metadata requirements                |
| `docs/specs/backend/0008-public-child-history.md`                                                                                 | Modify     | Synchronize public receipt contract                  |
| `docs/specs/frontend/0007-receipts.md`                                                                                            | Modify     | Synchronize online receipt fields                    |
| `docs/specs/frontend/0008-public-child-history.md`                                                                                | Modify     | Synchronize public receipt fields                    |
| `docs/plans/backend/0005-payment-confirmation.md`                                                                                 | Modify     | Mark old professional configuration superseded       |
| `docs/plans/backend/0006-receipts.md`                                                                                             | Modify     | Mark old receipt snapshot shape superseded           |
| `docs/plans/backend/0008-public-child-history.md`                                                                                 | Modify     | Mark old public receipt shape superseded             |
| `docs/plans/frontend/0007-receipts.md`                                                                                            | Modify     | Mark old professional/signature shape superseded     |
| `.env.example`                                                                                                                    | Modify     | Replace obsolete professional variables              |
| `backend/src/config/environment.ts` and tests                                                                                     | Modify     | Validate one issuer registration variable            |
| `backend/src/openapi/generated/schema.ts`                                                                                         | Regenerate | Synchronize backend types                            |
| `frontend/src/shared/api/generated/schema.ts`                                                                                     | Regenerate | Synchronize frontend types                           |
| `backend/src/database/migrations/*-simplify-receipt-issuer.ts`                                                                    | Create     | Migrate receipt snapshot columns                     |
| `backend/src/receipts/application/professional-receipt-config.ts`                                                                 | Delete     | Remove obsolete one-purpose identity wrapper         |
| `backend/src/receipts/application/{receipt-writer,receipt-repository,receipts.service}.ts` and tests                              | Modify     | Simplify receipt ports and mapping                   |
| `backend/src/receipts/infrastructure/{receipt.entity,typeorm-receipt.repository,signature-image-loader,receipt-pdf}.ts` and tests | Modify     | Final schema and optimized PDF hot path              |
| `backend/src/receipts/receipts.module.ts`                                                                                         | Modify     | Remove obsolete provider registration                |
| `backend/src/payments/application/payments.service.ts` and tests                                                                  | Modify     | Consume direct receipt return                        |
| `backend/src/**/*postgres-spec.ts` receipt fixtures                                                                               | Modify     | Use final configuration/schema                       |
| `frontend/src/domains/receipts/**`                                                                                                | Modify     | Consume simplified Receipt contract                  |
| `frontend/src/domains/public-history/**`                                                                                          | Modify     | Consume simplified public Receipt contract           |
| `frontend/src/shared/api/mocks/handlers.ts`                                                                                       | Modify     | Keep network mocks contract-compliant                |

## Completion Report

### Changes

- Replaced the professional/signature metadata model with nullable
  `issuerRegistration` across OpenAPI, generated types, backend, frontend,
  mocks, tests, configuration, and persistence.
- Added a reversible migration that preserves registration while dropping the
  unused name and signature URL columns.
- Removed the professional configuration wrapper and one-property receipt
  creation wrapper.
- Memoized bundled signature loading per process and reused module-level PDF
  formatters without caching rendered documents.
- Updated current specifications, ADR 0007, root `.env.example`, and historical
  plan supersession notes.

### Verification

- Backend unit tests: 72/72 passed.
- Backend PostgreSQL integration tests: 39/39 passed, including transactional
  migration down/up and registration preservation.
- Backend build, ESLint, scoped Prettier, and OpenAPI synchronization passed.
- Frontend receipt/mock tests: 28/28 passed; targeted public-receipt tests: 2/2
  passed.
- Frontend build, ESLint, scoped Prettier, and OpenAPI synchronization passed.
- Full frontend suite: 84/85 passed; the sole failure is the pre-existing public
  history copy mismatch documented below.
- Generated a representative PDF from the production generator, confirmed one
  A4 page with deterministic metadata, rendered it through Poppler, and
  visually verified alignment, wrapping, signature placement, and legibility.
- Repository search found no active `PROFESSIONAL_*`, `ProfessionalSnapshot`,
  professional-name, or signature-URL dependency outside historical migrations,
  superseded plans, and explicit negative assertions.

### Plan Deviations

None.

### Unresolved Issues

- Pre-existing and unrelated: the full frontend suite has one assertion in
  `public-history.test.tsx` expecting the phrase “não recebe nem processa
  pagamentos”, while `PublicChildHistoryPage.tsx` renders “registro somente
  para consulta”. Both versions are already present in `HEAD`; receipt-focused
  tests pass.
- Pre-existing and unrelated: repository-wide Prettier checks report three
  backend and seven frontend files outside this plan. All files changed by this
  implementation pass scoped Prettier checks.

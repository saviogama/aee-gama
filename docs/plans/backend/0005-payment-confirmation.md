# Payment Confirmation Backend Implementation Plan

Status: Implemented

Approval date: 2026-08-07
Completion date: 2026-08-07

Superseded in part on 2026-08-12 by
`docs/plans/backend/0009-on-demand-receipt-pdfs.md`: payment confirmation no
longer generates or persists PDF artifacts. The historical completion report
below describes the implementation as it existed before that change.

Superseded in part on 2026-08-12 by
`docs/plans/backend/0010-simplify-receipt-issuer.md`: the receipt snapshot no
longer stores professional name or signature URL metadata and uses only the
optional `issuerRegistration` configured by `RECEIPT_ISSUER_REGISTRATION`.

## References

- Specification: `docs/specs/backend/0005-payment-confirmation.md`
- Contract: `confirmMonthlyChargePayment` in `docs/api/openapi.yaml`
- Dependencies: `docs/plans/backend/0001-admin-authentication.md` through
  `docs/plans/backend/0004-monthly-charge-management.md`
- Relevant frontend: payment section/tests under
  `frontend/src/domains/monthly-charges/**` and MSW payment handlers
- ADRs: `docs/adr/0004-backend-modular-structure.md`,
  `docs/adr/0005-openapi-contract-first.md`,
  `docs/adr/0006-node-nestjs-backend.md`

## Goal

Atomically confirm one full payment for an open/overdue charge, make the charge
immutable, and create one complete immutable receipt plus stable PDF artifact.

## Non-Goals

- Payment processing, partial payment, refund/reversal/editing.
- Receipt read/download controllers, which are completed by plan 0006.
- Professional-settings UI or fiscal invoicing.

## Current State

- Monthly-charge plan defines open-state/numeric rules and row-safe mutations.
- OpenAPI returns charge, payment, and full receipt in one `201` response but
  currently omits the handler-supported `404` response.
- No professional identity configuration or receipt persistence exists.

## Assumptions

- Add validated `PROFESSIONAL_NAME`, optional
  `PROFESSIONAL_REGISTRATION`, and optional trusted
  `PROFESSIONAL_SIGNATURE_IMAGE_URL`.
- Generate random opaque receipt ID and visible receipt number with at least 128
  bits of entropy.
- Use a deterministic server-side PDF library and store bytes/hash in PostgreSQL
  in the initial implementation.
- Payment calls a minimal receipts application write contract introduced here;
  plan 0006 extends that module with reads/downloads.

## Open Decisions

None.

## Proposed Changes

- Add payment entity/repository/use case/controller and migration.
- Add receipt snapshot/artifact schema plus a receipt creation application port.
- Add professional config and pure snapshot/PDF generation.
- Lock/recheck charge and create charge/payment/receipt/artifact in one database
  transaction with unique constraints.

## Contract Changes

- Add `404 NotFound` to `confirmMonthlyChargePayment` before implementation and
  regenerate/check frontend transport types.
- Environment: add professional identity/signature values.
- Persistence: payments, receipts, immutable PDF bytes/hash, unique ownership.

## Implementation Steps

1. Update OpenAPI with payment `404`, regenerate frontend types, and add backend
   response contract tests.
2. Add professional config validation and payment/receipt migration constraints.
3. Implement pure payment-date validation with injected Sao Paulo clock.
4. Implement immutable snapshot/identity/PDF creation behind the receipts write
   application contract.
5. Implement transactional charge lock, payment, paid transition, receipt, and
   response mapping with rollback on every failure.
6. Add controller/auth/Problem behavior and explicit no-idempotency-key conflict
   semantics.
7. Add domain, PostgreSQL rollback/concurrency, HTTP, snapshot, PDF, and numeric
   precision tests; run contract and quality checks.

## Verification

| Acceptance criterion                   | Verification                                 |
| -------------------------------------- | -------------------------------------------- |
| Only open/overdue charge succeeds      | State/date HTTP matrix                       |
| Full exact amount is used              | Decimal DB/response assertions               |
| Future date/false consent fail         | Injected-clock `422` tests                   |
| One concurrent winner                  | Parallel transaction plus unique constraints |
| All records/artifact are atomic        | Fault-injection rollback tests               |
| Snapshot ignores later edits           | Before/after integration test                |
| Receipt identities are random/distinct | Generation property/uniqueness tests         |

## Risks

- PDF generation failure could leave a paid charge without receipt. Mitigation:
  generate before commit and persist artifact in the same transaction.
- Signature URL could point to mutable content. Mitigation: treat URL as the
  contracted snapshot for JSON and embed validated bytes into the stored PDF at
  creation time.
- Unknown network outcome can encourage retry. Mitigation: second request gets
  `409`; frontend reconciles authoritative detail.

## Expected Files

| Path                                                            | Action | Reason                                     |
| --------------------------------------------------------------- | ------ | ------------------------------------------ |
| `docs/api/openapi.yaml`, generated frontend schema              | Modify | Payment `404` contract                     |
| `backend/package*.json`                                         | Modify | PDF-generation dependency if required      |
| `backend/src/payments/**`                                       | Create | Payment module                             |
| `backend/src/receipts/**`                                       | Create | Minimal immutable receipt write capability |
| `backend/src/database/migrations/*-create-payments-receipts.ts` | Create | Payment/receipt schema                     |
| `backend/src/monthly-charges/**`                                | Modify | Paid transition application contract       |
| `backend/src/config/**`, `backend/.env.example`                 | Modify | Professional snapshot config               |
| `backend/src/app.module.ts`                                     | Modify | Register modules                           |

## Completion Report

### Changes

- Added the authenticated OpenAPI-backed payment-confirmation operation with
  Sao Paulo date validation, required irreversible consent, exact full-amount
  snapshots, explicit `404/409/422` Problems, and no-idempotency-key retry
  semantics.
- Added payment, immutable receipt snapshot, and stored PDF artifact entities
  plus a migration enforcing unique charge/payment/receipt/artifact ownership.
- Added explicit monthly-charge payment and receipt-creation application
  contracts, with row locking and charge/payment/receipt/PDF persistence in one
  PostgreSQL transaction.
- Added validated professional identity/signature configuration, random opaque
  receipt identities with at least 128 bits of entropy, validated PNG/JPEG
  signature loading, deterministic server-side PDF generation, and SHA-256
  artifact hashing.
- Added paid payment/receipt projections and paid-date filtering/sorting to
  monthly-charge reads, the approved payment `404` response, regenerated
  frontend/backend transport types, and contract tests.
- Added isolated unit and real-PostgreSQL verification for state/date behavior,
  exact decimal amounts, concurrency, rollback, snapshot immutability, identity
  uniqueness, signature validation, and PDF stability/integrity.

### Verification

- `backend`: `npm test -- --runInBand` passed (18 suites, 46 tests).
- `backend`: `npm run test:integration` passed against isolated PostgreSQL
  fixtures (5 suites, 28 tests), including payment state/date HTTP matrices,
  exact high-precision amount snapshots, concurrent single-winner behavior,
  forced artifact-generation rollback, immutable snapshots, distinct receipt
  identities, and stored PDF/hash assertions.
- `backend`: `npm run build`, `npm run lint`, and `npm run format:check` passed.
- `backend`: `npm run check:api` passed.
- `frontend`: `npm run check:api` passed.
- `backend`: `npm audit --json` passed with zero vulnerabilities.
- `backend`: TypeORM `schema:log` against the migrated isolated payment test
  database reported that the entity schema is up to date with no queries to
  execute.

### Plan Deviations

None.

### Unresolved Issues

None.

# Public Child History Backend Implementation Plan

Status: Implemented

Approval date: 2026-08-07
Completion date: 2026-08-07

Superseded in part on 2026-08-12 by
`docs/plans/backend/0009-on-demand-receipt-pdfs.md`: authorized public receipt
downloads now generate PDFs on demand instead of reusing stored artifacts. The
historical completion report below describes the prior design.

Superseded in part on 2026-08-12 by
`docs/plans/backend/0010-simplify-receipt-issuer.md`: public receipts use the
same minimized issuer contract, with optional `issuerRegistration` and no
professional-name or signature-URL metadata.

## References

- Specification: `docs/specs/backend/0008-public-child-history.md`
- Contract: `getPublicChildHistory`, `getPublicReceipt`,
  `downloadPublicReceiptPdf`
- Dependencies: `docs/plans/backend/0002-children-management.md`,
  `docs/plans/backend/0004-monthly-charge-management.md`,
  `docs/plans/backend/0006-receipts.md`
- Relevant frontend: `frontend/src/domains/public-history/**`, public route and
  MSW privacy tests
- ADRs: `docs/adr/0004-backend-modular-structure.md`,
  `docs/adr/0005-openapi-contract-first.md`,
  `docs/adr/0006-node-nestjs-backend.md`

## Goal

Expose only the allowlisted read-only child financial projection and owned
immutable receipts for a current active public token, with indistinguishable
privacy-preserving failures.

## Non-Goals

- Guardian accounts, PIN/expiry/verification, contact data.
- Payment/dispute/cancellation/editing.
- Public-link mutation, owned by children management.
- Raw-token analytics or logging.

## Current State

- Children plan owns token lifecycle; monthly charges own financial states;
  receipts own immutable snapshots/PDFs.
- OpenAPI marks all three operations `security: []` and defines generic public
  `404` plus `500` responses.
- Frontend explicitly suppresses credentials and expects exact ordering/privacy.

## Assumptions

- Add a public-history orchestration module using explicit read contracts from
  owning modules, never their repositories/entities.
- Token lookup uses an indexed secure representation and route/log redaction.
- Rate limiting/abuse controls are deployment middleware; no new `429` contract
  is introduced in this slice.

## Open Decisions

None.

## Proposed Changes

- Add public-history controller/application projection and explicit public
  metadata bypassing bearer auth.
- Add child token-resolution, charge public-projection, and receipt ownership
  application contracts.
- Implement allowlisted SQL projections/order/cardinality and identical generic
  not-found mapping.
- Reuse stored receipt JSON/PDF after ownership authorization.

## Contract Changes

None expected. Preserve `security: []`, `PublicNotFound`, and `500` responses.

## Implementation Steps

1. Add contract/privacy tests with unique sensitive fixture markers.
2. Expose narrow read contracts from children, monthly charges, and receipts.
3. Implement redacted active-token resolution and generic unavailable mapping.
4. Implement allowlisted current/overdue/paid projection with exact SQL order
   and at-most-one current charge.
5. Implement token-child-receipt ownership authorization for JSON/PDF.
6. Add controller public metadata, no credential side effects, safe errors, and
   route/log redaction.
7. Add PostgreSQL/HTTP equality, privacy, ordering, empty, mismatch, PDF, error,
   and basic query-performance tests; run frontend public-history regression.

## Verification

| Acceptance criterion                            | Verification                       |
| ----------------------------------------------- | ---------------------------------- |
| Valid token sees only its child                 | Multi-child HTTP/DB test           |
| Invalid/revoked/replaced/mismatch are identical | Byte/header/status equality tests  |
| Sensitive/canceled fields never appear          | Unique-marker absence assertions   |
| Ordering/cardinality are exact                  | Seeded SQL/response tests          |
| Receipt ownership protects JSON/PDF             | Cross-child mismatch matrix        |
| Tokens never reach logs                         | Captured structured-log assertions |
| Public endpoints need no bearer/cookie          | Credential-free HTTP tests         |

## Risks

- Orchestrator may bypass module boundaries. Mitigation: export application read
  providers only.
- Error details/timing can reveal resource existence. Mitigation: one generic
  exception path, indexed lookups, and equality tests.
- Raw route tokens can leak through default access logs. Mitigation: configure
  route-template logging/redaction before enabling request logs.
- Large unpaginated paid history can grow. Mitigation: index/order efficiently
  and retain current product contract; revisit pagination through OpenAPI when
  measured.

## Expected Files

| Path                             | Action | Reason                                   |
| -------------------------------- | ------ | ---------------------------------------- |
| `backend/src/public-history/**`  | Create | Public orchestration/API                 |
| `backend/src/children/**`        | Modify | Active-token resolution contract         |
| `backend/src/monthly-charges/**` | Modify | Allowlisted public charge projection     |
| `backend/src/receipts/**`        | Modify | Ownership-authorized snapshot/PDF reads  |
| `backend/src/auth/**`            | Modify | Explicit public metadata/guard exception |
| `backend/src/app.module.ts`      | Modify | Register public module                   |

## Completion Report

### Changes

- Added the public-history business module with explicitly public OpenAPI-backed
  child-history, receipt JSON, and stable PDF endpoints.
- Added exported application read contracts in children, monthly charges, and
  receipts so public orchestration never accesses another module's repositories
  or entities.
- Added indexed SHA-256 public-token lookup, constant-shape unavailable paths,
  the canonical `PUBLIC_NOT_FOUND` Problem, and token-safe unexpected-error
  logging behavior.
- Added allowlisted PostgreSQL projections for one current open charge, ordered
  overdue charges, and ordered paid charges with owned receipt summaries.
- Added paid-charge/child receipt ownership authorization while reusing the
  immutable authenticated receipt snapshot, hash verification, PDF bytes, and
  safe download headers.
- Added migrations for existing-token hash backfill and the public-history query
  indexes, plus OpenAPI contract, unit/privacy, real PostgreSQL HTTP, equality,
  ownership, ordering, empty-state, leakage, error, and query-plan tests.

### Verification

- `backend`: `npm run format:check`, `npm run lint`, and `npm run build` passed.
- `backend`: `npm test -- --runInBand` passed (26 suites, 64 tests).
- `backend`: `npm run test:integration` passed against isolated migrated
  PostgreSQL fixtures (7 suites, 39 tests), including all 6 public-history
  scenarios.
- `backend`: `npm run check:api` passed.
- `backend`: TypeORM schema-builder log against the isolated migrated public
  history database reported `schema-up-queries=0`.
- `frontend`: `npm run check:api` passed.
- `frontend`: targeted public-history and network-mock regression passed (2
  files, 30 tests).
- `frontend`: `npm run build` passed; Vite retained its existing advisory about
  a generated chunk larger than 500 kB.

### Plan Deviations

None.

### Unresolved Issues

None.

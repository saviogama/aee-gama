# Backend Spec 0006: Receipts

Status: Draft

## References

- [`../../glossary.md`](../../glossary.md)
- [`../../api/openapi.yaml`](../../api/openapi.yaml)
- [`../../api/conventions.md`](../../api/conventions.md)
- [`../../adr/0004-backend-modular-structure.md`](../../adr/0004-backend-modular-structure.md)
- [`../../adr/0005-openapi-contract-first.md`](../../adr/0005-openapi-contract-first.md)
- Frontend behavior: [`../frontend/0007-receipts.md`](../frontend/0007-receipts.md)

## Goal

Serve the immutable online receipt and the exact backend-generated PDF artifact
for an authenticated administrator.

## API Operations

- `getReceipt`
- `downloadReceiptPdf`

## Requirements

### Receipt Snapshot

- Return only the persisted receipt snapshot created with the payment.
- Never join current child, guardian, service-plan, amount, payment, or
  professional values to replace snapshot fields.
- `id` is the opaque route identifier and is not the visible receipt identity.
- `receiptNumber` is the immutable random user-visible identity.
- `signatureImageUrl`, when present in the snapshot, takes precedence;
  otherwise the professional name is the typed-signature fallback.

### PDF Artifact

- Generate and persist the PDF artifact as part of payment confirmation, or in
  an atomic outbox workflow that prevents a successful payment from exposing a
  receipt without a stable artifact.
- Repeated downloads return the same receipt identity and semantic content.
- The initial implementation stores the immutable PDF bytes and content hash in
  PostgreSQL; it does not require object storage.
- Return `application/pdf`, a safe `Content-Disposition` filename derived from
  `receiptNumber`, and `Content-Length` when known.
- Do not fetch mutable remote profile data while serving or regenerating a PDF.

### Access And Errors

- Both operations require a valid administrator bearer token.
- An unavailable identifier returns `404 NOT_FOUND` without exposing internal
  keys or storage details.
- Unexpected errors use the canonical Problem shape; no partial PDF/HTML error
  body may be sent with `application/pdf`.

## Immutability Rules

- The receipt row and artifact have no update/delete application operations.
- Database permissions/application repositories expose insert/read only for
  receipt data.
- A content hash detects accidental artifact replacement/corruption.

## Acceptance Criteria

- Online receipt JSON matches the OpenAPI snapshot exactly.
- Later edits to child/guardian/plan/professional data do not change it.
- Repeated downloads return a valid stable PDF with safe headers.
- Route IDs/internal notes are not rendered as receipt content.
- Authentication and not-found/error responses are contract-compliant.
- Tests cover snapshot-only queries, typed/image signature behavior, PDF bytes
  and hash, repeat download, authentication, and unavailable receipts.

## Non-Goals

- receipt editing/cancellation/deletion;
- sequential numbering or fiscal invoice issuance;
- frontend PDF generation;
- external object storage in the initial implementation.

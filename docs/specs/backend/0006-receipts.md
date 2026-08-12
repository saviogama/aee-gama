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

Serve the immutable online receipt and generate its current PDF presentation on
demand for an authenticated administrator.

## API Operations

- `getReceipt`
- `downloadReceiptPdf`

## Requirements

### Receipt Snapshot

- Return only the persisted receipt snapshot created with the payment.
- Never join current child, guardian, service-plan, amount, payment, or
  issuer-registration values to replace snapshot fields.
- `id` is the opaque route identifier and is not the visible receipt identity.
- `receiptNumber` is the immutable random user-visible identity.
- `issuerRegistration` is the only optional issuer snapshot field. The issuer
  name is the fixed `AEE Gama` presentation literal; no remote-signature
  metadata is stored or exposed.

### On-Demand PDF

- Generate the PDF from the persisted immutable receipt snapshot for every
  authorized download. Never persist rendered bytes or hashes.
- Existing and new receipts use the current deployed layout. Repeated downloads
  within one deployed layout version are deterministic by using the persisted
  receipt creation timestamp as PDF metadata.
- Generated PDFs use the one-page A4 reference layout with fixed
  `AEE GAMA` identification, the visible receipt number, a Brazilian-formatted
  payment statement, and the versioned bundled `sig.png` centered below it.
- Load and validate the immutable bundled signature once per application
  process; continue rendering the PDF itself on every authorized download.
- Return `application/pdf`, a safe `Content-Disposition` filename derived from
  `receiptNumber`, and `Content-Length` when known.
- Do not fetch mutable remote profile data while generating a PDF.

### Access And Errors

- Both operations require a valid administrator bearer token.
- An unavailable identifier returns `404 NOT_FOUND` without exposing internal
  keys or storage details.
- Unexpected errors use the canonical Problem shape; no partial PDF/HTML error
  body may be sent with `application/pdf`.

## Immutability Rules

- The receipt row has no update/delete application operations.
- Database permissions/application repositories expose insert/read only for
  receipt data.
- No rendered receipt representation is stored in the database.

## Acceptance Criteria

- Online receipt JSON matches the OpenAPI snapshot exactly.
- Later edits to child/guardian/plan/issuer configuration do not change it.
- Repeated downloads generate a valid deterministic PDF with safe headers.
- Route IDs/internal notes are not rendered as receipt content.
- Authentication and not-found/error responses are contract-compliant.
- Tests cover snapshot-only queries, bundled PDF signature behavior, on-demand
  generation, repeat download, authentication, and unavailable receipts.

## Non-Goals

- receipt editing/cancellation/deletion;
- sequential numbering or fiscal invoice issuance;
- frontend PDF generation;
- external object storage in the initial implementation.

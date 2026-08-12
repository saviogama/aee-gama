# Backend Spec 0008: Public Child History

Status: Draft

## References

- [`../../glossary.md`](../../glossary.md)
- [`../../api/openapi.yaml`](../../api/openapi.yaml)
- [`../../api/conventions.md`](../../api/conventions.md)
- [`../../adr/0004-backend-modular-structure.md`](../../adr/0004-backend-modular-structure.md)
- [`../../adr/0005-openapi-contract-first.md`](../../adr/0005-openapi-contract-first.md)
- Frontend behavior: [`../frontend/0008-public-child-history.md`](../frontend/0008-public-child-history.md)

## Goal

Expose a privacy-preserving, read-only financial history and owned receipts
through a child's current active public-link token.

## API Operations

- `getPublicChildHistory`
- `getPublicReceipt`
- `downloadPublicReceiptPdf`

## Access Rules

- Operations have no administrator authentication and must ignore/avoid setting
  session credentials.
- Resolve only a current active cryptographically random token.
- Invalid, malformed, revoked, replaced, and unavailable tokens return the same
  status, Problem code/body, headers, and timing-safe lookup path as practical.
- Receipt access additionally requires that the receipt belongs to a paid charge
  of the token's child. Token/receipt mismatch uses that identical generic `404`.
- Never include public tokens in logs, tracing attributes, analytics, exception
  messages, or response details.

## Public History Projection

Return only:

- current child name and guardian name;
- at most one current non-overdue `OPEN` charge, ordered by due date;
- all overdue `OPEN` charges ordered by due date ascending;
- paid charges that have receipts, ordered by payment date descending and then
  reference month descending;
- the allowlisted public charge/receipt summary fields in OpenAPI.

Never return canceled charges, phone numbers, dates of birth, public tokens,
internal IDs beyond receipt route identifiers, administrator account data,
notes, or plan-management fields.

Overdue is derived using the current Sao Paulo business date. Public history is
not paginated in the initial scope.

## Public Receipts

- Return the same immutable receipt snapshot used by authenticated receipt
  operations after ownership authorization, including only the optional issuer
  registration as issuer snapshot metadata.
- Generate the current PDF on demand from that authorized snapshot and use the
  same safe download headers as the authenticated endpoint.
- Receipt IDs are opaque route values and `receiptNumber` remains the visible
  identity.

## Security And Operational Requirements

- Use parameterized/indexed lookups and constant-shape not-found handling.
- Do not reveal whether token, child, or receipt was the failing resource.
- Apply deployment-level TLS, request-size limits, abuse monitoring, and rate
  limiting without logging bearer tokens.
- Unexpected errors return the generic `500` Problem and no internal detail.

## Acceptance Criteria

- A valid active token returns only its child's allowlisted projection.
- Revoked/replaced/invalid tokens and mismatched receipts are indistinguishable.
- Canceled/contact/internal data never appears.
- Current, overdue, and paid cardinality/order rules are deterministic.
- Public JSON/PDF receipts require ownership; snapshot content remains
  immutable while PDF presentation follows the current deployed layout.
- Tests use distinct sensitive fixture values and cover token lifecycle,
  mismatch, ordering, empty history, privacy fields, and errors.

## Non-Goals

- guardian login, PIN, verification code, or expiry;
- payment submission, disputes, cancellation, or editing;
- contact/document display;
- public analytics keyed by raw token.

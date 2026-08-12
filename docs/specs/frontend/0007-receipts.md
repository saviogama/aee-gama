# Spec 0007: Receipts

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

Allow the administrator to view and download immutable receipts generated from
confirmed payments.

## Routes

- `/admin/receipts/:receiptId`
- receipt access from paid monthly-charge details

## API Operations

- `getReceipt`
- `downloadReceiptPdf`

## Requirements

### Online Receipt

Display the immutable receipt snapshot:

- fixed issuer identification as `AEE Gama`;
- child name;
- guardian name;
- reference month;
- effective sessions;
- service description;
- amount;
- payment date;
- random receipt identifier;

The online receipt does not render a signature section. The downloaded
backend-generated PDF uses the approved bundled signature instead.

The receipt must not read current editable child, guardian, service-plan, or
issuer-registration data as a replacement for its snapshot.

### PDF

- Provide an explicit PDF download action.
- Preserve the same receipt identifier and content across repeated downloads.
- Show download progress and failure feedback.
- Do not regenerate a different receipt in the frontend.

### Presentation

- Use a print-friendly, restrained layout.
- Keep the online receipt understandable on desktop and mobile.
- Do not expose internal identifiers or administrative notes.

## Mock Scenarios

- complete receipt;
- receipt with and without optional issuer registration;
- PDF download success;
- PDF download failure;
- unavailable receipt.

## Acceptance Criteria

- Paid monthly charges link to their receipt.
- The online receipt contains all required payment snapshot fields, identifies
  the issuer as `AEE Gama`, and contains no signature section.
- Current profile edits do not appear as changes to the receipt.
- Repeated PDF downloads preserve the same receipt identity.
- Loading, unavailable, and download-error states are clear.
- Tests cover rendering, immutable snapshot use, and PDF download behavior.

## Non-Goals

- receipt editing;
- receipt cancellation;
- receipt numbering sequences;
- fiscal invoice issuance;
- frontend PDF generation.

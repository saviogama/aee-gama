# Spec 0008: Public Child History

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

Provide a mobile-first, read-only public page where a guardian can review the
child's current and historical financial information through a valid short link.

## Route

- `/p/:publicToken`
- `/p/:publicToken/receipts/:receiptId`

## API Operations

- `getPublicChildHistory`
- `getPublicReceipt`
- `downloadPublicReceiptPdf`

## Requirements

### Access

- Do not require login, PIN, password, expiration, or verification code.
- Read the random token from the route.
- Before requesting token-scoped data on initial load, participate in the
  application readiness check. Show the shared, non-technical loading screen
  until the API is available without triggering administrative authentication.
- Preserve the requested public URL while readiness is pending or retried.
- An invalid, revoked, or replaced token must show the same generic unavailable
  page.
- Do not reveal whether a child, guardian, or previous link exists.

### Content

Show:

- child full name;
- guardian name;
- current open monthly charge;
- overdue monthly charges;
- paid monthly-charge history;
- amount and due date for open or overdue charges;
- payment date for paid charges;
- online and PDF receipt access for paid charges.

The public history contains at most one non-overdue current open charge. The
API returns the current open charge first, overdue charges ordered by due date
ascending, and paid charges ordered by payment date descending, with reference
month descending as the tie-breaker.

Do not show:

- canceled monthly charges;
- guardian phone;
- documents;
- internal notes;
- administrator data;
- service-plan management information.

### Organization

Prioritize:

1. current open or overdue information;
2. paid history in reverse chronological order;
3. receipt actions.

Clearly distinguish that the system does not collect payments and only displays
the administrator's records.

### Receipt Access

- Open receipt details without administrative authentication.
- Download PDFs only when the receipt belongs to the token's child.
- Handle unavailable receipts with the same privacy-preserving behavior.
- Identify the online receipt issuer as `AEE Gama` and do not render an online
  signature section. Display the optional immutable issuer registration when
  present.

### Presentation

- Mobile-first and responsive for desktop.
- Apple-like light visual language.
- Readable without training or financial terminology.
- Use Brazilian Portuguese, BRL, and `dd/MM/yyyy`.

## Mock Scenarios

- valid link with current open charge;
- valid link with overdue charge;
- paid history with receipts;
- no current charge;
- empty paid history;
- invalid token;
- revoked token;
- receipt unavailable;
- API failure without sensitive details.

## Acceptance Criteria

- A valid link opens the child history without authentication.
- A public history or receipt request is not sent before initial application
  readiness succeeds.
- Current, overdue, and paid information are clearly separated.
- Canceled charges never appear.
- Every paid item can open and download its receipt.
- Invalid and revoked tokens use one generic unavailable state.
- No contact, document, administrator, or internal data is exposed.
- The page is usable on mobile and desktop.
- Tests cover valid history, empty states, privacy behavior, and receipt access.

## Non-Goals

- guardian login;
- payment submission;
- contact-data display;
- link expiration;
- PIN or verification codes;
- public cancellation or dispute actions.

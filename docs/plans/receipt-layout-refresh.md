# Receipt Layout Refresh Implementation Plan

Status: Implemented

Approval date: 2026-08-12
Completion date: 2026-08-12

Superseded in part on 2026-08-12 by
`docs/plans/backend/0009-on-demand-receipt-pdfs.md`: the approved layout is now
generated at download time for every stored receipt rather than only when a new
payment creates a receipt.

## References

- User-provided layout reference: `C:/Users/savio/Downloads/modelo.pdf`
- User-provided PDF signature: `C:/Users/savio/Pictures/sig.png`
- Specifications:
  - `docs/specs/frontend/0007-receipts.md`
  - `docs/specs/frontend/0008-public-child-history.md`
  - `docs/specs/backend/0005-payment-confirmation.md`
  - `docs/specs/backend/0006-receipts.md`
- Accepted ADRs:
  - `docs/adr/0001-frontend-domain-oriented-structure.md`
  - `docs/adr/0002-frontend-module-boundaries.md`
  - `docs/adr/0003-separate-frontend-presentation-and-behavior.md`
  - `docs/adr/0004-backend-modular-structure.md`
  - `docs/adr/0005-openapi-contract-first.md`
- Relevant code:
  - `frontend/src/domains/receipts/components/ReceiptView.tsx`
  - `frontend/src/domains/receipts/receipts.test.tsx`
  - `frontend/src/domains/public-history/components/PublicReceiptPage.tsx`
  - `frontend/src/domains/public-history/public-history.test.tsx`
  - `backend/src/receipts/application/receipts.service.ts`
  - `backend/src/receipts/infrastructure/receipt-pdf.ts`
  - `backend/src/receipts/infrastructure/receipt-pdf.spec.ts`
  - `backend/src/receipts/infrastructure/signature-image-loader.ts`
  - `backend/src/receipts/infrastructure/signature-image-loader.spec.ts`
  - `backend/nest-cli.json`

## Goal

Update the authenticated and public online receipt views so they identify the
issuer as `AEE Gama` and contain no signature section. Generate all new receipt
PDF artifacts with the A4 layout, hierarchy, payment sentence, spacing, and
centered signature treatment demonstrated by `modelo.pdf`, using the supplied
`sig.png` as the PDF signature.

## Non-Goals

- Changing receipt routes, API schemas, persisted receipt fields, payment rules,
  receipt identity generation, or download behavior.
- Rewriting already persisted immutable PDF artifacts. Existing receipts keep
  their original downloaded bytes; the new PDF layout applies to receipts
  created after deployment.
- Removing the existing professional snapshot or signature URL fields from the
  API/database contract.
- Making the supplied signature image configurable or editable through the UI.

## Current State

- Both authenticated and public receipt pages render
  `professional.name` as the heading and render a signature section with an
  image-or-typed-name fallback.
- The backend creates a valid stable A4 PDF, but it is a vertical list of fields
  and does not match the provided reference layout.
- PDF creation currently loads an optional remote signature URL from deployment
  configuration and draws a signature line and professional name.
- Receipt PDF bytes are generated during payment confirmation, hashed, and
  persisted immutably. Downloads return those exact stored bytes.
- The reference is a one-page A4 document. It places the receipt label and
  `AEE GAMA` at the upper left, the receipt identifier at the upper right, a
  three-line payment statement below, and the signature image centered below
  the statement.

## Assumptions

- “Visualização web” covers both online receipt routes: the authenticated admin
  view and the public guardian view.
- The online heading uses the exact casing `AEE Gama` requested by the user.
- The PDF follows the reference casing `AEE GAMA` and expresses the existing
  immutable snapshot as: guardian, BRL amount, payment date, reference month,
  and child name.
- The PDF formats amount, date, and reference month for Brazilian Portuguese;
  service description, session count, registration, and professional snapshot
  are not separately listed because the reference layout does not show them.
- The supplied `sig.png` is copied into the backend as a versioned runtime asset
  so PDF generation does not depend on the user's local filesystem after
  deployment.

## Open Decisions

None.

## Proposed Changes

### Online receipt presentation

- Replace the professional-name heading with the literal `AEE Gama` in both
  receipt presentations.
- Remove the complete signature section from both presentations while retaining
  the existing receipt data cards and download actions.
- Update focused tests and Storybook scenarios whose assertions or names still
  describe an online signature.

### Reference-aligned PDF generation

- Rebuild the one-page A4 composition in `receipt-pdf.ts` around the reference:
  subdued top labels, large `AEE GAMA` issuer name, right-aligned receipt
  number, readable wrapped payment statement, and centered signature image.
- Add small deterministic Brazilian-formatting and text-wrapping helpers inside
  the receipt PDF infrastructure rather than introducing a new dependency.
- Preserve deterministic metadata, stable bytes for identical inputs, random
  receipt identity, artifact hashing, and stored-byte downloads.

### Bundled signature asset

- Copy `sig.png` into the receipts infrastructure assets and configure the Nest
  build to copy it into `dist`.
- Change the signature loader to read and validate that bundled PNG for PDF
  creation. Keep the current JSON snapshot fields untouched because removing
  them would expand the public contract and persistence scope.
- Add focused loader/build coverage so source/test and compiled runtime paths
  resolve the same asset.

### Documentation synchronization

- Update the affected frontend and backend receipt specifications to state that
  online receipts have no signature section, online issuer display is fixed to
  `AEE Gama`, and newly generated PDFs use the bundled signature/reference
  layout.

## Contract Changes

None. Endpoint paths, schemas, stored columns, environment validation, and
download headers remain unchanged.

## Implementation Steps

1. Update the authenticated and public receipt components and their focused
   tests/stories. Expected outcome: both routes show `AEE Gama`, never render an
   online signature, and retain all other receipt/download behavior.
2. Add the supplied signature as a backend runtime asset and update the
   signature loader/build asset configuration. Expected outcome: PDF creation
   always receives the validated supplied PNG without a network request.
3. Recompose `receipt-pdf.ts` to match the reference layout and add focused PDF
   assertions for content, deterministic bytes, page count, and embedded image.
4. Synchronize the four affected receipt/payment specifications with the
   approved behavior.
5. Run focused frontend/backend checks, build both applications, generate a
   representative PDF fixture, render it to PNG, and inspect the entire page
   against `modelo.pdf` for alignment, wrapping, legibility, and signature
   fidelity.

## Verification

| Acceptance criterion                                            | Verification                                                                                                     |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Authenticated web receipt shows `AEE Gama` and no signature     | `npm test -- --run src/domains/receipts/receipts.test.tsx` from `frontend/`                                      |
| Public web receipt shows `AEE Gama` and no signature            | `npm test -- --run src/domains/public-history/public-history.test.tsx` from `frontend/`                          |
| New PDF matches the reference content/layout and uses `sig.png` | Focused Jest PDF/loader tests plus render the generated PDF with Poppler and inspect the resulting full-page PNG |
| PDF remains stable and valid                                    | Generate twice from identical input; compare bytes; reopen and assert one A4 page                                |
| Runtime asset is included in production output                  | `npm run build` from `backend/` and verify the copied PNG under `dist/`                                          |
| Frontend remains type/build safe                                | `npm run build` from `frontend/`                                                                                 |
| Backend remains format/lint/test safe                           | `npm run format:check`, `npm run lint`, focused Jest tests, and `npm run build` from `backend/`                  |

## Risks

- Long guardian or child names can overflow the payment sentence. Mitigation:
  wrap by measured font width and fail focused tests if content leaves the
  reference text area.
- The transparent/background appearance of the supplied PNG can dominate the
  page if scaled incorrectly. Mitigation: preserve aspect ratio, center within
  the reference bounds, and visually inspect the rendered output.
- Already stored PDFs do not change because artifact immutability is an accepted
  product constraint. Mitigation: state this explicitly in scope and apply the
  new layout only during new receipt creation.

## Expected Files

| Path                                                                       | Action           | Reason                                                 |
| -------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------ |
| `docs/plans/receipt-layout-refresh.md`                                     | Create           | Approved implementation record                         |
| `docs/specs/frontend/0007-receipts.md`                                     | Modify           | Synchronize authenticated online presentation          |
| `docs/specs/frontend/0008-public-child-history.md`                         | Modify           | Synchronize public online receipt presentation         |
| `docs/specs/backend/0005-payment-confirmation.md`                          | Modify           | Document fixed bundled PDF signature for new artifacts |
| `docs/specs/backend/0006-receipts.md`                                      | Modify           | Document reference-aligned PDF artifact behavior       |
| `frontend/src/domains/receipts/components/ReceiptView.tsx`                 | Modify           | Fixed web issuer and signature removal                 |
| `frontend/src/domains/receipts/receipts.test.tsx`                          | Modify           | Updated authenticated behavior coverage                |
| `frontend/src/domains/receipts/components/Receipts.stories.tsx`            | Modify if needed | Remove stale signature scenario                        |
| `frontend/src/domains/public-history/components/PublicReceiptPage.tsx`     | Modify           | Fixed public issuer and signature removal              |
| `frontend/src/domains/public-history/public-history.test.tsx`              | Modify           | Updated public behavior coverage                       |
| `frontend/src/domains/public-history/components/PublicHistory.stories.tsx` | Modify if needed | Remove stale signature scenario                        |
| `backend/src/receipts/infrastructure/assets/sig.png`                       | Create           | Versioned supplied PDF signature                       |
| `backend/src/receipts/infrastructure/signature-image-loader.ts`            | Modify           | Load the bundled signature                             |
| `backend/src/receipts/infrastructure/signature-image-loader.spec.ts`       | Modify           | Validate bundled-asset behavior                        |
| `backend/src/receipts/application/receipts.service.ts`                     | Modify           | Use bundled signature during PDF creation              |
| `backend/src/receipts/infrastructure/receipt-pdf.ts`                       | Modify           | Implement reference-aligned PDF layout                 |
| `backend/src/receipts/infrastructure/receipt-pdf.spec.ts`                  | Modify           | Verify layout content, validity, and stability         |
| `backend/nest-cli.json`                                                    | Modify           | Copy signature asset into production build             |

## Completion Record

### Changes

- Both authenticated and public online receipts now show `AEE Gama` and omit
  the complete signature section, including when the receipt snapshot contains
  a signature URL.
- New receipt PDF artifacts use the reference-aligned one-page A4 layout,
  Brazilian-formatted payment sentence, adaptive measured text wrapping, and
  the supplied `sig.png` as a bundled, centered signature image.
- The Nest production build copies the byte-identical signature asset into
  `dist`, and PDF generation no longer fetches the configured signature URL.
- Receipt/payment specifications and OpenAPI descriptions now distinguish
  retained signature URL metadata from current web/PDF presentation behavior.

### Verification

- `backend`: `npm test -- --runInBand` passed 27 suites and 72 tests.
- `backend`: focused PDF/signature tests passed 3 tests; `npm run lint` and
  `npm run build` passed; the compiled signature asset exists under `dist` with
  the expected 22,228-byte size.
- `backend`: focused Prettier checks passed for every changed backend file.
- `frontend`: authenticated receipt tests passed 5 tests; the two relevant
  public receipt/signature tests passed; `npm run lint` and `npm run build`
  passed.
- `frontend`: the full suite passed 84 of 85 tests. The remaining pre-existing
  public-history assertion expects old disclaimer copy that the unchanged
  `PublicChildHistoryPage` no longer renders.
- Backend and frontend `generate:api` and `check:api` passed.
- A representative PDF was generated from the compiled production code,
  reopened as a valid one-page A4 document, rendered at 144 DPI, and inspected
  against `modelo.pdf`. Header alignment, three-line statement, margins,
  signature dimensions/centering, and full-page legibility matched the
  reference without clipping or overlap.

### Plan Deviations

- Updated `docs/api/openapi.yaml` and regenerated both transport schema files.
  These files were not listed in Expected Files, but their stale typed-signature
  descriptions directly contradicted the approved presentation. No API shape
  or runtime contract changed.

### Unresolved Issues

- Full backend `npm run format:check` remains red on three unchanged files:
  `dashboard.service.spec.ts`, `dashboard-contract.spec.ts`, and
  `typeorm-dashboard-service-plan.query.ts`. Every backend file changed by this
  plan passes the focused Prettier check.
- Full frontend Vitest remains red on the unrelated stale disclaimer assertion
  described above; all receipt-specific cases pass.

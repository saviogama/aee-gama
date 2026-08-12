# Backend Spec 0005: Payment Confirmation

Status: Draft

## References

- [`../../glossary.md`](../../glossary.md)
- [`../../api/openapi.yaml`](../../api/openapi.yaml)
- [`../../api/conventions.md`](../../api/conventions.md)
- [`../../adr/0004-backend-modular-structure.md`](../../adr/0004-backend-modular-structure.md)
- [`../../adr/0005-openapi-contract-first.md`](../../adr/0005-openapi-contract-first.md)
- Frontend behavior: [`../frontend/0006-payment-confirmation.md`](../frontend/0006-payment-confirmation.md)

## Goal

Irreversibly record full payment of an open monthly charge and atomically create
its immutable receipt snapshot.

## API Operation

- `confirmMonthlyChargePayment`

## Persistence

- one payment per monthly charge, including actual payment date, exact decimal
  amount snapshot, and creation time;
- one immutable receipt snapshot per payment, including every `Receipt` field
  and its identity.

Use unique database constraints on payment charge ownership and receipt payment
ownership.

## Requirements

- Require a valid `OPEN` charge. Derived overdue remains eligible.
- Require `irreversibleConfirmation: true` and an ISO payment date no later than
  the current `America/Sao_Paulo` business date.
- Ignore no amount from the client: the payment always snapshots the charge's
  complete current amount.
- In one transaction, lock the charge, recheck state, create payment, change the
  charge to `PAID`, create the receipt snapshot, and return the exact
  `PaymentConfirmation` contract.
- Snapshot current child name, guardian name, service description, reference
  month, effective sessions, amount, payment date, configured optional issuer
  registration, and random receipt number.
- Do not generate or persist a PDF during payment confirmation. PDF creation is
  a download concern defined by Spec 0006.
- Optional issuer registration is deployment configuration copied into the
  receipt; later configuration changes do not alter existing receipts. Issuer
  display name and signature are fixed presentation assets, not snapshot data.
- The receipt route ID and visible receipt number are distinct random opaque
  values. Neither is sequential.
- Any failure rolls back charge, payment, and receipt together.
- Missing charges return `404`; paid/canceled or concurrent winners return
  `409 STATE_CONFLICT`; invalid date/consent returns `422`.

## Concurrency And Idempotency

- The operation is single-winner under concurrent submissions through row
  locking plus unique constraints.
- A second request never creates another payment/receipt and returns `409`.
- There is no client idempotency key in the current contract; retry after an
  unknown network outcome must reconcile by reading charge detail.

## Acceptance Criteria

- Today and past payment dates succeed; future dates fail by Sao Paulo date.
- Only the full current amount is recorded.
- Charge, payment, and receipt snapshot are created atomically without PDF I/O.
- Paid/canceled/concurrent submissions cannot duplicate payment or receipt.
- The returned receipt is an immutable snapshot independent of later edits.
- Tests cover validation, overdue eligibility, transaction rollback, concurrent
  confirmation, snapshot content, and receipt identity uniqueness.

## Non-Goals

- processing/collecting money, partial payments, refunds;
- editing/reversing/reconciling payments in the application;
- sequential/fiscal invoice numbering;
- frontend PDF generation.

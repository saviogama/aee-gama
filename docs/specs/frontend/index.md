# Frontend Specifications

Implement specs in dependency order unless an approved plan defines otherwise.

| Spec | Status | Depends on |
| --- | --- | --- |
| [0001 — Admin Authentication](./0001-admin-authentication.md) | Draft | Project bootstrap |
| [0002 — Admin Dashboard](./0002-admin-dashboard.md) | Draft | Authentication |
| [0003 — Children Management](./0003-children-management.md) | Draft | Authentication |
| [0004 — Service Plan Management](./0004-service-plan-management.md) | Draft | Children management |
| [0005 — Monthly Charge Management](./0005-monthly-charge-management.md) | Draft | Service plans |
| [0006 — Payment Confirmation](./0006-payment-confirmation.md) | Draft | Monthly charges |
| [0007 — Receipts](./0007-receipts.md) | Draft | Payment confirmation |
| [0008 — Public Child History](./0008-public-child-history.md) | Draft | Receipts and public links |

All specs use the OpenAPI contract under `docs/api/openapi.yaml`.

Mocks must intercept the network boundary and use the same operation contracts.

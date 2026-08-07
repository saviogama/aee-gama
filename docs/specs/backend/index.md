# Backend Specifications

Implement specs in dependency order unless an approved plan states otherwise.

| Spec                                                                    | Status      | Depends on                                           |
| ----------------------------------------------------------------------- | ----------- | ---------------------------------------------------- |
| [0001 — Admin Authentication](./0001-admin-authentication.md)           | Implemented | Project bootstrap                                    |
| [0002 — Children Management](./0002-children-management.md)             | Draft       | Authentication                                       |
| [0003 — Service Plan Management](./0003-service-plan-management.md)     | Draft       | Children management                                  |
| [0004 — Monthly Charge Management](./0004-monthly-charge-management.md) | Draft       | Service plans                                        |
| [0005 — Payment Confirmation](./0005-payment-confirmation.md)           | Draft       | Monthly charges                                      |
| [0006 — Receipts](./0006-receipts.md)                                   | Draft       | Payment confirmation                                 |
| [0007 — Admin Dashboard](./0007-admin-dashboard.md)                     | Draft       | Service plans, monthly charges, and payments         |
| [0008 — Public Child History](./0008-public-child-history.md)           | Draft       | Children/public links, monthly charges, and receipts |

Every spec implements the named operations in `docs/api/openapi.yaml`. Contract
changes must happen in OpenAPI before backend implementation and must keep the
frontend generated types current.

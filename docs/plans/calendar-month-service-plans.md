# Calendar-Month Service Plans Implementation Plan

Status: Approved

Approved: 2026-09-01

## References

- Specifications:
  - `docs/specs/backend/0003-service-plan-management.md`
  - `docs/specs/backend/0004-monthly-charge-management.md`
  - `docs/specs/backend/0007-admin-dashboard.md`
  - `docs/specs/frontend/0002-admin-dashboard.md`
  - `docs/specs/frontend/0004-service-plan-management.md`
  - `docs/specs/frontend/0005-monthly-charge-management.md`
- Domain language: `docs/glossary.md`
- API contract: `docs/api/openapi.yaml`
- ADRs:
  - `docs/adr/0001-frontend-domain-oriented-structure.md`
  - `docs/adr/0002-frontend-module-boundaries.md`
  - `docs/adr/0003-separate-frontend-presentation-and-behavior.md`
  - `docs/adr/0004-backend-modular-structure.md`
  - `docs/adr/0005-openapi-contract-first.md`
  - `docs/adr/0008-cloudflare-render-neon-deployment.md`
- Deployment runbook: `docs/deployment.md`
- Relevant code:
  - `backend/src/service-plans/`
  - `backend/src/monthly-charges/`
  - `backend/src/dashboard/`
  - `backend/src/time/business-calendar.ts`
  - `backend/src/database/migrations/`
  - `frontend/src/domains/service-plans/`
  - `frontend/src/domains/monthly-charges/`
  - `frontend/src/domains/dashboard/`
  - `frontend/src/shared/api/mocks/`
  - `scheduler/src/`

## Goal

Replace recurring/open-ended service plans with one plan per calendar month. A
plan is created from description and a current-month start date, ends on that
month's final day, stores at most one session per selectable calendar date, and
starts with BRL 0.00. After month-end, the scheduled closing job either creates
one immutable charge due on day 3 of the following month or ends the plan
without a charge when sessions or amount are zero.

Remove monthly confirmations, monthly pauses, recurring/end-month behavior,
planned-session defaults, and charge editing from the API, backend, frontend,
dashboard, persistence, mocks, tests, and UI copy. Preserve payment, receipt,
public-history, cancellation, archive, and authentication behavior compatible
with immutable closed charges.

Release the change to production, erase all production business data and
refresh sessions while preserving administrator rows and TypeORM migration
history, commit the complete change, push `main`, deploy all three applications,
and perform production smoke tests.

## Non-Goals

- Recurring plans, configurable final month, automatic next-month plan creation,
  proration, or plan templates.
- Multiple sessions on one calendar date or sessions outside the plan's date
  interval.
- Per-session pricing, zero-value charges, partial payments, payment reversal,
  or editing a generated charge.
- A persisted `OVERDUE` state or a second cron job for overdue transitions.
- Preserving or migrating existing production business history. The user
  explicitly authorized its deletion and declined a Neon snapshot.
- Changing administrator credentials, receipt layout, public-link security, or
  the daily 06:15 UTC scheduler cadence.

## Current State

- Plan creation accepts description, start date, optional end month, planned
  sessions, and a positive monthly default amount; it immediately creates the
  first charge.
- Plans may be open-ended and later months require confirmation or pause, backed
  by `monthly_service_decisions` and `monthly_pauses`.
- Charges snapshot planned/effective sessions and amount and expose a PATCH
  operation for unpaid edits.
- Due dates use a start-day anchor; overdue is already derived from
  `dueDate < current Sao Paulo business date`.
- The dashboard exposes pending confirmations and calculates expected revenue
  only from charges.
- The Cloudflare scheduler invokes
  `/api/internal/jobs/materialize-service-plans` daily at 06:15 UTC.
- Render automatically runs committed TypeORM migrations before starting the
  backend. The repository is on clean `main` at planning start.

## Assumptions

- "Current month" and all cutoffs use `America/Sao_Paulo`, regardless of client
  or server timezone.
- A start date may be before or after today when it belongs to the current month
  and is not that month's last day.
- Session dates may be in the future relative to today, but only from the start
  date through the immutable month-end date.
- A plan update sends the complete description, total amount, and selected date
  set; one transaction replaces the session set atomically.
- Total amount accepts nonnegative BRL values with exactly two decimals. Charge
  creation still requires a positive amount and at least one session.
- Plan cancellation is allowed only while the plan is active and still inside
  its editable date window. Cancellation never creates a charge.
- A generated charge is due on the third calendar day of the following month.
  The existing derived-overdue comparison makes it overdue at 00:00 on day 4.
- The scheduler keeps its retry and secret-authentication behavior but targets a
  renamed closing endpoint and validates the new result shape.
- The production database contains only disposable test business data. A
  separately guarded production-purge command preserves every row in
  `administrators` and the TypeORM migrations table, deletes
  `refresh_sessions`, and clears all domain tables before the incompatible
  migration runs.

## Open Decisions

None.

## Proposed Changes

### Contract And Domain Documentation

- Change `ServicePlanInput` to description plus start date only.
- Change `ServicePlanUpdateInput` to description, nonnegative total amount, and
  a unique array of session dates.
- Change `ServicePlan` to expose immutable start/end dates, total amount,
  session dates, and the derived effective-session count. Remove end month,
  planned sessions, default monthly amount, and due-day fields.
- Remove monthly confirmation/pause paths and schemas, monthly-charge PATCH,
  planned-session fields, and `pendingMonthlyConfirmations`.
- Rename the internal operation and path to closing terminology and return
  counts for charges created, plans ended, and plans ended without a charge.
- Regenerate both frontend and backend OpenAPI types and update contract tests.

### Persistence And Migration

- Add `service_plan_sessions` with plan ownership, a date value, timestamps, and
  a unique `(service_plan_id, session_date)` constraint.
- Replace service-plan planned/default/due-anchor columns with non-null
  month-end and nonnegative `total_amount`.
- Remove monthly decision/pause tables and the charge decision/planned-session
  columns. Add a unique charge-per-plan constraint.
- Add a guarded, explicit purge command that requires a fixed confirmation
  value, shows pre/post table counts, verifies at least one administrator before
  deletion, and transactionally deletes receipts, payments, monthly
  charge/decision/pause data, public links, plans, guardians, children, and
  refresh sessions in dependency order. It never targets administrators or
  TypeORM migration records.
- Add an incompatible TypeORM schema migration that first refuses to run when
  legacy business rows remain, then reshapes the verified-empty tables. This
  prevents accidental data deletion in local or unrelated databases. Its
  `down` can restore schema shape but cannot restore purged data.
- Update TypeORM entities, module registration, indexes, and query projections.

### Backend Plan Lifecycle

- Extend business-calendar helpers for last-day calculation, current-month and
  last-business-day validation, and a fixed next-month day-3 due date.
- Inject an application clock into plan creation/update/cancel/closing so tests
  can cover Sao Paulo boundary dates deterministically.
- Create plans without sessions or charges and derive month-end atomically.
- Replace plan updates and sessions inside one locked transaction; validate
  uniqueness and inclusive date bounds server-side.
- Block update/cancel after month-end even before the closing cron runs.
- Close each expired active plan under a row lock. Snapshot a charge only when
  session count and total amount are positive, then mark the plan ended in the
  same transaction. Otherwise mark it ended without a charge.
- Make closing idempotent and race-safe through plan state plus the unique
  charge-per-plan constraint.
- Keep archive behavior for ended/canceled plans and current-plan uniqueness.

### Charges, Payments, Receipts, And Public History

- Remove decision/pause services, controllers, repositories, DTOs, entities,
  and providers.
- Remove charge update handling and make charge projections omit planned
  sessions. Retain list/detail, open-charge cancellation, payment confirmation,
  receipts, and public history.
- Keep overdue derived from the Sao Paulo business date; the fixed day-3 due
  date yields open status on days 1-3 and overdue status from day 4 without a
  cron transition.
- Update payment/receipt/public-history tests and snapshots only where the
  removed planned-session field or new due date affects them.

### Dashboard

- Remove pending-confirmation metrics, queries, types, section, count, copy,
  mocks, and stories.
- Calculate expected revenue as non-canceled generated charges plus positive
  totals from active selected-month plans that have sessions and no charge.
  This shows provisional revenue before closing and prevents double counting
  after closing. Canceled plans and plans ended without a charge add zero.
- Preserve active-plan trend, received revenue, open/overdue/paid counts, and
  the remaining actionable lists.

### Frontend Plan Experience

- Split creation (description/start date only) from plan editing.
- Implement a dependency-free, accessible calendar grid for the one plan month.
  Disable dates before the plan start and outside the month; allow future dates
  through month-end; toggle at most one session per enabled day.
- Show selected-session count and a controlled `Valor total` BRL input starting
  at R$ 0,00. Save description, amount, and the full selected-date set together.
- Derive client-side date bounds for guidance, while treating backend validation
  and conflicts as authoritative.
- Make ended, canceled, archived, and post-cutoff active views read-only. Update
  cancel messaging to state that cancellation creates no charge.
- Remove every recurring/end-month/planned-session/monthly-default hint or
  control from forms, details, history, tests, and stories.

### Scheduler And Operations

- Keep `15 6 * * *`, timeout, retries, and secrets. Point the Worker to the new
  close endpoint, validate the new result shape, and rename materialization log
  events/types to closing terminology.
- Update the deployment runbook with the guarded production-purge command,
  preserved tables, forced sign-in after refresh-session deletion, provider
  deployment order, and verification queries. Do not add a snapshot step
  because the user explicitly declined it.
- Commit on `main`, run the guarded purge against the production Neon database,
  push `origin/main`, monitor Render and Cloudflare Pages, deploy the scheduler
  after the new backend is healthy, then run public and authenticated smoke
  tests plus an idempotent manual closing invocation.

## Contract Changes

- `POST /children/{childId}/service-plans` accepts only `description` and
  `startDate`; it no longer creates a charge.
- `PUT /service-plans/{servicePlanId}` atomically replaces `description`,
  `totalAmount`, and `sessionDates`.
- `ServicePlan` removes `plannedSessions`, `defaultMonthlyAmount`, `dueDay`, and
  nullable/open-ended semantics; it adds `totalAmount`, `sessionDates`, and
  `effectiveSessions`, and always returns `endDate`.
- The internal route becomes `POST /internal/jobs/close-service-plans` with
  operation `closeServicePlans` and a closing-result schema.
- Remove `/monthly-confirmations`,
  `/service-plans/{servicePlanId}/monthly-confirmations`, and
  `/service-plans/{servicePlanId}/monthly-pauses`.
- Remove `PATCH /monthly-charges/{monthlyChargeId}` and
  `MonthlyChargeUpdate`.
- `MonthlyCharge` removes `plannedSessions`; its effective sessions and total
  amount remain positive immutable snapshots.
- `DashboardSummary` removes `pendingMonthlyConfirmations`.
- Persisted schema adds dated plan sessions, changes plan financial fields,
  removes monthly decisions/pauses and planned charge sessions, and enforces at
  most one charge per plan.
- Production data contract: all business/auth-session rows are deleted;
  `administrators` and TypeORM migration history are preserved.

## Implementation Steps

1. Update `docs/api/openapi.yaml` first with the approved request/response,
   removed operations, closing endpoint, dashboard schema, validation bounds,
   and status codes. Regenerate frontend/backend types and update OpenAPI
   contract/security tests before application changes.
2. Add deterministic calendar helpers and tests for current month, month-end,
   leap years, last-day creation rejection, fixed day-3 due dates, and day-4
   overdue comparison.
3. Add and test the guarded production-purge command, then add the
   verified-empty schema migration and updated plan/session/charge entities.
   Prove that the purge preserves administrators/migration history and that the
   migration fails safely when legacy business rows remain.
4. Refactor service-plan creation, querying, atomic session replacement,
   cancellation, archive, closing, concurrency constraints, and the manual
   recovery command. Cover positive-charge, zero-session, zero-amount,
   canceled, cutoff, retry, and concurrent-closing paths.
5. Remove monthly decision/pause and charge-update backend code. Adapt immutable
   charge projections, payment/receipt/public-history integrations, and focused
   unit/PostgreSQL tests.
6. Refactor dashboard queries/service/contract to remove pending work and merge
   provisional plan totals with generated-charge totals without double count.
7. Update frontend API services/hooks/types/mocks, then implement the simplified
   create form, accessible session calendar, total/description editor, read-only
   states, and cancellation copy. Remove pending-confirmation and charge-edit UI.
8. Update frontend tests and stories for month/date bounds, future selections,
   one-session-per-day toggling, atomic save, zero defaults, cutoff conflicts,
   immutable charges, dashboard removal, and new revenue results.
9. Update the scheduler endpoint/result/log terminology and its retry/contract
   tests without changing cadence or secrets.
10. Synchronize deployment documentation, run all package checks and disposable
    database migration/start checks, inspect the complete diff, and verify that
    searches find no obsolete recurring/confirmation/pause/planned-session UI or
    API behavior outside historical implementation plans.
11. Commit the complete change on `main`. Run the guarded purge against the
    production Neon connection, verify preservation/deletion counts, and only
    then push `origin/main`. Monitor Render migration/start and Cloudflare Pages
    deployment; once the backend is healthy, deploy the scheduler Worker.
12. Sign in again as admin, exercise plan creation/edit/calendar/cancel paths,
    invoke closing twice to prove idempotency, verify charge due/overdue behavior
    and public history, and record deployment/smoke outcomes. Stop and report
    rather than reseeding or changing credentials if the preserved administrator
    cannot authenticate. Mark this plan `Implemented` only after every required
    release check succeeds.

## Verification

| Acceptance criterion | Verification |
| --- | --- |
| Only current-month first-through-penultimate start dates are accepted; creation on the last business day is rejected | Backend clock unit/service/PostgreSQL tests plus frontend form tests for 28/29/30/31-day months |
| End date is the last calendar day of the start month | Calendar helper tests covering leap/non-leap February and 30/31-day months; API response assertions |
| Creation accepts only description/start date and starts with zero sessions/amount without a charge | OpenAPI contract tests, service/PostgreSQL tests, frontend request/mocked UI tests |
| One session per enabled date, including future dates through month-end | Unique-constraint and validation tests; calendar interaction/accessibility tests |
| Description, total, and session set save atomically and become immutable after cutoff | Transaction rollback/concurrency tests, day-end clock tests, and UI conflict/read-only tests |
| Cancellation never generates a charge | Plan cancellation plus closing integration tests and UI warning assertions |
| Closing creates one charge only for positive sessions/amount and otherwise ends without charge | PostgreSQL closing tests for all combinations, repeat/concurrent invocations, and result counts |
| Charge is due on day 3 and overdue from day 4 without another cron | Calendar and query tests on days 1, 3, and 4; scheduler contains only the closing trigger |
| Charges cannot be edited but can still be paid or canceled while open | Absence of PATCH in OpenAPI; controller/service and frontend detail tests; payment/cancel regression tests |
| Confirmation, pause, recurring, end-month, planned-session, and pending-dashboard flows are completely removed | Contract/generated-type checks, focused `rg` audit, frontend/backend tests, and manual UI review |
| Expected revenue uses provisional active plans before closing and charges afterward without double count | Dashboard service/PostgreSQL tests for active, closed, canceled, zero, and canceled-charge cases |
| Scheduler keeps 06:15 UTC cadence and idempotently calls the new close endpoint | Scheduler unit/type/lint/dry-run checks and two production manual invocations |
| Production retains only administrator/migration rows among pre-release data and forces re-login | Guarded purge integration test, pre/post-purge counts, and successful fresh admin authentication |
| All deployables are healthy and integrated | Runbook release checks and authenticated/public production smoke tests |

### Commands

From `backend/` with Node.js 24:

```text
npm ci
npm run generate:api
npm run check:api
npm run check:deployment
npm run format:check
npm run lint
npm test
npm run build
npm run test:integration
```

Against a disposable PostgreSQL database with production-like variables:

```text
npm run migration:run:prod
npm run migration:run:prod
npm run check:production-start
```

From `frontend/` with Node.js 24 and production build variables:

```text
npm ci
npm run generate:api
npm run check:api
npm run check:functions
npm run format:check
npm run lint
npm test -- --run
npm run build
```

From `scheduler/` with Node.js 24:

```text
npm ci
npm test -- --run
npm run typecheck
npm run lint
npm run format:check
npm run deploy:dry-run
```

Repository audit:

```text
rg -n -i "monthly-confirmations|monthly-pauses|pendingMonthlyConfirmations|plannedSessions|defaultMonthlyAmount|endMonth|open-ended|recurring" docs/api backend/src frontend/src scheduler/src
git diff --check
git status --short
```

Expected matches are limited to explicit removal/non-goal documentation and
migration code that drops legacy database objects.

## Risks

- **Irreversible production deletion:** The guarded command intentionally
  destroys all non-administrator application data and refresh sessions.
  Mitigation: require an exact opt-in value, use explicit ordered SQL in one
  transaction, print/verify counts, never target `administrators` or the
  migrations table, and verify authentication after deploy. The user explicitly
  declined a snapshot, so no data rollback is available.
- **Destructive migration rollback:** Application rollback cannot restore
  purged data or old plan semantics. Mitigation: keep purge separate from
  migration, make migration refuse non-empty legacy data, fully verify on
  disposable PostgreSQL, run migrations twice, validate production startup, and
  complete backend/frontend/scheduler deployment as one maintenance release.
- **Provider rollout mismatch:** Pages, Render, and the Worker deploy
  independently, and the `main` push may start Pages and Render together.
  Mitigation: treat the rollout as a short maintenance window, monitor both
  automatic deployments, rely on the existing frontend backend-readiness state
  while Render starts, and deploy the Worker only after the new close endpoint
  is healthy.
- **Month-end races:** An update/cancel can race with closing. Mitigation: use
  the same plan row lock, authoritative Sao Paulo clock checks, and unique
  session/charge constraints.
- **Client clock disagreement:** Browser dates may differ from Sao Paulo.
  Mitigation: client bounds are guidance only; backend validation is
  authoritative and conflicts trigger refetch/read-only UI.
- **Provisional revenue double counting:** Active plan totals and generated
  charges overlap during transitions. Mitigation: include provisional totals
  only for active plans with no charge and test under one repeatable-read
  dashboard transaction.
- **Calendar accessibility/regression:** A custom calendar can be hard to use by
  keyboard or screen reader. Mitigation: semantic button grid, explicit selected
  states/labels, keyboard focus tests, and no new UI dependency.

## Expected Files

| Path | Action | Reason |
| --- | --- | --- |
| `docs/glossary.md` | Modify | Canonical monthly plan, session, charge, and due-date language |
| `docs/specs/backend/0003-service-plan-management.md` | Modify | New plan lifecycle and closing rules |
| `docs/specs/backend/0004-monthly-charge-management.md` | Modify | Remove decisions/updates and define immutable charges |
| `docs/specs/backend/0007-admin-dashboard.md` | Modify | Remove pending and define provisional revenue |
| `docs/specs/frontend/0002-admin-dashboard.md` | Modify | Remove pending section |
| `docs/specs/frontend/0004-service-plan-management.md` | Modify | New creation/calendar/edit experience |
| `docs/specs/frontend/0005-monthly-charge-management.md` | Modify | Immutable charge UI |
| `docs/api/openapi.yaml` | Modify | Canonical breaking API contract |
| `docs/deployment.md` | Modify | Destructive release and coordinated deployment checks |
| `docs/plans/calendar-month-service-plans.md` | Create/Modify | Approved plan and implementation/release record |
| `backend/src/openapi/generated/schema.ts` | Generate | Backend contract types |
| `frontend/src/shared/api/generated/schema.ts` | Generate | Frontend contract types |
| `backend/src/openapi/service-plans-contract.spec.ts` | Modify | New plan/closing contract assertions |
| `backend/src/openapi/monthly-charges-contract.spec.ts` | Modify | Removed decisions/PATCH and immutable charge contract |
| `backend/src/openapi/dashboard-contract.spec.ts` | Modify | Removed pending metric |
| `backend/src/time/business-calendar.ts` | Modify | Month-end/current-month/fixed due-date helpers |
| `backend/src/time/business-calendar.spec.ts` | Modify | Date and timezone boundaries |
| `backend/src/database/purge-domain-data.ts` | Create | Guarded production-only business-data purge |
| `backend/src/database/purge-domain-data.spec.ts` | Create | Preserve-admin/count/guard verification |
| `backend/src/database/migrations/<timestamp>-calendar-month-service-plans.ts` | Create | Verified-empty incompatible schema change |
| `backend/src/service-plans/infrastructure/service-plan.entity.ts` | Modify | New plan columns/constraints |
| `backend/src/service-plans/infrastructure/service-plan-session.entity.ts` | Create | Dated sessions persistence |
| `backend/src/monthly-charges/infrastructure/monthly-charge.entity.ts` | Modify | Immutable one-charge-per-plan schema |
| `backend/src/monthly-charges/infrastructure/monthly-decision.entity.ts` | Delete | Remove monthly confirmations |
| `backend/src/monthly-charges/infrastructure/monthly-pause.entity.ts` | Delete | Remove monthly pauses |
| `backend/src/service-plans/application/service-plans.service.ts` | Modify | Creation/date/update/closing behavior |
| `backend/src/service-plans/application/fixed-end-materializer.service.ts` | Delete/Rename | Replace materialization with plan closing |
| `backend/src/service-plans/application/monthly-decision-plan.query.ts` | Delete | Remove pending-decision support |
| `backend/src/service-plans/infrastructure/service-plans.repository.ts` | Modify | Atomic sessions and close transaction |
| `backend/src/service-plans/infrastructure/typeorm-monthly-decision-plan.query.ts` | Delete | Remove pending-decision query |
| `backend/src/service-plans/infrastructure/run-materializer.ts` | Delete/Rename | Manual closing recovery command |
| `backend/src/service-plans/api/service-plan-input.dto.ts` | Modify | New request validation |
| `backend/src/service-plans/api/service-plan-jobs.controller.ts` | Modify | Close endpoint |
| `backend/src/service-plans/service-plans.module.ts` | Modify | Provider/entity registration |
| `backend/src/service-plans/service-plan-queries.module.ts` | Modify | Remove decision query and update dashboard provider |
| `backend/src/service-plans/**/*.spec.ts` | Modify | Unit/contract behavior |
| `backend/src/service-plans/service-plans.postgres-spec.ts` | Modify | Transactions, constraints, and closing integration |
| `backend/src/monthly-charges/api/monthly-charges.controller.ts` | Modify | Remove decision and PATCH routes |
| `backend/src/monthly-charges/api/monthly-charge-input.dto.ts` | Modify/Delete | Retain only applicable input validation |
| `backend/src/monthly-charges/api/monthly-charge-query.dto.ts` | Modify | Remove pending query DTO |
| `backend/src/monthly-charges/application/monthly-charges.service.ts` | Modify | Immutable charge operations |
| `backend/src/monthly-charges/infrastructure/monthly-charges.repository.ts` | Modify | Remove decision/update persistence |
| `backend/src/monthly-charges/infrastructure/typeorm-monthly-charge-materializer.ts` | Modify/Rename | Create charge during close without decisions |
| `backend/src/monthly-charges/monthly-charges.module.ts` | Modify | Remove decision providers/entities |
| `backend/src/monthly-charges/**/*.spec.ts` | Modify | Charge regression and integration coverage |
| `backend/src/dashboard/application/dashboard.service.ts` | Modify | Remove pending and merge revenue inputs |
| `backend/src/dashboard/**/*.spec.ts` | Modify | Dashboard behavior |
| `backend/src/service-plans/application/dashboard-service-plan.query.ts` | Modify | Provisional revenue projection |
| `backend/src/service-plans/infrastructure/typeorm-dashboard-service-plan.query.ts` | Modify | Plan metrics/revenue SQL |
| `backend/src/monthly-charges/application/dashboard-monthly-charge.query.ts` | Modify | Remove decision metrics |
| `backend/src/monthly-charges/infrastructure/typeorm-dashboard-monthly-charge.query.ts` | Modify | Charge-only metrics SQL |
| `backend/src/payments/**/*.spec.ts` | Modify as needed | Immutable charge regression |
| `backend/src/receipts/**/*.spec.ts` | Modify as needed | Snapshot regression |
| `backend/src/children/**/*public*.spec.ts` | Modify as needed | Public charge projection regression |
| `backend/package.json` | Modify | Add guarded purge and rename manual materialization command |
| `frontend/src/domains/service-plans/components/ServicePlanForm.tsx` | Modify | Simplified create form/new editor boundary |
| `frontend/src/domains/service-plans/components/ServicePlanSessionCalendar.tsx` | Create | Accessible one-month session selection |
| `frontend/src/domains/service-plans/components/ServicePlanSection.tsx` | Modify | Current plan editor/cancel/read-only behavior |
| `frontend/src/domains/service-plans/components/ServicePlanDetailPage.tsx` | Modify | Calendar, totals, and immutable history |
| `frontend/src/domains/service-plans/{types,services,hooks,utils}/**` | Modify | New contract, date validation, and mutations |
| `frontend/src/domains/service-plans/service-plans.test.tsx` | Modify | Creation/calendar/lifecycle tests |
| `frontend/src/domains/service-plans/components/ServicePlans.stories.tsx` | Modify | New visual states |
| `frontend/src/domains/monthly-charges/components/MonthlyChargesPage.tsx` | Modify | Remove pending decisions |
| `frontend/src/domains/monthly-charges/components/MonthlyChargeDetailPage.tsx` | Modify | Remove charge editor/planned sessions |
| `frontend/src/domains/monthly-charges/{types,services,hooks,utils}/**` | Modify | Remove decision/update APIs |
| `frontend/src/domains/monthly-charges/monthly-charges.test.tsx` | Modify | Immutable charge behavior |
| `frontend/src/domains/monthly-charges/components/MonthlyCharges.stories.tsx` | Modify | Remove pending/edit stories |
| `frontend/src/domains/dashboard/**` | Modify | Remove pending section and queries |
| `frontend/src/shared/api/mocks/handlers.ts` | Modify | Match new contract and states |
| `frontend/src/shared/api/mocks/handlers.test.ts` | Modify | Mock contract verification |
| `scheduler/src/index.ts` | Modify | New close endpoint/result/logs |
| `scheduler/src/index.test.ts` | Modify | Scheduler contract/retry tests |

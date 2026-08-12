# Application Layout And Dashboard Polish Implementation Plan

Status: Approved
Approved: 2026-08-12

## References

- User request: application layout adjustments received on 2026-08-12
- Specifications: `docs/specs/frontend/0002-admin-dashboard.md`, `docs/specs/frontend/0003-children-management.md`, `docs/specs/frontend/0004-service-plan-management.md`, `docs/specs/frontend/0005-monthly-charge-management.md`, `docs/specs/backend/0007-admin-dashboard.md`
- API contract: `docs/api/openapi.yaml`
- ADRs: `docs/adr/0001-frontend-domain-oriented-structure.md`, `docs/adr/0002-frontend-module-boundaries.md`, `docs/adr/0003-separate-frontend-presentation-and-behavior.md`, `docs/adr/0005-openapi-contract-first.md`
- Relevant code: `frontend/src/styles/index.css`, `frontend/src/domains/auth/components/AdminShell.tsx`, `frontend/src/shared/utils/month.ts`, `frontend/src/domains/dashboard/`, `frontend/src/domains/children/`, `frontend/src/domains/service-plans/`, `frontend/src/domains/monthly-charges/`, `backend/src/dashboard/`, `backend/src/service-plans/`

## Goal

Improve visual hierarchy, field formatting, status recognition, and alignment across the authenticated application; reorganize the Dashboard into six consistent cards and four actionable sections; and expose the active-service-plan history needed by the new 12-month chart.

## Non-Goals

- Change monthly-charge persistence, payment rules, service-plan lifecycle rules, or authentication.
- Add a charting dependency, advanced reporting, exports, or forecasting.
- Redesign routes or unrelated screens.
- Change ISO date or decimal-money representations at API boundaries.

## Current State

- The top navigation uses small, tightly spaced, always-underlined links.
- Browser focus outlines are globally visible and field inputs do not have a unified subtle custom focus treatment.
- The three editable BRL fields accept free text in API decimal format such as `900.00`; displayed monetary values are mostly localized, with one remaining raw plan value.
- A shared `formatDate` already formats ISO calendar dates as `dd/MM/yyyy`, but child and service-plan details still render raw ISO dates.
- The Dashboard displays seven equal metrics in a 4+3 desktop grid. Its actionable sections are ordered pending, overdue, upcoming, recent.
- `openCharges` already counts every selected-month charge whose persisted status is `OPEN`; because overdue is derived from `OPEN`, the count already includes overdue charges. No backend correction is needed for this metric.
- The Dashboard API returns only the selected month's active-plan count, so it cannot render a 12-month trend without either 12 extra requests or a contract extension.
- `DashboardPage.tsx` and `dashboard.test.tsx` contain pre-existing user changes that remove the “Visão operacional” eyebrow; implementation must preserve them.

## Assumptions

- The 12-month chart ends at the Dashboard's selected reference month, so navigating months also moves the chart window.
- The chart is green when its last point exceeds the previous point, red when it is lower, and neutral slate when both are equal.
- Currency input treats typed digits as centavos: `1` becomes `R$ 0,01`, `100000` becomes `R$ 1.000,00`; pasted or typed non-digits are ignored. Forms continue to store and submit canonical decimal strings such as `1000.00`.
- Date inputs keep native ISO form values for reliable browser controls and API submission; all read-only dates shown as text use `dd/MM/yyyy`.
- “Cancelada = preto claro” is represented by a light neutral/slate background with dark text, consistent with the existing palette and readable contrast.
- The active-plan chart uses a dependency-free inline SVG with an accessible textual summary.

## Open Decisions

None.

## Proposed Changes

### Shared presentation and formatting

- Increase navigation gap, font size/weight, and underline offset in the admin shell.
- Replace native field outlines with a consistent, subtle custom focus-visible ring for text, date, number, checkbox, textarea, and select controls while retaining keyboard accessibility.
- Add shared pure helpers for BRL input formatting/parsing and a small controlled currency field adapter compatible with React Hook Form.
- Use the existing shared date formatter everywhere an API ISO date is rendered as text; keep native date values unchanged in forms.
- Add shared or local status-style mappings only where they prevent duplicated class logic.

### Dashboard

- Extend `DashboardSummary` in OpenAPI with exactly 12 ordered active-plan trend points, regenerate frontend/backend types, update mocks, and compute the points in the service-plan query within the existing repeatable-read Dashboard transaction.
- Keep `openCharges` unchanged because it already includes overdue charges; cover this meaning with an explicit backend test assertion.
- Render a first desktop row containing a larger active-plan card and an accessible SVG trend card, followed by four cards in this order: expected revenue, received revenue, open charges, paid charges for the reference month.
- Remove overdue and pending-confirmation metric cards.
- Add simple count badges to the “Cobranças vencidas” and “Confirmações pendentes” section headings using their authoritative section result totals/counts.
- Reorder sections to upcoming/overdue, then recent payments/pending confirmations.
- Apply transparent, light red, light green, and light amber actionable-item treatments to upcoming, overdue, recent, and pending items respectively.

### Children

- Align the search button with the search input without changing filter behavior.
- Give active/archived toggle buttons stable dimensions in both states.
- Style “Plano ativo” with a light green badge and keep “Sem plano ativo” neutral.
- Correct the archive-action alignment and render birth date with the shared formatter.

### Service plans and monthly charges

- Replace raw service-plan dates and the raw BRL detail value with shared localized formatters.
- Apply the controlled BRL input to service-plan create/edit, pending monthly confirmation, and monthly-charge edit forms; update validation copy and tests while preserving canonical API values.
- Add colored status pills to monthly-charge list items: paid green, open amber, overdue red, canceled neutral slate.
- Reorder detail cards to Status, Total amount, Payment, Planned sessions, Effective sessions, Due date, and tint the Status card using the same status mapping.

### Documentation

- Update the Dashboard frontend/backend specifications to document the operational 12-month active-plan trend and the revised card/section presentation.
- Keep the API contract and generated schemas synchronized. No ADR is required because the implementation follows existing boundaries and introduces no new architectural decision.

## Contract Changes

- Add an `ActiveServicePlanTrendPoint` schema with `month` and non-negative `count`.
- Add required `activeServicePlansTrend` to `DashboardSummary`, documented as 12 chronological months ending at the requested Dashboard month.
- No persisted schema, route, authentication, or mutation-contract changes.

## Implementation Steps

1. Update the Dashboard frontend/backend specs and OpenAPI schema; regenerate both TypeScript API schemas and update contract tests.
2. Extend the service-plan Dashboard query to calculate 12 lifecycle-aware monthly counts in chronological order inside the existing transaction; update unit/integration tests and frontend MSW fixtures.
3. Add and test shared BRL input helpers/component, then integrate them into all three editable money fields without changing API payload formats.
4. Update global focus styling, navigation typography/spacing, and remaining raw date/money displays.
5. Refactor Dashboard cards, SVG trend, section counters/order, and semantic action colors while preserving pre-existing user edits; update Dashboard tests and stories.
6. Apply the Children alignment, stable toggle, active-plan badge, archive alignment, and birth-date changes; update tests/stories.
7. Apply monthly-charge list status pills and detail-card order/status tint; update tests/stories.
8. Run focused tests, API synchronization checks, lint/format checks, and production builds for both applications; fix regressions and record results in this plan.

## Verification

| Acceptance criterion | Verification |
| --- | --- |
| Navigation has stronger typography, wider spacing, and underline breathing room | Frontend component assertion/class review and responsive browser inspection |
| Inputs use a custom focus treatment and retain keyboard focus visibility | CSS review plus keyboard browser inspection of representative text/date/checkbox/textarea fields |
| BRL fields accept digits only visually, format automatically, and submit canonical decimal values | Unit tests for parser/formatter and form integration tests for create/confirm/edit payloads |
| Read-only dates use `dd/MM/yyyy` throughout relevant screens | Shared formatter tests plus Children, Service Plan, Monthly Charge, Receipt, and Public History component tests/search review |
| Dashboard has 2 larger first-row cards and 4 ordered second-row cards | Dashboard test and desktop/mobile browser inspection |
| Trend returns and renders 12 chronological points with green/red/neutral direction | Backend query/service tests, contract tests, frontend Dashboard tests, and browser inspection |
| Open charges include overdue charges | Existing SQL semantics plus explicit mixed-state backend Dashboard test |
| Overdue and pending section headings show direct counts | Dashboard tests for populated and zero states |
| Dashboard actionable sections have requested order and colors | Dashboard DOM order/class assertions and browser inspection |
| Children controls and archive action are aligned; toggles remain stable; active-plan badge is green | Children tests and desktop/mobile browser inspection |
| Monthly-charge list and detail use status colors; cards have requested order | Monthly-charge component tests and browser inspection for all four states |
| API and generated schemas are synchronized | `npm run check:api` in `frontend` and `backend` |
| Frontend quality and production compilation pass | `npm test -- --run`, `npm run lint`, `npm run format:check`, `npm run build` in `frontend` |
| Backend quality and compilation pass | `npm test`, focused Dashboard integration test when PostgreSQL is available, `npm run lint`, `npm run format:check`, `npm run build` in `backend` |

## Risks

- Lifecycle counts across historical months can diverge if cancellation boundaries are handled differently from the selected-month metric. Mitigation: reuse the same start/end/cancellation predicates and test boundary months.
- Currency masking can move the caret unexpectedly during mid-string edits. Mitigation: use digit-as-centavo behavior, sanitize paste/input deterministically, and cover replacement/backspace flows.
- Strong status backgrounds can reduce text contrast. Mitigation: use Tailwind's light semantic palettes with dark matching text/borders and inspect all states.
- Native date controls vary by browser. Mitigation: keep native controls for entry and guarantee `dd/MM/yyyy` only for read-only textual presentation.

## Expected Files

| Path | Action | Reason |
| --- | --- | --- |
| `docs/plans/frontend-layout-and-dashboard-polish.md` | Create | Approved implementation record |
| `docs/specs/frontend/0002-admin-dashboard.md` | Modify | Document revised Dashboard and trend |
| `docs/specs/backend/0007-admin-dashboard.md` | Modify | Document historical metric contract |
| `docs/api/openapi.yaml` | Modify | Add active-plan trend response data |
| `frontend/src/shared/api/generated/schema.ts` | Regenerate | Synchronize frontend contract types |
| `backend/src/openapi/generated/schema.ts` | Regenerate | Synchronize backend contract types |
| `backend/src/service-plans/application/dashboard-service-plan.query.ts` | Modify | Expose plan trend metrics |
| `backend/src/service-plans/infrastructure/typeorm-dashboard-service-plan.query.ts` | Modify | Query lifecycle-aware 12-month counts |
| `backend/src/dashboard/application/dashboard.service.ts` | Modify | Return trend in summary |
| `backend/src/dashboard/application/dashboard.service.spec.ts` | Modify | Verify service aggregation |
| `backend/src/dashboard/dashboard.postgres-spec.ts` | Modify | Verify history and open/overdue semantics |
| `backend/src/openapi/dashboard-contract.spec.ts` | Modify | Verify generated contract |
| `frontend/src/shared/api/mocks/handlers.ts` | Modify | Mock trend response |
| `frontend/src/shared/api/mocks/handlers.test.ts` | Modify | Verify mock contract behavior |
| `frontend/src/shared/utils/currency.ts` | Create | Pure BRL input parsing/formatting |
| `frontend/src/shared/components/CurrencyInput.tsx` | Create | Reusable controlled currency field |
| `frontend/src/shared/utils/month.ts` | Modify | Harden/reuse localized date display behavior if needed |
| `frontend/src/styles/index.css` | Modify | Custom focus treatment and stable controls |
| `frontend/src/domains/auth/components/AdminShell.tsx` | Modify | Navigation hierarchy and spacing |
| `frontend/src/domains/dashboard/` | Modify | Cards, chart, sections, tests, stories |
| `frontend/src/domains/children/` | Modify | Alignment, badges, date, tests, stories |
| `frontend/src/domains/service-plans/` | Modify | Currency input and localized displays/tests |
| `frontend/src/domains/monthly-charges/` | Modify | Currency input, status visuals, card order/tests |

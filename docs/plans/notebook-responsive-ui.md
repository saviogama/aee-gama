# Notebook-Responsive UI Implementation Plan

Status: Implemented

Approved: 2026-09-02
Completed: 2026-09-02

## Completion Record

- Implemented a bounded, non-square session calendar with 36–40 px day cells
  and a responsive two-column editor header.
- Reduced responsive shell, page, card, form, dashboard, public-history, and
  receipt screen spacing while preserving print rules.
- Verification completed with 107 frontend tests, ESLint, Prettier, and the
  production build.
- Visually inspected the administrative shell at the available 1280×720 local
  browser viewport. The existing service-plan Storybook fixture remained in its
  loading state, so the calendar was additionally verified through component
  tests, generated CSS/build output, and DOM structure rather than claiming a
  completed Storybook visual pass.
- Plan deviations: exact scripted viewport switching was unavailable in the
  selected browser surface; no functional or contract deviation.
- Unresolved issues: the pre-existing service-plan Storybook fixture should be
  synchronized with the current mock contract in a separate maintenance change.

## References

- Specifications:
  - `docs/specs/frontend/0002-admin-dashboard.md`
  - `docs/specs/frontend/0004-service-plan-management.md`
  - `docs/specs/frontend/0005-monthly-charge-management.md`
- ADRs:
  - `docs/adr/0001-frontend-domain-oriented-structure.md`
  - `docs/adr/0002-frontend-module-boundaries.md`
  - `docs/adr/0003-separate-frontend-presentation-and-behavior.md`
- Relevant code:
  - `frontend/src/domains/auth/components/AdminShell.tsx`
  - `frontend/src/domains/service-plans/components/ServicePlanEditor.tsx`
  - `frontend/src/domains/dashboard/components/DashboardPage.tsx`
  - `frontend/src/domains/children/components/`
  - `frontend/src/domains/monthly-charges/components/`
  - `frontend/src/domains/public-history/components/`
  - `frontend/src/domains/receipts/components/`
  - `frontend/src/styles/index.css`

## Goal

Make the application materially denser and easier to use on common notebook
viewports, with a compact session calendar that remains fully visible without
excessive vertical scrolling while preserving mobile behavior, accessibility,
and the existing visual language.

## Non-Goals

- Redesigning branding, navigation structure, or business workflows.
- Changing backend behavior, API contracts, or persisted data.
- Creating a separate compact-mode preference.
- Reducing interactive targets below an accessible practical size.

## Current State

- The session calendar stretches to the full editor width and uses square day
  cells, making every week unnecessarily tall on notebook screens.
- The administrative shell applies desktop padding and vertical spacing at all
  non-print viewport sizes.
- Repeated cards, page headings, forms, dashboard panels, and lists generally
  use generous desktop spacing that accumulates vertically at 720–768 px tall.
- Responsive grids already exist and can be refined without new layout
  infrastructure.

## Assumptions

- Primary notebook verification targets are 1280×720 and 1366×768.
- Mobile remains supported from 320 px upward; compact notebook rules must not
  make touch controls impractically small.
- Desktop widths above the existing `max-w-6xl` remain visually unchanged
  except where a compact component has an intentional maximum width.

## Open Decisions

None.

## Proposed Changes

### Session calendar

- Constrain the calendar to a compact maximum width instead of stretching
  across the full editor.
- Use fixed/minimum accessible day-cell heights rather than width-driven square
  cells, keeping all month rows visible in a substantially shorter area.
- Keep weekday labels aligned, selected states obvious, and keyboard/focus
  behavior unchanged.
- Arrange description and total-value fields efficiently at notebook widths
  while retaining a single column on narrow mobile screens.

### Shared application shell

- Reduce header, navigation, and main-content padding at notebook/mobile
  breakpoints and retain comfortable spacing on larger screens.
- Keep navigation wrapping safe and prevent controls or account actions from
  overflowing.

### Administrative pages

- Normalize page-stack gaps, headings, card padding, form spacing, action rows,
  list items, and empty/error states to responsive compact values.
- Reduce unnecessary minimum heights in dashboard panels and improve grid
  breakpoints so notebook screens use available horizontal space sooner.
- Preserve readable hierarchy and avoid shrinking body text solely to gain
  space.

### Public and receipt views

- Apply the same responsive spacing principles where they do not affect print
  output.
- Preserve existing receipt print layout exactly.

## Contract Changes

None.

## Implementation Steps

1. Add focused responsive tests for the session editor's calendar structure and
   compact sizing hooks/classes without coupling tests to decorative details.
2. Refactor `ServicePlanEditor` into a compact calendar region with bounded
   width, non-square day cells, responsive field layout, and unchanged form
   behavior.
3. Tighten `AdminShell` header/navigation/content spacing and verify wrapping at
   mobile and notebook widths.
4. Audit and adjust the dashboard, children, plan, charge, payment, public
   history, and receipt components using existing Tailwind breakpoints and
   shared component classes.
5. Add or update component tests only where responsive markup or accessibility
   behavior changes.
6. Run automated frontend verification, then visually inspect representative
   routes at 1280×720, 1366×768, 390×844, and a large desktop viewport.
7. Correct overflow, clipping, focus visibility, and excessive page-height
   regressions found during visual verification.

## Verification

| Acceptance criterion | Verification |
| --- | --- |
| Entire session calendar is compact and usable on notebooks | Visual checks at 1280×720 and 1366×768 plus service-plan component tests |
| Calendar selection, count, save, and focus behavior remain correct | Existing and focused service-plan tests |
| Administrative screens use space efficiently without overflow | Representative route checks at notebook and mobile viewports |
| Mobile layout remains usable from 320 px | Responsive visual checks and overflow inspection |
| Receipt printing is unaffected | Production build and existing receipt tests/print styles review |
| No functional regression | `npm test`, `npm run lint`, `npm run format:check`, and `npm run build` in `frontend/` |

## Risks

- Excessive compaction can reduce touch usability. Keep interactive controls at
  practical minimum heights and preserve visible focus indicators.
- Broad spacing changes can affect rarely visited states. Verify loading,
  empty, error, confirmation, and populated states where fixtures exist.
- Receipt adjustments can leak into print output. Scope responsive screen
  changes outside print rules and verify the existing print classes.

## Expected Files

| Path | Action | Reason |
| --- | --- | --- |
| `frontend/src/domains/auth/components/AdminShell.tsx` | Modify | Compact responsive shell |
| `frontend/src/domains/service-plans/components/ServicePlanEditor.tsx` | Modify | Compact calendar and editor |
| `frontend/src/domains/service-plans/service-plans.test.tsx` | Modify | Preserve calendar behavior and accessibility |
| `frontend/src/domains/dashboard/components/DashboardPage.tsx` | Modify | Notebook-friendly cards and grids |
| `frontend/src/domains/children/components/*.tsx` | Modify as needed | Responsive forms, details, and lists |
| `frontend/src/domains/monthly-charges/components/*.tsx` | Modify as needed | Responsive charge screens |
| `frontend/src/domains/public-history/components/*.tsx` | Modify as needed | Responsive public screens |
| `frontend/src/domains/receipts/components/*.tsx` | Modify as needed | Screen density without print regression |
| `frontend/src/styles/index.css` | Modify | Shared responsive control sizing where justified |
| `docs/plans/notebook-responsive-ui.md` | Modify | Approval and completion record |

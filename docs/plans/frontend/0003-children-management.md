# Children Management Implementation Plan

Status: Implemented
Approval date: 2026-08-03
Completion date: 2026-08-03

## References

- Specification: `docs/specs/frontend/0003-children-management.md`
- Workflow and stack:
  - `docs/workflow.md`
  - `docs/stack.md`
- Domain and API:
  - `docs/glossary.md`
  - `docs/api/conventions.md`
  - `docs/api/openapi.yaml` operations `listChildren`, `createChild`,
    `getChild`, `updateChild`, `deleteChild`, `archiveChild`,
    `getChildPublicLink`, `regenerateChildPublicLink`, and
    `revokeChildPublicLink`
- Accepted ADRs:
  - `docs/adr/0001-frontend-domain-oriented-structure.md`
  - `docs/adr/0002-frontend-module-boundaries.md`
  - `docs/adr/0003-separate-frontend-presentation-and-behavior.md`
  - `docs/adr/0005-openapi-contract-first.md`
- Relevant code and configuration:
  - `frontend/package.json`
  - `frontend/src/app/routes/AppRoutes.tsx`
  - `frontend/src/app/providers/query-client.ts`
  - `frontend/src/domains/auth/components/AdminShell.tsx`
  - `frontend/src/domains/monthly-charges/**`
  - `frontend/src/shared/services/http.ts`
  - `frontend/src/shared/api/generated/schema.ts`
  - `frontend/src/shared/api/mocks/handlers.ts`
  - `frontend/src/shared/api/mocks/handlers.test.ts`
  - `frontend/src/test/setup.ts`
  - `frontend/src/styles/index.css`
  - `frontend/.storybook/preview.tsx`

## Goal

Provide a cohesive Brazilian Portuguese workflow under `/admin/children` where
an authenticated administrator can search and browse active or archived
children, see active-service-plan state, create or edit one child together with
exactly one embedded guardian, manage the child's public link, and permanently
delete or archive the child according to API eligibility without losing
financial or receipt history.

## Non-Goals

- Multiple guardians, guardian accounts, independent guardian CRUD, or guardian
  document/email fields.
- Service-plan creation or editing, financial-history editing, receipt editing,
  bulk import, child merging, or an unarchive operation not present in the API.
- Public guardian history/receipt pages; this plan manages only the
  administrator-facing public-link state.
- Client-side inference that child edits rewrite historical receipt snapshots.
- Backend implementation, a new production dependency, a generic CRUD/form
  framework, or an unrelated redesign of the authenticated shell.

## Current State

- Authentication, the protected `AdminShell`, TanStack Query, the shared Axios
  client, generated OpenAPI types, MSW, Storybook MSW integration, Tailwind,
  React Hook Form, Zod, and Testing Library are already available. No dependency
  addition is needed.
- `AppRoutes` currently exposes the dashboard and monthly-charge routes only.
  `AdminShell` has no navigation to children, and no `children` domain, child
  route component, child mock handler, or child test exists.
- The generated contract already contains all nine specified operations and the
  `Guardian`, `ChildInput`, `ChildSummary`, `ChildDetails`, `ChildPage`, and
  `PublicLink` transport types. `ChildInput` embeds one required guardian and
  contains no receipt-snapshot data.
- `listChildren` is page-based (`page`, `size`) and accepts `query` and an
  `archived` boolean defaulting to `false`. The contract does not define whether
  `archived=true` means archived-only or active-plus-archived.
- `ChildSummary.currentServicePlan` is optional and nullable even though the UI
  must reliably show active-plan presence. `ChildDetails` has no deletion-
  eligibility field, so the client can currently learn that history blocks
  deletion only after `deleteChild` returns `409`.
- `ChildDetails` embeds `publicLink`, while a separate `getChildPublicLink`
  operation returns the same shape. `PublicLink.shortUrl` is optional/nullable;
  the contract does not state its invariant with `active`, or what `createdAt`
  means after revocation. Regenerate/revoke document only `200` responses.
- Child mutations do not consistently document `401`, `404`, conflict, or
  unexpected-error responses. The shared `Problem` shape and corresponding
  reusable responses already exist, but the API document and relevant API
  conventions remain Draft and require approval before implementation.
- Existing frontend patterns place generated-type-backed API calls in domain
  services, TanStack Query/Router/form coordination in hooks, validation in
  Zod utilities, rendering in components, mutable network scenarios in shared
  MSW handlers, and route exports behind a domain barrel.
- ADR 0002 is malformed as an outer Markdown code fence, but its accepted
  dependency direction remains readable as `app -> domains -> shared`. This
  plan follows that rule and does not repair unrelated documentation.

## Assumptions

- User-facing copy, dates, statuses, confirmations, and errors use Brazilian
  Portuguese. Date-only birth values are handled as calendar dates and are not
  round-tripped through UTC timestamps.
- Search, archive mode, and page are server state represented in URL query
  parameters so results are linkable and browser history works. A changed
  search/archive mode resets `page` to zero; `size` remains the API default 20.
- Search is submitted explicitly or debounced before calling `listChildren`,
  never applied only to the current page in memory. Empty/whitespace search is
  omitted from the request.
- `currentServicePlan != null` means the child has an active service plan; the
  list does not import or implement the service-plan domain to calculate it.
- Archived children remain findable through the archived view and their details
  remain accessible and editable for profile corrections. No restore control is
  shown because no unarchive operation exists; public-link and archive/delete
  controls are read-only for archived children.
- Child and guardian names are trimmed before submission. Transport request and
  response models remain generated; Zod types describe form input only.
- A successful create navigates to the returned child's detail route and primes
  the detail/public-link caches. A successful update remains on details and
  refreshes the detail and affected list caches.
- `getChildPublicLink` is the authoritative independently refreshed query for
  the public-link panel. The embedded `ChildDetails.publicLink` may seed that
  cache after get/create/update, but link mutations update/invalidate both
  child-detail and public-link keys.
- Copy uses the browser Clipboard API and announces success or a recoverable
  failure. It is enabled only for an active non-null URL.
- Link regeneration and revocation use explicit in-page confirmation panels,
  consistent with current irreversible-action presentation. Both explain that
  the previous URL stops working immediately; controls are disabled while a
  mutation is pending.
- Permanent deletion and archive each require confirmation. Successful deletion
  removes child queries and navigates to the list. A `409` leaves all data in
  place and offers the archive action; successful archive invalidates lists and
  leaves a clear archived state before returning to the active list.
- Receipt snapshots are protected by contract scope: forms submit only
  `ChildInput`, and child UI never presents receipt fields as editable data.

## Open Decisions

None. Approval resolves the previously listed decisions as follows: `archived`
is active-only when false and archived-only when true; `ChildDetails.canDelete`
is required and remains race-safe through `deleteChild` `409`; validation stays
at the current contract minimums; archived records remain editable but have
read-only public-link/archive/delete controls; public links use required nullable
`shortUrl`, with `createdAt` describing the most recently generated link; and
the relevant draft API conventions are approved for this feature.

## Proposed Changes

### API contract and generated transport

- **Change:** Clarify archived filtering; make active-plan and public-link state
  deterministic; add deletion eligibility; document applicable `401`, `404`, `409`, `422`, and `500`
  responses for all nine operations; regenerate frontend API types.
- **Reason:** ADR 0005 requires stable generated transport and errors before UI,
  mocks, or tests depend on them.
- **Relevant files:** `docs/api/openapi.yaml`, `docs/api/conventions.md` and/or
  the specification when decisions alter documented behavior,
  `frontend/src/shared/api/generated/schema.ts`.
- **Applicable constraints:** Changes require explicit approval; preserve UUIDs,
  ISO date values, embedded single guardian, page metadata, `Problem` media
  type, and generated transport ownership.

### Children domain data and behavior

- **Change:** Add a `children` domain with a public barrel,
  generated-operation-backed services, stable list/detail/public-link query
  keys, TanStack Query hooks and mutation invalidation, URL-filter coordination,
  form-only Zod validation, and focused problem/field-error mapping.
- **Reason:** Separate network access, React orchestration, deterministic form
  logic, and presentation according to ADRs 0001-0003.
- **Relevant files:** `frontend/src/domains/children/{services,hooks,types,utils}/**`,
  `frontend/src/domains/children/index.ts`.
- **Applicable constraints:** Domain code imports only shared modules; app code
  imports the public barrel; components do not call Axios; transport types are
  not manually recreated; server state remains in TanStack Query.

### Child list

- **Change:** Implement a paginated `/admin/children` page with URL-backed name
  search and archived mode, explicit loading/error/retry/empty states, active-
  plan indicators, child-detail links, and a creation link.
- **Reason:** Make active and archived children findable without client-side
  filtering of a single page.
- **Relevant files:** children list components/hooks/services, tests, stories,
  and mock handlers.
- **Applicable constraints:** `listChildren` is authoritative; reset pagination
  after filter changes; preserve successful empty pages; use semantic labeled
  controls and Portuguese feedback.

### Create and edit form

- **Change:** Build one reusable presentation form driven by create/edit hooks
  for child name, calendar birth date, guardian name, and guardian phone. Map
  local Zod errors and contracted `fieldErrors`, prevent duplicate submission,
  and navigate/cache correctly on success.
- **Reason:** Both routes submit exactly one `ChildInput` with one embedded
  guardian and no historical receipt data.
- **Relevant files:** children form components, hooks, schema/error utilities,
  services, tests, and stories.
- **Applicable constraints:** React Hook Form plus Zod; generated request type at
  the service boundary; date-only handling; no independent guardian mutation;
  no speculative fields.

### Details and public-link management

- **Change:** Implement `/admin/children/:childId` with unavailable/loading/
  error/retry states, current profile and service-plan status, edit mode, and an
  independently refreshable public-link panel. Add copy feedback and confirmed
  regenerate/revoke mutations with deterministic cache updates.
- **Reason:** Keep profile edits and access-link lifecycle cohesive while using
  the dedicated link operations and protecting irreversible actions.
- **Relevant files:** child-detail/public-link components, hooks, services,
  tests, stories, and mock handlers.
- **Applicable constraints:** Explain immediate invalidation before confirmation;
  do not copy an inactive link; disable duplicate mutations; do not expose
  receipt snapshot fields; apply the approved archived-detail policy.

### Delete and archive workflow

- **Change:** Show eligibility-aware permanent deletion and archive controls,
  require confirmation, preserve the detail on all failures, and convert a
  `deleteChild` `409` into an explicit archive fallback without automatically
  archiving. Invalidate/remove list, detail, link, dashboard, and any public
  monthly-charge cache entries that can display child identity after success.
- **Reason:** Prevent data loss, respect server authority, and promptly remove
  stale child identity/status from operational views.
- **Relevant files:** children detail/action components, hooks/error mapping,
  the children barrel, public query-key interfaces from affected domains,
  tests, and mocks.
- **Applicable constraints:** Cross-domain invalidation uses public barrels, not
  domain internals; a conflict never discards cached detail/form state; archive
  is a separate deliberate mutation.

### Routing, shell navigation, mocks, and stories

- **Change:** Add protected child list/new/detail routes and a children
  navigation link to `AdminShell`. Extend resettable MSW state and handlers for
  all specified operations/scenarios, handler contract tests, children workflow
  tests, and focused Storybook stories.
- **Reason:** Make the workflow discoverable and exercise production behavior
  through the shared HTTP boundary.
- **Relevant files:** `frontend/src/app/routes/AppRoutes.tsx`,
  `frontend/src/domains/auth/components/AdminShell.tsx`, children domain files,
  shared mock handlers/tests/reset setup, and existing route/auth tests.
- **Applicable constraints:** Preserve authentication redirects/logout and
  existing dashboard/monthly-charge behavior; handlers use generated types and
  reset mutable state; application modules contain no mock branches.

## Contract Changes

- Clarify `listChildren.archived` semantics and document URL/query behavior.
- Make `ChildSummary.currentServicePlan` required and nullable so active-plan
  absence is explicit.
- Add required `ChildDetails.canDelete: boolean`; retain `409` on `deleteChild`
  for concurrent eligibility changes.
- Make `PublicLink.shortUrl` required and nullable, document its relationship to
  `active`, and define `createdAt` after revocation.
- Add complete documented `Problem` responses for all nine referenced
  operations, including not-found/conflict cases for link mutations where the
  backend can produce them.
- Frontend URLs gain `query`, `archived`, and `page` state under
  `/admin/children`; no persisted data, event, environment, or external-
  integration change is planned.

## Implementation Steps

1. Resolve every open decision; synchronize the specification/API conventions,
   update `docs/api/openapi.yaml`, regenerate
   `frontend/src/shared/api/generated/schema.ts`, and verify freshness. Expected
   outcome: archive, eligibility, validation, link-state, and error behavior is
   contract-defined before code. Dependencies: explicit decision and contract
   approval. Tests/documentation: targeted OpenAPI inspection and
   `npm run check:api`.
2. Add children generated-type aliases, API services for all nine operations,
   query keys, URL-filter parsing, Zod form schema, field-error mapping, and
   TanStack Query hooks/mutations. Expected outcome: behavior has a typed HTTP
   and state boundary with no rendering or mock concerns. Dependencies: Step 1.
   Tests: service parameters/bodies, URL canonicalization, validation, problem
   mapping, cache seeding, invalidation, and single-flight mutations.
3. Add deterministic resettable child fixtures and MSW handlers for populated,
   empty, searched, archived, paginated, create/update validation, unavailable,
   deletable/history-blocked, archive, and active/regenerated/revoked-link
   scenarios. Expected outcome: every operation and important error is available
   at the network boundary. Dependencies: Step 1. Tests: handler response/status,
   filtering/pagination, state transitions, and reset isolation.
4. Implement the child list page with URL-backed search/archive/page controls,
   plan-state indicators, creation/detail access, and explicit states. Expected
   outcome: list requirements work against server pagination and survive browser
   history. Dependencies: Steps 2-3. Tests/stories: populated, empty, loading,
   error/retry, search reset, archived filtering, pagination, and plan presence.
5. Implement the reusable child/guardian form and `/admin/children/new` create
   workflow. Expected outcome: invalid input does not request the API; one valid
   submission creates one child/guardian, exposes the generated active link,
   and opens details. Dependencies: Steps 2-3. Tests/stories: each field error,
   server field errors, duplicate prevention, success, and unexpected failure.
6. Implement child detail loading/unavailable states and edit behavior using the
   same form. Expected outcome: current child/guardian data is editable without
   receipt data entering form state; success updates relevant caches and
   archived behavior follows the approved decision. Dependencies: Steps 2-3.
   Tests/stories: load, unavailable/retry, prefill, changed data, validation,
   success, failure, and explicit absence of snapshot fields.
7. Implement the public-link panel with authoritative fetch, copy, created-time
   display, confirmed regenerate/revoke, mutation feedback, and cache
   reconciliation. Expected outcome: active, regenerated, revoked, clipboard-
   failure, and request-failure states remain deterministic. Dependencies:
   Steps 1-3 and 6. Tests/stories: copy payload/announcement, confirmation copy,
   cancellation, duplicate prevention, immediate old-link invalidation, and
   unavailable/error responses.
8. Implement eligibility-aware delete/archive actions and the conflict fallback.
   Expected outcome: deletion is never silently attempted when known ineligible;
   `409` preserves data and offers but does not trigger archive; confirmed
   archive removes the child from default lists while preserving history.
   Dependencies: Steps 1-3 and 6. Tests/stories: eligible delete, ineligible
   explanation, race conflict, fallback cancellation/success/failure, cache
   invalidation, and navigation.
9. Compose protected routes and shell navigation; add/update workflow, route,
   auth-shell, handler, and Storybook coverage without changing session
   behavior. Expected outcome: every specified route is discoverable, protected,
   deep-linkable, and absent from the catch-all. Dependencies: Steps 4-8.
10. Run the complete verification matrix and review key stories at desktop and
    320px. Expected outcome: generated contract, behavior, accessibility,
    responsive presentation, regressions, quality checks, production build, and
    Storybook build pass. Documentation: retain approved decisions in the spec,
    conventions, and contract.

## Verification

All commands run from `frontend/` unless otherwise stated.

| Acceptance criterion                                                               | Verification                                                                                                                                                                                       |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A child and guardian can be created in one form                                    | Integration test fills all four fields, submits once, asserts one `createChild` body with embedded `guardian`, generated active-link state, and navigation to returned details                     |
| A child can have only one embedded guardian                                        | Zod/service tests and form DOM inspection assert exactly one guardian group and one `ChildInput.guardian`; targeted review confirms no guardian route/service/mutation exists                      |
| List search and archived filtering work                                            | Route tests assert canonical URL, reset-to-page-zero, exact `listChildren` parameters, server-provided pages, active/archived results, pagination, empty states, and browser back/forward behavior |
| The list shows active-service-plan state and direct access                         | Populated-list test covers nullable plan state and asserts detail/create links resolve inside protected routes                                                                                     |
| Public-link copy, regeneration, and revocation are available from details          | Detail tests assert copy payload/status, creation-time rendering, confirmed mutations, returned state, cache reconciliation, and inactive copy suppression                                         |
| Irreversible link actions require clear confirmation                               | Tests assert no mutation before confirmation, immediate-invalidity Portuguese copy, cancel path, one pending request, success, and recoverable failure                                             |
| Delete conflicts are handled without losing data                                   | Tests return `409`, assert detail/form/cache remain, archive is offered but not automatic, then separately cover cancel, archive success, and archive failure                                      |
| Receipt snapshots are not treated as editable child data                           | Edit test and request assertion show only `name`, `birthDate`, and embedded guardian fields; source review confirms no receipt/snapshot field in form schema or `ChildInput` body                  |
| Tests cover form validation, creation, editing, archive fallback, and link actions | `npm test -- --run`; inspect named children and handler suites for every required workflow and mock scenario                                                                                       |
| Unavailable and API-error states are recoverable                                   | Network integration tests cover list/detail/link `404`, validation `422`, delete `409`, authenticated/unexpected errors, visible Portuguese feedback, and safe retries                             |
| API types and mocks follow the approved contract                                   | `npm run check:api`; handler tests exercise each of the nine operation paths, response shapes, filtering, pagination, errors, and resets                                                           |
| Existing behavior and quality remain intact                                        | `npm run lint`, `npm run format:check`, `npm test -- --run`, `npm run build`, `npm run build-storybook`, and repository-root `git diff --check`                                                    |

## Risks

- **The draft contract can force UI code to guess eligibility or state.**
  Mitigation: resolve and approve contract decisions before implementation and
  regenerate types first.
- **Search/filter changes can display stale pages or out-of-order results.**
  Mitigation: URL-canonical filters, filter-specific query keys, page reset, no
  client-only filtering, and delayed-response tests.
- **Deletion/archive races can lose context or trigger the wrong action.**
  Mitigation: server remains authoritative, `409` preserves cached/rendered
  data, archive requires a separate confirmation, and mutations are single-
  flight.
- **Public-link caches can expose a revoked URL after mutation.** Mitigation:
  authoritative link keys, immediate mutation-result cache writes/removal,
  detail invalidation, inactive-copy suppression, and old-URL tests.
- **Child edits can be mistaken for historical receipt edits.** Mitigation:
  form/request allowlisting through `ChildInput` and explicit absence tests.
- **Cross-domain invalidation can violate module boundaries.** Mitigation: expose
  only stable query keys through public barrels and never import another
  domain's internal files.
- **Stateful MSW fixtures can leak between scenarios.** Mitigation: deterministic
  fixture factories, explicit reset integrated with test setup, and handler
  isolation tests.

## Expected Files

Exact child-domain component filenames may be consolidated during implementation
without changing responsibilities, routes, behavior, or scope.

| Path                                                  | Action                           | Reason                                                      |
| ----------------------------------------------------- | -------------------------------- | ----------------------------------------------------------- |
| `docs/specs/frontend/0003-children-management.md`     | Modify after decisions           | Record approved behavior clarifications                     |
| `docs/api/conventions.md`                             | Modify after decisions if needed | Approve or clarify conventions consumed by the feature      |
| `docs/api/openapi.yaml`                               | Modify                           | Stabilize child operations, schemas, invariants, and errors |
| `frontend/src/shared/api/generated/schema.ts`         | Modify (generated)               | Synchronize approved transport types                        |
| `frontend/src/app/routes/AppRoutes.tsx`               | Modify                           | Add protected child list/new/detail routes                  |
| `frontend/src/domains/auth/components/AdminShell.tsx` | Modify                           | Add discoverable children navigation                        |
| `frontend/src/domains/auth/auth.test.tsx`             | Modify if needed                 | Preserve shell/session assertions with navigation           |
| `frontend/src/domains/children/index.ts`              | Create                           | Expose route pages and public cache contract                |
| `frontend/src/domains/children/components/**`         | Create                           | List, forms, details, actions, states, and stories          |
| `frontend/src/domains/children/hooks/**`              | Create                           | Router, Query, form, clipboard, and mutation coordination   |
| `frontend/src/domains/children/services/**`           | Create                           | Contracted child and public-link HTTP operations            |
| `frontend/src/domains/children/types/**`              | Create                           | Generated aliases and view-only state                       |
| `frontend/src/domains/children/utils/**`              | Create                           | Form validation, parsing, formatting, and error mapping     |
| `frontend/src/domains/children/children.test.tsx`     | Create                           | Child workflow unit/integration coverage                    |
| `frontend/src/shared/api/mocks/handlers.ts`           | Modify                           | Add resettable child fixtures and network handlers          |
| `frontend/src/shared/api/mocks/handlers.test.ts`      | Modify                           | Verify child handlers against approved contracts            |
| `frontend/src/test/setup.ts`                          | Modify                           | Reset mutable child mock state between tests                |
| `frontend/src/styles/index.css`                       | Modify if needed                 | Add only genuinely shared control/focus primitives          |

## Completion Report

### Changes

- Synchronized the approved child-management behavior in the frontend
  specification and OpenAPI contract, then regenerated the typed API schema.
- Added the children domain with contract-backed services, TanStack Query
  hooks, URL-backed filters, form validation/error mapping, list/create/detail
  routes, guardian editing, public-link lifecycle, and delete/archive actions.
- Added protected routing and shell navigation, resettable MSW fixtures and
  handlers for all nine child operations, network-bound handler tests, child
  workflow tests, and focused Storybook stories.

### Verification Results

- `npm run generate:api` — passed.
- `npm run check:api` — passed.
- `npm run lint` — passed.
- `npm run format:check` — passed.
- `npm test -- --run` — passed: 7 files, 34 tests.
- `npm run build` — passed.
- `npm run build-storybook` — passed with elevated filesystem access; the
  sandbox-only attempt failed before compilation on Storybook's cache manager
  bundle path.
- `git diff --check` — passed (only expected line-ending warnings).

### Plan Deviations

None.

### Unresolved Issues

None.

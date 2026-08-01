# Development Workflow

## Purpose

Separate planning from implementation.

The planning model creates a self-contained plan from the specification, applicable ADRs, and relevant code. Implementation starts only after explicit user approval.

The implementation model must be able to execute the plan without access to the planning conversation.

## Source Precedence

Use this order when instructions conflict:

1. Current user instructions
2. Approved implementation plan
3. Feature specification
4. Accepted ADRs
5. Existing project patterns
6. This workflow

Do not resolve conflicts silently.

---

## Phase 1: Planning

### 1. Load Context

Read:

1. `AGENTS.md`
2. `docs/index.md`
3. The target specification
4. Relevant accepted ADRs
5. Only the code needed to understand affected behavior, patterns, integration points, and tests

Do not scan the entire repository without a specific reason.

### 2. Validate The Specification

Confirm that the specification defines:

- expected behavior;
- scope and non-goals;
- acceptance criteria;
- relevant constraints;
- important errors and edge cases.

For material ambiguity:

- state the question;
- explain its impact;
- present reasonable options;
- recommend one option;
- wait for a decision.

Do not invent requirements.

### 3. Create The Plan

Create:

```text
docs/plans/<spec-name>.md
```

Use:

```text
Status: Draft
```

The plan must be concise, actionable, and self-contained.

```md
# <Feature Name> Implementation Plan

Status: Draft

## References

- Specification: `<path>`
- ADRs: `<paths>`
- Relevant code: `<paths>`

## Goal

Describe the expected observable outcome.

## Non-Goals

List explicitly excluded work.

## Current State

Summarize only findings that affect implementation.

## Assumptions

List non-material assumptions.

## Open Decisions

For each material unresolved decision:

- Question
- Impact
- Options
- Recommendation

Use `None` when empty.

## Proposed Changes

For each component:

- Change
- Reason
- Relevant files
- Applicable constraints

## Contract Changes

List changes to APIs, schemas, persisted data, events, configuration, or integrations.

Use `None` when empty.

## Implementation Steps

Provide ordered steps. Each step must identify:

- expected outcome;
- affected files or modules;
- dependencies;
- required tests or documentation.

## Verification

Map every acceptance criterion to a check.

| Acceptance criterion | Verification        |
| -------------------- | ------------------- |
| `<criterion>`        | `<test or command>` |

## Risks

List task-specific risks and mitigations.

Use `None` when empty.

## Expected Files

| Path     | Action                   | Reason     |
| -------- | ------------------------ | ---------- |
| `<path>` | Create / Modify / Delete | `<reason>` |
```

### 4. Review The Plan

Before requesting approval, confirm that the plan:

- follows all applicable ADRs;
- covers every acceptance criterion;
- includes relevant integration points and edge cases;
- defines sufficient verification;
- excludes unrelated work;
- contains no unresolved material decisions;
- can be executed without chat context.

### 5. Iterate

When feedback is received:

1. Update the plan file.
2. Resolve or update open decisions.
3. Adjust affected steps and verification.
4. Recheck the plan against the specification and ADRs.

Do not change previously approved decisions silently.

### 6. Approval Gate

Implementation requires explicit approval of the complete current plan.

Before implementation:

1. Set:

   ```text
   Status: Approved
   ```

2. Record the approval date.

3. Confirm that no material decision remains open.

Approval of one decision does not approve the entire plan.

---

## Phase 2: Implementation

### 1. Load Context

Read:

1. `AGENTS.md`
2. `docs/index.md`
3. The approved plan
4. Its referenced specification and ADRs
5. The relevant implementation files

Do not rely on prior conversation context.

### 2. Validate The Starting State

Before editing:

- confirm referenced code still exists;
- preserve changes made after approval;
- confirm the plan still matches the repository;
- run focused baseline checks when useful.

### 3. Execute The Plan

Follow the approved steps and scope.

During implementation:

- follow accepted ADRs and existing patterns;
- avoid unrelated refactors and speculative abstractions;
- update tests with behavior;
- update documentation when documented behavior changes.

Local decisions are allowed only when they do not change:

- requirements;
- architecture;
- public or persisted contracts;
- approved scope.

### 4. Handle Deviations

A minor deviation is allowed when required by repository details and it does not change scope, behavior, architecture, or contracts.

Record it in the final report.

Stop and request plan revision when new information would:

- conflict with an accepted ADR;
- change architecture or scope;
- alter an uncovered public, persisted, or external contract;
- require a significant new dependency;
- invalidate an approved step or verification strategy.

Do not redesign the solution silently.

### 5. Verify

Run all checks defined in the plan.

When a check fails:

1. Identify whether the change caused it.
2. Fix the implementation before weakening the check.
3. Report pre-existing or unresolved failures.

Do not claim checks were executed when they were not.

### 6. Complete

After implementation:

1. Set:

   ```text
   Status: Implemented
   ```

2. Record:
   - completion date;
   - plan deviations;
   - verification commands and results;
   - unresolved issues.

3. Update the specification or related documentation when required.

## Final Report

Include:

### Changes

What was implemented and the main affected components.

### Verification

Commands and results.

### Plan Deviations

Use `None` when empty.

### Unresolved Issues

Use `None` when empty.

# Prompts

## 1. Planning (Frontier model with high-level reasoning)

Plan the implementation of:

docs\specs\<area>\<spec.md>

Follow Phase 1 of docs/workflow.md.

Read the specification, its references, applicable ADRs, API conventions,
OpenAPI operations, and only the repository code relevant to the task.

Create or update:

docs/plans/<area>/<spec.md>

Do not implement application code.

Present the draft plan, assumptions, open decisions, and material tradeoffs for
review.

## 2. Review (Frontier model with high-level reasoning)

Revise the implementation plan at:

docs/plans/<area>/<spec.md>

Apply the decisions below, update affected implementation and verification
steps, and recheck the plan against the specification, OpenAPI contract, and
applicable ADRs.

Do not implement application code.

Decisions and corrections:

- <decision>
- <decision>

## 3. Implementation (Optimized model with medium-level reasoning)

The current implementation plan is approved.

First update its status to Approved and record the approval date.

After that, implement the approved plan:

docs/plans/<area>/<spec.md>

Follow Phase 2 of docs/workflow.md.

Read the approved plan and all specifications, ADRs, API contracts, and files
referenced by it.

Execute only the approved scope. Do not redesign or expand the solution.

Use the OpenAPI contract. Frontend implementations use network-level mocks;
backend implementations use isolated unit/integration fixtures and a real
PostgreSQL instance only where the approved verification requires it.

Run every verification defined in the plan.

If a material deviation is required, stop and report it instead of changing the
approved design silently.

After verification, update the plan status and provide the completion report
required by the workflow.

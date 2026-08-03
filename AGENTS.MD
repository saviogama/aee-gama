# Agent Instructions

## Documentation

- Treat [`docs/`](./docs/) as the source of truth for project architecture, workflows, and feature specifications.
- Before starting non-trivial work, read [`docs/index.md`](./docs/index.md) and [`docs/workflow.md`](./docs/workflow.md) before planning or implementation and identify the documents relevant to the task.
- Read [`docs/stack.md`](./docs/stack.md) for the current technology stack and dependency constraints.
- Read only the relevant ADRs, workflow sections, and specifications. Do not scan the entire documentation tree without a specific reason.
- Accepted ADRs define architectural constraints and must be followed.
- Implement a feature only when its specification is sufficiently defined for the requested work.
- If a specification conflicts with an accepted ADR, stop and report the conflict instead of choosing one silently.
- When a change introduces or modifies an architectural decision, update or create the corresponding ADR as part of the change.
- Keep documentation synchronized when implementation changes documented behavior, architecture, or workflow.

## General Rules

### Think Before Coding

- State assumptions, uncertainty, and meaningful tradeoffs explicitly.
- If a request has multiple reasonable interpretations, present them or ask before choosing.
- Push back when a simpler approach would satisfy the goal.
- Stop when confused. Name what is unclear and ask for clarification.

### Keep Changes Simple And Surgical

- Do not consider backward compatibility. Ignore legacy code/libraries.
- Use the minimum code that solves the approved goal.
- Touch only files needed for the request.
- Match the existing style and project patterns.
- Do not add speculative features, abstractions, configurability, or unrelated cleanup.
- Preserve user changes. Do not revert work you did not make.
- Remove only unused code created by your own change.

### Verify And Report

- Define success criteria for non-trivial work.
- Run focused checks that match the risk and scope.
- If verification fails, debug the implementation before weakening checks.
- Final responses should summarize what changed, how it was verified, and any unresolved issues.

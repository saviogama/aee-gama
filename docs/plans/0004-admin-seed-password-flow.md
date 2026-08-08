# Administrator Seed Password Flow Plan

Status: Implemented

Approval date: 2026-08-08
Completion date: 2026-08-08

Minimum password length adjusted from 12 to 5 characters by user request on
2026-08-08.

## References

- Relevant code: `backend/src/auth/infrastructure/seed-admin.ts`,
  `backend/src/auth/infrastructure/seed-administrator.ts`
- Operations guide: `README.md`

## Goal

Make `npm run seed:admin` securely prompt for and confirm the initial
administrator password in an interactive terminal, while preserving an
environment-variable path for non-interactive automation and reporting useful
errors.

## Non-Goals

- Resetting the password of an existing administrator.
- Persisting the initial password in an environment file.
- Changing login or password hashing behavior.

## Current State

- The database is reachable, migrations are current, and no administrator
  exists.
- Running the command without `ADMIN_SEED_PASSWORD` fails.
- Error logging prints only the exception class name, hiding the actionable
  message.

## Assumptions

- Interactive local provisioning runs in a TTY.
- CI and other non-interactive callers can supply `ADMIN_SEED_PASSWORD`.

## Open Decisions

None.

## Proposed Changes

- Resolve the password from `ADMIN_SEED_PASSWORD` when present.
- Otherwise prompt twice with terminal echo suppressed.
- Validate the minimum length before opening a database connection.
- Keep the existing idempotent create-only behavior.
- Log the safe exception message instead of only `Error`.

## Contract Changes

- `npm run seed:admin` becomes interactive when the password variable is absent
  and a TTY is available.
- Non-interactive execution without the variable fails with an actionable
  message.

## Implementation Steps

1. Extract password validation and resolution into a testable helper.
2. Integrate the helper and clear logging into the seed command.
3. Update unit tests and the operations guide.
4. Run focused and full backend checks.

## Verification

| Acceptance criterion | Verification |
| --- | --- |
| Environment password remains supported | Helper unit test |
| Interactive password is confirmed and hidden | Helper unit test plus TTY implementation review |
| Missing, short, or mismatched passwords are actionable | Helper unit tests |
| Existing seed behavior remains valid | Backend and PostgreSQL auth tests |

## Risks

- Terminal behavior varies by platform. Mitigation: use Node's TTY/readline
  APIs and retain the environment-variable automation path.

## Expected Files

| Path | Action | Reason |
| --- | --- | --- |
| `backend/src/auth/infrastructure/admin-seed-password.ts` | Create | Secure password resolution |
| `backend/src/auth/infrastructure/admin-seed-password.spec.ts` | Create | Focused behavior coverage |
| `backend/src/auth/infrastructure/seed-admin.ts` | Modify | Interactive flow and useful logging |
| `backend/src/auth/infrastructure/seed-administrator.ts` | Modify | Shared password validation |
| `README.md` | Modify | Simplified operator workflow |

## Execution Record

### Plan Deviations

- PostgreSQL test setup still expected a literal `DATABASE_URL` after the
  environment consolidation. It was updated to use the same database URL
  resolver as runtime before completing integration verification.

### Verification

- Password helper tests: 5 passed.
- Backend unit tests: 27 suites and 73 tests passed.
- PostgreSQL integration tests: 7 suites and 39 tests passed, including the
  seed command's idempotent non-interactive path.
- `npm run lint`: passed with zero warnings.
- `npm run build`: passed.
- `npm run format:check`: passed.
- Non-interactive command without a password: failed with the expected
  actionable message instead of the generic `Error` output.

### Unresolved Issues

None.

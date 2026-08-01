# Spec 0001: Admin Authentication

Status: Draft

## References

- [`../../glossary.md`](../../glossary.md)
- [`../../api/openapi.yaml`](../../api/openapi.yaml)
- [`../../api/conventions.md`](../../api/conventions.md)
- [`../../adr/0001-frontend-domain-oriented-structure.md`](../../adr/0001-frontend-domain-oriented-structure.md)
- [`../../adr/0002-frontend-module-boundaries.md`](../../adr/0002-frontend-module-boundaries.md)
- [`../../adr/0003-separate-frontend-presentation-and-behavior.md`](../../adr/0003-separate-frontend-presentation-and-behavior.md)
- [`../../adr/0005-openapi-contract-first.md`](../../adr/0005-openapi-contract-first.md)

## Goal

Provide a secure administrative login and authenticated application shell for
the single initial administrator.

## Routes

- `/login`
- authenticated admin routes under `/admin`

## API Operations

- `loginAdmin`
- `refreshAdminSession`
- `logoutAdmin`
- `getCurrentAdmin`

## Requirements

### Login

- Present username and password fields.
- The expected initial username is `admin`.
- Validate required fields before submission.
- Do not expose whether the username or password was incorrect.
- On success, store the access token only in memory and redirect to `/admin`.
- Session renewal must rely on the refresh-token cookie.
- Do not implement registration, password recovery, or password change.

### Session

- Protect all `/admin` routes.
- On initial application load, restore the session through the API.
- When an access token expires, attempt one session refresh before redirecting.
- If refresh fails, clear local session state and redirect to `/login`.
- Logout must call the API, clear local session state, and redirect to `/login`.

### UI

- Use a focused Apple-like light interface.
- Show explicit loading, invalid-credentials, and unexpected-error states.
- Prevent duplicate submissions.
- Preserve no password value after a failed or completed attempt.

## Mock Scenarios

- valid login;
- invalid credentials;
- unexpected server error;
- successful session refresh;
- expired or invalid refresh session;
- successful logout.

## Acceptance Criteria

- Unauthenticated users cannot access admin routes.
- Valid credentials open the admin application.
- Invalid credentials display a generic error.
- A valid refresh session restores access after reload.
- A failed refresh returns the user to login.
- Logout ends the local session.
- Tests cover login, route protection, refresh failure, and logout.

## Non-Goals

- user registration;
- multiple administrators;
- password recovery;
- password change;
- role-based access control.

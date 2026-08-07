# Backend Spec 0001: Admin Authentication

Status: Implemented

## References

- [`../../glossary.md`](../../glossary.md)
- [`../../api/openapi.yaml`](../../api/openapi.yaml)
- [`../../api/conventions.md`](../../api/conventions.md)
- [`../../adr/0004-backend-modular-structure.md`](../../adr/0004-backend-modular-structure.md)
- [`../../adr/0005-openapi-contract-first.md`](../../adr/0005-openapi-contract-first.md)
- [`../../adr/0006-node-nestjs-backend.md`](../../adr/0006-node-nestjs-backend.md)
- Frontend behavior: [`../frontend/0001-admin-authentication.md`](../frontend/0001-admin-authentication.md)

## Goal

Authenticate the single initial administrator and provide a short-lived bearer
session renewed through a rotating HttpOnly refresh cookie.

## API Operations

- `loginAdmin`
- `refreshAdminSession`
- `logoutAdmin`
- `getCurrentAdmin`

## Persistence

Persist:

- one administrator with unique username and a strong password hash;
- refresh sessions containing only a token hash, administrator ID, expiry,
  creation time, rotation/revocation time, and minimal audit metadata.

Never persist or log plaintext passwords, access tokens, or refresh tokens.

## Requirements

### Provisioning

- The initial username is `admin`.
- Provision the administrator through an explicit idempotent seed command using
  deployment-supplied credentials; do not ship a default production password.
- Re-running provisioning must not overwrite an existing password silently.

### Login

- Compare credentials using a password-hashing algorithm intended for password
  storage.
- Return the same `401 UNAUTHORIZED` Problem for unknown usernames and invalid
  passwords.
- On success, issue a 15-minute signed access token and a cryptographically
  random refresh token.
- Store only the refresh-token hash and set the plaintext token in an HttpOnly,
  SameSite=Lax cookie scoped to `/api/auth`; use `Secure` outside local HTTP.

### Refresh And Logout

- A valid refresh rotates the token atomically: revoke the presented session,
  create its replacement, set the new cookie, and return a new access token.
- Expired, revoked, reused, or malformed refresh tokens return the same generic
  `401` and clear the cookie.
- Logout revokes the current refresh session when present, clears the cookie,
  and remains idempotent from the client's perspective.

### Protected Access

- All administrative operations require a valid Bearer access token unless the
  OpenAPI operation explicitly declares `security: []` or refresh-cookie auth.
- `getCurrentAdmin` returns the administrator identified by the access token.
- Authentication errors use `application/problem+json` and never expose token,
  hash, account existence, or internal exception details.

## Transaction And Concurrency Rules

- Login session creation, refresh rotation, and logout revocation are
  transactionally consistent.
- One refresh token can succeed at most once. Concurrent reuse returns a
  generic `401` for the loser and must not produce two valid descendants.
- A uniqueness/lineage constraint prevents duplicate active representations of
  the same refresh token.

## Acceptance Criteria

- Valid administrator credentials return the exact `AuthSession` contract and
  a refresh cookie.
- Invalid credentials are indistinguishable.
- Refresh rotates the cookie and invalidates the previous token.
- Logout revokes the session and clears the cookie.
- Bearer protection applies to every administrative operation.
- Access and refresh secrets never appear in logs or persisted plaintext.
- Tests cover login, generic failure, expiry, rotation/reuse, logout,
  `getCurrentAdmin`, and missing/invalid bearer authentication.

## Non-Goals

- registration, multiple administrators, roles, password recovery/change;
- social login or external identity providers;
- browser storage of access tokens;
- long-lived bearer access tokens.

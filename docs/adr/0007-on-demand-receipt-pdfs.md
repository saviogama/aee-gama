# ADR 0007: Generate Receipt PDFs on Demand

Status: Accepted
Date: 2026-08-12

## Context

Receipt rows already persist an immutable business snapshot containing every
value needed to render a receipt. The initial implementation also generated a
PDF during payment confirmation and stored the complete binary plus a SHA-256
hash in PostgreSQL.

Persisting the rendered representation duplicates the durable receipt content,
increases database storage and backup cost, couples payment success to document
rendering, and prevents layout improvements from appearing when an existing
receipt is downloaded.

## Decision

The immutable receipt row is the only durable source of truth for receipt
content. Generate a one-page PDF synchronously when an authorized download is
requested.

- Do not store PDF bytes, hashes, layout versions, or rendered receipt files in
  PostgreSQL.
- Drop the existing `receipt_artifacts` table and its contents through a
  committed TypeORM migration.
- Keep receipt snapshot fields and receipt identity immutable.
- Persist only receipt business fields consumed by supported presentations;
  issuer name is the fixed `AEE Gama` presentation literal and only the
  optional issuer registration is snapshotted.
- Generate authenticated PDFs from the receipt snapshot after receipt lookup.
- Generate public PDFs only after token, child ownership, paid-state, and
  receipt authorization succeed.
- Use the persisted receipt `created_at` timestamp as PDF creation/modification
  metadata so repeated downloads are deterministic within a deployed layout
  version.
- Keep the versioned bundled signature and PDF layout implementation inside the
  receipts module. Read and validate the immutable signature asset once per
  process, sharing that result across downloads.
- Do not cache rendered PDFs until measured download volume justifies it.

## Consequences

### Positive

- PostgreSQL stores no binary receipt documents or document hashes.
- Existing and new receipts receive the current deployed layout immediately.
- Payment confirmation no longer performs PDF or signature-file I/O.
- After the first process-level load, PDF downloads perform no signature-file
  I/O.
- Receipt business immutability remains independent from presentation changes.
- A PDF rendering failure affects only the download request, not payment
  recording.

### Negative

- Each PDF download consumes application CPU to render the document.
- Replacing the bundled signature requires a process restart, which is already
  part of deploying versioned assets.
- Repeated bytes are stable only within the same deployed layout/runtime, not
  across layout releases.
- The migration permanently discards historical PDF binaries; rolling it back
  recreates only an empty artifact table.

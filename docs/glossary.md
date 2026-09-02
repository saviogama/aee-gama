# Domain Glossary

Status: Draft

This glossary defines the product language used by specifications, API contracts,
frontend copy, and implementation.

Do not introduce alternative domain terms without updating this document.

## Administrator

The single authenticated user who manages children, service plans, monthly
charges, payments, receipts, and public links.

The initial scope supports one administrator with the username `admin`.

## Child

A child receiving AEE services.

A child:

- has exactly one guardian;
- may have at most one active service plan;
- owns the financial and receipt history shown through the public link.

## Guardian

The adult responsible for a child.

A guardian contains only:

- name;
- phone number.

A guardian belongs to exactly one child and has no authenticated account.

## Service Plan

API and code term for **atendimento**.

A service plan is the service arrangement for one child in one calendar month.
It contains:

- a free-text description;
- a start date;
- an end date fixed to the last calendar day of the start month;
- zero or more unique session dates;
- a total amount, initially BRL 0.00.

A child may have only one active service plan.

The administrator creates a new plan manually for each month. Plans do not
recur and have no configurable end month. Creation is allowed only for the
current `America/Sao_Paulo` business month, using any start day from the first
through the penultimate calendar day. No plan may be created on the last
business day of the month.

While the plan is active and its end date has not passed, the administrator may
edit its description and total amount and toggle at most one session on each
date from the start date through the end date. Future dates inside that interval
are allowed. After the end date, plan content is immutable.

## Monthly Charge

API and code term for **mensalidade**.

A monthly charge is the financial record for one service month. It contains:

- reference month;
- effective sessions counted from the plan's session dates;
- total amount;
- due date;
- status.

A monthly charge is created only after its plan month ends and only when the
plan has at least one session and a strictly positive total amount. Otherwise,
the plan ends without a charge.

The charge is an immutable snapshot of the closed plan. Effective sessions and
total amount cannot be edited on the charge. A paid monthly charge is immutable;
an open charge may only be paid or canceled.

## Due Date

The date by which a monthly charge is expected to be paid.

Every monthly charge is available as open after the closing job runs on the
first day of the following month and is due on that month's third calendar day.
It remains non-overdue on days 1, 2, and 3 and becomes overdue at 00:00 on day 4
in `America/Sao_Paulo`.

Examples:

- a September plan closes on September 30 and its charge is due on October 3;
- a February plan closes on February 28 or 29 and its charge is due on March 3.

## Open

A monthly charge that has not been paid or canceled.

An open charge becomes overdue when its due date is before the current business
date. Overdue is derived behavior, not a separate persisted status.

## Overdue

An unpaid and uncanceled monthly charge whose due date has passed.

## Payment

The manual confirmation that the administrator received the full amount of a
monthly charge.

A payment:

- is always integral;
- records the actual payment date;
- cannot use a future date;
- cannot be reversed or edited through the application;
- makes the monthly charge immutable;
- generates an immutable receipt.

The UI must clearly warn that payment confirmation is irreversible.

## Receipt

An immutable record generated when payment is confirmed.

A receipt contains a snapshot of:

- business or professional identification;
- child identification;
- guardian identification;
- reference month;
- effective sessions;
- service description;
- amount;
- payment date;
- random receipt identifier;
- signature or signature image.

A receipt may be regenerated or downloaded again without changing its identifier
or content.

## Canceled Monthly Charge

An unpaid monthly charge canceled by the administrator.

Cancellation is irreversible. Canceled charges remain visible to the
administrator and never appear in the public area.

## Ended Service Plan

A service plan whose calendar month was closed by the scheduled job.

The closing job creates at most one monthly charge and then ends the plan. A
plan with zero sessions or zero total amount ends without a charge.

Existing open or overdue charges remain unchanged.

## Canceled Service Plan

A service plan intentionally stopped before its calendar-month end.

Cancellation prevents charge creation and preserves the canceled plan only as
administrative history.

## Archived Record

A child or service plan hidden from the main operational views while preserving
its history.

Permanent deletion is allowed only before financial history exists.

## Public Link

A short, random, unguessable link generated for a child and manually shared with
the guardian.

A child has at most one active public link.

The administrator may:

- copy it;
- regenerate it;
- revoke it;
- view its creation date.

Regeneration or revocation immediately invalidates the previous link.

The link has no PIN, password, expiration, or verification code.

## Public History

The read-only page available through a valid public link.

It shows:

- child name;
- guardian name;
- current open monthly charge;
- overdue monthly charges;
- paid monthly charge history;
- values and payment dates;
- online and PDF receipts for paid charges.

It does not show:

- canceled monthly charges;
- phone numbers;
- documents;
- internal administrator data;
- internal notes.

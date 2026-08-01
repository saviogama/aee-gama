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

A service plan is the ongoing service arrangement for a child. It contains:

- a free-text description;
- a start date;
- an optional end month;
- planned monthly sessions;
- a default monthly amount;
- a recurring due-day anchor derived from the start date.

A child may have only one active service plan.

The planned sessions and default amount may change for future months without
changing monthly charges already created.

The service plan end date must preserve the start-day anchor. The UI must collect
an end month instead of allowing an arbitrary end date.

## Monthly Charge

API and code term for **mensalidade**.

A monthly charge is the financial record for one service month. It contains:

- reference month;
- planned sessions copied from the service plan;
- effective sessions;
- total amount;
- due date;
- status.

A monthly charge must contain at least one effective session.

Effective sessions and total amount may be changed while the charge is unpaid,
including after its due date.

A paid monthly charge is immutable.

## Monthly Confirmation

The administrator decision that an open-ended service plan will continue in a
specific month.

The confirmation:

- starts with values suggested from the last serviced month;
- requires at least one effective session;
- creates the monthly charge for that month.

Until confirmation or pause, the month remains pending indefinitely.

## Monthly Pause

The explicit decision that an open-ended service plan will not occur in a
specific month.

A pause:

- does not create a monthly charge;
- may include an optional administrative reason;
- prevents the month from remaining pending;
- does not end the service plan.

## Due Date

The date by which a monthly charge is expected to be paid.

The due-day anchor is derived from the service plan start day. Each monthly
charge is due on that day in the following month.

When the anchor day does not exist in a month, use that month's last valid day.

Examples:

- service starts on August 12: the August charge is due on September 12;
- service starts on January 31: the January charge is due on February 28 or 29.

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

A service plan that reached its configured final month.

No new monthly charges are created after it ends.

Existing open or overdue charges remain unchanged.

## Canceled Service Plan

A service plan intentionally stopped before its configured end or manually
stopped when it has no end date.

Cancellation does not modify existing monthly charges.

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

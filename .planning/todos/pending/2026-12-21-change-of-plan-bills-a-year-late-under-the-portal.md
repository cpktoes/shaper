---
created: 2026-12-21T02:15:00.000Z
title: A change of plan in the portal bills a year late, and its screens promise a charge that is not taken
area: billing
severity: major
files:
  - lib/billing/portal-configs.ts
  - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-STRIPE-ANSWERS.md
  - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-06-SUMMARY.md
---

## Problem

Phase 24's sandbox test (2026-12-21) moved a founding shaper from $3 a month to $7.50 a month, then to $60 a year, then
(at the period's end) down to $24 a year, all in the Customer Portal under Managed Payments. Stripe charged nothing on
the day of any change: only the first $3.00 was ever charged. The move to yearly left $57.00 waiting for the next bill,
on 2026-12-21's anniversary a year later, so the shaper had a year of the high tier for $3.00. Yet the portal's confirm
screens said "Amount due today $127.09" (the yearly move) and "$48.88" (the move down), and their figures look like
the year counted twice. What happens to the waiting $57.00 if the shaper cancels first was not tried.

Both portal setups use `proration_behavior: create_prorations` (`lib/billing/portal-configs.ts`). Facts and the
read-back are under "What was charged for the three changes" on `24-STRIPE-ANSWERS.md`.

## Solution

Before any real shaper can change plan (Phases 29 and 30): decide how a change is billed (most likely `always_invoice`
so an upgrade is charged on the day, or switching a monthly-to-yearly move to bill at once), repeat the three changes
in the sandbox and read the bills back, and confirm the confirm screens match what is charged. Also try a cancel while
items are waiting.

## Narrowed (2026-12-27)

The founder's shorter road to charging puts off moving down and switching between monthly and yearly (AFTER-02). For
launch only GOOD to EPIC on the same billing period is offered, and it must charge rightly on the day; the portal setups
in `lib/billing/portal-configs.ts` must stop listing the other changes.

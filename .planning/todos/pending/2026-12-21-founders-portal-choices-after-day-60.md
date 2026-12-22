---
created: 2026-12-22T03:00:00.000Z
title: The founders' plan-changing choices after day 60 offer the wrong prices both ways
area: billing
severity: major
files:
  - lib/billing/founders-guard.ts
  - lib/billing/portal-configs.ts
  - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-REVIEW.md
---

## Problem

Two mirror-image gaps in Phase 24's two portal setups (normal and founders'), for Phase 30 (FOUND-03/04):

1. **A founding shaper still on the founders' Low price after day 60** is opened with the founders' setup, which keeps
   listing the founders' High prices ($7.50/$60), so they can move up at half price after the 60-day window closes
   (`24-STRIPE-ANSWERS.md` section 11).
2. **A founding shaper who took the normal High price after day 60** is opened with the normal setup
   (`portalSetForLookupKey`), whose Low tier is $6/$48, though `offeredLookupKey` says that account is owed Low at
   $3/$24. The comment saying a founding shaper "is never shown a normal price" is false for this case (code review
   WR-01, `lib/billing/founders-guard.ts:100`, `:112-124`; pinned by `founders-guard.test.ts:275`).

Stripe's portal enforces neither set: it offers whatever setup the server opens (proven in the sandbox by plan 24-06).

## Solution

Add a third portal setup for founding shapers after day 60: the founders' Low prices plus the normal High prices.
Choose the setup from the shaper's founders' status and the date, not from the current lookup key alone. Prove it in
the sandbox the way 24-06 did. Settle alongside "Free accounts and discount codes" and the change-of-plan billing to-do.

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

## How it ended

**Closed 2026-12-29:** built in Phase 30, plan 30-04 (`30-04-SUMMARY.md`). Neither gap was closed the way the Solution
above proposed, because the founder changed the rule first (D-02, 2026-12-29): one date, the end of the 60 days, ends
half price for both paid plans. There is no longer an early user who keeps half price on the lower plan alone.

1. **Moving up at half price after day 60: closed.** The page that listed all four half prices is retired and is
   switched off the next time the catalogue script is run on an account. In its place are four pages, each listing only
   the price a plan is on and the one price it moves to: two for a move inside the 60 days (the higher plan at half
   price) and two for a move after them (the higher plan at its usual price). No page of Stripe's that the app opens
   lists more than the two prices of one move, so there is nothing to choose. The server picks the page from the price
   the plan is on at Stripe at that moment and the account's own dates, never from the plan's price alone, and the
   window names the price charged before the yes. Held by `lib/billing/portal-configs.test.ts`,
   `lib/billing/move-up.test.ts` and `lib/billing/every-door.test.ts`.
2. **The usual lower-plan price shown to an early user on the usual higher-plan price: no longer exists.** Under D-02
   an early user who starts a plan after the 60 days pays the usual price for either plan, so the usual price is the
   right one to show them. The third offer that said otherwise is gone from `lib/billing/founders-guard.ts`, and so is
   the function that picked a page from a plan's price alone. A card, the bills and cancelling are looked after on one
   page for every plan, and that page lets no plan be changed.

Still to do, and not this to-do's: what Stripe itself shows on the four new pages is proved with test money at the
sandbox sitting (plan 30-09), after the catalogue script has made them there.

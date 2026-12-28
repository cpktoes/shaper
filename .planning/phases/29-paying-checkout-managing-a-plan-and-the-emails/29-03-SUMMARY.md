---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
plan: 03
subsystem: payments
tags: [stripe, sandbox, customer-portal, founder-sitting]
requires:
  - phase: 29-01
    provides: the purchase path
  - phase: 29-02
    provides: the portal setups and the sandbox tool
provides:
  - "29-SANDBOX.md: what Stripe's sandbox does, beside what the founder saw, and three verdicts"
affects: [29-05, 29-06, 29-09, 29-12, phase 32]
key-files:
  created: [.planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-SANDBOX.md]
  modified: []
key-decisions:
  - "MOVE_UP_MECHANISM: portal-confirm"
  - "CARD_FIX: pays-by-itself"
  - "CLI: yes"
requirements-completed: []
completed: 2026-12-28
---

# Phase 29 Plan 03: The first test-money sitting

The founder bought a plan, moved plans up, made a card fail and mended it, and cancelled, all with test money. Details and figures are in 29-SANDBOX.md.

## What was found

- **Changing the card must go by the plan's own page.** The direct new-card link changes only the customer's default card and the plan goes on charging the old one. Stripe's front page, then the plan, then Change payment method moves the plan's card and pays a missed bill in the same press. Plan 29-05 was changed for this; 29-06, 29-08, 29-09 and 29-12 must not send anyone to the direct link.
- **Moving up is safe on Stripe's own confirm page.** The amount shown is the amount charged, two tabs charge once, a declined card or an unfinished bank's check leaves GOOD as it was.
- **After a declined move the plan is active with an open bill.** Only `past_due` is a failed renewal.
- **California taxes plans from January 1, 2027.** Stripe adds it by itself; every price the app shows says tax is added where it applies.

## Differences from the plan

- The declined and bank's-check move ups were done on his own test purchase, not on B, because B's first try was paid by its old card.
- The failed renewal was done on test shaper C, because the tool's `renew` made no bill on B, and A's card had not been changed when A was billed (3.32, paid).
- The bill that failed was for days already used, made by moving the billing date. A bill made by a month simply running out was not seen.
- The `events` read-back was not run; the purchase was read by its customer.

## Owed

- **Mend `renew` in `scripts/stripe-test-checkout.ts` before 29-09.** It must make a bill that can fail; the call that did is in 29-SANDBOX.md. It charges only for days used, so a plan a few minutes old may give nothing.
- 29-09's step for a failing card must say Change payment method on the plan's page.
- Not learnt: whether paying on the bill's own pay page with a new card moves the plan's card; whether the settings page offers a time for the yearly reminder.
- Go-live list: the same retry schedule, emails and refund setting on the live account.

## Self-Check: PASSED

Three verdict lines, one each; no links on the page; nothing under app, components, lib or scripts changed by this plan.

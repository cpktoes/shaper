---
phase: 32-test-money-run-through-and-go-live
plan: 08
subsystem: billing
status: complete
tags: [walk, stripe-sandbox, built-app, launch]
requires:
  - phase: 30-the-founders-reward
    provides: "the early users' deal"
  - phase: 32-test-money-run-through-and-go-live (32-01 to 32-07, 32-09, 32-10)
    provides: "EPIC paid the day it is bought, the built app that talks to Stripe's test account"
provides:
  - "30-SITTING.md, ending WALK: passed"
  - "30-09-SUMMARY.md and 30-15-SUMMARY.md"
affects: [32-11]
completed: 2027-01-01
---

# Plan 32-08: the two sittings with test money

**Passed, with no open item.** The founder walked all 18 steps with six new test accounts on the app as the live site runs it. Stripe's own figures agree with every screen. Each of LAUNCH-01's nine things was seen: buy, unlock, cancel, re-lock, a declined renewal, the bank's check, a refund, an early user's failed card, and deleting an account with a live plan.

## Worth knowing
- **Stripe's first payments ran late:** the free month ended at 4:09 PM, and the money was taken at 7:21 and 7:56 PM. Nobody lost anything in the wait. On February 4 the real ones may also come hours after the month ends.
- **California's sales tax starts today, January 1, 2027.** Stripe added 7.75% by itself. Yesterday's bills have none.
- F's page says "Your plan has ended." without the plan's name. The founder ruled it stays.
- The walked app was built at 6e8b929b. The two small changes after it are in e6bf5367, and the gate runs cover them.

## Found in the walk sheet, not the app
- Step 4 never said to finish the purchase. C's renewal day, F's sentence and the wait for the first payments were wrong. All put right, or written in the record.

## Self-Check: PASSED

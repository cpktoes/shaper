---
created: 2026-12-21T23:49:10.929Z
title: Free accounts and discount codes
area: billing
severity: major
files:
  - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-CONTEXT.md
  - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-STRIPE-ANSWERS.md
  - lib/billing/founders-guard.ts
---

## Promoted (2026-12-21)

The founder made free accounts and free trials requirements of Phase 29: GRANT-01..GRANT-03 in REQUIREMENTS.md and
Phase 29's success criteria 6 and 7. **Discount codes stay here, still a to-do**, waiting on the sandbox test of
whether a coupon survives a change of plan. Phase 25's account record (`account_entitlements`, with a source and an
end date that may be empty) is the groundwork for both grants.

## Problem

The founder wants two things that v1.8's requirements do not yet cover (the founder, 2026-12-21):

1. **Free accounts on a paid tier.** Give some shapers the low or high tier for nothing (a friend, a team rider, a
   shop), until a date or for good.
2. **Discounts for paying customers.** A percentage or an amount off, for some months or for good, given by a code.

Neither conflicts with the founders' price rule (D-08, D-09; `lib/billing/founders-guard.ts`): that rule only stops a
non-founder from being offered the founders' half-price Stripe Prices. It says nothing about other discounts.

## Solution

- **Free accounts:** granted by the app, not Stripe, the same way a founder's 3 free months are (D-10): the app's own
  record holds the tier and a free-until date (or none). No checkout, no card; Stripe never sees the shaper. Needs a
  way for the founder to grant and take back such an account.
- **Discount codes:** Stripe coupons and promotion codes at Checkout. Two open questions, both asked as question 12 in
  the message to Stripe (`24-STRIPE-ANSWERS.md` section 1, added by the founder when sending, 2026-12-21):
  - do coupons and promotion codes work under Managed Payments, at Checkout and on existing subscriptions?
  - does a discount stay on when the customer changes plan in the Customer Portal? (The Phase 24 research found Stripe
    drops a coupon on a plan change, which is why the founders' half price is a Price of its own.)
- Plan it alongside the founders' free months, Phases 29 to 31 of v1.8, once Stripe's answer is filed in section 2.

## Stripe's answer (question 12, 2026-12-21)

Not confirmed either way. Coupons and promotion codes are not on Managed Payments' list of refused settings, so they
probably work; the portal can take codes once "Use promotion codes" is switched on in its setup; whether a discount
survives a change of plan is undocumented. Stripe's advice: try it in the sandbox (put a coupon on a test subscription,
change plan in the portal, see whether the discount is still there). Full reply in `24-STRIPE-ANSWERS.md` section 2.

## Put off (2026-12-27)

The founder put free accounts (AFTER-01) and free trials (AFTER-05) off until just after launch. A founder's free time
is 1 month, not 3.

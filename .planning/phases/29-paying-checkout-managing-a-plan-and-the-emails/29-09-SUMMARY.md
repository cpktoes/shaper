---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
plan: 09
status: complete
completed: 2026-12-29
requirements-completed: []
key-files:
  created: [scripts/stripe-dev.ts, lib/billing/dev-forward.ts, lib/billing/dev-forward.test.ts]
  modified: [.planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-SANDBOX.md]
---

# 29-09: the founder's second sitting

The founder walked the paying path with test money on 2026-12-28 and 29. Every payment, refund, cancel and deletion did what
it should, and Stripe's own figures agree with what he saw. `29-SANDBOX.md` has each part.

## Open items first

1. **Signing up from Choose loses the plan** and leaves the shaper on the home page; signing in from a design screen does the
   same. A real fault, being fixed as quick task 261229-1a8, with the two changes below.
2. Stripe's own pages open in a new tab (his request), and "Reactivate" replaces "keep".
3. For Phase 32: a real receipt read, the live sign-up code seen to reach an inbox, a real phone as the second device, and
   what the app says after a declined move up. The California tax line waits for 2027-01-01.

## What went differently

- The start line stopped at its first real start: Stripe's tool now has to be told which messages to pass on. Mended in
  0af5bcad with the app's own list, started for real, and used for the whole sitting. No signing value was shown.
- He confirmed the payment that was to be walked away from, by the month. So the second account was used for the move up and
  the deletion, and the first account, back on FAIR, for the walked-away payment and the yearly purchase from RAILS.
- Signing in, rather than any plan, is what the browser tests could not see: they never draw Clerk's real card.

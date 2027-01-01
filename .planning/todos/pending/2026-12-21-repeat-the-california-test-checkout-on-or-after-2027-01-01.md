---
created: 2026-12-21
title: Repeat the California test checkout on or after 2027-01-01 and record the real tax rate
area: billing
files:
  - .planning/phases/24-stripe-confirmed-and-set-up-in-test-mode/24-STRIPE-ANSWERS.md
  - scripts/stripe-test-checkout.ts
---

California taxes this kind of software (SB 122) only from 2027-01-01. Phase 24's first California test checkout therefore
rightly showed $0.00 tax and proved only that the wiring works (D-17). The California half of success criterion 2 stays
open until this is done. It is a to-do, not a blocking task: the phase does not wait for January.

## Steps

1. On or after 2027-01-01, an agent opens a fresh California checkout (add `--path stand-in` only if section 8 of the
   page says the first run used the Stripe Tax stand-in):

   `npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts open ca`

2. The founder pays link A with the test card 4242 4242 4242 4242 at the San Francisco address
   (510 Townsend St, San Francisco, CA 94103, United States). No real card, ever.
3. The agent reads the result back:

   `npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts read <session id>`

4. The agent writes the tax and its share of the price into `24-STRIPE-ANSWERS.md` under `### California, twice`, and
   marks the California half of success criterion 2 as met.

California's base rate of 7.25% plus any district tax is a research assumption, not a confirmed figure, so the number
recorded is the one read back from Stripe.

## Mostly answered, January 1, 2027

Two moves up in the sandbox on January 1, both with a California address, carried 7.75%: $0.34 on $4.44 and $7.43 on $95.90.
Bills made the day before say `product_exempt`. Only a brand-new purchase has not been looked at; the founder's own first real
purchase on launch day shows it.

---
phase: 30-the-founders-reward
plan: 02
subsystem: billing
status: complete
tags: [early-users, half-price, free-month, checkout, agreement-window, pricing-page, stand-in, vitest, playwright]

requires:
  - phase: 30-the-founders-reward
    provides: "plan 30-01: the launch moment on the account record, foundingDates and lastWholeDayText, the reader's earlyStanding and heldForGood, and both on the server's answer for a request"
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: the checkout (startCheckoutFor), the agreement window and its stored yes, the stand-in for Stripe that the browser tests use
  - phase: 24-stripe-set-up-and-proven
    provides: the four founders' prices in Stripe's price list and the guard that picks a lookup key
provides:
  - "lib/early-user-server.ts: resolveEarlyUser() (what this request's shaper is owed as an early user, with their own four prices), earlyUserViewOf, and the stand-in's standInEarlyRecord, standInEarlyStanding and standInHeldForGood"
  - "lib/billing/founders-guard.ts: foundersOfferAt(standing) (the one rule for who is offered the founders' prices) and foundersCents(tier, interval)"
  - "lib/billing/checkout.ts: CheckoutOffer and checkoutOfferFor(plan, early) (the price, the words and the version the server stands behind for one account now), wordsChangedFor, CheckoutInput.early and .heldForGood, and a words-changed answer that carries the words, their version, why and the day half price ended"
  - "lib/billing/early-copy.ts: EARLY_COPY (price, keepingIt, chargedToday, priceChanged), earlyAgreementWords, earlyAgreementText and earlyAgreementVersion, built from prices handed in"
  - "lib/billing/billing-stand-in.ts: six early choices (early-free, early-last-week, early-after-free, early-after-60, early-good-month, early-good-late) and billingStandInLaunch(choice, now); billingStandInCheckout takes the version of the server's own offer"
  - "lib/pricing/pricing-copy.ts: PRICING_COPY.early (freeThrough, halfPrice, startPayingNow, payNow)"
  - "The pricing page and the agreement window take an early user's view from the server: data-pricing-early-price, data-pricing-early-free and data-pricing-start-paying on the cards"
  - "e2e/helpers/early.ts: asEarlyUser(page, choice) and earlyUserTier; e2e/early-user.spec.ts: five desktop walks"
affects: [30-03, 30-04, 30-05, 30-06, 30-07, 30-08, 30-09]

actuals:
  tokens: 37956 # chars/4 over the lines the two commits added (the realized diff). The 25 changed files whole are 115060.
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "The version of the words is the proof of which offer was shown. Each offer's words have their own mark, the server works out the offer from the account's own record, and a press whose version is not that offer's is sent back the server's words, unticked, with nothing stored or charged."
    - "A price the browser must never learn in general reaches one account's page as a value the server hands down. The file that knows the price list sits at the root of lib/, is imported by server files only, and a test names its three importers."
    - "The suite's pretend shaper is judged by the real rules: the stand-in only says when the launch moment was, and the reader's own earlyStanding and heldForGood decide what that is worth."

key-files:
  created:
    - lib/early-user-server.ts
    - lib/early-user-server.test.ts
    - lib/billing/early-copy.ts
    - lib/billing/early-copy.test.ts
    - e2e/helpers/early.ts
    - e2e/early-user.spec.ts
  modified:
    - lib/billing/founders-guard.ts
    - lib/billing/founders-guard.test.ts
    - lib/billing/checkout.ts
    - lib/billing/checkout.test.ts
    - lib/billing/purchase-path.test.ts
    - lib/billing/billing-stand-in.ts
    - lib/billing/billing-stand-in.test.ts
    - lib/billing/move-up.test.ts
    - app/actions/billing.ts
    - app/layout.tsx
    - app/pricing/page.tsx
    - components/billing/agreement-window.tsx
    - components/pricing/pricing-view.tsx
    - components/pricing/pricing-card.tsx
    - components/pricing/plan-button.tsx
    - components/pricing/pricing-source.test.ts
    - lib/pricing/pricing-copy.ts
    - lib/pricing/pricing-copy.test.ts
    - e2e/move-up.spec.ts

key-decisions:
  - "The server alone picks the price. checkoutOfferFor turns one of the four normal plan names into the founders' price only when the account's own record says the 60 days are open; the browser never names a price, and a founders' key sent by a browser is still an unknown plan."
  - "An early user's words have a version of their own for each plan, with and without the charged-today line: the mark of that very text. The server compares the version sent with the version of its own offer."
  - "The answer says the price changed only to an early user whose own 60 days have ended. A stranger who sends an early version was never offered half price, so they are told the words changed and no day is named."
  - "An account held for good is told it already has the plan right after the plan is recognised and before the tick is looked at, so nothing is asked of it and nothing is read or written."
  - "The early and held-for-good inputs to the checkout are optional. Left out, the account is not an early user and not held for good, which is how every older caller and test still reads."
  - "The stand-in's file asks the reader's earlyStanding for the last-week launch moment, so its pinned list of imports did not have to grow."

requirements-completed: [FOUND-02, GRANT-03]

metrics:
  duration: about 57 minutes
  completed: 2026-12-29
---

# Phase 30 Plan 02: An Early User Starts Paying at Half Price Summary

**One line:** a shaper who had an account before launch day now sees their own half price on the pricing page, can start paying from inside the free month, and is charged only a price the server itself picked from their account's record and showed them in the window they ticked.

Nothing changes on the site today. All of it sits behind the go-live switch, which is not on, and nothing was pushed.

## What a shaper gets

Once the switch is on, an early user (somebody who had an account before launch day) sees this on the Pricing page:

- **On the GOOD plan's card, in the free month:** the early price in place of the usual one, a line that reads "Half price for early users. Usually $6 a month.", a line that reads "Free for you through Jan 28, 2027. No card needed." with the day written in their own time zone, and a **Start Paying Now** button under the Your plan mark.
- **On the EPIC plan's card, in the free month:** its early price with the same half-price line, and a button that reads **Pay for EPIC Plan Now** in place of Choose, because paying during the free month starts the charge that day for either plan.
- **After the free month, inside the 60 days:** both paid cards still show the early price and the half-price line, and the buttons are Choose again.
- **After the 60 days:** the page is exactly what any shaper sees.

Pressing a button opens the same agreement window every buyer gets, in the early user's words:

- "The GOOD plan is $3 a month for you, plus tax where it applies. That is the early user's price, half the usual $6."
- the usual sentence that it renews,
- "You keep half price for as long as your plan keeps running. A plan that ends and is started again later may be at the usual price."
- only in the free month: "You are charged today, and your free month ends today."
- then the usual sentences on cancelling, the refund and when the plan starts, the same box to tick and the same two buttons.

Back from the payment page they are on the plan as one who pays, and the card no longer offers the free month.

If the 60 days end while that window is standing open, the press is not charged and not just told "the terms changed". The window says: "Half price could be started until Mar 5, 2027, and that day has passed. This plan is now at its usual price. Read the new price, then tick the box to go on." The usual price's words take the early ones' place with the box unticked, and nothing is sold until those are ticked.

An early user whose paid plan ends inside the 60 days can start again at half price until the same date (your ruling of 2026-12-29).

**Your own account is never sold a plan.** An account that holds the EPIC plan for good (yours, and any you mark by hand) is shown no early price, no free-month line and no button that pays. And the server now refuses it too: whatever a browser sends, it answers that the account already has the plan before any yes is stored or any payment page is made.

## How the price is kept safe

- **The server alone picks the price.** The browser sends what it always has: one of four plan names, the tick, the version of the words it showed and a page to come back to. The server reads the account's own record and sells half price only while that record's 60 days are open. Everyone else is sold the usual price.
- **The words are the proof.** The early words and the usual words have different versions. A press whose version is not the one the server would show that account at that moment gets the server's own words back, unticked, with nothing stored and nothing asked of Stripe. So a press that arrives after the 60 days, or from an account that is not an early user, cannot be charged a price it was not shown, and nobody can get half price by sending an early version.
- **What is stored with the yes** is the exact early words, their version and the cents really charged (300 for the GOOD plan by the month).
- **Stripe's price is checked** against the server's own figure for the offer before anything is sold. A founders' price that reads a cent off, or reads the usual amount, sells nothing.
- **The early prices are typed in one place,** Stripe's price list. No file a browser loads imports it. They reach a page only as a value the server hands to the page of an account it found to be an early user.

## What was built

| Task | What | Commit |
| ---- | ---- | ------ |
| 1 | One whole path: an early user ten days into the free month starts paying for the GOOD plan by the month and comes back on it. The server's choice of price, the early words and their version, the cards and the window, six early users for the browser tests, and every list that names the stand-in's choices brought to fifteen. | `47313124` |
| 2 | A changed price said plainly, the EPIC plan's button in the free month, a plan started again inside the 60 days (tests only, no new code), and an account held for good never sold a plan. | `533a52d3` |

## Checks run, and what they showed

Every check the plan names was run, on the committed code.

- **Unit tests, Task 1's list** (`lib/billing`, `lib/pricing`, `components/pricing`, the early-user server test and the five source tests): 33 files, 2,480 tests, all passed.
- **Unit tests after Task 2** (the same list, which contains Task 2's, plus `lib/db/ownership.test.ts`): 34 files, 2,569 tests, all passed. That is 186 more tests than the same list held before this plan, in two new test files and six older ones.
- **Type check:** exit 0, both times.
- **Lint:** exit 0, no errors. Three older warnings in two test files this plan did not touch.
- **Browser tests on a computer, after Task 1** (early-user, move-up, pricing, billing, card-failed-strip): 55 passed, 2 skipped, exit 0.
- **Browser tests on a computer, after Task 2** (the same five files): 59 passed, 2 skipped, exit 0. Move Up (m6) expects the button for four choices and passes. `pricing.spec`, `billing.spec` and `card-failed-strip.spec` passed without an edit.
- The 2 skipped are older tests in `pricing.spec` that skip themselves on a computer: one is for a finger's button height, the other only takes pictures when asked. They were skipped before this plan too.
- `lib/billing/__fixtures__/fake-billing.ts`, `package.json` and the lock file are unchanged. No package was installed.

Task 2's tests were written first and seen to fail (46 failures) before its code was written.

## Deviations from Plan

### Things done differently, each on purpose

**1. The browser port was 3293, not the plan's 3302.** The orchestrator's brief gave 3293 for this executor, and it overrides the plan.

**2. Three files in the plan's list did not need a change.** `lib/billing/stripe-isolation.test.ts` passes as it stands (the guard still imports only the price list, and the new server file is imported by server files only). `e2e/prod/billing-stand-in.spec.ts` walks whatever choices exist and pins no number, so the six new ones are covered without an edit. That production-build spec was not run here: it belongs to `npm run test:e2e:prod`, which this plan may not run, and is the phase gate's.

**3. The price-changed answer is narrower than the plan's sentence, on the safe side.** The plan says the answer is "price" when an early version is sent by "an account whose offer is now the normal price". As built it is "price" only when that account's own 60 days have ended, so there is a day to name. A stranger who sends an early version was never offered half price, so they are told the words changed and no day is named. Nobody is told about a half price they were never owed.

**4. The stand-in's file asks the reader, not the dates file.** An older test pins the exact list of files `billing-stand-in.ts` may import. Working out the last-week launch moment through the reader's `earlyStanding` (already imported) gave the same answer and left that list alone.

**5. The checkout's two new inputs are optional.** `early` and `heldForGood` may be left out, which reads as "not an early user" and "not held for good". Plan 30-03 runs beside this one and owns tests that call the checkout without them; they keep passing unchanged. The real action always passes both.

**6. One older assertion was changed in the open.** `checkout.test.ts` used to expect a wrong version to answer `{ kind: "words-changed" }` and nothing more. The answer now also carries the server's words, their version, why and the day, so the test expects all of it. It is stricter than before, and the plan lists this file.

**7. Task 2 is one commit, tests and code together.** The plan asks for two tasks and two commits, so there is no separate tests-only commit. See TDD Gate Compliance below.

**8. `cd` was typed twice, both times to this worktree's own root** (never a subfolder, which is the trap). Nothing came of it. Every other command used absolute paths and `git -C`.

**9. Nothing was added to `.planning/WINDOWS.md`.** It is a shared file outside this plan's list, and plan 30-03 runs beside this one. There is no stub, skipped test or unrun check of this plan's to record. The two notes for later plans, below, are the things worth carrying forward.

### Auto-fixed Issues

None. No bug, missing safeguard or blocker was found outside the plan.

## Notes for the plans that follow

**For plan 30-04 (moving up at the early price, D-10).** An early user who already pays for the GOOD plan inside the 60 days now sees the EPIC card at its early price. Pressing Choose there opens the move-up window, which still names the usual EPIC price until plan 30-04 teaches it the early one. What is charged is what that window says, so nobody is charged more than the window they ticked showed. But the card and the window disagree until 30-04 lands, so the two must go live together.

**For the plan that draws what an early user pays after the 60 days.** Past the 60 days the server hands the page no early view, so an early user who is still paying half price sees the usual price on their own plan's card. The agreement they ticked says they keep half price while the plan runs, and nothing here changes what they are charged. Showing their real price belongs with Your plan (the `paid_amount_cents` column from plan 30-01 is there for it).

**FOUND-02 and GRANT-03 are moved on by this plan, not finished by it alone.** The frontmatter lists them as the plan does. The free month's notices, the last-week strip, moving up and Your plan are later plans of this phase.

## TDD Gate Compliance

Task 2 is the plan's test-first task. Its tests were written first and run before any of its code: 46 failed, for the right reasons (the missing `why` and day, the held-for-good refusal, the missing sentence, the missing server answer). The rows for a plan started again passed at once, as the plan said they would, because Task 1's rule already asks nothing about an earlier plan. The code was then written and every test passed.

There is no separate `test(...)` commit: the plan fixes this plan at two commits, one per task, so Task 2's tests and code are in `533a52d3` together.

## Known Stubs

None. Every line drawn has a real source: the prices from the price list through the server, the days from the account's launch moment, the words from the words files.

## Self-Check: PASSED

- Created files found: `lib/early-user-server.ts`, `lib/early-user-server.test.ts`, `lib/billing/early-copy.ts`, `lib/billing/early-copy.test.ts`, `e2e/helpers/early.ts`, `e2e/early-user.spec.ts`.
- Commits found: `47313124`, `533a52d3`.
- The plan's four links are in the code: `offeredLookupKey(` in the checkout, `.early` in the billing actions, `resolveEarlyUser(` on the pricing page, `earlyAgreementWords(` in the agreement window.
- Nothing off limits changed: no file of plan 30-03's, no planning file but this one, no package file.

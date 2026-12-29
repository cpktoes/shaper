---
phase: 30-the-founders-reward
plan: 03
subsystem: billing
status: complete
tags: [early-users, half-price, billing, stripe, founder-notes, plan-view, vitest, playwright]

requires:
  - phase: 30-the-founders-reward
    provides: "plan 30-01: the launch moment and paid_amount_cents on the account record (migration 0024), foundingDates, earlyStanding and EarlyStanding"
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: the sync and its one guarded write, the plan's facts for Your plan (planViewOf), planChangesOf and the founder's notes, the pretend Stripe (fakeBilling)
provides:
  - "lib/billing/plan-state.ts: PaidFacts.amountCents, StoredPlan.amountCents, centsOf(value); StripeSubscriptionLike's item price carries an optional id and unit_amount"
  - "lib/db/billing-writes.ts: the write stores paid_amount_cents; BillingRow.paidAmountCents and .foundingLaunchAt; PlanCopy.amountCents and .foundingLaunchAt; billing selects the launch moment and never sets it"
  - "lib/billing/plan-view.ts: the ninth kind of view, free-month; PlanView.freeUntil, .halfPriceUntil, .halfPrice; PlanFacts.paidAmountCents; planViewOf(row, grant, now, early?) with an optional fourth argument"
  - "lib/billing/plan-change.ts: the seventh kind of change, unearned-price; PlanChange.amountCents; PlanSnapshot.amountCents and .early"
  - "lib/contact/plan-notice.ts: the Price line, and the words for the unearned-price note"
  - "lib/billing/__fixtures__/fake-billing.ts: a pretend plan's price carries its id and figure; rows hold paidAmountCents and foundingLaunchAt; recordOf hands the launch moment to the reader"
affects: [30-02, 30-04, 30-06, 30-07, 30-08, 30-09]

actuals:
  tokens: 41313
  tasks: 2
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A price is read, never worked out: what a plan charges is the figure on the plan's own price at Stripe, stored by the same guarded write as the plan's other facts, and always beside the plan it belongs to."
    - "A new optional argument instead of a new caller: planViewOf takes where an early user stands as a fourth argument, so every existing caller gets the answer it always got."
    - "Told once: a thing worth telling the founder is told when a write first makes it true, judged from the copy before and the copy after that same write."
    - "A pinned test that has to change is changed in the open, with the reason written beside the case."

key-files:
  created: []
  modified:
    - lib/billing/plan-state.ts
    - lib/billing/plan-state.test.ts
    - lib/billing/stripe-client.ts
    - lib/billing/stripe-client.test.ts
    - lib/db/billing-writes.ts
    - lib/db/billing-writes.test.ts
    - lib/billing/__fixtures__/fake-billing.ts
    - lib/billing/sync.ts
    - lib/billing/sync.test.ts
    - lib/billing/plan-view.ts
    - lib/billing/plan-view.test.ts
    - components/account/your-plan-page.tsx
    - lib/entitlements/move-script-source.test.ts
    - lib/billing/plan-change.ts
    - lib/billing/plan-change.test.ts
    - lib/contact/plan-notice.ts
    - lib/contact/plan-notice.test.ts
    - lib/billing/webhook.test.ts
    - lib/billing/end-plan.test.ts
    - lib/db/account-deletion.test.ts
    - components/billing/phase29-words.test.ts

key-decisions:
  - "The stored price always belongs to the stored plan: when a move up is held back because its bill is not paid, the old plan and the old plan's price are kept together, and where no plan is stored no price is."
  - "A plan with a payment owed that is past its time, and a plan that can't be read, stay in view over a free month: the shaper has to see the plan that needs their attention."
  - "The half-price-not-owed note asks one thing of the account: does its record hold a launch moment. It has no clock, so an early user past the 60 days is the server guard's to refuse, not this note's to find."
  - "The new note's first line says what was found before saying nothing was changed, so the email reads whole without its subject."
  - "lib/billing/move-up.test.ts was not edited, though two of its cases now fail: it is plan 30-02's file."

requirements-completed: [FOUND-02, FOUND-04]

metrics:
  duration: about 50 minutes
  completed: 2026-12-29
---

# Phase 30 Plan 03: The Price a Plan Really Charges, Stored, Shown and Told Summary

**For whoever merges this, first: two cases in `lib/billing/move-up.test.ts` fail on this branch, and the file was left alone because plan 30-02 owns it.** Their helper (`confirmedAtStripe`, line 581) moves a plan up by swapping the product and leaves the lower plan's price on it. Real Stripe moves the whole price. The new founder's note reads that made-up plan, correctly, as a higher plan charging less than its normal price on an account that is not an early user's, so the list of notes reads `["moved-up", "unearned-price"]` where the cases expect `["moved-up"]`. The fix is two lines in that helper: give the item the higher price's own `id` and `unit_amount` beside its product. Proved on a throwaway copy with that change, since deleted: all 68 cases pass. Nothing was weakened to get past it. The same thing can happen in any test plan 30-02 adds that sells a half price to a pretend account with no launch moment: see "What the next plans must know".

**One line:** the account record now keeps what a plan really charges, read from the price on the plan at Stripe; Your plan's facts show that figure and know the free month; the founder's notes say the real price and flag a half price on an account that is not owed one; and a half-price plan is proved through a refund, a deleted account, a renewal, a failed card and a cancellation.

## What a shaper gets

Nothing changes on the site today. No page hands the early standing over yet, and no half-price plan exists.

Once the later plans land and charging is on:

- An early user's Your plan says the price they really pay, half the normal one, never the normal one.
- An early user on no paid plan sees that they are on the GOOD plan free, the day it ends, and the last day they can start at half price. After the free month the last day for half price stays in view until it has passed.
- A shaper with a paid plan, a card that failed, or a plan given by Shaper Assistant sees exactly what they see now.

## What the founder gets

- The email for a new plan, a move up and a cancellation has one more line under the plan: `Price: $3 a month (the early user's price)`, or `Price: $6 a month` at the normal price.
- One new email, which should never arrive: "a plan is at the early user's price on an account that is not an early user's". The app sells half price only to early users, so this is there in case a price is ever changed somewhere the app cannot see (Stripe's own Link page was never seen). It is sent once for a plan, it says nothing was changed, and it sends him to look at the plan in Stripe. The app does nothing else about it.

## What was built

### Task 1: the price is stored and shown, and the plan's facts know the free month (commit 01786bde)

- **Stored.** Each time a plan is read from Stripe, the figure on the plan's own price is written beside the plan's other facts, in the same single guarded write. A figure that is not a whole number of cents above zero is stored as none. No plan, a customer Stripe no longer has, or a swapped customer: the price is cleared with the rest.
- **Shown.** Your plan's price line is the stored figure. A plan read before this change holds none and shows the normal price, as before. `halfPrice` on the view is true when the stored figure is below the normal one.
- **The free month.** `planViewOf` takes an optional fourth argument: where an early user stands. With it, an early user on no paid plan gets the new `free-month` view, with the day it ends and the last day for half price. With no fourth argument every answer is what it was.
- **The launch moment is safe from billing.** Billing reads it and no billing statement can set it. The pinned SQL says so, and a test reads the source of every statement.

### Task 2: the founder is told, and five roads are proved (commit 767059b2)

- **The rule** (`planChangesOf`): a plan in force that charges less than the tier table's price, on an account whose record holds no launch moment, is told once. Not again on the next read, nor through a move up, a failed card or a cancellation. A plan that ends and is bought again that way is told again.
- **The price on a note.** A new plan, a move up and a cancellation carry the stored price. A change with no price carries none, and its note is word for word what it was: a test compares them line by line for every kind.
- **Phase 29's page of words is untouched.** Its test types its list to every kind but the new one, leaves that kind out of both walks by name, and says the note is on Phase 30's page (plan 30-08). A kind added later still fails there until someone decides which page it belongs on.
- **Proved with a half-price plan, no new code:**
  - A full refund: the plan is ended, the account reads as the FAIR plan, the launch moment is still there, and half price can still be started inside the 60 days. Inside the free month the account goes back to what is left of its free month.
  - A deleted account: its half-price plan is ended at Stripe on each of the four half prices, with nothing asked of Stripe but the cancel. The record that holds the launch moment and the price is deleted whole, so no mark survives to make the next account at that address an early user. The proof of consent stays.
  - A renewal, a card that fails and is then paid, and a cancellation that runs out: each keeps the price as Stripe has it, and the launch moment is never written.

## Checks, with their real results

| Check | Result |
| ----- | ------ |
| Task 1, tests written first | failed as they should: 6 files, 96 failed, 332 passed |
| Task 1 gate: the plan's fourteen named unit files and `components/account`, `--maxWorkers=2` | exit 0: 15 files, 1032 tests passed |
| The text-pin tests beside them (names, isolation, ownership, Phase 29's words, purity, `lib/contact`, plan-change, account-deletion) | exit 0: 14 files, 573 tests passed |
| Task 2, tests written first | failed as they should: 2 files, 29 failed, 87 passed |
| Task 2 gate: the plan's nine named unit files, `--maxWorkers=2` | exit 0: 9 files, 569 tests passed (first run: 1 failed, an expectation of mine about an early user with no Stripe customer; the code answers "no customer", the test now says so) |
| Plan check: `npx vitest run lib/billing lib/db lib/contact components/account components/billing/phase29-words.test.ts lib/entitlements --maxWorkers=2` | **exit 1: 64 files, 4249 passed, 2 failed.** Both failures are the two cases in `lib/billing/move-up.test.ts` described at the top. Every other file passes. |
| `npx tsc --noEmit`, after each task | exit 0, both times |
| `npm run lint`, after each task | exit 0, both times: 0 errors, 3 warnings, all three in files this plan did not touch |
| `e2e/your-plan.spec.ts` and `e2e/card-failed-strip.spec.ts`, desktop, one worker, own server on port 3294, after Task 1 | exit 0: 36 passed (8.3 minutes) |
| The same two specs after Task 2 | exit 0: 36 passed (8.5 minutes) |
| `29-WORDS.md` | unchanged: nothing under `.planning/` differs from the base but this file |
| Files of plan 30-02 (`app/`, `e2e/`, `components/pricing/`, `lib/pricing/`, `lib/billing/move-up.test.ts`) | none changed |

Not run, on purpose: the whole unit suite, the whole browser suite, a build, and anything that needs the database, a key or Stripe. The plan asks for none.

## Deviations from Plan

### A finding, not fixed

**1. Two cases in `lib/billing/move-up.test.ts` fail, and the file was not edited.** Described at the top. The plan and the brief both say that file is not this plan's, and Task 1's own acceptance list names it as one that must not change. The rule the plan asked for is in as written.

### Readings of the plan, taken on the safer side

**2. The stored price is tied to the stored plan.** The plan says to store the figure on the plan's price. When a move up's bill is not yet paid the app keeps the old plan stored, and Stripe may already show the new price. Storing that would show a shaper the lower plan at the higher plan's price. So a held-back plan keeps its stored price, no stored plan means no stored price, and a figure too large for the database column is stored as none. (Found during Task 1; `lib/billing/plan-state.ts`; commit 01786bde.)

**3. A plan past its time with a payment owed, and a plan that can't be read, stay in view over a free month.** The plan gives the free month to "an early user on no paid plan". Those two are a stored plan that needs the shaper's attention, so they are shown first. Both are tested by name. (Task 1; `lib/billing/plan-view.ts`.)

**4. The new note's words.** The plan gives a subject and an opening. The subject sits after "Shaper Assistant plan:" like every other, so it starts in lower case. The first line of the email says what was found and then the plan's two sentences: "A plan is at the early user's price on an account that is not an early user's. Nothing was changed. Look at this plan in Stripe." With only the last two sentences the email could not be read without its subject. These are for the founder to mark up on Phase 30's page (plan 30-08).

**5. The note's rule asks only whether the record holds a launch moment,** as the plan says. So an early user past the 60 days whose plan lapsed, and who somehow held a half price again, would not be flagged. That takes a clock, which this pure file does not have; the server's own guard (plan 30-02) is what refuses to sell it. Worth knowing before the sitting of plan 30-09.

**6. "(the early user's price)" is written for any price below the normal one,** as the plan says. A price the founder made by hand in Stripe below the normal one would read that way too, and on an account that is not an early user's it would send the new note.

### Pinned tests changed in the open, each with its reason beside it

**7.** `lib/billing/plan-state.test.ts`: one whole-object pin gained "no price". `lib/billing/stripe-client.test.ts`: the cut-down plan now carries the price's id and figure. `lib/db/billing-writes.test.ts`: the pinned SQL gained the price column, and the launch moment in what is read back. `lib/entitlements/move-script-source.test.ts`: billing's columns are twelve, and only the launch moment is set apart (as plan 30-01's summary asked). `lib/billing/plan-view.test.ts`: nine kinds, and three new fields on the whole-view pins.

**8.** `lib/billing/sync.test.ts`: four pinned notes gained the price. The move-up case used to swap the product alone; it now moves the whole price, as Stripe does. `lib/billing/plan-change.test.ts` and `lib/contact/plan-notice.test.ts`: the lists of imports each gained one (the tier table; the one function that writes every price), and six kinds became seven.

### Smaller things

**9. The browser port was 3294,** by the orchestrator's ruling, not the plan's 3303.

**10. Two waits on the browser run were moved to the background by the tool** after three minutes. No second copy was started; the result was read from the run's own log each time.

## Known Stubs

| File | What | Why |
| ---- | ---- | --- |
| `components/account/your-plan-page.tsx`, `linesOf` | the `free-month` view has a title and no lines yet | Plan 30-07 writes the lines and plan 30-04 hands the standing over. Until 30-04 no page passes the fourth argument, so no shaper can reach this view. |

## What the next plans must know

**The merge with plan 30-02**
- Any test that sells one of the four half prices through `fakeBilling()` to a row with no `foundingLaunchAt` now gets one more note, `unearned-price`, after the new plan's. Give the row a launch moment (`fake.store.addRow(USER, { foundingLaunchAt })`, or set it on the row) if the test is about an early user.
- A `new-plan`, `moved-up` and `cancelled` change now carries `amountCents` whenever the plan has a price. An exact pin on one needs the figure added; a pin on the kinds alone does not.
- A test that moves a pretend plan up must move the whole price (`id`, `unit_amount`, `product`), not the product alone. That is the fix `lib/billing/move-up.test.ts` needs.

**Plan 30-04**
- `planViewOf(row, grant, now, early)`: hand it `resolveEntitlements().early`. With it, `none` views carry `halfPriceUntil` and an early user on no paid plan gets `free-month`.
- `halfPriceUntil` is set only on the `free-month` and `none` views. A paid, ending, card-failed or granted view carries null for both days, and `halfPrice` says whether the plan is at a price below the normal one.
- `PlanView`'s three new fields are always there (null, null, false when they do not apply), so a whole-view pin needs them.
- `PlanFacts.paidAmountCents` is optional: a caller that does not pass it gets the normal price, as before.
- A plan at half price on an account with no launch moment is what the `unearned-price` note tells the founder about. The plan's own price is on the row as `paidAmountCents`, for the rule that such a plan cannot move up from the app.

**Plan 30-07**
- `linesOf` in `components/account/your-plan-page.tsx` answers no lines for `free-month`; `titleOf` already gives it the plan's name. `planButtonsOf` gives it the plans button alone.
- Write the two days with `lastWholeDayText`; the view holds them as ISO moments.

**Plan 30-08**
- The founder's notes for Phase 30's page: the Price line at the normal price and at the early user's (`PLAN_NOTICE_COPY.priceLead`, `.priceIntervals`, `.earlyPrice`), and the `unearned-price` kind's subject and first line (`PLAN_NOTICE_COPY.kinds["unearned-price"]`). Phase 29's test leaves that kind out by name (`NOT_ON_THIS_PAGE`).

**Plan 30-09**
- What the new note catches and what it does not is in deviation 5 above.

**Every later plan**
- `StripeSubscriptionLike`'s price `id` and `unit_amount` are optional, so a plan built by hand in a test still compiles, and reads as a plan with no price.
- `fake.store.recordOf` now hands the reader the launch moment, so `entitlementsFor` and `earlyStanding` can be asked about a pretend account.
- Production still needs migrations 0023 and 0024 before this branch is pushed (plan 30-01's summary). This plan adds no migration.

## Self-Check: PASSED

- FOUND: every file listed under key-files, each modified in commit 01786bde or 767059b2
- FOUND: commit 01786bde
- FOUND: commit 767059b2
- The one check that did not pass is said at the top and in the table: 2 cases in a file this plan may not edit.

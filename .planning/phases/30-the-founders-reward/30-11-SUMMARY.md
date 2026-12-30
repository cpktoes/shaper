---
phase: 30-the-founders-reward
plan: 11
subsystem: billing
status: complete
tags: [early-users, free-month, first-payment, stripe-checkout, billing-cycle-anchor, payment-windows, your-plan, words, vitest, playwright]

requires:
  - phase: 30-the-founders-reward
    provides: "plan 30-08: the early user's windows, prices and Your plan, with the words page held to the code"
  - phase: 30-the-founders-reward
    provides: "plan 30-10: the windows' sentences as named parts of the normal window"
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "the checkout, the sync from Stripe, the reader's rule for a paid plan, and the pretend Stripe the tests run on"
provides:
  - "lib/billing/first-payment.ts: the two-hour lead (firstPaymentLaterAt), the moment handed to Stripe rounded up to the second (firstPaymentSeconds), and the check that Stripe would take it (anchorFitsFirstPeriod)"
  - "lib/billing/checkout.ts: a plan bought in the free month is sent to Stripe with the first payment set for the moment the free month ends and nothing charged before it; never a trial; a new answer, not-yet, for a date Stripe would refuse"
  - "lib/billing/plan-state.ts: opensBeforeFirstCharge, the one rule that stores a plan bought in the free month before its first payment, called only from paidFactsFrom"
  - "lib/entitlements/reader.ts: two moments on an early standing, freeMonthEnds and firstPaymentAt, for words and for the checkout alone"
  - "lib/billing/early-copy.ts and early-user-copy.ts: the window's, the note's and Your plan's words for it, by plan (W1 to W5, W8, W9, W11); billing-copy.ts: W7 and W10"
  - "lib/billing/first-payment-later.test.ts and e2e/early-first-payment.spec.ts: the whole road on the pretend Stripe and in a browser"
  - "The words pages of Phases 29 and 30, written again from the code"
affects: [30-09, 30-12, 30-13, 31]

actuals:
  tokens: 83800   # chars/4 over the diff from the base commit to the last task commit (335,107 characters, 46 files)
  tasks: 2
  commits: 6

tech-stack:
  added: []
  patterns:
    - "A first payment that waits is Stripe's billing_cycle_anchor in whole seconds, rounded up, with proration_behavior none. Never a trial."
    - "One rule opens a plan before it is paid for, in one place, and a source test fails if a second place asks it."
    - "The browser and the server decide 'first payment later' with the same function, each with its own clock; the server's answer is the one that counts, and the words' version proves which offer was shown."
    - "A date Stripe would refuse is turned away before a customer is made, a yes is stored or Stripe is asked for anything."

key-files:
  created:
    - lib/billing/first-payment.ts
    - lib/billing/first-payment.test.ts
    - lib/billing/first-payment-later.test.ts
    - e2e/early-first-payment.spec.ts
  modified:
    - lib/billing/checkout.ts
    - lib/billing/plan-state.ts
    - lib/billing/sync.ts
    - lib/billing/stripe-client.ts
    - lib/entitlements/reader.ts
    - lib/entitlements/founding.ts
    - lib/billing/early-copy.ts
    - lib/billing/early-user-copy.ts
    - lib/billing/billing-copy.ts
    - lib/billing/plan-view.ts
    - lib/billing/billing-stand-in.ts
    - lib/early-user-server.ts
    - app/actions/billing.ts
    - components/billing/agreement-window.tsx
    - components/billing/plan-return.tsx
    - components/account/your-plan-page.tsx
    - .planning/phases/30-the-founders-reward/30-WORDS.md
    - .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-WORDS.md

key-decisions:
  - "The rule that opens a plan before its first payment reads only what cannot be guessed wrong: Stripe's word for the plan (active or trialing), the first payment's moment Stripe holds, the price on the plan, and the account's own launch moment. It never reads the bill or the period Stripe reports before the first payment, because nobody has seen what the real Stripe reports there."
  - "The stored paid time of such a plan ends at the first payment's moment, whatever period Stripe reports, so the reader's ordinary three days of slack carry the shaper through the day of the first payment."
  - "A date Stripe would refuse is judged for every moment the plan could be made at: the press, the page's closing 31 minutes on plus two minutes for making the page, and every midnight UTC between."
  - "The browser suite's stand-in road never answers not-yet. It is a question about Stripe and it turns on the calendar day, so asking it there would make the suite pass or fail by the date it is run on."
  - "The window's words turn on one constant, the plan the free month gives (FREE_MONTH_TIER in founding.ts). The reader uses the same constant."

patterns-established:
  - "Words that differ by plan are picked by the tier, never by a typed name: planStartsNote takes the tier, and the plan's name comes from the tier table."

requirements-completed: [FOUND-02, FOUND-03, FOUND-04, GRANT-03]

coverage:
  - id: D1
    description: "A plan bought while the free month is open takes the card, charges nothing that day, and Stripe is told to take the first payment at the moment the free month ends and nothing before it; never a trial; nothing the browser sends can set that moment"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/billing/checkout.test.ts#a plan bought in the free month: when Stripe is told to take the first payment"
        status: pass
      - kind: integration
        ref: "lib/billing/first-payment-later.test.ts"
        status: pass
      - kind: unit
        ref: "lib/billing/every-door.test.ts#start paying now, in the free month"
        status: pass
    human_judgment: true
    rationale: "Every test runs on the pretend Stripe. What the real Stripe reports for such a plan before its first payment has not been seen: the sitting (plan 30-09) has to buy one in the sandbox and read it back."
  - id: D2
    description: "The top plan bought in the free month opens the moment Stripe shows the purchase finished, by one rule in one place; nothing opens for an unfinished purchase, a normal price, an account that is not an early user's, or a first payment set for any moment but that account's own free month's end"
    requirement: FOUND-03
    verification:
      - kind: unit
        ref: "lib/billing/plan-state.test.ts#a plan an early user bought in their free month opens before its first payment, and nothing else does"
        status: pass
      - kind: integration
        ref: "lib/billing/sync.test.ts#a plan bought in the free month is stored before its first payment, by the account's own launch moment"
        status: pass
      - kind: unit
        ref: "lib/billing/plan-state.test.ts#the rule has one caller"
        status: pass
    human_judgment: false
  - id: D3
    description: "Nobody drops when the free month ends: the bought plan is held through the day of the first payment and three days after, a first payment that fails gets the usual 14 days, and a plan cancelled before its first payment is held until that moment exactly"
    requirement: FOUND-04
    verification:
      - kind: unit
        ref: "lib/billing/plan-state.test.ts#after the first payment's moment the plan is read like any other"
        status: pass
      - kind: unit
        ref: "lib/entitlements/reader.test.ts#a plan bought in the free month: the two moments an early standing carries for it"
        status: pass
    human_judgment: false
  - id: D4
    description: "The window says it before the yes, by plan, with the day in the shaper's own time zone, and the yes is stored with exactly those words; the last two hours are charged today in the old words"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/billing/early-copy.test.ts#when the first payment is, by plan"
        status: pass
      - kind: e2e
        ref: "e2e/early-first-payment.spec.ts#f1, f2, f4"
        status: pass
      - kind: unit
        ref: "components/billing/phase30-words.test.ts"
        status: pass
    human_judgment: true
    rationale: "The sentences are the founder's own (W1 to W5), typed as the plan gives them. He reads them on 30-WORDS.md, and the phone pictures of these windows are plan 30-13's to take again."
  - id: D5
    description: "Back from Stripe's page the note says what happened, by plan, and Your plan says the first payment's day where it used to say the renewal's"
    requirement: GRANT-03
    verification:
      - kind: unit
        ref: "lib/billing/early-user-copy.test.ts#a plan bought in the free month and not yet charged"
        status: pass
      - kind: e2e
        ref: "e2e/early-first-payment.spec.ts#f1, f3"
        status: pass
    human_judgment: false
  - id: D6
    description: "By the month, on the few days of the year when Stripe would refuse the first payment's date, the shaper is told to try again in a few hours or choose by the year, before anything is agreed to or asked of Stripe"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/billing/first-payment.test.ts#a date Stripe would refuse"
        status: pass
      - kind: unit
        ref: "lib/billing/checkout.test.ts#a date Stripe would refuse is answered not-yet"
        status: pass
    human_judgment: true
    rationale: "The check copies how Stripe is understood to count a month. Whether Stripe counts it the same way can only be seen in its sandbox (plan 30-09)."

duration: 85min
completed: 2026-12-30
---

# Phase 30 Plan 11: The First Payment Comes the Day the Free Month Ends Summary

**A plan bought in an early user's free month now takes the card, charges nothing that day and is first charged the moment the free month ends; the EPIC plan opens the day it is bought, and the GOOD plan carries on as the free month had it.**

## Performance

- **Duration:** about 85 min
- **Started:** 2026-12-30T07:30:30Z
- **Completed:** 2026-12-30T08:55:00Z
- **Tasks:** 2 of 2
- **Files modified:** 46 (39 of the plan's own, 7 others; see below)

## What a shaper now sees

- **Buying the GOOD plan in the free month.** The window says "You pay nothing today. Your plan starts Feb 5, 2027, when your free month ends." and the box asks for the plan to start on that day. Back from Stripe's page the note says "Your GOOD plan starts Feb 5, 2027. You pay nothing until then."
- **Buying the EPIC plan in the free month.** The window says "You pay nothing today. The EPIC plan opens now. Your first payment is Feb 5, 2027, when your free month ends." and the box asks for it to start now. Everything EPIC unlocks is open as soon as Stripe shows the purchase finished. The note says "Your EPIC plan is open. Your first payment is Feb 5, 2027."
- **Your plan** says "First payment on Feb 5, 2027, when your free month ends." where a plan that renews says its renewal's day.
- **In the last two hours of the free month** a plan is charged today, in the words the window had before: "You pay today, and your free month ends today."
- **On a few days of the year, by the month only,** the press is answered "By the month can't be started right now. Try again in a few hours, or choose by the year." Nothing is charged or agreed to.
- The day is always written for where the shaper is. The same moment is Feb 5 in California and Feb 6 in Sydney.

Nothing changes for a shaper who is not an early user, for one past the free month, or for any plan that already renews.

## The names

- **The rule:** `opensBeforeFirstCharge(subscription, context)` in `lib/billing/plan-state.ts`, with `FirstChargeContext { launchAt, freeMonthEnds, now }`. Its only caller is `paidFactsFrom` in the same file. `lib/billing/sync.ts` hands it the account's own launch moment and the time of the read.
- **The two new facts** on `EarlyStanding` in `lib/entitlements/reader.ts`: `freeMonthEnds` (the free month's end while the month is open by the calendar, whatever the account holds) and `firstPaymentAt` (the stored paid time's end while a plan bought in the free month waits for its first payment). They have twins as text on `EarlyUserView`, and `firstPaymentAt` is also on `PlanView`, on `CheckoutOffer` and on the plan answer of `refreshMyPlan`.
- **The new outcome:** `{ kind: "not-yet" }` from `startCheckoutFor`, passed on unchanged by the `startCheckout` action, said by the window as `BILLING_COPY.refusals.notYet` (W7).
- Also new: `firstPaymentLaterAt`, `firstPaymentSeconds`, `anchorFitsFirstPeriod` and `FIRST_PAYMENT_LEAD_MS` in `lib/billing/first-payment.ts`; `CHECKOUT_MAKING_MS` in `checkout.ts`; `FREE_MONTH_TIER` and an exported `monthsOnUtc` in `founding.ts`; `EARLY_COPY.payNothingToday`, `payNothingOpensNow`, `startOnDay`; `EARLY_USER_COPY.note.startsOn`, `note.openNow`, `yourPlan.firstPayment`; `planStartsNote(tier, moment)`, `firstPaymentLine(view)`; `planNameOf(tier)`; the stand-in's choice `early-waiting-good` (the GOOD plan bought in the free month and not yet charged).

## Task Commits

1. **Task 1 (tracer): the whole road for the GOOD plan**
   - `f5c68447` test: a plan bought in the free month is first paid the day the free month ends (failing)
   - `42fad0f0` feat: a plan bought in the free month takes the card and is first charged the day the free month ends
   - `3a0b878d` feat: the window, the note and Your plan say when a plan bought in the free month is first paid for
   - The tracer's own check was run again after these three and passed (12 files, 1,355 tests) before Task 2 began.
2. **Task 2: EPIC opens right away, the last two hours, the date Stripe would refuse, and the rule's whole table**
   - `75061507` test: the top plan opens right away, the last two hours are paid today, and a date Stripe would refuse is turned away (failing)
   - `0fec5800` feat: the top plan opens the day it is bought, and a date Stripe would refuse is turned away before anything is agreed
   - `b7d03061` test: the paying walk in a browser expects the time zone a press now sends

## Checks run

- `npx vitest run lib/billing lib/entitlements lib/early-user-server.test.ts components/billing --maxWorkers=2`: 52 files, 4,931 tests, all pass.
- The same with `lib/entitlements-server.test.ts`, `lib/seller-server.test.ts`, `lib/db/ownership.test.ts`, `lib/billing-stand-in-server.test.ts`, `lib/units-isolation.test.ts`, `components/account` and `components/pricing`: 58 files, 5,177 tests, all pass. `lib/legal`, `lib/pricing`, `lib/db/board-limits-source.test.ts` and `lib/export/pro-files-source.test.ts`: 10 files, 219 tests, all pass.
- `npx tsc --noEmit -p .`: exit 0. `npm run lint`: exit 0 (three warnings in files this plan never touched).
- `IS_WEBPACK_TEST=1 PW_PORT=3294 npx playwright test e2e/early-first-payment.spec.ts e2e/early-window.spec.ts --project=desktop --workers=1`: 20 passed, 1 failed. The four rows of `early-first-payment.spec.ts` pass. The one failure is `early-window.spec.ts` w1, which still expects the old words and is plan 30-13's (below).
- Also run, for information: `e2e/billing.spec.ts` on the computer, 16 of 16 pass; `e2e/early-user.spec.ts` on the computer, 3 pass and 2 fail on the old words (below).
- The phone profiles were not run: the brief kept this plan to the computer profile.
- Both words pages were written again from the code and their tests pass without the write switch.

## Browser rows plan 30-13 must rewrite

These still expect "You pay today, and your free month ends today." for a window opened in the free month. They were left exactly as they are.

- `e2e/early-window.spec.ts` **w1** ("in the free month: Start Paying Now on the lower plan and the higher plan's own button, by the month and by the year, each open the early user's words with the line that they are charged today"). Fails. It expects the pay-today line and the start-now box for all four plans. The GOOD plan now reads W1 and W3, the EPIC plan W2 and W4.
- `e2e/early-user.spec.ts` **e1** ("ten days into the free month: the lower plan's card says the day it is free through and the early price..."). Fails at the window's lines. Further down it also expects a press to send four things (it sends five now, the time zone last) and the note "You're on the GOOD plan." after the stand-in is told `early-good-month`; the true walk now is `early-waiting-good` and the note W8, as `early-first-payment.spec.ts` f1 does it.
- `e2e/early-user.spec.ts` **e2** ("in the free month the higher plan's button says that paying starts now too, and its window is..."). Fails at the window's lines; it also builds the version it expects from the pay-today words.
- Passing, but showing the new words now, so their pictures and titles want a look: `early-window.spec.ts` **p1** (early-free-month-start-paying-good-by-the-month), **p2** (early-free-month-epic-by-the-year) and **w8** (the phone held sideways, an early user's first plan in the free month). w8 and the pictures were only run on the computer here. The EPIC window in the free month is one line longer than before, which matters on a phone held sideways.
- Not covered in a browser at all: the EPIC note (W9) and the not-yet line (W7). The stand-in has no choice for an EPIC plan bought and not yet charged, and its road never answers not-yet. Both are held by unit tests.

## Resting on Stripe behaviour nobody has seen (for the sitting, plan 30-09)

Each of these fails to the side that charges nothing and opens nothing it should not.

1. **What Stripe reports for the plan before its first payment.** The pretend Stripe plays it as in force (`active`), with no bill and a period that ends at the first payment. The rule reads none of the last two. If the real Stripe's word for it is anything but `active` or `trialing`, the plan is simply not stored until its first bill is paid: nothing is charged wrongly, but EPIC would not open early and the note would say Stripe is still being asked. To check: buy one in the sandbox, read the subscription back, and note `status`, `billing_cycle_anchor`, `latest_invoice` and the item's period.
2. **How Stripe counts a month.** `anchorFitsFirstPeriod` uses the app's own month rule (same day number and time of day in UTC, a missing day becomes the month's last). If Stripe counts differently and refuses a date the app let through, the shaper reads the ordinary "That didn't go through. Try again in a moment." and nothing is charged. A first payment exactly at the end of the first period is let through here; if Stripe refuses that one instant, same result.
3. **Only a two-hour lead was tried.** Inside two hours no date is sent and the plan is charged that day.
4. **What Stripe sets when such a plan is cancelled before its first payment.** The app stores `cancel_at` as Stripe gives it, or the first payment's moment when Stripe says "at period end". If the portal ends such a plan at once, it is stored as ended at once.
5. **The gap between the press and the page.** The offer is decided when the button is pressed and the payment page is made a moment later. Two minutes are allowed for that (`CHECKOUT_MAKING_MS`), far longer than a request may run.
6. **Stripe's page.** It was seen to read "$0.00 due today" with the date. Whether it says anything else for EPIC, which the app opens that day, is for the sitting to read.

## Test rows that surprised me

- **A plan paid up to a day inside the free month reads as "first payment ahead".** The stand-in's early user on the GOOD plan had a launch 10 days ago and a plan paid 20 days on, which is exactly what a plan bought in the free month looks like. That stand-in (`early-good-month`) now has a launch 40 days ago, and five rows of `lib/early-user-server.test.ts` that compare a whole view gained the two new facts. A real plan cannot be in that state except by being bought in the free month, because before this plan every purchase was charged that day and renewed a month or a year on.
- **A later start can have an earlier first month.** A month on from the evening of Jan 28 is the evening of Feb 28; a month on from the morning of Jan 29 is the morning of Feb 28. So a press late on Jan 28, whose page could be finished after midnight, has to be judged by the day after too. The check asks at every midnight UTC the page could be open across.
- **Before the launch moment an account has no early standing at all,** not a standing with empty dates. My first row for it expected an empty date and was wrong.
- **The rule's whole table passed the first time it ran.** Task 2's rows for `plan-state`, `sync` and the reader were written before any Task 2 code and all passed against Task 1's rule, so nothing in `plan-state.ts` changed in Task 2.
- **The every-door row for the sentence beside the box,** written in Task 1 for both plans, had to change in Task 2: EPIC asks to start now.
- **Two rows of the paying walk pinned what a press sends** (`e2e/billing.spec.ts` b1 and r1). They broke on the time zone a press now carries and were brought up to it.
- **The stand-in's launch day is not a steady count back from today.** Because a free month ends on the same day number a month on, "three days of the free month left" and "four days left" can fall on launch days more than one day apart around a month's end. The stand-in asks the reader for the free month's end and never works it out itself.

## Files touched outside the plan's list

Each is the smallest change that keeps a true test true.

- `lib/entitlements/early-users-plan.test.ts`, `lib/entitlements-server.test.ts`: whole-answer comparisons gained the two new facts.
- `lib/billing/purchase-path.test.ts`: the walk on the pretend Stripe is given the launch moment and plays the first payment being taken.
- `lib/db/ownership.test.ts`: the list of what the `startCheckout` action takes gained the time zone.
- `lib/seller-server.test.ts`: its press passes a time zone.
- `lib/billing/move-up.test.ts`: the list of the stand-in's choices gained `early-waiting-good`.
- `lib/billing/plan-return-rules.test.ts`: the press it reads from the window now ends with the browser's time zone.
- `e2e/billing.spec.ts`: rows b1 and r1, as above (commit `b7d03061`).

## Decisions Made

- **The stored paid time ends at the first payment's moment.** That is what makes the reader's ordinary rule hold the plan through the day of the first payment and three days after, with no new rule in the reader. The two new facts are for words and for the checkout; `paidStanding` and `entitlementsFor` name neither, and a test reads the reader's own source to hold that.
- **`checkoutOfferFor` takes the moment and the zone as an optional fourth argument.** Without it the offer is the old one, charged at the purchase, and the words agree.
- **`planStartsNote` takes the tier, not the name.** The note differs by plan, so the plan is what it is handed.
- **`plan-view.ts` keeps its own copy of the free month's tier.** A test in `founding.test.ts` holds it, the reader and the constant to one answer.
- **The first payment's moment is let through when it is exactly the end of the first period.** Stripe's own wording is that the date cannot be later than the next natural billing date.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The paying walk in a browser pinned the old list of what a press sends**
- **Found during:** Task 2, reading the browser specs that press Continue to Payment
- **Issue:** `e2e/billing.spec.ts` b1 expected exactly four things sent and r1 took the page to come back to as the last. Since Task 1 a press also sends the time zone.
- **Fix:** b1 expects the time zone after the page; r1 reads the page as the fourth thing sent.
- **Verification:** `e2e/billing.spec.ts` on the computer, 16 of 16 pass.
- **Committed in:** `b7d03061`

**2. [Rule 1 - Bug] Seven test files outside the plan's list compared whole answers or pinned lists that this plan lengthened**
- **Found during:** Tasks 1 and 2
- **Fix:** listed above, each the smallest change.
- **Committed in:** `42fad0f0`, `3a0b878d`

**3. [Rule 3 - Blocking] The stand-in file's imports are pinned by a test**
- **Found during:** Task 1
- **Issue:** the stand-in needed the free month's end for its new choice, and importing the dates rule broke the pinned list.
- **Fix:** it asks the reader, which it already imports.
- **Committed in:** `3a0b878d`

**4. [Rule 2 - Missing critical] The check for a date Stripe would refuse also covers the time the server takes to make the page**
- **Found during:** Task 2
- **Issue:** the plan names the press, the page's closing and the midnights between. The page is made a moment after the press, so its closing is a little later than 31 minutes on.
- **Fix:** two more minutes (`CHECKOUT_MAKING_MS`) are added to the time covered.
- **Committed in:** `0fec5800`

### Other differences

- **The browser port was 3294,** as the brief gave it, where the plan says 3311.
- **`early-copy.ts` imports one more file,** `lib/entitlements/founding.ts`, for the free month's tier. The test that pins its imports was changed to say so.
- **One browser row more than the plan asked for:** f4, the EPIC window in the free month.
- **The stand-in road does not answer not-yet,** on purpose (see the decisions). The plan did not say either way.
- **No row was weakened or skipped.** The three old-words rows fail and are listed for 30-13.

**Total deviations:** 4 auto-fixed (2 bugs, 1 blocking, 1 missing critical).
**Impact on plan:** none on what was built; every one keeps an existing promise true.

## For plan 30-12

- Until 30-12 the move-up door treats a GOOD plan bought in the free month and not yet charged like any paid GOOD plan: `canMoveUp` and `move-up.ts` were not touched, and the stand-in offers `early-waiting-good` the half-price move. Nothing was built for buying EPIC over an unpaid GOOD plan, and nothing here stands in its way.
- The one-caller test in `plan-state.test.ts` has a named, empty list (`ALSO_NAMED_IN`) for a second file that has to ask the rule, with its reason.
- `every-door.test.ts` has a comment where the move-up rows for such a plan go.
- An early user who cancels a plan bought in the free month and buys again inside it is again first charged the day the free month ends. That follows from the ruling itself.

## TDD Gate Compliance

Both tasks have a `test(...)` commit before their `feat(...)` commits (`f5c68447` before `42fad0f0` and `3a0b878d`; `75061507` before `0fec5800`). In Task 2's test commit the rule's own rows passed already, against Task 1's rule; the rows for the words, the last two hours, the date check and the new answer failed until the code was written (71 failing rows, then none).

## Known Stubs

None.

## Threat Flags

None beyond the plan's own register. The one new thing a browser sends is its time zone, which only chooses how a day is written in the words; a zone the server does not know is read as none. The moment sent to Stripe comes from the account's own record and the server's clock.

## Issues Encountered

- A run of the whole unit suite took about 18 minutes with another executor on the same Mac, so every later check was kept to the folders this plan touches.
- No source file was edited while a browser run was under way, since the suite's server reloads pages when a file changes.

## Not done here, on purpose

- No migration, no new column, no new package, no change to any Stripe, Vercel, Clerk or Neon setting. Stripe was never called.
- `STATE.md`, `ROADMAP.md` and `REQUIREMENTS.md` were left to the orchestrator.
- The seller's line and its tests were left alone (plan 30-13 removes it). W6 and W12 to W15 belong to plans 30-12 and 30-13.

## Self-Check: PASSED

- Found: `lib/billing/first-payment.ts`, `lib/billing/first-payment.test.ts`, `lib/billing/first-payment-later.test.ts`, `e2e/early-first-payment.spec.ts`, `.planning/phases/30-the-founders-reward/30-WORDS.md`.
- Found in the branch's history: `f5c68447`, `42fad0f0`, `3a0b878d`, `75061507`, `0fec5800`, `b7d03061`.
- The working tree was clean after the last task commit.

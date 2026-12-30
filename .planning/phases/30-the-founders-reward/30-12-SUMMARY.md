---
phase: 30-the-founders-reward
plan: 12
subsystem: billing
status: complete
tags: [early-users, free-month, first-payment, change-of-plan, cancel, founder-notes, stripe-sandbox-tool, marking-script, your-plan, words, vitest, playwright]

requires:
  - phase: 30-the-founders-reward
    provides: "plan 30-11: a plan bought in the free month takes the card, charges nothing, and is first paid for the moment the free month ends; the one rule that opens such a plan before it is paid for (opensBeforeFirstCharge); the pretend Stripe the tests run on"
  - phase: 30-the-founders-reward
    provides: "plan 30-05: the early users' marking script and its rules (lib/entitlements/early-users-plan.ts)"
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "the checkout, the sync from Stripe, the cancel made when an account is deleted, the founder's plan notes, and the sandbox test tool"
provides:
  - "The road from the lower plan to the top plan before the first payment: an ordinary first purchase of the top plan, first paid for on the same day, made beside the lower plan nobody was charged for; the lower plan is ended, with no bill, only by a read of Stripe that shows the top plan's purchase finished"
  - "lib/billing/plan-state.ts: hasNoPaidBill, and the one rule cut down to what it needs so four callers can ask it (the stored facts, the checkout, the sync, the move-up standing)"
  - "lib/billing/early-copy.ts: replacesLowerPlanOf and the window's sentence that the top plan takes the lower plan's place (W6); lib/billing/early-user-copy.ts: moveUpHowLine (W12) and cancelledNotChargedLine (W13)"
  - "lib/billing/plan-change.ts and lib/contact/plan-notice.ts: the founder's notes say when a first payment is still to come, that a plan was cancelled before it with nothing charged, and a new note for a first payment that fails"
  - "lib/billing/test-checkout.ts and scripts/stripe-test-checkout.ts: the early-user case bought as the app sells a plan in the free month, with --first-payment-in <minutes>, and a read-back of a plan that shows its billing anchor and its period"
  - "lib/entitlements/founding.ts: launchForFreeMonthEnd, the month rule backwards; scripts/mark-early-users.ts: --free-month-ends-in <minutes>, on the development copy only"
affects: [30-09, 30-13, 31]

actuals:
  tokens: 90600   # chars/4 over the diff from the base commit to the last task commit (362,410 characters, 43 files)
  tasks: 3
  commits: 12

tech-stack:
  added: []
  patterns:
    - "No press ever ends a plan. A plan gives way to another only on a read of Stripe that shows the other purchase finished, and only when the one that gives way is the lower plan and has no paid bill."
    - "One rule decides that a plan was bought in the free month and not yet charged; a source test names its four callers and fails if a fifth file asks it."
    - "A sentence that promises nothing will be charged is said only when the stored facts make it true (the plan stops no later than its first payment); otherwise the old sentence, which promises nothing, is said."
    - "A sitting's tool builds what the app builds: the sandbox tool's early-user checkout is held, by a test, to the two settings the app's own checkout sends."

key-files:
  created: []
  modified:
    - lib/billing/checkout.ts
    - lib/billing/sync.ts
    - lib/billing/move-up.ts
    - lib/billing/plan-state.ts
    - lib/billing/plan-view.ts
    - lib/billing/plan-change.ts
    - lib/billing/early-copy.ts
    - lib/billing/early-user-copy.ts
    - lib/billing/server-deps.ts
    - lib/billing/stripe-client.ts
    - lib/billing/test-checkout.ts
    - lib/billing/__fixtures__/fake-billing.ts
    - lib/contact/plan-notice.ts
    - lib/entitlements/reader.ts
    - lib/entitlements/founding.ts
    - lib/entitlements/early-users-plan.ts
    - lib/early-user-server.ts
    - app/actions/billing.ts
    - components/billing/agreement-window.tsx
    - components/account/your-plan-page.tsx
    - scripts/stripe-test-checkout.ts
    - scripts/mark-early-users.ts
    - .planning/phases/30-the-founders-reward/30-WORDS.md

key-decisions:
  - "The lower plan is never touched by the press for the top plan. Whoever backs out of Stripe's page keeps it exactly as it was; it is ended only once Stripe's own answer shows the top plan bought."
  - "Where the code rests on what Stripe reports before a first charge, it fails to the side that charges nothing and opens nothing: a lower plan whose latest bill reads as paid, or cannot be read, is never ended and the press is answered that there is already a plan."
  - "The cancelled-and-not-charged sentence names the last whole day the plan is theirs (Feb 4 for a free month that ends on Feb 5), and is said only when the plan stops no later than its first payment."
  - "A first payment that fails is told from the record alone: an early user's plan, started on or after launch, whose card first failed within seven days after the free month's end. Seven days is one named constant."
  - "The marking script's new option is a third way of typing a move's moment, so it reuses the move's one statement, stops and read-backs and adds no path of its own. Its refusal on production is in the options, before anything is read, and again in the verdict."
  - "The sandbox tool's early-user case is never built without the moment of its first payment, and no other case is built with one."

patterns-established:
  - "A plan-change note about money that did not move says so in a fixed line under the line it belongs to (under the price, under the day the plan ends), cleaned and capped like every other line."

requirements-completed: [FOUND-02, FOUND-03, FOUND-04]

coverage:
  - id: D1
    description: "A shaper who bought the lower plan in the free month and wants the top plan right away gets it: the window says it takes the lower plan's place and that nothing was charged for it, the top plan is bought with its first payment on the same day, and the lower plan is ended with no bill only when Stripe shows that purchase finished. Backing out loses nothing."
    requirement: FOUND-03
    verification:
      - kind: integration
        ref: "lib/billing/first-payment-later.test.ts#from the lower plan to the top one before the first payment (plan 30-12, D-24)"
        status: pass
      - kind: integration
        ref: "lib/billing/sync.test.ts#the lower plan gives way to the top one, when both wait for their first payment (plan 30-12, D-24)"
        status: pass
      - kind: unit
        ref: "lib/billing/checkout.test.ts#the top plan in place of a lower plan not yet charged: what the server offers (plan 30-12)"
        status: pass
      - kind: unit
        ref: "lib/billing/early-copy.test.ts#the top plan takes the lower plan's place, when the lower one was bought in the free month and not yet charged (plan 30-12, D-24)"
        status: pass
    human_judgment: true
    rationale: "Every test runs on the pretend Stripe. That ending a plan before its first payment makes no bill and no charge, and what Stripe reports for the two plans side by side, can only be seen in its sandbox (plan 30-09)."
  - id: D2
    description: "Nothing is charged twice and nothing is charged before the free month's end: a second payment page is made only beside exactly one lower plan that has never been charged; a plan not yet charged is never sent to Stripe's move-up page; every other account with a plan is told there is already a plan"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/billing/every-door.test.ts#a plan bought in the free month and not yet charged, at all three doors (plan 30-12, D-24)"
        status: pass
      - kind: unit
        ref: "lib/billing/move-up.test.ts#a plan bought in the free month and not yet charged never moves up through Stripe's page (plan 30-12, D-24)"
        status: pass
      - kind: unit
        ref: "lib/billing/plan-state.test.ts#the rule has four callers, each in its own file"
        status: pass
      - kind: integration
        ref: "lib/billing/sync.test.ts#no other plan is ever ended by a read"
        status: pass
    human_judgment: false
  - id: D3
    description: "A plan cancelled before its first payment keeps what it opened until the free month ends and is never charged, and Your plan says so with the last whole day; deleting the account ends a plan that has not been charged with no bill; a first payment that fails gets the usual 14 days"
    requirement: FOUND-04
    verification:
      - kind: integration
        ref: "lib/billing/first-payment-later.test.ts#cancelled before the first payment, a deleted account, and a first payment that fails (plan 30-12, D-24)"
        status: pass
      - kind: unit
        ref: "lib/billing/early-user-copy.test.ts#a plan cancelled before its first payment (plan 30-12, D-24)"
        status: pass
      - kind: unit
        ref: "lib/billing/end-plan.test.ts, lib/billing/portal.test.ts (the rows added for a plan not yet charged)"
        status: pass
    human_judgment: true
    rationale: "Whether Stripe's portal ends a cancelled waiting plan at the first payment's moment, or names a moment of its own, is not known. The sentence that promises no charge is only said in the first case; the sitting reads Stripe's own end back."
  - id: D4
    description: "Your plan offers the top plan under a lower plan not yet charged, and says it opens now and the first payment stays the day it was"
    requirement: FOUND-03
    verification:
      - kind: unit
        ref: "lib/billing/early-user-copy.test.ts#moving up from a plan bought in the free month and not yet charged (plan 30-12, D-24)"
        status: pass
      - kind: unit
        ref: "lib/billing/plan-view.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/move-up.spec.ts#m6"
        status: fail
    human_judgment: true
    rationale: "The browser row m6 still holds plan 30-11's rule (no Move Up under a plan not yet charged) and fails on the stand-in early-waiting-good. That file is plan 30-13's; the row has to be brought up to this plan there. See 'Browser rows plan 30-13 must rewrite'."
  - id: D5
    description: "The founder's note for a new plan or a move up says when its first payment is and that nothing is charged until then; a cancellation before then says nothing was charged; a first payment that fails gets a note of its own"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/contact/plan-notice.test.ts#a plan bought in the free month, before its first payment (plan 30-12, D-24)"
        status: pass
      - kind: unit
        ref: "lib/billing/plan-change.test.ts#a plan bought in the free month, before its first payment (plan 30-12, D-24)"
        status: pass
      - kind: unit
        ref: "components/billing/phase30-words.test.ts"
        status: pass
    human_judgment: true
    rationale: "The notes are the founder's to read on 30-WORDS.md. The failed-first-payment note also rests on when Stripe stamps the first bill, which the sitting has to see."
  - id: D6
    description: "The sandbox tool buys the early-user case as the app sells a plan in the free month (first payment a chosen number of minutes ahead, no part-charge, no trial) and reads a plan back with its state, anchor, period, bill and end"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/billing/test-checkout.test.ts#the early-user case is bought as the app sells a plan in the free month (plan 30-12, D-24)"
        status: pass
      - kind: unit
        ref: "lib/billing/test-checkout.test.ts#subscriptionLines: what the tool prints for a plan's state, its last bill and that bill's charges"
        status: pass
    human_judgment: true
    rationale: "Neither script was run against Stripe. The sitting runs them for real."
  - id: D7
    description: "The marking script can set the development copy so a free month ends a chosen number of minutes ahead, by the app's own month rule run backwards, and never on production"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/entitlements/founding.test.ts#launchForFreeMonthEnd: the month rule backwards (plan 30-12, D-24)"
        status: pass
      - kind: unit
        ref: "lib/entitlements/early-users-plan.test.ts#--free-month-ends-in: a free month's end brought near, for a sitting on the development copy (plan 30-12, D-24)"
        status: pass
    human_judgment: false

duration: 76min
completed: 2026-12-30
---

# Phase 30 Plan 12: A Change of Mind Before the First Payment Summary

**A shaper who bought the GOOD plan in the free month can take the EPIC plan right away, cancel, or delete the account before anything is charged, and nothing is charged twice or early; the founder hears of each; and his test sitting has the two tools it needs.**

## Performance

- **Duration:** 76 min
- **Started:** 2026-12-30T09:00:16Z
- **Completed:** 2026-12-30T10:16:00Z
- **Tasks:** 3
- **Commits:** 12 (six failing-test commits, six that make them pass)
- **Files modified:** 43

## What a shaper sees

- **GOOD to EPIC before the first payment.** Under a GOOD plan bought in the free month, Your plan now offers the EPIC plan and says: move up and it opens now, and the first payment stays the day it was. The window for it says the EPIC plan takes the GOOD plan's place and that nothing was charged for the GOOD plan. Pressing on takes them to Stripe's page for the EPIC plan. If they back out, the GOOD plan is exactly as it was. Once Stripe shows the EPIC plan bought, the GOOD plan is ended with no bill.
- **Cancelled before the first payment.** Your plan says: "Your plan is cancelled, and you won't be charged. Its last day is Feb 4, 2027, then you're on the FAIR plan. You keep every board." with the line about taking it back still under it. A plan that Stripe sets to stop later than its first payment reads the sentence every cancelled plan reads, which promises nothing about a charge.
- **Everybody else:** nothing changed. A second press with a plan already held is told there is already a plan.

## What the founder sees

- A note for a new plan, or a move up, bought in the free month has one more line under the price: when the first payment is, and that nothing is charged until then.
- A note for a cancellation before the first payment has one more line under the day the plan ends: cancelled before its first payment, nothing was charged.
- A new note, "first payment failed", when the card does not go through at the free month's end.
- All of them are on `30-WORDS.md`, written again from the code (8 rows more than before this plan).

## The two tools for the sitting

- **`scripts/stripe-test-checkout.ts`**: `open founders` now makes the early user's checkout the way the app does in the free month: a card today, nothing charged, the first payment set ahead of this machine's clock, no trial. `--first-payment-in <minutes>` says how far ahead (200 unless told, never under 125, at most 27 days). It prints the first payment's date and what Stripe's page should say: $0.00 due today, then the price starting on that date. `subscription <customer id>` now also prints the billing anchor and whether it is still ahead, and when the period started. It still ends nothing.
- **`scripts/mark-early-users.ts`**: `--free-month-ends-in <minutes>` (a whole number, 125 or more), on the development copy only. It works out the launch moment whose free month ends that many minutes from now and moves the record's to it, exactly as `--move-launch-to` does. In a sitting it comes second, after `--move-launch-to now` has marked the new test accounts. On the 29th to the 31st after a shorter month no launch has that end: it stops, writes nothing, and says the first time of day (UTC) at which it will work.
- Neither was run against Stripe, Clerk or a database here. Only their refusals and `cases` were run, which need no key and send nothing.

## Task Commits

1. **Task 1: from the lower plan to the top one before the first payment, at every door**
   - `4fa28ed0` test: changing from the lower plan to the top one before the first payment, at every door (failing)
   - `fbd988d1` feat: the top plan can be bought in place of a lower plan nobody was charged for, and backing out loses nothing
   - `29c4375f` test: Your plan offers the top plan before the first payment, and the window says it takes the lower plan's place (failing)
   - `106990fc` feat: Your plan offers the top plan before the first payment, and the window says it takes the lower plan's place
2. **Task 2: cancelled before the first payment, a deleted account, a failed first payment, and the founder's notes**
   - `8b2bd12e` test: cancelling, deleting and a failed first payment before anything is charged, and what the founder is told (failing)
   - `ea093d9f` feat: the founder hears when a first payment is still to come, when a plan is cancelled before it, and when it fails
   - `9858e7a9` test: Your plan says a plan cancelled before its first payment won't be charged (failing)
   - `2b5c1d04` feat: Your plan tells a shaper who cancels before the first payment that they won't be charged
3. **Task 3: the sandbox tool's early-user checkout, its read-back, and the line that brings a free month's end near**
   - `633d5509` test: the sandbox tool buys the early-user case as the app sells a plan in the free month, and reads a waiting plan back (failing)
   - `1729d29f` feat: the sandbox tool buys the early-user case with its first payment a few hours ahead, and reads a waiting plan back
   - `4d85bb0f` test: the month rule backwards, and the marking script's line that brings a free month's end near (failing)
   - `0f321d8a` feat: the marking script can bring a free month's end to a few hours from now, on the development copy only

## Checks run

- `npx vitest run lib/billing lib/entitlements lib/contact lib/early-user-server.test.ts components/billing --maxWorkers=2`: **57 files, 5,509 tests, all pass** (after the last code change).
- `npx tsc --noEmit`: exit 0.
- `npm run lint`: exit 0. Three warnings, all in two files this plan did not touch (`lib/db/import-designs-action.test.ts`, `lib/shop/public-board-needs-name.test.ts`), the same three as before.
- Task 3's own list (`test-checkout`, `founding`, `early-users-plan`, `early-users-source`, `move-script-source`, `stripe-isolation`, with `purity`, `names-source` and `board-limits-source` beside them): 9 files, 1,130 tests, all pass.
- For information, in a browser on the computer (`IS_WEBPACK_TEST=1 PW_PORT=3294 ... --project=desktop --workers=1`):
  - `e2e/early-first-payment.spec.ts`, `e2e/move-up.spec.ts`, `e2e/your-plan-early.spec.ts`: 26 pass, **1 fails (move-up m6, below)**.
  - `e2e/early-window.spec.ts`, `e2e/billing.spec.ts`, `e2e/early-user.spec.ts`: 35 pass, 3 fail. The three are w1, e1 and e2, the old-words rows plan 30-11 already listed for plan 30-13. Nothing new there.

## Browser rows plan 30-13 must rewrite

- **`e2e/move-up.spec.ts` m6** ("the Your plan page offers Move Up under the lower paid plan, by the month and by the year, and under nothing else") now fails, on the last stand-in it walks, `early-waiting-good`. It expects no Move Up under a GOOD plan bought in the free month and not yet charged, which was plan 30-11's rule. This plan offers it there on purpose. Every other stand-in in that row passes. The row needs `early-waiting-good` added to the ones offered, and for that one the sentence above the button is `moveUpHowLine` (W12), not the usual one. The file is not this plan's and is on plan 30-13's list, so it was left as it is and not weakened.
- w1, e1 and e2 are unchanged from plan 30-11's list.
- Not covered in a browser: the window's "takes the place of" line (W6) and the cancelled-and-not-charged sentence (W13). The stand-in has no shaper who presses for the EPIC plan over a waiting GOOD plan, and none cancelled before a first payment. Plan 30-13 adds those stand-ins. Both are held by unit tests and by the words page.

## Which of the three needed no new code

Plan 30-11's rule was right for all three. Each was proved on the pretend Stripe and none needed a change to the money path:

- **The portal's cancel** of a plan not yet charged: no new code. The record keeps the plan until the first payment's moment and stores that moment as its end (`paidFactsFrom` already wrote the anchor there; one more test row was added).
- **A deleted account** with a plan not yet charged: no new code. The cancel made on deletion ends it at once, with no bill.
- **A first payment that fails:** no new code for the plan itself. It gets the usual 14 days, the failed-card strip and Your plan's words as any failed renewal does.

What was new in Task 2 was only what is said: the founder's three notes, and Your plan's sentence for a plan cancelled before its first payment.

## What is not known about Stripe, for the sitting (plan 30-09)

Every test runs on the pretend Stripe. Where the code rests on something the real Stripe has not been seen to do, it fails to the side that charges nothing and opens nothing it shouldn't.

1. **Does Stripe make a bill of $0 marked paid for a plan before its first charge, or hand the bill over only as an id?** Then the lower plan reads as having a paid bill, or an unreadable one: the press for the top plan is answered "there is already a plan" and no read ever ends the lower plan. Safe, but the road to the top plan would not open. Read a waiting plan back with `subscription <customer id>` and look at "last bill".
2. **That ending a plan before its first payment makes no bill and no charge** can only be shown in the sandbox.
3. **Both plans live when the first payment's moment comes.** The lower plan is ended on the read that sees the top plan bought, and on every later read until it is gone. If every one of those reads were missed or failed until the free month's end, both would be billed. The founder's existing note for two plans on one account is the backstop.
4. **A top plan left unfinished** (the card step not completed) beside the waiting lower one is answered "there is already a plan", and the lower plan is not ended.
5. **What period Stripe reports** for a plan before and after its anchor. The stored paid time ends at the anchor whatever Stripe says (plan 30-11).
6. **When Stripe stamps the first bill.** The failed-first-payment note is sent when the card first fails within seven days after the free month's end. If Stripe stamps that bill before the free month's end, no such note is sent; the failed-card strip and Your plan still work.
7. **Stripe's portal cancel of a waiting plan:** whether it sets the plan to end at the anchor, or names a moment of its own. The sentence "you won't be charged" is only said when the stored end is no later than the first payment.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Two files outside the plan's list had to change for Task 1**
- **Found during:** Task 1
- **Issue:** The one rule reads a plan's billing anchor and its price's own figure. The move-up path's read of Stripe (`lib/billing/stripe-client.ts`) did not carry either, so the move-up door could not tell a plan not yet charged from a paid one.
- **Fix:** Two mapped fields added to that read (`billing_cycle_anchor`, `price.unit_amount`). Nothing of the card or the bill.
- **Files modified:** `lib/billing/stripe-client.ts` (not on the plan's list)
- **Commit:** `fbd988d1`

**2. [Rule 3 - Blocking] The Phase 29 words page listed every kind of founder's note**
- **Found during:** Task 2
- **Issue:** `components/billing/phase29-words.test.ts` walks every kind of plan note and fails on one it has no row for. The new "first payment failed" note is Phase 30's.
- **Fix:** That kind is left off Phase 29's page by name, the way the first Phase 30 kind already was, and is on Phase 30's page instead.
- **Files modified:** `components/billing/phase29-words.test.ts` (not on the plan's list)
- **Commit:** `ea093d9f`

**3. [Rule 3 - Blocking] The marking script's options are read in a file the plan's list left out**
- **Found during:** Task 3
- **Issue:** The plan asks for the new option to be "parsed and refused like the others, reusing the move's own code path". The others are parsed in `lib/entitlements/early-users-plan.ts`, which the plan names under "read first" and whose tests it runs, but which is not on its list of files.
- **Fix:** The option, its two limits, and the verdict's part were added there, with their tests in `early-users-plan.test.ts`. The script itself gained one line and its help text.
- **Files modified:** `lib/entitlements/early-users-plan.ts`, `lib/entitlements/early-users-plan.test.ts` (neither on the plan's list)
- **Commit:** `4d85bb0f`, `0f321d8a`

**4. [Rule 2 - Missing critical] A ceiling on both tools' minutes**
- **Found during:** Task 3
- **Issue:** The plan gives a least (125) and no most. A very large number would set a launch moment in the future (nobody an early user yet) or a first payment Stripe refuses.
- **Fix:** Both take at most 27 days, which is under the shortest month.
- **Commit:** `1729d29f`, `0f321d8a`

### Pinned tests edited, each because this plan changes what it pinned

- `lib/billing/move-up.test.ts`: "five standings" is six (the new `not-charged`), and two pins on the shape read from Stripe gained the two fields.
- `lib/billing/plan-state.test.ts`: "the rule has one caller" is four callers, each named with its file.
- `lib/billing/checkout.test.ts`: the pinned normal offer gained `replacesLowerPlan: false`.
- `lib/early-user-server.test.ts`: the pinned view of a plan not yet charged gained which plan the first payment is for.
- `lib/billing/plan-view.test.ts`: the pinned list of imports gained `./first-payment`.
- `lib/contact/plan-notice.test.ts`: "seven kinds" of note is eight.
- `components/billing/phase30-words.test.ts`: the count of windows and of rows that name the Terms day.
- `lib/billing/test-checkout.test.ts`: the early-user case's expectation (it said "start paying now"), the shape of the `open` command (it now says how far ahead the first payment is), the two pinned read-backs (two more lines each), and the "all five dropped" row for the early-user case (its first payment is part of the case and is never dropped; the old exact shape is still held for a case charged at the purchase).
- `lib/entitlements/early-users-plan.test.ts`: the sentence listing the options the script knows now names the new one. Not on the plan's list; see deviation 3.

No test was weakened or skipped to get past it.

### Other things that differ from the plan's wording

- **The no-launch stop comes at the verdict, not at the options.** It needs the script's clock, and everything the script prints is held by a source test to a fixed list. So on a day no launch has the wanted end, the script has listed the accounts and read the record before it stops. It writes nothing. The refusal on production is in the options, before anything is read, as the plan asks.
- **The window's guard for a "see" press** that the plan sketched was not needed: the window already opens the agreement for the top plan, and the server's offer decides. `viewFor` is unchanged.
- **The "14 days" in the failed-first-payment note** is typed as the plan writes the sentence, and a test holds it to the app's own number of days.
- **The checkout names no request that ends a plan.** Its own read of "is there already a plan" goes through the same sync, which may end the lower plan when the top one is already bought.
- **The browser port was 3294,** as the brief gave it, where the plan says 3312. Independent checks were run side by side in one step with a log and an exit line each, as the brief asks, where the plan says one call each.

**Total deviations:** 4 auto-fixed (3 blocking, 1 missing critical).
**Impact on plan:** none on what was built. Five files outside the plan's list were changed, each the smallest change that the work needed.

## For plans 30-09 and 30-13

- **30-13:** `e2e/move-up.spec.ts` m6 (above). The stand-ins it adds (`early-waiting-epic`, `early-waiting-cancelled`, and a shaper who takes the EPIC plan over a waiting GOOD plan) are what will show W6, W12 and W13 in a browser.
- **30-09 (the sitting):** the order is `--move-launch-to now`, then `--check --free-month-ends-in 200`, then `--free-month-ends-in 200`; buy with the app in the next 80 minutes; read the plan back with `subscription <customer id>`. The seven unknowns above are what to look for.
- The founder was told that backing out of Stripe's page never loses a GOOD plan already bought, and that the GOOD plan ends only once the EPIC plan is bought. Both are held by tests.

## TDD Gate Compliance

Every task has its `test(...)` commits before its `feat(...)` commits, two pairs each: `4fa28ed0` before `fbd988d1`, `29c4375f` before `106990fc`; `8b2bd12e` before `ea093d9f`, `9858e7a9` before `2b5c1d04`; `633d5509` before `1729d29f`, `4d85bb0f` before `0f321d8a`. Each test commit was seen failing first.

In Task 2's first test commit the proofs for the portal's cancel, the deleted account and the failed card passed already, against plan 30-11's code; that is the plan's own point (step 4, "proved, not changed"). The rows for the founder's notes failed until the code was written. I had written the notes' code before running those rows, so I took the code back out, saw them fail, and put it back before committing the two separately.

## Known Stubs

None.

## Threat Flags

None beyond the plan's own register. No new network endpoint, table or column. The one request that ends a plan is the cancel the app already made when an account is deleted; it is now also reachable from a read of Stripe, under the conditions in T-30-70, which the tests hold. The marking script's new option refuses on production in two places (T-30-74).

## Issues Encountered

- The session ran out of room twice and was picked up from its own notes; no work was lost and no commit was redone.
- No source file was edited while a browser run was under way.

## Not done here, on purpose

- No migration, no new column, no new package, no change to any Stripe, Vercel, Clerk or Neon setting. Stripe, Clerk and the database were never called.
- `STATE.md`, `ROADMAP.md`, `REQUIREMENTS.md` and `30-CONTEXT.md` were left to the orchestrator.
- The seller's line and its tests were left alone (plan 30-13 removes it).
- No browser row was edited.

## Self-Check: PASSED

- Found: `lib/billing/checkout.ts`, `lib/billing/sync.ts`, `lib/billing/move-up.ts`, `lib/billing/plan-state.ts`, `lib/billing/plan-change.ts`, `lib/billing/early-copy.ts`, `lib/billing/early-user-copy.ts`, `lib/billing/test-checkout.ts`, `lib/contact/plan-notice.ts`, `lib/entitlements/founding.ts`, `lib/entitlements/early-users-plan.ts`, `scripts/stripe-test-checkout.ts`, `scripts/mark-early-users.ts`, `components/account/your-plan-page.tsx`, `components/billing/agreement-window.tsx`, `.planning/phases/30-the-founders-reward/30-WORDS.md`.
- Found in the branch's history: `4fa28ed0`, `fbd988d1`, `29c4375f`, `106990fc`, `8b2bd12e`, `ea093d9f`, `9858e7a9`, `2b5c1d04`, `633d5509`, `1729d29f`, `4d85bb0f`, `0f321d8a`.
- No tracked file was deleted between the base commit and the last task commit.
- The working tree was clean after the last task commit.

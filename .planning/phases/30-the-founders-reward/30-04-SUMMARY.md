---
phase: 30-the-founders-reward
plan: 04
subsystem: billing
status: complete
tags: [early-users, half-price, move-up, customer-portal, stripe, billing, vitest, playwright]

requires:
  - phase: 30-the-founders-reward
    provides: "plan 30-01: the launch moment on the account record, foundingDates, lastWholeDayText, earlyStanding and heldForGood in the reader"
  - phase: 30-the-founders-reward
    provides: "plan 30-02: the early user's first purchase (checkoutOfferFor, foundersOfferAt, foundersCents, early-copy.ts), buyerOnRecord in the action, the stand-in's early choices and asEarlyUser"
  - phase: 30-the-founders-reward
    provides: "plan 30-03: the price a plan really charges on the record, planViewOf's fourth argument, the free-month view, the pretend Stripe's prices"
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "the move up (move-up.ts), the portal setups (portal-configs.ts), the agreement window, the sandbox tools"
provides:
  - "lib/billing/portal-configs.ts: seven portal setups (manage and six move-up ones); `founders` beside `normal` on RETIRED_PORTAL_MARKS; moveUpSetupForMove(from, to), moveUpSetupsFrom(lookupKey), MOVE_UP_SETUP_NAMES; foundersSetup, FOUNDERS_PRORATION, FOUNDERS_SCHEDULE_CONDITIONS, manageSetupFor and moveUpSetupFor removed"
  - "lib/billing/move-up.ts: moveUpStanding, moveUpTarget, moveUpOfferOf, moveUpOfferFor and startMoveUpFor take where an early user stands; MoveUpOnRecord { early, heldForGood }; the offer carries from, target and cents; the words-changed answer carries why and halfPriceEndedAt; pretendMoveUpPlans(facts, priceSet)"
  - "lib/billing/early-copy.ts: earlyMoveUpWords, earlyMoveUpText, earlyMoveUpVersion, EarlyMoveUpInput; EARLY_COPY.moveUpHalf and EARLY_COPY.moveUpLate"
  - "lib/early-user-server.ts: standInPlanFacts(choice, heldTier, now), the three things the stand-in's Your plan is made from"
  - "app/actions/billing.ts: readMyPlan hands the early standing to the plan's view; moveUpOffer and startMoveUp hand the move the early standing and held-for-good from the one read of the record; the stand-in plays both early move ups"
  - "lib/billing/founders-guard.ts: FoundersOffer is none or low-and-high; portalSetForLookupKey removed"
  - "lib/billing/every-door.test.ts: one table for who is offered which price at a first purchase, at the move-up question and at the move up itself"
  - "lib/billing/__fixtures__/fake-billing.ts: stripe.activePricesAsked"
affects: [30-06, 30-07, 30-08, 30-09, 31]

actuals:
  tokens: 90223   # chars/4 over the whole diff from the base commit to the last task commit (360,893 characters, 24 files)
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "One page of Stripe's for one move: a portal setup lists exactly the price a plan is on and the price it moves to, so no page the app opens offers a choice of price. The setup is found from the two prices of the move, never from the plan's price alone."
    - "The window, the page and the charge agree because one answer makes all three: the server's offer carries the target price, its cents, the words and their version, and the yes is stored at those cents."
    - "A press whose words are not the server's own gets the server's words back, unticked, with why they differ. The price is named as the reason only when the account's own 60 days ended under an open window."
    - "A door is handed what the server itself read about the account (where it stands as an early user, whether it is held for good) and nothing a browser sent. One table walks every kind of account through every door."
    - "A pinned test that has to change is changed in the open, with the reason written beside the case."

key-files:
  created:
    - lib/billing/every-door.test.ts
    - .planning/todos/completed/2026-12-21-founders-portal-choices-after-day-60.md
  modified:
    - lib/billing/portal-configs.ts
    - lib/billing/portal-configs.test.ts
    - lib/billing/move-up.ts
    - lib/billing/move-up.test.ts
    - lib/billing/early-copy.ts
    - lib/billing/early-copy.test.ts
    - lib/billing/founders-guard.ts
    - lib/billing/founders-guard.test.ts
    - lib/billing/portal.ts
    - lib/billing/portal.test.ts
    - lib/billing/test-checkout.ts
    - lib/billing/test-checkout.test.ts
    - lib/billing/stripe-isolation.test.ts
    - lib/billing/__fixtures__/fake-billing.ts
    - lib/early-user-server.ts
    - lib/early-user-server.test.ts
    - app/actions/billing.ts
    - components/billing/agreement-window.tsx
    - scripts/stripe-catalog.ts
    - scripts/stripe-test-checkout.ts
    - e2e/move-up.spec.ts

key-decisions:
  - "A plan's page at Stripe for a move up is chosen from the price the plan is on at Stripe at that moment and the price the server chose, so a half-price plan moves at half price inside the 60 days and at the usual price after, each on a page that lists those two prices and no other."
  - "The old page that listed all four half prices is retired, not repaired: the catalogue script switches it off, and the app can no longer find it to open it."
  - "An account held on the top plan for good is never moved up, at either price. With no plan of its own it is answered as anyone with no plan is, which is what the browser test from Phase 29 expects, and the purchase that answer points to is refused at its own door."
  - "An early user inside the 60 days who somehow pays the usual price for the lower plan moves up at the usual price, as the plan's behaviour list says. The app never puts an early user there, and the window names the price that is charged."
  - "Half price has two offers, not three: one date ends it for both plans (D-02). The old third offer is refused like any other unknown word."

requirements-completed: [FOUND-02, FOUND-03, FOUND-04]

coverage:
  - id: D1
    description: "An early user paying half price for the lower plan moves up at half price inside the 60 days and at the usual price after, told the price before the yes, and the yes is stored at that price"
    requirement: FOUND-03
    verification:
      - kind: unit
        ref: "lib/billing/move-up.test.ts"
        status: pass
      - kind: unit
        ref: "lib/billing/every-door.test.ts#a move up from the lower plan (D-10)"
        status: pass
      - kind: e2e
        ref: "e2e/move-up.spec.ts#m13 early-good-month, m14 early-good-late (desktop)"
        status: pass
    human_judgment: false
  - id: D2
    description: "No page of Stripe's that the app opens lets a shaper choose a price: seven setups, each move-up one listing two prices; the free-choice founders' setup retired and switched off by the catalogue script's plan"
    requirement: FOUND-03
    verification:
      - kind: unit
        ref: "lib/billing/portal-configs.test.ts"
        status: pass
      - kind: unit
        ref: "lib/billing/portal.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Your plan is handed where an early user stands, for a signed-in shaper and for the browser suite's stand-in"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/early-user-server.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/your-plan.spec.ts, e2e/card-failed-strip.spec.ts (desktop)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Nobody is offered a price they are not owed at any door; a plan that ended starts again at half price inside the 60 days and the usual price after; the site owner is sold nothing; a shaper whose gift of the top plan ended at launch is an early user like any other"
    requirement: FOUND-04
    verification:
      - kind: unit
        ref: "lib/billing/every-door.test.ts"
        status: pass
      - kind: unit
        ref: "lib/billing/founders-guard.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "What Stripe itself shows on the four new move-up pages, with test money"
    verification: []
    human_judgment: true
    rationale: "The four new setups exist at Stripe only after the catalogue script is run there, which no agent does. It is proved at the sandbox sitting (plan 30-09)."

metrics:
  duration: about 2 hours 45 minutes, across one dropped connection
  completed: 2026-12-29
---

# Phase 30 Plan 04: A Half-Price Plan Moves Up at the Right Price, and Every Door Is Held by One Table Summary

**One line:** an early user paying half price for the GOOD plan can move up to the EPIC plan at half price inside their 60 days and at the usual price after them, on a page of Stripe's that offers no choice of price; Your plan is handed where an early user stands; and one table holds who is offered which price at every place a plan is sold.

**For whoever runs the next steps, first:** nothing here touched Stripe. The four new move-up pages do not exist at Stripe, and the old page that listed all four half prices is still switched on there, until the catalogue script is run on that account (`scripts/stripe-catalog.ts`, the orchestrator's or the founder's to run, never an agent's without `--check`). Until then a normal move up works exactly as before, and an early user's move up answers "try again". The app itself can already no longer open the old page.

## What a shaper gets

Nothing changes on the live site today: early users exist only once the go-live switch is on and the marking run has been made.

Once charging is on:

- An early user paying half price for the GOOD plan who presses Choose on the EPIC plan sees a window that names the price they will really pay. Inside their 60 days that is half the usual price, said as the early user's price with the usual price beside it. After the 60 days it is the usual price, and the window says the last day half price could be started.
- The price in the window is the price on the plans page and the price charged. Plan 30-02 left a gap here (the plans page showed the EPIC plan at half price while the move-up window named the usual one); it is closed.
- If the 60 days end while the window is open, pressing Continue brings the new words back with the box unticked and says the price changed. Nothing is charged under words that named another price.
- Stripe's own page for the move shows that one change and nothing else. There is no longer a page where a shaper can pick among the half prices.
- Your plan knows the free month and the last day for half price (the lines on the page itself are plan 30-07's).

## What the founder gets

- **Seven pages at Stripe in place of four.** One where a card, the bills and cancelling are looked after for every plan, at any price, and where no plan can be changed. Six where a plan is moved up, each listing two prices: two for the usual prices, two for a half-price plan inside the 60 days, two for a half-price plan after them.
- **The old half-price page is retired.** It listed all four half prices, so anybody opened in it could choose among them, after the 60 days too. The catalogue script now switches it off wherever it finds it switched on, as it already did for the old page for the usual prices, and a check cannot pass while it is still on.
- **Your own account is sold nothing at any door,** and neither is any account given the top plan with no end date. This holds whatever such an account pays for at Stripe and whatever a browser sends.
- **Everybody signed up before launch gets the same deal.** A shaper whose gift of the top plan ended at launch is treated exactly as any other early user, at every door, row for row.
- **The day-60 to-do is closed,** with how each of its two gaps ended.

## What was built

### Task 1: Your plan now knows where an early user stands (commit ffa2d169)

`readMyPlan` hands the plan's view where the account stands as an early user, from the same single read of the record the purchase doors use. The browser suite's stand-in does the same through `standInPlanFacts`, so a pretend early user's Your plan is made from the same three things as a real one's.

### Task 2: moving up at the right price, on a page with no choice (commit eed8d628)

- **The pages.** `portal-configs.ts` describes seven setups. Each of the six move-up ones lists one price for each of the two products, bills the move on the day, and allows no cancelling. `founders` joined `normal` on the retired list. `moveUpSetupForMove(from, to)` answers a setup for exactly six pairs of prices and null for the other fifty-eight. No setup states a change that waits for a period's end any more, so the open question in 24-STRIPE-ANSWERS section 11 (a fourth change while one waits) no longer has a case, and the file's header says so.
- **The move.** A plan on the half price for the GOOD plan can move up only on an early user's own account; on any other account it is sent to Your plan, as before. The target is the half price for the EPIC plan while the account's 60 days are open and the usual price after. Each price is asked of Stripe by name and must be exactly the app's own figure. The yes is stored at the target's own cents with the exact words shown.
- **The words.** `earlyMoveUpWords` reuses the usual move-up sentences and changes only the price sentence (inside the 60 days) or adds one sentence before it (after them). Prices arrive as numbers; the file still imports no price list.
- **The stand-in.** `early-good-month` is offered the EPIC plan at half price and `early-good-late` at the usual price with the late sentence. Two new browser cases, m13 and m14, walk both from the plans page to Stripe's stand-in page.
- **The tools.** The sandbox tool knows the seven pages by name, takes `--to` for the six move-up ones and `--flow` for manage alone, and refuses a link for either retired page by name. The catalogue script's header and closing line say seven.

### Task 3: every door on one table (commit 55aaaf16)

- **The rule.** `FoundersOffer` is `none` or `low-and-high`. The function that named a page from a plan's price is gone; the sandbox tool now says which price list a plan is on from its lookup key.
- **The table.** `lib/billing/every-door.test.ts`, 212 rows, runs the real `startCheckoutFor`, `moveUpOfferFor` and `startMoveUpFor` with the pretend Stripe. Each account is a record; where it stands and whether it is held for good are worked out by the reader's own two rules, as the server does. It covers a first purchase, starting to pay in the free month, a move up, a plan that ended three ways and is started again, a plan still running or with a failing card, a second purchase with a live plan at any of the eight prices, the accounts held for good, the gift that ended at launch, and what a browser can send. The row for a record that could not be read is held on the action's own code.
- **Does the table bite?** Checked twice by breaking the code on purpose and putting it back: a rule that offers half price to everyone fails 48 rows, and a held-for-good account that is allowed to move up fails 12.

## Checks run

| When | Check | Result |
|------|-------|--------|
| Task 1 | unit tests, 7 files | 599 passed (a first run before the code: 23 failed, as they should) |
| Task 1 | `e2e/your-plan.spec.ts`, `e2e/card-failed-strip.spec.ts`, desktop | 36 passed |
| Task 2 | the plan's nine unit files plus five that read the action and the window, 14 files | 1,542 passed |
| Task 2 | `e2e/move-up.spec.ts`, `e2e/your-plan.spec.ts`, desktop | first run 41 passed, 1 failed (m3, see Deviations 3); after the fix 42 passed |
| Task 3 | all of `lib/billing`, 24 files | 2,623 passed |
| Task 3 | the five other unit files the plan names | 307 passed |
| Plan | `lib/billing` and `lib/early-user-server.test.ts`, 25 files | 2,701 passed |
| Plan | names, server trust and Phase 29's words, 3 files | 165 passed |
| Plan | `e2e/move-up.spec.ts`, `e2e/your-plan.spec.ts`, `e2e/card-failed-strip.spec.ts`, desktop | 52 passed |
| Each task and the plan | `npx tsc --noEmit` | exit 0 |
| Each task and the plan | `npm run lint` | exit 0 (three older warnings in two test files this plan did not touch) |

Every browser run used port 3293, one worker, the desktop project, under `IS_WEBPACK_TEST=1`. A check that was cut off when the connection dropped was run again from the start and its first result not counted.

## Task Commits

1. **Task 1: Your plan is handed its early facts** - `ffa2d169` (feat)
2. **Task 2: Moving up at the right price, through setups that list two prices and no more** - `eed8d628` (feat)
3. **Task 3: Every door on one table, the founders' rule corrected, and the day-60 to-do closed** - `55aaaf16` (feat)

## Decisions Made

See `key-decisions` above. Two more, smaller:

- The catalogue script's line for switching a retired page off reads the same for both retired pages ("the old setup that let a plan be moved to any price"), since that is what each did within its own price list.
- `moveUpSetupsFrom` and `MOVE_UP_SETUP_NAMES` were added to `portal-configs.ts` and `RETIRED_TEST_SETUPS` to `test-checkout.ts`, beyond the plan's list, so the sandbox tool can say which pages a plan moves up in and which it refuses without typing a list of its own.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] The move-up doors are handed whether the account is held for good**
- **Found during:** Task 2
- **Issue:** The plan hands the move-up doors the early standing only. An account held on the top plan for good still reads as inside its 60 days, so a site owner's account that paid for the GOOD plan would have been offered a move up at half price. D-21 says such an account is sold nothing.
- **Fix:** `MoveUpOnRecord` carries `heldForGood` beside `early`, from the same read of the record. A plan such an account pays for is never moved, and no price is asked about.
- **Files modified:** lib/billing/move-up.ts, app/actions/billing.ts, lib/billing/move-up.test.ts
- **Committed in:** eed8d628

**2. [Rule 3 - Blocking] One file outside the plan's list: `components/billing/agreement-window.tsx`**
- **Found during:** Task 2
- **Issue:** The plan says the window "already reads" why the words changed. It read that for a first purchase only; for a move up it dropped the reason, so the window could not say the price changed.
- **Fix:** The smallest change that works: the move up's answer passes `why` and `halfPriceEndedAt` on, as a first purchase's does, and one sentence of the file's header says so. Nothing else in the file changed.
- **Files modified:** components/billing/agreement-window.tsx
- **Committed in:** eed8d628

**3. [Rule 1 - Bug] My first cut of the held-for-good rule changed an older answer, and a Phase 29 browser test caught it**
- **Found during:** Task 2, the first browser run (m3 failed; the other 41 passed)
- **Issue:** I first answered a held-for-good account "Your plan" before anything was read. A shaper who holds the top plan as a gift and pays for nothing used to get the line under the lower plan's button that says they are on the higher plan; with my change the Your plan window opened in its place. The test was right and was not edited.
- **Fix:** A held-for-good account is refused a move only where it has a plan to move. With no plan it is answered as anyone with no plan is, exactly as before, and the purchase that answer points to is refused at the checkout door (plan 30-02's rule). The real road and the stand-in follow the same rule.
- **Files modified:** lib/billing/move-up.ts, app/actions/billing.ts, lib/billing/move-up.test.ts
- **Verification:** the whole browser run again, 42 passed; the every-door table holds both halves
- **Committed in:** eed8d628

### Other differences from the plan, said plainly

- **Port.** Browser runs used port 3293, as the orchestrator ruled, not the plan's 3304.
- **Two files on the plan's list were not changed** because nothing in them needed it: `lib/billing/stripe-catalog.test.ts` pins no count of setups, and `lib/billing/checkout.test.ts` names neither the old offer nor the old function. `scripts/stripe-test-checkout.ts` needed its change in Task 2 and none in Task 3.
- **Tests changed in the open,** each with the reason beside it: the lists of four setups became seven (`portal-configs.test.ts`, `test-checkout.test.ts`, `portal.test.ts`); the cases that held the old half-price page to its own way of charging were turned into cases that hold it retired; `test-checkout.test.ts` now expects the tool to ask for every page a plan moves up in; the founders' rule walks eight combinations where it walked twelve and its tests of the removed function are gone, the old review's case among them; `stripe-isolation.test.ts` no longer expects the sandbox tool to import the founders' rule; `move-up.test.ts`'s words-changed answer gained `why` and `halfPriceEndedAt`; `early-user-server.test.ts`'s pinned import list gained the plan's view.
- **Commits.** Tests and code are together in one commit a task, as the brief asked, so there is no separate failing-test commit. See TDD Gate Compliance.
- **Not run, on purpose:** neither `scripts/stripe-catalog.ts` nor `scripts/stripe-test-checkout.ts`, no command that needs the database or a key, no build, no push.

---

**Total deviations:** 3 auto-fixed (one missing critical rule, one blocking, one bug of my own caught by an older test).
**Impact on plan:** each was needed for the page, the window and the charge to agree and for D-21 to hold at the move-up door. No scope beyond that.

## TDD Gate Compliance

The plan is `type: execute` with three `tdd="true"` tasks, and the brief asked for one commit a task with tests and code together. So the git log has no `test(...)` commit ahead of each `feat(...)`. What stood in for the gate: Task 1's tests were run before its code and failed (23); Task 2's and Task 3's tests were written beside the code, and Task 3's table was proved to fail when the rule is broken (48 rows, then 12).

## Issues Encountered

- The connection dropped in the middle of Task 2. Work carried on from the files as they stood; every check that was under way was run again whole.
- A first purchase checks the words before it looks for a live plan. So a shaper with a live plan who sends words that are not the server's own gets the server's words back, not "you have a plan". Either way nothing is sold; the door table says both.

## Known Stubs

None. One thing is worth knowing though it is not a stub of this plan's: since Task 1, the free-month view can reach Your plan, and `components/account/your-plan-page.tsx` draws no lines for it until plan 30-07 writes them. It is behind the go-live switch.

## Seen on the way, not changed (not this plan's files)

- Several files still describe accounts "marked by hand", which D-22 retired in favour of everybody getting the same deal: `lib/entitlements-server.ts`, `lib/entitlements/move-plan*.ts`, `lib/entitlements/reader*.ts`, `lib/entitlements/move-script-source.test.ts`, `lib/pro-files/tier-matrix.test.ts`, `scripts/move-hand-marks.ts`, `scripts/check-preference-columns.ts`, `e2e/early-user.spec.ts`, `e2e/helpers/early.ts` and the header of `lib/billing/checkout.ts`. Most are plan 30-05's.
- `readMyPlan` uses the standing read at the start of the request. When a sync inside the same call changes the plan, the view's early lines can be one read behind until the next read. It only affects what is shown.

## Threat Flags

| Surface | Where | Data crossing it | Registered as |
|---------|-------|------------------|---------------|
| The move up's "words changed" answer now carries why, and the moment the account's own 60 days ended | `app/actions/billing.ts` (startMoveUp), `lib/billing/move-up.ts` (whyWordsChanged) | the account's own date, from its own record, to its own browser; sent only when the version the browser sent is the half-price move's and the record says the 60 days have ended | T-30-27 |
| Four more portal setups are found by their marks and opened | `lib/billing/move-up.ts` (startMoveUpFor), `lib/billing/portal-configs.ts` | the setup's name is worked out on the server from the plan's price at Stripe and the server's own target; nothing from the browser names it | T-30-26 |
| The stand-in's move up now reads the pretend shaper's tier | `app/actions/billing.ts` (standInMoveUpOffer, standInMoveUp) | reachable only for a caller with no session while the browser suite's stand-in is switched on, which production never is | unregistered (test-only road, same switch as every other stand-in answer) |

No new network call, package, stored key or file write.

## User Setup Required

None for the code. At the sandbox sitting, and again before charging goes live, the catalogue script has to be run on the Stripe account so the four new pages exist and the old half-price page is switched off. That is the founder's or the orchestrator's step.

## Next Phase Readiness

- Plan 30-07 can write Your plan's early lines: the view is handed the free month's end, the last day for half price and whether the plan is at half price.
- Plan 30-09's sitting has what it needs to prove the four new pages with test money: the sandbox tool opens each by name, straight on confirming the move, and refuses a move that is not the plan's own.
- Order to keep in mind at go-live: run the catalogue script on the account before early users can reach a move up, or their move up answers "try again" until it is run.

## Self-Check: PASSED

- Files: `lib/billing/every-door.test.ts`, `.planning/todos/completed/2026-12-21-founders-portal-choices-after-day-60.md` and this summary exist; the to-do is no longer under `pending/`.
- Commits: `ffa2d169`, `eed8d628`, `55aaaf16` are on the branch, on top of `0718a577`.

---
*Phase: 30-the-founders-reward*
*Completed: 2026-12-29*

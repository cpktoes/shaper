---
phase: 30-the-founders-reward
plan: 13
subsystem: billing
status: complete
tags: [early-users, free-month, first-payment, payment-window, seller-removed, pricing-page, stand-ins, your-plan, words, pictures, vitest, playwright]

requires:
  - phase: 30-the-founders-reward
    provides: "plan 30-11: a plan bought in the free month takes the card, charges nothing and is first paid for the moment the free month ends; the window's, the note's and Your plan's words for it; the pretend shaper early-waiting-good"
  - phase: 30-the-founders-reward
    provides: "plan 30-12: the top plan bought in place of a lower plan nobody was charged for; the cancelled-and-not-charged sentence; launchForFreeMonthEnd, the month rule backwards"
  - phase: 30-the-founders-reward
    provides: "plan 30-10: the seller's line in both windows, which this plan takes out again"
provides:
  - "Both payment windows with no seller's name or address, waiting for nothing: the two settings, the server's read of them, the action that sent them to a window and the rule that a site without them sells nothing are deleted, not hidden"
  - "lib/billing/billing-copy.ts: COPY_BY_EMAIL_WORDS and the copyByEmail field of every window's words, stored with a yes and part of its version"
  - "lib/billing/no-seller-source.test.ts: a walk of every source file that fails if either setting's name, the old line or the action comes back, and a proof that both presses that sell go on, on a built site with neither setting"
  - "lib/pricing/pricing-copy.ts: PRICING_COPY.early.keepPlan(name) and getPlanNow(name), the free month's two buttons"
  - "lib/billing/billing-stand-in.ts: three more pretend shapers (early-waiting-epic, early-waiting-cancelled, early-last-hours) and billingStandInLastHoursEnd / LastHoursLaunch / LastHoursNext"
  - "A browser row, on a computer and an iPhone, for every screen an early user reaches after buying in the free month, and a picture of each"
affects: [30-14, 30-09, 31]

actuals:
  tokens: 96900   # chars/4 over the diff from the base commit to the last task commit (387,534 characters, 39 files)
  tasks: 2
  commits: 5

tech-stack:
  added: []
  patterns:
    - "A thing taken out is deleted, and a source test walks every file for its names so it cannot come back unnoticed. The test's own detectors are tried on an invented offender."
    - "A pretend shaper is a record the app's own rules read. Where a state exists only at some hours of the year, the stand-in says so through one function, and every browser row and picture asks that function before it runs."
    - "A browser row that looks for a name in what the server sent names the one field only that thing carries."

key-files:
  created:
    - lib/billing/no-seller-source.test.ts
  modified:
    - lib/billing/billing-copy.ts
    - lib/billing/early-copy.ts
    - lib/billing/billing-stand-in.ts
    - lib/early-user-server.ts
    - lib/pricing/pricing-copy.ts
    - app/actions/billing.ts
    - components/billing/agreement-window.tsx
    - components/pricing/plan-button.tsx
    - playwright.config.ts
    - components/billing/phase30-words.test.ts
    - components/billing/phase29-words.test.ts
    - .planning/phases/30-the-founders-reward/30-WORDS.md
    - .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-WORDS.md
    - e2e/early-window.spec.ts
    - e2e/early-user.spec.ts
    - e2e/pricing-early.spec.ts
    - e2e/your-plan-early.spec.ts
    - e2e/early-user-strip.spec.ts
    - e2e/move-up.spec.ts
    - e2e/billing.spec.ts
    - e2e/early-first-payment.spec.ts
    - e2e/phase30-pictures.spec.ts
  deleted:
    - lib/seller-server.ts
    - lib/seller-server.test.ts
    - lib/billing/seller-line.ts
    - lib/billing/seller-line.test.ts
    - lib/billing/seller-source.test.ts
    - e2e/seller-line.spec.ts
    - e2e/prod/seller-line.spec.ts

key-decisions:
  - "The line about a copy by email is a field of its own in every window's words (copyByEmail), drawn after the Terms line and above the box, and stored with a yes after the Terms line and before the words beside the box. Every window's version changed once because of it."
  - "The site sells with neither seller setting. Nothing reads them, so nothing has to be set or unset in Vercel for this to ship; the two settings there are simply unused."
  - "The pretend shaper who bought the top plan in the free month is on the top plan because they bought it, so the stand-in no longer takes them for an account held for good. This is the one early choice whose own paid plan is the top one; every other choice keeps the old rule."
  - "The free month's last two hours are played by a launch moment worked out with the app's own month rule run backwards. On the seven days of a year no free month can end on, the choice is the last-week shaper, and the browser rows and pictures for it skip with the reason and the next hour they can run."
  - "The strip's browser rows tell the strip's own notice in what the server sent by the one field only the notice carries, since the free month's end now rides with every early user's view for the window's words."

patterns-established:
  - "skipUnlessLastHours(): one skip, with its reason and the next hour, for every browser row that needs a free month ending within two hours."

requirements-completed: [FOUND-02, FOUND-03, GRANT-03]

coverage:
  - id: D1
    description: "Neither payment window says who is selling; the box can be ticked the moment a window opens; the line about a copy by email stands under the Terms line and above the box and is stored with the yes"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/billing/no-seller-source.test.ts"
        status: pass
      - kind: unit
        ref: "lib/billing/billing-copy.test.ts, lib/billing/early-copy.test.ts (the copy line in the stored words, once, and in every version)"
        status: pass
      - kind: e2e
        ref: "e2e/billing.spec.ts#b1, e2e/early-window.spec.ts (expectWindow, every window), e2e/move-up.spec.ts (expectWords)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The site sells with neither seller setting: both presses that sell go on, on a built site, and nothing seller-like is handed to the selling code"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/billing/no-seller-source.test.ts#a built site with neither setting still sells"
        status: pass
      - kind: unit
        ref: "lib/db/ownership.test.ts (seven billing actions, by name)"
        status: pass
    human_judgment: false
  - id: D3
    description: "In the free month the two buttons read Keep GOOD Plan and Get EPIC Plan Now, and neither old label is in any file"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/pricing/pricing-copy.test.ts#the two labels that said paying starts now are in no file (plan 30-13, D-24)"
        status: pass
      - kind: e2e
        ref: "e2e/pricing-early.spec.ts#pe1, pe1b; e2e/early-user.spec.ts#e1, e2"
        status: pass
    human_judgment: true
    rationale: "The two labels are the founder's to read. They are item (a) of the second-look list on 30-WORDS.md."
  - id: D4
    description: "A pretend shaper for every new state, each a record the reader's own rules read: the top plan not yet charged, the lower plan cancelled before its first payment, and under two hours of the free month left"
    requirement: FOUND-03
    verification:
      - kind: unit
        ref: "lib/billing/billing-stand-in.test.ts#the ten early users: when each one's launch moment was"
        status: pass
      - kind: unit
        ref: "lib/early-user-server.test.ts (the record, what it opens, the early standing and Your plan's view of each new choice)"
        status: pass
      - kind: unit
        ref: "lib/billing/move-up.test.ts#the browser suite's stand-in is judged by the same rule"
        status: pass
    human_judgment: false
  - id: D5
    description: "Every screen after a plan is bought in the free month reads as D-24 says, on a computer and an iPhone: the windows, a press with the time zone, the three notes on the way back, Your plan, the plans page, and no strip"
    requirement: FOUND-02
    verification:
      - kind: e2e
        ref: "e2e/early-window.spec.ts#w1, w1b, w1c, w1d, w1e, w1f, w8"
        status: pass
      - kind: e2e
        ref: "e2e/early-user.spec.ts#e1, e2, e2b"
        status: pass
      - kind: e2e
        ref: "e2e/your-plan-early.spec.ts#ye3b, ye3c, ye3d; e2e/move-up.spec.ts#m6"
        status: pass
      - kind: e2e
        ref: "e2e/pricing-early.spec.ts#pe3b, pe3c, pe3d; e2e/early-user-strip.spec.ts#es4, es4b"
        status: pass
    human_judgment: true
    rationale: "Stripe is played by the stand-in. What Stripe itself reports on the way back for a plan not yet charged is for the sitting (plan 30-09). One sentence, the refusal W7, cannot be reached in a browser at all: see below."
  - id: D6
    description: "The Phase 30 words page holds every sentence W1 to W15, the two buttons, and six second-look items"
    requirement: GRANT-03
    verification:
      - kind: unit
        ref: "components/billing/phase30-words.test.ts#every sentence of the founder's ruling on a plan bought in the free month is on the page (D-24)"
        status: pass
    human_judgment: true
    rationale: "The page is the founder's to mark up."
  - id: D7
    description: "A picture of each new state, light and dark, on a computer and a phone upright and sideways"
    requirement: GRANT-03
    verification:
      - kind: e2e
        ref: "e2e/phase30-pictures.spec.ts; e2e/early-window.spec.ts#a picture of each window"
        status: pass
    human_judgment: true
    rationale: "Pictures are for the founder's look. They are outside the repository; the folders are named below."

duration: 117min
completed: 2026-12-30
---

# Phase 30 Plan 13: No Seller in the Windows, and Every Screen After Buying in the Free Month Summary

**Both payment windows now say nothing about who is selling and wait for nothing, the free month's two buttons read "Keep GOOD Plan" and "Get EPIC Plan Now", and every screen an early user reaches after buying in the free month is walked in a browser on a computer and an iPhone, with a picture of each.**

## Performance

- **Duration:** 117min
- **Started:** 2026-12-30T10:22:44Z
- **Completed:** 2026-12-30T12:19:50Z
- **Tasks:** 2
- **Commits:** 5 (four that build, one of failing tests first)
- **Files changed:** 39 (1 new, 31 changed, 7 removed)

## What a shaper sees

- **Both payment windows** (a first plan, and a move up): no "Sold by" line, no name, no address. The box can be ticked the moment the window opens. Above the box, under the Terms line: "Email support@shaperassistant.com for a copy of this and our refund policy."
- **The plans page in the free month:** the GOOD card reads "Keep GOOD Plan" under Your plan, and the EPIC card reads "Get EPIC Plan Now". Neither says anything is paid, because nothing is paid that day.
- **After a plan is bought in the free month:** its card says Your plan, no longer says it is free through a day, and no button on the page buys it again. Nothing else changed on a screen; the words for these states were built by plans 30-11 and 30-12, and this plan proves each in a browser.

## The seven files removed (D-25)

`lib/seller-server.ts`, `lib/seller-server.test.ts`, `lib/billing/seller-line.ts`, `lib/billing/seller-line.test.ts`, `lib/billing/seller-source.test.ts`, `e2e/seller-line.spec.ts`, `e2e/prod/seller-line.spec.ts`.

Also taken out, inside files that stay: the `sellerLine` action and its stand-in (`app/actions/billing.ts`), the rule in `startCheckout` and `startMoveUp` that a site with no seller sells nothing, the window's hook, its wait and its closed state (`components/billing/agreement-window.tsx`), and the two settings in the browser suite's own server (`playwright.config.ts`).

No Vercel setting was changed. Nothing reads the two settings any more, so whatever they hold is unused. No real name, street, town or ZIP is in any file, test, picture or page of this plan.

## The decision on the copy-by-email line

It is a field of its own, `copyByEmail`, in the words of every window (`AgreementWords`), with one constant behind it (`COPY_BY_EMAIL_WORDS`). On the screen it is drawn after the Terms line and above the box. In the text stored with a yes it comes after the Terms line and before the words beside the box. So:

- it is in the stored text of every window exactly once, which a test holds for all 24 windows;
- **every window's version changed once**, for every buyer. A yes given to the old words before this ships carries the old version and is still what that buyer agreed to; a window open across the deploy shows the new words with the box unticked, the way any changed words do.

## Task Commits

1. **Task 1: the seller's name and address out of both windows**
   - `0e21efc4` feat: the site sells without the seller's two settings, and a yes is stored with how to get a copy by email
   - `7e79d61c` feat: neither payment window says who is selling, and the box can be ticked the moment a window opens
2. **Task 2: the two buttons, the pretend shapers, every early-user browser test, the words page, the pictures**
   - `3f96a399` test: the free month's two buttons say keep and get, and three more pretend shapers for a plan bought in the free month (failing)
   - `b0d2e893` feat: in the free month the two buttons say keep and get, and every screen after buying is walked in a browser
   - `3b21f092` test: pictures of every screen after a plan is bought in the free month

## Checks run

Unit tests, type-check and lint:

- `npx vitest run lib components --maxWorkers=2`, whole, by itself, on the finished tree: **462 files, 24,740 tests pass, 2 skipped, exit 0.** The two skips are not this plan's.
- Task 2's own list (`lib/pricing`, `billing-stand-in`, `early-user-server`, `lib/entitlements`, `components/billing`, `move-up`): 28 files, 2,270 tests, all pass. Before the code: 31 of them failed, as they should.
- Task 1's list (`lib/billing`, `lib/db/ownership.test.ts`, `lib/entitlements`, `components/billing`, `lib/launch`, `lib/legal`): 65 files, 5,588 tests, all pass.
- `npx tsc --noEmit`: exit 0. `npm run lint`: exit 0, three warnings, all in two files this plan did not touch, the same three as before.
- The new source test was shown to fail once: a throwaway file holding the old line, a setting's name and the old action's name made 3 of its 16 cases fail. The file was removed and nothing of it is left.

In a browser (`IS_WEBPACK_TEST=1 PW_PORT=3294 npx playwright test ... --workers=1`, one run at a time):

| Run | Specs | Project | Result |
| --- | --- | --- | --- |
| Task 1 | early-window, billing, move-up, early-first-payment | desktop | 53 passed, exit 0 |
| Task 1 | the same four | iphone | 49 passed, 4 skipped, exit 0 |
| Task 2 | early-user-strip, early-window, move-up, your-plan, early-free-month-ends, billing, early-first-payment | desktop | 96 passed, exit 0 |
| Task 2 | early-user, pricing-early, your-plan-early | desktop | 28 passed, exit 0 |
| Task 2 | all ten | iphone | 120 passed, 4 skipped, exit 0 |
| Pictures | phase30-pictures, and early-window's picture rows | desktop | 21 passed, exit 0 |
| Pictures | the same | iphone | 21 passed, exit 0 |

- The four skips on the iPhone are `early-first-payment` f1 to f4, which that spec has always run on the computer only.
- **No last-two-hours row was skipped.** They ran between 11:00 and 11:55 UTC on 2026-12-30. See "When the last-two-hours rows cannot run".
- One run before these had one failure, es4, which is explained below and passes in the runs above.
- Not run, by the brief: the Android project (plan 30-14's), and `npm run test:e2e:prod` (no build in a worktree). The one production spec this plan touched is the one it deleted.

## Rows the last two plans left for this one, each by name

- **`early-window` w1:** rewritten. In the free month the GOOD plan's window, by the month and by the year, says nothing is paid today and the day the plan starts, and asks for it to start that day; the EPIC plan's says it opens now and names the day of the first payment, with today's words beside the box. Passes.
- **`early-user` e1:** rewritten. The GOOD card's button says keep; the window says nothing is paid today; the press sends five things, the browser's time zone last; back from Stripe's page the note says which day the plan starts, never just that they are on it; the card is still theirs with no free-through line and nothing left that buys. Passes.
- **`early-user` e2:** rewritten the same way for the EPIC plan by the year: the button says the plan can be had now, the window says it opens now, the note says it is open and when the first payment is, and the GOOD card then says a higher plan is held. Passes.
- **`move-up` m6:** rewritten. Your plan offers Move Up under a GOOD plan not yet charged, with "Move up to the EPIC plan and it opens now. Your first payment stays (the day)." above the button, and under no other new state. Passes.
- **`early-user-strip` es4** was not on either list but had also failed since plan 30-11. It looked in what the server sent for the name of the moment the free month ends, to prove no strip was sent. Since 30-11 that moment rides with every early user's view on every page, for the window's words. The row now looks for the one name only the strip's own notice carries. It is as strict as it was: the strip's notice is sent to the last-week shaper and to nobody else.

## New browser rows, by the plan's own list

- **Window, free month:** w1 (both plans, by the month and by the year). **Last two hours:** w1b (pay today, today's words beside the box, no later day named).
- **The EPIC button with the GOOD plan waiting:** w1c (it opens now, then that it takes the GOOD plan's place; its own version; the press sends the time zone and reaches the payment page). **With the EPIC plan waiting:** w1d (the GOOD card says a higher plan is held, and Your plan opens on the EPIC plan with its first payment's day).
- **Words the server no longer agrees with:** w1e (the last two hours begin under an open window: the pay-today words take their place, the box is unticked, nothing is sold until they are ticked).
- **The way back:** e1 (GOOD starts on the day), e2 (EPIC is open now), e2b (after the tries with no plan readable: "We're still checking with Stripe. Your plan will show as soon as it's through.").
- **Your plan:** ye3b (GOOD not yet charged: price, half price, first payment's day, no Renews line, Move Up with its line), ye3c (EPIC not yet charged, nothing to move up to), ye3d (cancelled before the first payment: won't be charged, last whole day, how to take it back).
- **Plans page:** pe1 and pe1b (the two buttons), pe3b (GOOD waiting), pe3c (EPIC waiting), pe3d (cancelled).
- **Strip:** es4 (none once a plan is bought, with three days left), es4b (still there in the last hours with no plan).
- **The longest sentence at 360 dots wide:** w1f. Nothing is cut off, nothing scrolls sideways, and the box and both buttons are in reach.
- **A phone held sideways (w8):** the EPIC window in place of the GOOD plan, one sentence longer again, was added to the row. The window scrolls inside itself, and the box and both buttons are a scroll away. I looked at the picture too.

## What could not be covered in a browser

- **"Your EPIC plan is open..." (W9): covered**, in e2 and in a picture.
- **"By the month can't be started right now. Try again in a few hours, or choose by the year." (W7): cannot be.** It answers a first payment date Stripe would refuse, which only the real road works out. The stand-in never gives that answer (it says so in `app/actions/billing.ts`). It is held by `lib/billing/checkout.test.ts` and is on the words page. The sitting (plan 30-09) is the first place it can be seen.

## Pictures

Outside the repository, never committed. 342 pictures under `/private/tmp/claude-501/s/331965065238/scratchpad/look-30-13/`:

- `/private/tmp/claude-501/s/331965065238/scratchpad/look-30-13/windows/` : every window, 66 pictures (11 windows, light and dark, on a computer and an iPhone upright and sideways). New: `early-free-month-keep-good-by-the-month-*`, `early-free-month-epic-in-place-of-good-not-yet-charged-*`, `early-free-month-last-two-hours-good-by-the-month-*`.
- `/private/tmp/claude-501/s/331965065238/scratchpad/look-30-13/desktop/` and `/private/tmp/claude-501/s/331965065238/scratchpad/look-30-13/iphone/` : the plans page, Your plan, the notes and the strip, one folder per test. New names: `pricing-` and `your-plan-` followed by `bought-lower-plan-not-yet-charged`, `bought-higher-plan-not-yet-charged`, `cancelled-before-first-payment`, `free-month-last-two-hours`; and `note-lower-plan-starts-on-the-day`, `note-higher-plan-open-now`, `note-still-checking`.

The scratch folder does not survive a restart of the machine. To take them again: `LOOK_SHOTS=<folder> npx playwright test e2e/phase30-pictures.spec.ts e2e/early-window.spec.ts -g "pictures of every early user's screen|a picture of each window" --output <folder>`, once per project.

## When the last-two-hours rows cannot run

A free month is a calendar month, so none ends on Mar 29, 30 or 31, or on May 31, Jul 31, Oct 31 or Dec 31 (by UTC). **From 2026-12-30 23:00 UTC until 2026-12-31 23:00 UTC** the pretend shaper's free month would have to end on Dec 31, so these skip, each printing why and the next hour it can run: `early-window` w1b and w1e and the last-two-hours window picture, `pricing-early` pe1b, and the last-two-hours pictures in `phase30-pictures`. A skip for that reason is the calendar's. `early-user-strip` es4b does not skip: on those hours the choice is the last-week shaper, who reads the strip too.

If the phase's full gate is run inside that day, run those rows once more outside it before the push.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The pretend shaper who bought the top plan was read as an account held for good**
- **Found during:** Task 2, building `early-waiting-epic`
- **Issue:** The signed-out suite draws a shaper on the top plan, and the stand-in took every such shaper for the site owner's own kind of account: held on the top plan for good, sold nothing, shown no early offer. A shaper who bought the top plan in the free month is on it because they bought it.
- **Fix:** `standInGrantTier` in `lib/early-user-server.ts`: no grant for an early choice whose own paid plan is the top one. That is `early-waiting-epic` and no other. Every other choice, the older `epic-month` among them, reads as before.
- **Pinned tests changed on purpose:** three cases in `lib/early-user-server.test.ts` that said "held for good whatever Stripe is said to hold" now leave this one choice out by name and hold it separately.
- **Commit:** `b0d2e893`

**2. [Rule 1 - Bug] The strip's row es4 had been failing since plan 30-11**
- **Found during:** Task 2, the first browser run
- **Issue and fix:** as written under "Rows the last two plans left". `e2e/early-user-strip.spec.ts` only.
- **Commit:** `b0d2e893`

**3. [Rule 3 - Blocking] A pinned list of what the stand-in's file may import**
- **Found during:** Task 2
- **Issue:** `lib/billing/billing-stand-in.ts` now imports `lib/entitlements/founding.ts` for the month rule run backwards, and a test pins that file's imports so it can never reach Stripe, the database or the founder's notes.
- **Fix:** the list gains that one file, and the test now also holds that the file imports nothing at all.
- **Commit:** `b0d2e893`

### Other differences

- **One expected answer in the failing-tests commit was a wrong guess, corrected in the next commit.** I expected the cancelled plan's shaper, pressing for the EPIC plan, to be sent to Your plan. Plan 30-12's rule answers otherwise: a lower plan nobody was charged for is never moved, cancelled or not, and the EPIC plan is bought in its place. The test now says so and holds it equal to the uncancelled case. Nothing in the money path changed. **For the founder to know:** a shaper who cancels the GOOD plan before its first payment and then presses Choose on the EPIC card gets the EPIC window with "This takes the place of your GOOD plan. Nothing was charged for it."
- **`app/actions/billing.ts` needed no change in Task 2.** The stand-in's twins already answer from each choice's record, so the three new choices are answered with no new line. Rows e1, e2, w1c and w1d prove it.
- **`e2e/your-plan.spec.ts`, `e2e/early-free-month-ends.spec.ts` and `lib/billing/first-payment-later.test.ts`** are on the plan's list and were not changed: no row in them needed it. All three were run and pass.
- **The window button's inner name `payNow` became `inFreeMonth`** in `components/pricing/plan-button.tsx`, because the new source test forbids the old word everywhere. The press and the two marks the tests find the buttons by are unchanged.
- **One new unit case has a 60-second limit** (every hour of 2027 at three instants each). It takes a few seconds alone and timed out once beside a type-check and a lint.
- **One row label on 30-WORDS.md was renamed** from "The same plan, cancelled before its first payment" to name the GOOD plan, because a new row for the EPIC plan now stands above it.
- **Port 3294** was used for the browser runs, as the brief said, not the plan's 3313.
- **Task 1 has no failing-tests commit of its own.** The plan asked for two commits there (the rules and server code, then the screens and removals). The new source test was seen failing before the removals and again on an invented offender.

## TDD Gate Compliance

- Task 2: `test(30-13)` `3f96a399` (31 failing) then `feat(30-13)` `b0d2e893`. In order.
- Task 1: no separate `test` commit, by the plan's own two-commit instruction. **Warning recorded as asked:** the RED step for Task 1 is in the run logs, not in a commit.

## For the founder's look

- **The second-look list on `30-WORDS.md` now has six items**, (a) to (f): the two buttons; the yearly line after the 60 days; the two shorter failed-card sentences; the length of the EPIC plan's sentence; the words beside the box differing by plan; and the still-checking note, which changed for every buyer.
- **In the free month's last two hours the plans page still reads "Free through (yesterday). No card needed."** and the strip still reads that the free plan "runs through (yesterday)", while the window opened from that page says "You pay today, and your free month ends today." Both are right by their own rule (the last whole day), and neither is new in this plan, but side by side they read oddly. The pictures `pricing-free-month-last-two-hours-*` show it. Not changed.
- **With the EPIC plan bought, the GOOD card keeps its Choose button.** Pressed, it sells nothing and says a higher plan is held. That is what anyone on the EPIC plan sees today.

## What is not known about Stripe, for the sitting (plan 30-09)

This plan added nothing to the money path, so the lists in 30-11's and 30-12's summaries stand as they are. Two things here rest on them:

- The notes on the way back (which day the plan starts; that it is open) are read from what Stripe reports for a plan not yet charged. In the browser tests the stand-in reports it. The sitting is the first time Stripe does.
- The refusal W7 has never been on a screen.

## Threat Flags

None. A server action that sent a home address to a signed-in window is gone, and nothing new reaches a browser.

## Known Stubs

None.

## Next Phase Readiness

- Plan 30-14 can run the Android project over these specs. Nothing here is computer-only or iPhone-only except `early-first-payment`'s own four rows.
- The orchestrator owns STATE.md, ROADMAP.md and REQUIREMENTS.md; none was touched. The broken-windows ledger was not written to either: there is no stub, and the one sentence with no browser row (W7) is recorded above.
- A code review of the money path can read this plan's part quickly: `lib/early-user-server.ts` (`standInGrantTier`, stand-in only), `app/actions/billing.ts` (removals only), `lib/billing/billing-copy.ts` and `early-copy.ts` (one more stored sentence).

## Self-Check: PASSED

- The one new file and the changed files named above exist; the seven removed files are gone.
- The five commits `0e21efc4`, `7e79d61c`, `3f96a399`, `b0d2e893`, `3b21f092` are in the branch's history.
- The picture folders exist.

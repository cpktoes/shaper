---
phase: 29-paying-checkout-managing-a-plan-and-the-emails
plan: 08
subsystem: payments
tags: [stripe, copy, walk-sheet, go-live, vitest, playwright, pictures]
status: complete

# Dependency graph
requires:
  - phase: 29-paying-checkout-managing-a-plan-and-the-emails
    provides: "plans 29-01 to 29-07, 29-11 and 29-12: every screen and every sentence about paying (billing-copy.ts, the pricing copy, the account copy), the billing stand-in the browser tests use, and 29-SANDBOX.md's record of the first sitting"
  - phase: 28-saved-board-limits
    provides: "the words page held to the app by a test (phase28-words.test.ts) and the walk sheet's form"
provides:
  - "29-WORDS.md: every word a shaper or the founder can read because of Phase 29, screen by screen, with eight wordings worth a second look"
  - "phase29Words() and components/billing/phase29-words.test.ts, which hold that page to the app both ways"
  - "29-WALK.md: the founder's sheet for the second test-money sitting, nine parts plus an optional one"
  - "The go-live to-do: production's migration 0023 before the next push, the live Stripe settings, the webhook and where its secret goes"
  - "e2e/phase29-pictures.spec.ts: pictures of every new screen on three projects in two themes"
affects: ["29-09 (the second sitting, walked from 29-WALK.md)", "phase 31 legal pages (the three sentences that stop being true)", "phase 32 go-live (the to-do)", "any later change to a billing sentence (the page has to follow it)"]

# Actuals (#2632): chars/4 over the realized diff
actuals:
  tokens: 20850
  tasks: 3
  commits: 4

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "A words page is built from the files the app reads; WRITE_PHASE29_WORDS=1 rewrites its tables and keeps everything written by hand above them"
    - "A wording worth a second look quotes the built sentence, and the test checks the quote is still what the app says"
    - "A picture spec only waits and saves into the run's own output folder; one --output folder for each project keeps the runs apart"

key-files:
  created:
    - components/billing/phase29-words.test.ts
    - .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-WORDS.md
    - .planning/phases/29-paying-checkout-managing-a-plan-and-the-emails/29-WALK.md
    - .planning/todos/pending/2026-12-28-what-the-paying-phase-leaves-for-go-live.md
    - e2e/phase29-pictures.spec.ts
  modified: []

key-decisions:
  - "No sentence in billing-copy.ts was changed: none breaks a house rule, so all eight doubts went on the page as suggestions for the founder"
  - "Two doubts were added to the orchestrator's six: 'at that price until you cancel' beside the terms' right to change prices, and a refund sentence that does not say whom to ask"
  - "The legal pages were not edited; the page quotes the three sentences by file and line for Phase 31"
  - "Both the walk sheet and the to-do open with production's migration 0023, because the live site reads the new plan columns as soon as this branch's code is deployed"

patterns-established:
  - "Pictures of a phase's screens: a spec with no look assertions, run with its own --output folder, and the pictures never committed"

requirements-completed: [BILL-05, BILL-06, BILL-08]

coverage:
  - id: D1
    description: "Every new word is on one page, and a word changed in the app or on the page alone is caught"
    requirement: BILL-08
    verification:
      - kind: unit
        ref: "components/billing/phase29-words.test.ts (14 cases)"
        status: pass
    human_judgment: true
    rationale: "The founder reads the page and settles the eight wordings."
  - id: D2
    description: "The founder can walk paying, a failed card, a refund, moving up and deleting with test money from one sheet"
    requirement: BILL-05
    verification:
      - kind: other
        ref: "the plan's own check on 29-WALK.md and the to-do (both present, no web link, 0023 in the first 30 lines, D-01 to D-09 each cited)"
        status: pass
    human_judgment: true
    rationale: "The walk is the founder's, in plan 29-09."
  - id: D3
    description: "The emails a shaper gets, who writes them and what is still unread are written down"
    requirement: BILL-06
    verification:
      - kind: unit
        ref: "components/billing/phase29-words.test.ts (the section is on the page, once)"
        status: pass
    human_judgment: true
    rationale: "Nobody has read a real Stripe receipt yet; that is part 8 of the walk and a gate at go-live."
  - id: D4
    description: "Every new screen looks right on a computer, an iPhone and an Android phone, in a light and a dark theme"
    requirement: BILL-08
    verification:
      - kind: e2e
        ref: "e2e/phase29-pictures.spec.ts, 5 cases on each of desktop, iphone and android"
        status: pass
    human_judgment: true
    rationale: "Looked at by the executor; the founder's own look is the walk."

# Metrics
duration: 4h20m
completed: 2026-12-28
---

# Phase 29 Plan 08: Every New Word, the Walk Sheet and the Phase's Gate Summary

**Every sentence about paying is now on one page that a test holds to the app, the founder has a nine-part walk sheet for the test-money sitting, and what must happen before the next push and at go-live is written in one to-do.**

## Read first

1. **The gate is not fully green. One unit test fails, and it is a real failure from plan 29-12, not from this plan.** `components/locks/locks-source.test.ts` ("only the two lock windows and the full-rack window ask for a ground of their own") now finds a fifth file, `components/billing/your-plan-dialog.tsx`. Line 42 there hands its window `overlay={{ className: "print:hidden" }}`, added in `f3174c5f`. A shaper sees nothing wrong. Either the rule learns this one reason (keeping the dimming off paper) or the window hides it some other way. Neither file is this plan's, so nothing was changed.
2. **Production needs migration 0023 before this branch is next pushed.** The live site is at interim and reads the new plan columns as soon as the code is deployed. The founder runs it. It is the first thing on both the walk sheet and the to-do.
3. **A look finding for the orchestrator.** On an upright phone, "We're still checking your payment. Your plan will show as soon as it's through." takes two lines and its cross drops onto a third line of its own, so the note stands about twice as tall as it needs to and takes that room from the drawing. The card-failed strip keeps its cross beside the words. It shows only when Stripe is slow. It is in `components/billing/plan-return.tsx`, which is not this plan's.

## Performance

- **Duration:** about 4 hours 20 minutes on the clock. The Mac was asleep for roughly an hour and a half of it, on an empty battery, and a second agent's tests ran beside these for part of the rest
- **Started:** 2026-12-29T01:48:04Z
- **Tasks:** 3
- **Files changed:** 5, all new

## What was built

- **Task 1, the words.** `29-WORDS.md` has a table for each screen, built from the files the app reads, with who sees each line and when. By hand above them: eight wordings worth a second look, which emails Stripe sends, the three sentences of the privacy and terms pages that can't stand once charging opens, and what is put off on purpose. No sentence in the app was changed.
- **Task 2, the walk and the to-do.** `29-WALK.md` is nine parts to tick, with each line to paste in a block of its own, and a ten-minute extra (a move up the bank turns down). The to-do is sorted by phase and says who does each thing.
- **Task 3, the pictures and the gate.** `e2e/phase29-pictures.spec.ts` takes the pictures; the gate is below.

## Task Commits

1. **Task 1: every new word on one page** - `a99b7bcc` (docs)
2. **Task 2: the walk sheet and the go-live to-do** - `bd1d95f9` (docs)
3. **Task 3: the pictures** - `d8a4ff7e` (test)

**Plan metadata:** this summary, committed as `docs(29-08)`. The same commit adds a few words to part 1 of the walk sheet, saying why the account that bought GOOD reads EPIC.

## Checks Run

| Check | Result |
| --- | --- |
| The words test before the page existed | 2 failed, 12 passed, as expected |
| Words, billing copy, Phase 28's words, plan names | 4 files, 145 passed, exit 0 |
| The plan's check on the walk sheet and the to-do | exit 0 |
| Unit suite, part 1 of 4 | 110 files, 6,226 passed, exit 0 |
| Unit suite, part 2 of 4 | 110 files, 5,670 passed, 1 skipped, exit 0 |
| Unit suite, part 3 of 4 | 109 files, 5,328 passed, **1 failed**, exit 1: `locks-source.test.ts`, above. Fails alone too |
| Unit suite, part 4 of 4 | 109 files, 4,739 passed, 1 skipped, **1 timed out**, exit 1: `lib/geometry/rail-lift.test.ts`, "beside a concave never stands below the bottom that was cut" |
| That one again, alone | Timed out twice more while the Mac was overloaded (load 19 and up). With a 60-second limit it passed in 6.4 seconds. Once the Mac was calmer, 12 of 12 passed at its own 5-second limit. So it is speed, not a wrong answer, but it sits close to its limit |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 |
| Pictures, desktop | 5 passed, exit 0 |
| Pictures, iphone | 4 passed, 1 failed, exit 1. The Mac ran out of battery and slept from 19:00:58 to 19:07:16 during the failed one. Run again alone, twice: 2 passed, exit 0 |
| Pictures, android | 5 passed, exit 0 |
| Seven paying and phone specs, desktop | 99 passed, 36 skipped (phone sizes), exit 0 |
| The same seven, iphone | 102 passed, 33 skipped (the other phone's sizes), exit 0 |
| The same seven, android | 92 passed, 39 skipped, **4 failed**, exit 1. Three (`billing.spec.ts` b6, b7, r1) ran across the Mac's sleep of about 80 minutes. The fourth (`pricing.spec.ts` p4e) came after it woke: the address still held Stripe's mark after 5 seconds. The cause was not traced |
| Those four alone, android, twice each | 8 passed, exit 0; p4e took about 3 seconds |
| Saved desktop pictures under `e2e/` | none changed |

The seven specs are `billing`, `your-plan`, `card-failed-strip`, `move-up`, `your-data-plan`, `pricing` and `phone-chrome`.

Not run, and why: the build and the production-build browser tests (never in a worktree), the full browser suite (the orchestrator's, once per phase), and anything that needs the database, a key or Stripe.

## The pictures

38 for the computer, 44 for the iPhone, 42 for the Android phone. All were looked at. Beyond the finding above, nothing is cut off, overlapping or hard to read in either theme.

- `/private/tmp/claude-501/s/331965065238/scratchpad/29-08/pictures/desktop`
- `/private/tmp/claude-501/s/331965065238/scratchpad/29-08/pictures/iphone`
- `/private/tmp/claude-501/s/331965065238/scratchpad/29-08/pictures/android`
- Laid out on sheets: `/private/tmp/claude-501/s/331965065238/scratchpad/29-08/sheets`

Not in the pictures: Your plan once a plan has ended (the Stripe stand-in has no such plan; the words are on the page and unit tests hold the view), and the strip over a rack with saved boards on it (the suite's home page is the signed-out one).

## Deviations from Plan

- **No change to `lib/billing/billing-copy.ts` or its test.** The plan allowed one only where a house rule is broken, and none is.
- **Two more wordings on the list than the orchestrator named**, (g) and (h).
- **The picture spec was committed before the gate finished**, so a flat battery could not cost it. The gate's results are here instead.
- **The unit suite ran in four parts**, two at a time, as the orchestrator asked.

## For the orchestrator

- The failing window rule and the "still checking" note, both above, need an owner.
- Items (g) and (h) on the words page are in the agreement window. Changing them gives the words a new version, so they are best settled before the first real yes is stored.
- `e2e/phase29-pictures.spec.ts` is picked up by a full browser run. It adds about three minutes for each project and can only fail if a screen never appears.
- WINDOWS.md was not written to, since it is shared. The failing rule belongs there if it is not mended first.

## Known Stubs

None. The page's "(Write here.)" is the founder's space for notes.

## Threat Flags

None. No app code changed. The walk sheet and the to-do hold no key, secret, web link or env file name; the production lines in them are marked as the founder's alone.

## Self-Check: PASSED

- All five files under key-files exist in the worktree, and this summary.
- Commits `a99b7bcc`, `bd1d95f9` and `d8a4ff7e` are in the branch's history.
- STATE.md, ROADMAP.md, REQUIREMENTS.md, 29-CONTEXT.md, the legal pages and 29-09's files are untouched.
- "Passed" here means the plan's files and commits are as described. The unit suite still has the one failing rule under "Read first".

## The gate again, on the code with the review's fixes (2026-12-28)

| Check | Result |
|---|---|
| Unit tests over billing, contact, database, plans, account, sign-in, Shop and every component | 8,321 passed, 2 skipped, 7 failed while the Mac slept; the six files holding those 7 then passed whole, 680 of 680 |
| Type check and lint | both exit 0 (3 lint warnings, no errors) |
| Production build and `e2e/prod/` | 117 passed, 9 skipped, exit 0 |
| The seven browser specs on desktop, iphone and android, two at a time | 287 passed, 108 skipped, 13 failed |
| Those 13, one at a time, with the same tests on all three | 31 passed, 20 skipped, exit 0 |

The 13 did not repeat. The dev server logged full page reloads and chunks that failed to load during the first run, which
fits the pages that were sent back or timed out. In two of them (`billing.spec.ts` b1, `pricing.spec.ts` p4) the page went
back to the pricing page instead of on to payment. That was not traced further. The real step to Stripe's page is on the
second sitting's walk, and on a production build it is Phase 32's to see.

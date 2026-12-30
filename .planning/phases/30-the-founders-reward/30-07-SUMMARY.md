---
phase: 30-the-founders-reward
plan: 07
subsystem: billing
status: complete
tags: [early-users, half-price, pricing, your-plan, strip, saved-boards, nextjs, vitest, playwright]

requires:
  - phase: 30-the-founders-reward
    provides: "plan 30-01: foundingDates, lastWholeDayText, earlyStanding and heldForGood in the reader"
  - phase: 30-the-founders-reward
    provides: "plan 30-02: the early prices and buttons on the plan cards, the stand-in's early choices and asEarlyUser"
  - phase: 30-the-founders-reward
    provides: "plan 30-03: the price a plan really charges on the record, the free-month view of Your plan"
  - phase: 30-the-founders-reward
    provides: "plan 30-04: moveUpTarget, and Your plan's view handed the early standing"
  - phase: 28-saved-board-limits-that-never-take-a-board-away
    provides: "the rack's over-the-number words, the save window, the source walk that nothing reacting to a plan writes a board, the practice counts"
provides:
  - "lib/pricing/pricing-model.ts: buildPricingModel takes `shaper { early, paid }`; the model carries `early { line, freeUntil, halfPriceUntil }` and each card its usual price"
  - "lib/pricing/pricing-copy.ts: the pricing page's three early lines"
  - "lib/db/queries.ts: readPaidPlanFacts(clerkId)"
  - "lib/early-user-server.ts: resolvePaidPrice, resolvePaidPriceNow, earlyStripNoticeOf, resolveEarlyStripNotice"
  - "lib/billing/early-user-copy.ts: EARLY_USER_COPY (Your plan and the strip), freeMonthLines, noPlanLines, freeMonthEndedAt, EarlyStripNotice, FREE_MONTH_STRIP_MS"
  - "components/design/early-user-strip.tsx: the free month's last-week strip, above the rack and on the design pages"
  - "lib/models/banner-dismissal.ts: the strip's own dismissal, kept for one visit (one browser tab)"
  - "e2e: pricing-early, your-plan-early, early-user-strip, early-free-month-ends, phase30-pictures"
affects: [30-08, 30-09, 31]

actuals:
  tokens: 37500   # chars/4 over the diff from the base commit to the last task commit (150,075 characters, 23 files)
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A page draws an early price only from what the server handed that shaper's own page; the browser holds no early price and works none out."
    - "A day is written in the shaper's own time zone once the page is awake; until then its line holds its room, unseen, so nothing jumps."
    - "Which sentences Your plan draws is a pure function of the server's view, so every state is unit tested, the ones the browser suite cannot play included."

key-files:
  created:
    - components/design/early-user-strip.tsx
    - lib/billing/early-user-copy.ts
    - lib/billing/early-user-copy.test.ts
    - e2e/pricing-early.spec.ts
    - e2e/your-plan-early.spec.ts
    - e2e/early-user-strip.spec.ts
    - e2e/early-free-month-ends.spec.ts
    - e2e/phase30-pictures.spec.ts
  modified:
    - app/pricing/page.tsx
    - app/page.tsx
    - app/design/layout.tsx
    - components/account/your-plan-page.tsx
    - components/pricing/pricing-card.tsx
    - components/pricing/pricing-view.tsx
    - lib/db/queries.ts
    - lib/early-user-server.ts
    - lib/early-user-server.test.ts
    - lib/models/banner-dismissal.ts
    - lib/models/banner-dismissal.test.ts
    - lib/pricing/pricing-copy.ts
    - lib/pricing/pricing-copy.test.ts
    - lib/pricing/pricing-model.ts
    - lib/pricing/pricing-model.test.ts

key-decisions:
  - "The EPIC card of a shaper paying for the GOOD plan shows the price the move up would charge, held to moveUpTarget by a test: half price only for a half-price plan inside the 60 days."
  - "When the record of what a shaper pays cannot be read, the pricing page shows the usual prices. It never shows a half price the server might not charge."
  - "A half-price plan's own card keeps its half price after the 60 days, because that is what the shaper pays. The yearly price beside it is then the usual one, because a new yearly start would cost that."
  - "The strip's See Plans link sits at the end of its sentence, and its words are a little smaller on a narrow phone, so the strip is never taller than two lines there."
  - "A plan that ended inside the 60 days keeps its own words, then says a plan can still be started at half price (D-20). Its owner is told nothing about the free month."

requirements-completed: [GRANT-03, FOUND-02, FOUND-03, FOUND-05]

coverage:
  - id: D1
    description: "The pricing page shows an early user their own prices and days in every state, and nobody else any early word"
    requirement: FOUND-02
    verification:
      - kind: unit
        ref: "lib/pricing/pricing-model.test.ts, lib/early-user-server.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/pricing-early.spec.ts (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The EPIC card's price for a GOOD payer is the price the move up charges"
    requirement: FOUND-03
    verification:
      - kind: unit
        ref: "lib/early-user-server.test.ts (the higher plan's card is the price a move up lands on)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Your plan names what is free, through which day, by which day half price can be started, and the half price a plan is on"
    requirement: GRANT-03
    verification:
      - kind: unit
        ref: "lib/billing/early-user-copy.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/your-plan-early.spec.ts (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The strip shows in the free month's last seven days only, can be put away, and is at most two lines on a phone"
    requirement: GRANT-03
    verification:
      - kind: unit
        ref: "lib/models/banner-dismissal.test.ts, lib/early-user-server.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/early-user-strip.spec.ts (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The free month ends with every board on the rack, in its place, with the mark it had, and opening"
    requirement: FOUND-05
    verification:
      - kind: unit
        ref: "lib/db/board-limits-source.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/early-free-month-ends.spec.ts (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D6
    description: "How the screens look and read to the founder"
    verification: []
    human_judgment: true
    rationale: "He accepts the look and the words from the pictures."

metrics:
  duration: about 2 hours 20 minutes from first start to last check, a dropped connection included
  completed: 2026-12-29
---

# Phase 30 Plan 07: What an Early User Sees, From the Pricing Page to the Last Week Summary

**One line:** an early user reads their own prices and days on the pricing page and in Your plan, gets a thin strip in the last week of the free month, and finds every board still there when it ends; nobody else sees any of it.

## What a shaper gets

Nothing changes on the live site today: early users exist only once the go-live switch is on and the marking run has been made. Once charging is on:

- **The pricing page** says above the cards that they are an early user, through which day the GOOD plan is free, and by which day either plan can be started at half price. The cards show the half prices with the usual price beside them. After the 60 days the page is everybody's page.
- **An early user paying half price for the GOOD plan** sees the EPIC plan at half price until day 60 and at the usual price after it, the same as the move up charges.
- **Your plan** says what is free and through which day, by which day half price can be started, and, for a half-price plan, that it stays half price for as long as the plan keeps running. After the free month it says the day it ended and that every saved board is kept.
- **A thin strip** above the rack and above the drawings, in the free month's last seven days only: the day, the price and a link to the plans. Its cross puts it away for that visit; it is back on the next one.
- **Every board stays.** A shaper with more boards than the plan saves finds all of them on the rack, in their places, with the marks they had, and each opens, both in the free month and after it.

An account held on the EPIC plan for good, the site owner's included, sees no early word, price, button or strip.

## What was built

### Task 1: the pricing page (commit 5acfb62d)

The server reads where the shaper stands and what they really pay, and hands both to the page's model. One rule in `pricing-model.ts` decides each card's price; a test in `lib/early-user-server.test.ts` holds the EPIC card to `moveUpTarget` in four cases, by the month and by the year. The free-month line on the GOOD card holds its room before its day is known, so nothing jumps.

### Task 2: Your plan and the strip (commit 101029ab)

The words live on one page, `lib/billing/early-user-copy.ts`, for the founder to mark up. Which sentences Your plan draws is a pure function beside them. The strip's notice is made on the server for the shaper's own record, in the last seven days, and carries a day and one price. When a failed-card strip is due as well, that one shows and this one does not. The full-rack strip is unchanged.

### Task 3: the free month ends with every board kept (commit 86eb4bfd)

The walk holds 27 boards, two more than the GOOD plan saves, 26 of them private. On both sides of the free month's end it finds each one, checks its mark and its way in, opens the first and the last, and proves one more save is refused with a way to the plans and no board offered up. It also proves the One Long Sheet and the shaper's own logo carry the EPIC plan's lock in the free month.

Phase 28's source walk (`lib/db/board-limits-source.test.ts`, unedited, 28 passed) reads all 23 code files under `lib/billing/` and all 9 under `lib/entitlements/`, this plan's new file among them, and `scripts/mark-early-users.ts` by name. None of them can write a board.

## Checks run

| When | Check | Result |
|------|-------|--------|
| Task 1 | the plan's unit files, 9 files | 508 passed |
| Task 1 | `e2e/pricing-early.spec.ts` | desktop 8, iPhone 8, Android 8 passed |
| Task 2 | unit tests, 80 files | 5,156 passed |
| Task 2 | `e2e/your-plan-early.spec.ts` with `e2e/early-user-strip.spec.ts` | Android 13 passed; iPhone 6 (strip) and 7 (Your plan) passed |
| Task 2 | those two with `e2e/your-plan.spec.ts` and `e2e/card-failed-strip.spec.ts` (both unedited), desktop | 49 passed |
| Task 2, after a tidy-up of Your plan's sentences | unit tests, 62 files; `your-plan-early` and `your-plan`, desktop | 4,747 passed; 33 passed |
| Task 3 | `e2e/early-free-month-ends.spec.ts` | desktop 3, iPhone 3, Android 3 passed (after my own spec was corrected, see Deviations 4) |
| Task 3 | `e2e/phase30-pictures.spec.ts` | desktop 8, iPhone 8, Android 8 passed |
| Plan | unit tests, 91 files, `lib/db/ownership.test.ts` unedited among them | 5,748 passed |
| Plan | `pricing-early`, `early-user`, `move-up` and `pricing` specs, desktop | 43 passed, 2 skipped (p8 is for a finger only and p12 only takes pictures; both skipped before this plan) |
| Plan | `npx tsc --noEmit` | exit 0 |
| Plan | `npm run lint` | 0 errors, 3 older warnings in test files this plan did not touch |

Browser runs used port 3294, one worker, one project at a time, under `IS_WEBPACK_TEST=1`. The Task 2 check that was under way when the connection dropped was run again from the start; its first result is not counted. After the tidy-up, `your-plan-early` was not run again on the two phones: the sentences are the same and the two phone runs of the free-month walk read Your plan too.

## Task Commits

1. **Task 1: the pricing page** - `5acfb62d` (feat)
2. **Task 2: Your plan and the strip** - `101029ab` (feat)
3. **Task 3: the free month ends, and the pictures** - `86eb4bfd` (feat)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] A record that cannot be read shows the usual prices**
- **Found during:** Task 1
- **Issue:** if what a shaper pays cannot be read, the page cannot know whether a half price would be charged.
- **Fix:** `readPaidPlanFacts` failing answers "unknown", and the page then draws no early price. It never shows less than would be charged.
- **Committed in:** 5acfb62d

**2. [Rule 1 - Bug] The free-month line overlapped the text under it when an iPhone was turned**
- **Found during:** Task 1, the first iPhone run
- **Fix:** the line holds its real room from the start, unseen until its day is known, and the card stacks its lines in a column.
- **Committed in:** 5acfb62d

**3. [Rule 1 - Bug] The strip ran to three lines on a 360-dot phone**
- **Found during:** Task 2, the first iPhone and Android runs
- **Fix:** the See Plans link sits at the end of the sentence, and the words are slightly smaller on a narrow phone. Two lines at the widest day.
- **Committed in:** 101029ab

**4. [Rule 1 - Bug, in my own new specs] The boards walk and the picture spec had wrong assumptions**
- **Found during:** Task 3
- **Issue:** the first runs of the walk failed on the computer. The practice rack always holds one Shop board the site's owner hid, so 26 of 27 are private; an unsaved board also stands on the rack; and a mouse going from row to row does not turn one named board reliably. The picture spec read the phone's size after turning it, so its "upright" pictures were sideways.
- **Fix:** the walk holds each board to the mark it had, starts each load with no board in progress, and turns boards with the rack's own keys on a computer. The picture spec reads the size once. The app was right in every case and was not changed.
- **Committed in:** 86eb4bfd

### Other differences from the plan, said plainly

- **Port.** Browser runs used 3294, as the brief ruled, not the plan's 3307.
- **Three files on the plan's list were not changed** because nothing in them needed it: `components/pricing/plan-button.tsx`, `components/pricing/pricing-table.tsx`, `components/pricing/pricing-source.test.ts`. No file outside the list was changed.
- **Two states cannot be played in a browser** because the suite's stand-in has no choice for them, and its file is not this plan's: an early user whose paid plan ended inside the 60 days, and an early user paying the usual price for the GOOD plan. Unit tests hold both.
- **The half-price sentence in Your plan also shows on a half-price plan whose card failed or whose payments stopped**, because those views show the price too. A cancelled plan shows no price and no such sentence.
- **The day the free month ended** is worked out in `early-user-copy.ts` from the 60 days' end, because `plan-view.ts` is not on this plan's list.
- **Tests changed in the open:** `pricing-copy.test.ts` and `pricing-model.test.ts` gained the new lines and the third argument. No older assertion was loosened.
- **Commits.** Tests and code are together, one commit a task, as the brief asked. **One line of Task 2's commit message is wrong:** it says the cross puts the strip away "for that free month". It puts it away for that visit, as the code and the test (es3) say.
- **Not run, on purpose:** nothing that needs the database, a key or Stripe; no build; no push.

**Total deviations:** 4 auto-fixed. **Impact on plan:** none beyond it.

## TDD Gate Compliance

The plan is `type: execute` and the brief asked for one commit a task, so there is no `test(...)` commit ahead of each `feat(...)`.

## Issues Encountered

The connection dropped during Task 2. Work carried on from the files as they stood.

## Known Stubs

None.

## Threat Flags

| Surface | Where | Data crossing it | Registered as |
|---------|-------|------------------|---------------|
| One more read of the account record on the pricing page | `lib/db/queries.ts` (readPaidPlanFacts) | the signed-in shaper's own plan and price, by the id the server's session gives | T-30-40, T-30-41 |
| The strip's notice | `lib/early-user-server.ts` (resolveEarlyStripNotice) | one day and one price, to that shaper's own page | T-30-44 |

No new address, package, stored key or write to the database.

## One thing for the founder to know

After day 60, a shaper on the half-price GOOD plan by the month sees "$3 a month or $48 a year" on their own card. Both are true: they keep $3, and a yearly plan started then would be the usual $48. It may read oddly.

## Pictures

In `/private/tmp/claude-501/s/331965065238/scratchpad/look-30/`, every one looked at. "State" is one of `free-month`, `free-month-last-week`, `free-month-over`, `paying-half-price`, `paying-half-price-after-60-days`, `after-60-days`, `site-owner`.

- **The pricing page:** `pricing-page-<state>-light-computer.png`, `pricing-page-<state>-light-iphone-top.png` and `pricing-page-<state>-light-iphone-cards.png` for all seven states; `pricing-page-free-month-dark-computer.png`; `pricing-page-by-the-year-light-computer.png`; `pricing-page-by-the-year-dark-iphone.png`
- **Your plan:** `your-plan-<state>-light-computer.png` and `your-plan-<state>-light-iphone.png` for all seven states; `your-plan-paying-half-price-dark-computer.png`
- **The strip:** `strip-above-the-rack-` and `strip-above-a-drawing-`, each as `light-computer.png`, `light-iphone.png`, `light-iphone-sideways.png` and `dark-computer.png`

The Android pictures and the rest of the dark ones are made by `e2e/phase30-pictures.spec.ts`, which saves into a run's own output folder and is never committed with pictures.

## Next Phase Readiness

- Plans 30-08 and 30-09 can rely on the early words being drawn wherever the server says an early user stands.
- The stand-in could gain the two missing states if a later plan opens its file.

## Self-Check: PASSED

- Files: the eight created files listed above and this summary exist.
- Commits: `5acfb62d`, `101029ab`, `86eb4bfd` are on the branch, on top of `9b61a762`.

---
*Phase: 30-the-founders-reward*
*Completed: 2026-12-29*

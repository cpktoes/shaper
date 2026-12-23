---
phase: 26-pro-files-built-on-the-server
plan: 08
subsystem: browser-tests
status: complete
tags: [playwright, iphone, webkit, d-13, brd-preview, shop, rocker, timing]

requires:
  - phase: 26-pro-files-built-on-the-server
    plan: 07
    provides: "the code that will ship: the Pro files' builders out of the browser, the 3D page's background build gone"
provides:
  - ".planning/phases/26-pro-files-built-on-the-server/26-IPHONE-TESTS.md: the measurement, the 17 rows, and the founder's four real-iPhone checks (plan 26-09 puts them on the go-live checklist)"
  - "e2e/brd-fit-preview.spec.ts: PREVIEW_OPENS_WITHIN_MS (60 s) at every wait for the Board file preview, and gotoLanded for the four moves to BOTTOM, RAILS and FINS"
  - "e2e/shop-logo.spec.ts: l5's moves retried when the test server's live reload overtakes them"
affects: [26-09]

actuals:
  tokens: 10200   # chars/4 over the whole diff from the base (40,707 characters)
  tasks: 2
  commits: 3

tech-stack:
  added: []
  patterns:
    - "Tell slow from broken by timing the same steps three ways: the test browser on the dev server, the other phone's browser on the dev server, and the same browser on a production build"
    - "A move between screens on the webpack dev server is retried until the page is there: the first visit to a screen builds it, and the build's Fast Refresh full reload can overtake the move"

key-files:
  created:
    - .planning/phases/26-pro-files-built-on-the-server/26-IPHONE-TESTS.md
  modified:
    - e2e/brd-fit-preview.spec.ts
    - e2e/shop-logo.spec.ts

key-decisions:
  - "The preview's wait is 60 s, not the plan's 'about three times the slowest' (38 s): it matches the 60 s b22 and b28 already gave the preview, so no wait in the file was shortened, and it stays under the two-minute test limit"
  - "b10's five-second check on how fast the blanks show was left exactly as it was: it times the app, so loosening it for the iPhone would weaken it. It fails on the test iPhone (12.6 s) and passes on a production build in the same browser (2.4 s)"
  - "The tip-below-centre test was left untouched and failing: by the plan's rule it is 'neither' (still failing with two minutes), and the measurement shows a real 4-second freeze on pressing Bottom on a production build in both browsers"

requirements-completed: [SRV-01]

coverage:
  - id: D1
    description: "b1's steps timed from the pick to the preview: iPhone dev server three-plus times, Android dev server, and both on a production build; one trace read for what the worker did"
    requirement: SRV-01
    verification:
      - kind: manual
        ref: "26-IPHONE-TESTS.md, What was measured (9,668 / 9,705 / 10,283 / 12,749 ms iPhone; 1,345 / 1,516 / 1,489 ms Android; 1.35 s iPhone production build)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Each of the 17 sorted slow, race or neither from its own runs"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "26-IPHONE-TESTS.md, The 17 (15 slow, 1 race, 1 neither)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The three specs pass on the computer and the Android phone as before"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "e2e/brd-fit-preview.spec.ts, e2e/shop-logo.spec.ts, e2e/tip-below-center.spec.ts on desktop and android, each run alone"
        status: pass
    human_judgment: false
  - id: D4
    description: "On the iPhone profile 15 of the 17 pass; 2 carry a written reason and a real-iPhone check"
    requirement: SRV-01
    verification:
      - kind: e2e
        ref: "iPhone: brd-fit-preview 15 passed, 1 failed (b10), 23 skipped; shop-logo 13 passed, 2 skipped; tip-below-center 1 failed"
        status: partial
    human_judgment: true

duration: 59min
completed: 2026-12-23
---

# Phase 26 Plan 08: The 17 iPhone-only test failures, measured and settled

**15 of the 17 now pass on the test iPhone; 2 still fail, each with a measured reason and a check for the founder's own
iPhone. One of those two points at the app: pressing Bottom under Pin tips to freezes the page for about 4 seconds even
on a production build.**

## Performance

- **Duration:** about 59 min
- **Started:** 2026-12-23T14:28Z
- **Completed:** 2026-12-23T15:27Z
- **Tasks:** 2
- **Files modified:** 3

## What was found

- **The Board file preview is slow on the test iPhone, not stuck.** From the pick to the preview: 9.7 to 12.7 s on the
  test iPhone's browser on the suite's development server, 1.3 to 1.5 s on the test Android, and **1.4 s in the same
  iPhone browser on a production build**. The trace shows the background worker started at once and worked for about
  9 s, then answered. The page's fallback copy of the fitting code was never fetched, and the page logged no error. The
  tests waited 5 s.
- **l5 and b15 are a race on the development server.** The first visit to `/shop` (or BOTTOM) builds that page, and the
  build's live reload reloads the page being left, which overtakes the move. A production build has no live reload.
- **The tip-below-centre test is the app's own speed.** Pressing Bottom under Pin tips to (default board at 1" thick with
  a 1" tail tip, on the Arctic Foam 6'8" F) takes 93 s on the test iPhone, 7.5 s on the test Android, and **4.3 s
  (WebKit) and 3.7 s (Chromium) on a production build** on this Mac. The page answers in the end, so it is slow, not broken,
  but a 4-second freeze on a fast Mac means a real phone may freeze longer.

## The 17, one line each

| Test | Verdict | Why |
|---|---|---|
| b1 | fixed | slow: the preview needs about 10 s on the test iPhone; it now gets 60 s |
| b6 | fixed | slow: same |
| b7 | fixed | slow: same |
| b9 | fixed | slow: same |
| b10 | explained, still fails | slow: the preview opens, but its own five-second check on the blanks reads 12.6 s on the test iPhone's unoptimised build; the same test passes on a production build in the same browser (2.4 s). Check left as it was |
| b13 | fixed | slow |
| b14 | fixed | slow |
| b15 | fixed | slow, then the move to BOTTOM overtaken by the dev server's live reload; the move is now retried |
| b18 | fixed | slow |
| b31 | fixed | slow |
| b23 | fixed | slow |
| b24 | fixed | slow (its move to RAILS also guarded) |
| b38 | fixed | slow (its move to RAILS also guarded) |
| b32 | fixed | slow |
| b33 | fixed | slow (its move to FINS also guarded) |
| l5 | fixed | race: the move to `/shop` overtaken by the dev server's live reload; now retried |
| tip below centre (`e2e/tip-below-center.spec.ts:35`) | explained, still fails, **possible app fault** | pressing Bottom freezes the page about 4 s on a production build in both browsers; left failing, not given a longer limit |

## Task Commits

1. **Task 1: Measure why the 17 fail on the emulated iPhone**: `5a90959c` (docs)
2. **Task 2: Fix what a test-side change honestly fixes, write the rest**: `5f8fda73` (test)

## Test counts

Each spec run on its own, on the webpack development server, port 3148:

| Spec | iPhone | Android | Computer |
|---|---|---|---|
| e2e/brd-fit-preview.spec.ts | 15 passed, 1 failed (b10), 23 skipped | 16 passed, 23 skipped (EXIT 0) | 38 passed, 1 skipped (EXIT 0) |
| e2e/shop-logo.spec.ts | 13 passed, 2 skipped (EXIT 0) | 13 passed, 2 skipped (EXIT 0) | 15 passed (EXIT 0) |
| e2e/tip-below-center.spec.ts | 1 failed | 1 passed (EXIT 0) | 1 passed (EXIT 0) |

- `grep -c "test(" e2e/brd-fit-preview.spec.ts`: 38 before, 38 after.
- `grep -c "test.skip\|test.fixme"`: brd-fit-preview 23, shop-logo 2, tip-below-center 0, before and after (all of them
  the existing one-profile-only skips).
- `npx tsc --noEmit` EXIT 0; `npm run lint` EXIT 0 (3 old warnings in two `lib/` test files, untouched).
- `git status --short -- lib app components package.json package-lock.json`: empty.

## Deviations from Plan

1. **[Orchestrator ruling over the plan's stop rule] Task 2 went ahead with one test "neither".** The plan says to stop
   after Task 1 if any test is "neither", and Task 2's precondition (`grep -c "| neither |"` prints 0) was not met. The
   orchestrator's ruling for this run says that on a real app fault on a phone the executor stops *that test*, describes
   it and leaves it failing. That is what was done: the tip-below-centre test is untouched and failing, and the other 16
   were settled. If the plan's stricter reading is wanted, the Task 2 commit (`5f8fda73`) touches only the other tests.
2. **The preview's wait is 60 s, not about 38 s.** It matches the two 60 s preview waits already in the file (b22, b28),
   which now use the same constant, so no wait was shortened. Still under two minutes.
3. **Production-build timings were added** (a webpack production build in this worktree, served on 3198 through
   `npx --no-install vercel env run`). The plan allowed it; it is what tells "the test browser's build" from "the app".
4. **Each of the 17 was run "alone" as one Playwright call per spec, with the 15 preview tests picked by name in one
   call**, rather than 17 separate calls; each test still had its own fresh page.

**Total deviations:** 4 (one by the orchestrator's ruling, three choices of method). **Impact:** none on what ships;
nothing under `lib/`, `app/` or `components/` changed.

## Issues Encountered

- **A possible app fault (not fixed here, tests only):** pressing Bottom under Pin tips to on ROCKER, with the Arctic
  Foam 6'8" F picked on a thin board, freezes the page about 4 s on a production build on this Mac, in both browsers.
  The founder's check 4 in 26-IPHONE-TESTS.md times it on his real iPhone. If it is several seconds there, it needs its
  own plan.
- No screenshot baseline was touched or re-recorded.

## Known Stubs

None.

## Next Phase Readiness

- Plan 26-09 can put the four checks under "On your iPhone" in 26-IPHONE-TESTS.md on the founder's go-live checklist.
- D-13 for go-live: 15 fixed; b10 explained (this machine's test build); the tip-below-centre test explained as a
  possible real slowness on a phone, which only the founder's own iPhone can settle.

## Self-Check: PASSED

- FOUND: .planning/phases/26-pro-files-built-on-the-server/26-IPHONE-TESTS.md
- FOUND: e2e/brd-fit-preview.spec.ts (PREVIEW_OPENS_WITHIN_MS, gotoLanded)
- FOUND: e2e/shop-logo.spec.ts (l5 retried move)
- FOUND: commit 5a90959c
- FOUND: commit 5f8fda73

---
phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
plan: 07
subsystem: launch
tags: [launch-day, strip, dialog, terms, go-live, playwright]

requires:
  - phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
    provides: "resolveLaunchNotice, LAUNCH_COPY, newTermsDayOf, the fill command, the email's command and send sheet, the pricing page to be read, the FAQ and the foot's links (plans 31-01 to 31-06)"
  - phase: 29-paying
    provides: "the failed-card strip and the Your plan window, whose shapes these follow"
provides:
  - "components/launch/launch-strip.tsx: the note until launch day, for a shaper (home and design pages) and a visitor (home page only)"
  - "components/launch/what-changes-window.tsx: the small window with what changes, the days and three links"
  - "resolveNewTermsDay in lib/launch-day-server.ts: the day the new terms apply, read from the terms page itself"
  - "launchNoteClosed and closeLaunchNote in lib/launch/strip-dismissal.ts: put away once per launch day, in this browser"
  - "e2e/prod/launch-day.spec.ts: four checks for the built site, not run yet"
  - "31-WALK.md and the finished go-live page"
affects: [32]

actuals:
  tokens: 21139
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A note that must return when its day moves is remembered by that day, not by a yes or no"

key-files:
  created:
    - components/launch/launch-strip.tsx
    - components/launch/what-changes-window.tsx
    - lib/launch/strip-dismissal.ts
    - lib/launch/strip-dismissal.test.ts
    - lib/launch/new-terms-day.test.ts
    - e2e/launch-strip.spec.ts
    - e2e/prod/launch-day.spec.ts
    - .planning/phases/31-terms-privacy-a-billing-faq-and-telling-the-shapers/31-WALK.md
  modified:
    - lib/launch-day-server.ts
    - lib/legal/wiring.test.ts
    - app/design/layout.tsx
    - app/page.tsx
    - .planning/todos/pending/2026-12-30-what-the-words-phase-leaves-for-go-live.md

key-decisions:
  - "The line about the new terms is drawn only once the terms page itself carries the day, so the window can't promise a day the terms don't"
  - "The window keeps the app's ordinary dimmed ground: a pinned test names the few windows that may change theirs"
  - "The visitor's strip has no cross, because the words page gives it only a link"

patterns-established:
  - "The built site's checks put a setting's name together from two parts, so its one reader stays the only file that names it whole"

requirements-completed: [LAUNCH-03]

coverage:
  - id: D1
    description: "Until launch day a signed-in shaper reads one line on the home page and every design page, and a window says what changes and when"
    requirement: "LAUNCH-03"
    verification:
      - kind: e2e
        ref: "e2e/launch-strip.spec.ts ls1, ls2, ls2b, ls6, ls7 on desktop, iphone and android"
        status: pass
    human_judgment: true
    rationale: "The founder reads the strip and the window at his end-of-phase look."
  - id: D2
    description: "The window names the day the new terms apply only once the terms page carries it"
    requirement: "LAUNCH-03"
    verification:
      - kind: unit
        ref: "lib/launch/new-terms-day.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/launch-strip.spec.ts#ls3, with today's terms on all three and with the filled terms on desktop"
        status: pass
    human_judgment: false
  - id: D3
    description: "Put away once, the note stays away in that browser and returns only when launch day changes"
    requirement: "LAUNCH-03"
    verification:
      - kind: unit
        ref: "lib/launch/strip-dismissal.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/launch-strip.spec.ts#ls4, ls4b"
        status: pass
    human_judgment: false
  - id: D4
    description: "A visitor reads one line on the home page with a link to the plans, and keeps the sign-in banner on the design pages"
    requirement: "LAUNCH-03"
    verification:
      - kind: e2e
        ref: "e2e/launch-strip.spec.ts#ls5"
        status: pass
    human_judgment: false
  - id: D5
    description: "It fits a phone upright and on its side, and the strip and the window are never on paper"
    requirement: "LAUNCH-03"
    verification:
      - kind: e2e
        ref: "e2e/launch-strip.spec.ts#ls8, ls9; e2e/phone-chrome.spec.ts, unchanged, on all three"
        status: pass
    human_judgment: true
    rationale: "Whether it takes too much room is the founder's call. The dimmed ground behind the window is the app's ordinary one and is not hidden from paper."
  - id: D6
    description: "On the built site only the server's own setting can put a launch day on it"
    requirement: "LAUNCH-03"
    verification:
      - kind: e2e
        ref: "e2e/prod/launch-day.spec.ts pld1 to pld4"
        status: unknown
    human_judgment: false

duration: 155min
completed: 2026-12-30
status: complete
---

# Phase 31 Plan 07: The Note Until Launch Day, and the Go-Live Page Summary

**Until launch day the site tells a shaper in one line when paid plans start, opens a small window with what changes and on which days, and can be put away for good. The go-live page is finished and the founder has one short sheet to walk.**

## Waiting for the orchestrator

- **`e2e/prod/launch-day.spec.ts` has never been run.** It type-checks and lints clean, and its four checks (pld1 to pld4) need a built site: `npm run test:e2e:prod`.
- **The full browser suite was not run.** Only the specs under Checks were.
- **Phase 30's gate plan (30-14) was not finished when this plan ran.** The plan's precondition asked for it. The brief said to go ahead beside it. `lib/legal/wiring.test.ts` has a small edit here: the list of files that read the legal pages went from three to four.

## One finding: the dimmed ground behind the window

`components/locks/locks-source.test.ts` names the few windows that may change the dimmed ground behind them. The first version of this window hid that ground from paper, as the Your plan window does, and the test failed. The file is not on this plan's list, so the test was left alone and the window now uses the ordinary ground.

The strip and the window are still never printed. If someone prints from the browser's own menu with the window open, the light grey ground may show, as it can behind the app's other ordinary windows. The app's own print buttons make PDFs and are not touched by this. Hiding the ground too takes two lines: `overlay={{ className: "print:hidden" }}` on the window, and the window's name in that test's list.

## What a shaper sees

- **Signed in, on the home page and every design page:** "Paid plans start on Jan 12, 2027. You keep every board.", What Changes and a cross.
- **What Changes** opens a small window: the free month, what needs which plan and from when, half price, news by email, and links to the plans, the terms and the privacy page. Once the new terms are live it also names the day they apply.
- **The cross** puts the note away for good in that browser. If launch day moves, it comes back once.
- **A visitor** reads one line on the home page with a link to the plans. On the design pages they keep the sign-in banner.
- **If launch day passes with plans still off,** every line says "soon" and names no launch day.
- **With no launch day set, or once plans are on,** nobody sees any of it.

## Task Commits

1. **Task 1: the day the new terms apply, and putting the note away** - `b4d7eb0d` (feat)
2. **Task 2: the strip and its window** - `c16ced26` (feat)
3. **Task 3: the built site's check, the go-live page and the walk sheet** - `82366883` (docs)

Task 1's unit tests were run first and failed for want of the code. Task 2's browser cases were written before the strip was put on the pages, but were not run at that point, so they were never seen to fail for want of it.

## Checks

| Check | Result |
|---|---|
| `npx vitest run lib/legal`, before any change | exit 0: 160 passed |
| `npm test`, task 1 | exit 0: 466 files, 24,917 passed, 2 skipped |
| `npm test`, tasks 2 and 3, first run | exit 1: 1 failed, the ground above |
| `npm test`, finished tree | exit 0: 466 files, 24,917 passed, 2 skipped |
| `npx tsc --noEmit`, `npm run lint`, finished tree | exit 0 both; three old warnings in other files |
| `launch-strip`, desktop, today's terms | exit 0: 11 passed |
| `launch-strip`, iphone | exit 1, then exit 0: 11 passed (see below) |
| `launch-strip`, android | exit 1, then exit 0: 11 passed (see below) |
| `launch-strip`, desktop, the new terms filled in | exit 0: 11 passed; the window named Jan 20, 2027 |
| `phone-chrome`, desktop, iphone, android | exit 0 each: 18, 20 and 14 passed |
| `card-failed-strip`, `early-user-strip`, `board-limits-strip`, desktop | exit 0: 43 passed, 6 skipped |
| Gate, desktop | exit 0: 51 passed, 38 skipped |
| Gate, iphone | exit 1: 55 passed, 33 skipped, 1 failed (see below) |
| `pricing-view-only`, iphone, alone, twice over | exit 0: 22 passed, 2 skipped |
| Gate, android | exit 0: 50 passed, 39 skipped |

The gate is `faq`, `pricing-view-only`, `footer-plan-links`, `launch-strip` and `phone-chrome`. `legal-pages` and `privacy` were left out because 31-02 left them unchanged.

For the filled run, both legal pages were filled with made-up days (notice Jan 5, new terms Jan 20, 2027) and then put back. `git status` shows no change to either.

**What the first phone runs showed:**

- **Android, a real fault, mended:** with the widest dates the strip took three lines on the narrowest phone. The strip's words are now a little smaller there, and the case that caught it (ls8) passes.
- **iPhone, a fault in the test:** ls4b counted the sign-in service's own errors under the suite's made-up keys. It now counts only the refusal it plays, and also checks that the browser was asked.

**The gate's iPhone failure** was `pricing-view-only` vo1. The development server loaded the page again in the middle of a visit, which cuts the visit off in WebKit. Plan 31-06 met the same thing. It passed twice when run alone, so the spec was left as it is.

**The walk sheet's lines** were run in a browser exactly as the sheet prints them: the day, the moved day and the clean-up. Each did what the sheet says.

## Deviations from Plan

- **The browser port was 3294,** as the brief says, not the plan's 3326.
- **One file is not on the plan's list:** `lib/launch/new-terms-day.test.ts`, a small new test for the new server function.
- **Two browser cases were added:** ls2b (walking from page to page, and opening the terms and the privacy page from the window) and ls4b (a browser that keeps nothing). In such a browser the cross still works until the page is loaded again.
- **The finding above:** the window keeps the ordinary ground.

## For go-live

- **Never set a launch day in Development's settings.** Checks that expect "not found" would fail, in both the everyday and the built-site suite. The go-live page says so.
- `lib/legal/read-document.ts` had to stay unchanged. Its opening comment still says only the two page files choose the path. A third file now does, with a fixed word.

## Known Stubs

None.

## Threat Flags

None. No new address, sign-in path or stored data on the server. The browser keeps one launch date, under one name. No package was added.

## User Setup Required

None now. The founder's own steps are on the go-live page: pick launch day, decide on Resend's rule, and set `SHAPER_LAUNCH_DAY` for Production on go-live day.

## Still the orchestrator's

1. The code review, and its fixes.
2. The security check.
3. `npm run test:e2e:prod`.
4. One full browser suite before the push. It also covers the three older strips on the phones.

Then the founder walks `31-WALK.md`, after Phase 30's two sittings.

## Self-Check: PASSED

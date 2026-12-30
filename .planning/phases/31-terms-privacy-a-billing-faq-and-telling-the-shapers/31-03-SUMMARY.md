---
phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
plan: 03
subsystem: launch
tags: [launch-day, faq, early-users, words-page, vitest, playwright]

requires:
  - phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
    provides: "31-WORDS.md and its reader (wordsOf, SLOTS), and lib/launch/calendar-day.ts (plan 31-01)"
  - phase: 30-the-founders-reward
    provides: "foundingDates and lastWholeDayText, the early-user rule every date comes from"
  - phase: 27-the-plans-page-and-locks
    provides: "the tier table, priceText, and a page that is not found until its day"
provides:
  - "SHAPER_LAUNCH_DAY, read in lib/launch-day-server.ts and nowhere else; resolveLaunchNotice, remembered for the request"
  - "lib/launch/launch-day.ts: launchDatesOf, launchNoticeAt, NO_LAUNCH_NOTICE, the LaunchNotice and LaunchDates types, and the suite's stand-in cookie"
  - "lib/launch/launch-copy.ts: LAUNCH_COPY (pricing, strip, window), EARLY_USER_SENTENCE, PlanNames"
  - "lib/faq/faq-links.ts: FAQ_ROUTE, FAQ_LINKS, faqTopLine, free of billing code"
  - "lib/faq/faq-copy.ts: faqEntries, and the /faq page"
  - "e2e/helpers/launch-day.ts: launchDay, LAUNCH_DAY_AHEAD, LAUNCH_DAY_PAST"
affects: [31-04, 31-05, 31-06, 31-07, 32]

actuals:
  tokens: 17445
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "A line with a dated form and a 'soon' form is one function of the notice; it answers null when there is no notice"
    - "The words page's slots are handed in as the days, so a dated line is compared with the page letter for letter"

key-files:
  created:
    - lib/launch/launch-day.ts
    - lib/launch/launch-day.test.ts
    - lib/launch-day-server.ts
    - lib/launch/launch-day-source.test.ts
    - lib/launch/launch-copy.ts
    - lib/launch/launch-copy.test.ts
    - lib/faq/faq-links.ts
    - lib/faq/faq-copy.ts
    - lib/faq/faq-copy.test.ts
    - app/faq/page.tsx
    - e2e/helpers/launch-day.ts
    - e2e/faq.spec.ts
  modified:
    - lib/auth/open-access.test.ts

key-decisions:
  - "The 'soon' notice holds the launch day as YYYY-MM-DD and no written day, so no sentence can print one"
  - "The reader is also asked in a test with fakes for the request: a real build never opens the stand-in's cookie"

patterns-established:
  - "A browser test that needs a launch day calls launchDay(page, day) before its first visit; the suite configs hold none"

requirements-completed: [LEGAL-03, LAUNCH-03]

coverage:
  - id: D1
    description: "One typed day gives every other date, and a missing or mistyped day shows nothing"
    requirement: "LAUNCH-03"
    verification:
      - kind: unit
        ref: "lib/launch/launch-day.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "The setting has one reader, no public twin, no browser file that imports it, and a real build never opens the test's cookie"
    requirement: "LAUNCH-03"
    verification:
      - kind: unit
        ref: "lib/launch/launch-day-source.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every line for the pricing page, the strip and the window is the words page's own, in both forms"
    requirement: "LAUNCH-03"
    verification:
      - kind: unit
        ref: "lib/launch/launch-copy.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "The FAQ page answers twelve questions with the app's own prices, board numbers and days, and is not found until a launch day is set or plans are on"
    requirement: "LEGAL-03"
    verification:
      - kind: unit
        ref: "lib/faq/faq-copy.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/faq.spec.ts on desktop, iphone and android"
        status: pass
    human_judgment: true
    rationale: "The founder reads the page on his phone at his end-of-phase look."

duration: 35min
completed: 2026-12-30
status: complete
---

# Phase 31 Plan 03: The Launch Day and the FAQ Summary

**One launch day typed on the server now gives every other date by the early-user rule, the lines that carry those dates are held to the words page, and `/faq` answers twelve questions with the app's own numbers**

## Performance

- **Duration:** about 35 min, 14 of them the whole unit suite
- **Tasks:** 3 of 3
- **Files:** 12 created, 1 changed, all on the plan's list

## Accomplishments

- `SHAPER_LAUNCH_DAY` is read in one server file. With 2027-01-12 the days are Jan 12, Feb 11 and Mar 12, 2027. A mistyped day shows nothing.
- To the last second of launch day in California the words carry the day. After that, while plans are off, they say "soon" and name no day. Once plans are on there is no notice, whatever the setting holds.
- The lines for the pricing page, the strip and its window are ready for plans 31-05 and 31-07.
- The FAQ page is there while a launch day is set, and once plans are on. Before that it is "not found".
- A line changed on `31-WORDS.md` fails a test until the code follows.

## Task Commits

1. **Task 1: the setting, the rule, the reader and the page** - `b11571a4` (feat)
2. **Task 2: the rule's tests, the one reader, every dated line** - `9e5cc13a` (test)
3. **Task 3: the twelve answers, the page in full, its browser proof** - `b8e13f1f` (feat)

In tasks 2 and 3 the tests of the two words files were written first and seen to fail for want of the file, then committed with it, as the plan asks for one commit a task. The rule's own tests came after the rule, which task 1 had built.

## Checks

| Check | Result |
|---|---|
| `npm test`'s whole suite (two workers) | exit 0: 460 files, 24,096 passed, 2 skipped |
| `lib/launch` and `lib/faq` alone | 6 files, 227 passed |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0, three old warnings in other files |
| `e2e/faq.spec.ts`, desktop | exit 0: 5 passed, the phone-width case skipped |
| `e2e/faq.spec.ts`, iphone | exit 0: 6 passed |
| `e2e/faq.spec.ts`, android | exit 0: 6 passed |
| `pricing`, `locks-tracer`, `sign-in-pricing-link` specs, desktop, unchanged | exit 0: 38 passed, 4 skipped |

No test timed out or was run again. The production build was not run: it cannot run in a worktree, and 31-07 holds the built-site check.

## Deviations from Plan

None of the plan's files or rules changed. Four small notes:

- **The browser port was 3295,** as the brief says, not the plan's 3322.
- **"No digit in a sentence" has one exception** in `launch-copy.ts`: the 3 of "3D .dxf", a file type's name. The test allows that and nothing else.
- **One number is typed in the FAQ:** the 30 days' notice of a new price in answer 9. No code keeps a number for it. The words page holds it.
- **Added beyond the plan:** the reader is run in a test with fakes for the request (T-31-22), and the FAQ's answers 1 and 10 are checked against the tier table.

The cancel button's label in the code is already the one on the words page, so F3 needed no change.

## For the plans after this one

- **Do not set the launch day in the Development settings on a machine that runs the browser suite.** The suite does not pin the setting, because this plan may not change its configs. The "not found" cases of the FAQ spec would then fail there, and from 31-05 the pricing page's would too. A Preview is the safer place for the founder's look.
- **31-05:** the FAQ's last link goes to the pricing page, which stays "not found" before launch until 31-05 lands. The two must go live together.
- **31-07:** the window's lines are separate entries of `LAUNCH_COPY.window`, in the page's order: `freeMonth`, `needsHigh`, `needsLow`, `halfPrice`, `newTerms`, `email`. `newTerms(null)` is null, so no line.

## Known Stubs

None.

## Threat Flags

None. `/faq` is a new public page that reads nothing from the browser, and it is in the plan. T-31-20 to T-31-25 are held by tests. No package was added (T-31-SC).

## User Setup Required

None now. The launch day is typed on go-live day.

## Next Phase Readiness

31-04 to 31-07 can start on the notice, the lines and the browser helper.

## Self-Check: PASSED

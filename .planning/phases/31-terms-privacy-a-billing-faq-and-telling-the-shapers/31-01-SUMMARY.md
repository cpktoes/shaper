---
phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
plan: 01
subsystem: legal
tags: [words-page, early-users, calendar-day, vitest]

requires:
  - phase: 27-the-plans-page-and-locks
    provides: "the tier table's names, prices and board numbers, and priceText"
  - phase: 30-the-founders-reward
    provides: "lastWholeDayText, the early-user rule's written form of a day"
provides:
  - "31-WORDS.md: every new or changed sentence of Phase 31, 55 entries, ready to send to the founder"
  - "phase31Words, wordsOf, SLOTS, planNameRuleBreaks, FORBIDDEN_PHRASES and forbiddenPhrasesIn for every later test of the phase"
  - "lib/launch/calendar-day.ts: the one pure reader and writer of a calendar day"
affects: [31-02, 31-03, 31-04, 31-05, 31-06, 31-07]

actuals:
  tokens: 11200
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "A words page written by hand first; each later test compares its screen with the page's entry of the same key"

key-files:
  created:
    - .planning/phases/31-terms-privacy-a-billing-faq-and-telling-the-shapers/31-WORDS.md
    - lib/launch/__fixtures__/words-page.ts
    - lib/launch/words-page.test.ts
    - lib/launch/calendar-day.ts
    - lib/launch/calendar-day.test.ts
  modified: []

key-decisions:
  - "The coordinator's six corrections win over the plan's words block: the page has 55 entries, not 54 (P3 is new)"
  - "The reader imports the tier table's names, and nothing else of the app, so no plan name is typed in it"
  - "The day helper throws for a text that is not a day; only the two parsers answer null"

patterns-established:
  - "wordsOf(key) with SLOTS as the days is how a later test compares a dated sentence with the page"

requirements-completed: [LEGAL-01, LEGAL-02, LEGAL-03, LAUNCH-03]

coverage:
  - id: D1
    description: "Every sentence this phase adds or changes is on one page for the founder to mark up"
    requirement: "LEGAL-01"
    verification:
      - kind: unit
        ref: "lib/launch/words-page.test.ts#the founder's words page"
        status: pass
    human_judgment: true
    rationale: "The words are the founder's to approve or change; a test holds only their shape and rules."
  - id: D2
    description: "A reader hands back each entry of the page by its key, and the page's shape and word rules are held"
    verification:
      - kind: unit
        ref: "lib/launch/words-page.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "One pure helper reads and writes every calendar day of the phase"
    verification:
      - kind: unit
        ref: "lib/launch/calendar-day.test.ts"
        status: pass
    human_judgment: false

duration: 9min
completed: 2026-12-29
status: complete
---

# Phase 31 Plan 01: Every New Word on One Page Summary

**The founder's words page for Phase 31 (55 entries from the terms to the thank-you email), a reader that hands each entry to later tests by key, and one pure helper that reads and writes a calendar day**

## Performance

- **Duration:** about 9 min
- **Completed:** 2026-12-29 (Pacific)
- **Tasks:** 3 of 3
- **Files created:** 5

## Accomplishments

- `31-WORDS.md` can be sent to the founder as it stands: the days table with a worked example, six parts, and what differs from his drafts.
- `lib/launch/words-page.test.ts` fails if an entry goes missing or is doubled, a plan is named without "plan", a price or board number differs from the app's own, a line shown after launch day names a day, or the old free-month rule comes back.
- `lib/launch/calendar-day.ts` writes a day exactly as the early-user rule does (short) and as the legal pages do (long), checked for every day of a year. A mistyped day is no day.

## Task Commits

1. **Task 1: The founder's words page** - `f4bdbe39` (docs), corrected in `fc62c682` (docs)
2. **Task 2: The page's reader and its test** - `d8844e03` (test)
3. **Task 3: One pure helper for calendar days** - `ea1b52af` (feat)

In tasks 2 and 3 the test was written first and seen to fail for want of the file, then committed with it in one commit, as the plan asks.

## Checks

- `lib/launch`: 2 files, 95 tests pass (29 for the page, 66 for the days).
- `lib/entitlements`, `lib/launch`, `lib/legal` and four source guards together: 30 files, 2,050 tests pass.
- `npx tsc --noEmit` exits 0. `npm run lint` exits 0 with three warnings in files this plan did not touch.
- The whole unit suite, a browser run and a production build were not run: the plan names none of them.

## Decisions Made

- The day helper's functions that are handed a day (`shortDayText`, `longDayText`, `noonUtc`, `addDays`) throw for a text that is not one. `parseCalendarDay` and `calendarDayOfLongText` answer null.
- `forbiddenPhrasesIn(text)` is exported beside the list, so later tests match in any case and across line breaks.

## Deviations from Plan

### Changes the coordinator asked for while the plan was running

The plan check found lines that were not true in every case. These win over the plan's words block:

1. **T3:** nothing is charged before the free month ends, and moving up to the EPIC plan in the free month costs nothing until it ends.
2. **F8:** the same rule, in the FAQ's words.
3. **F6:** one sentence added, "In your free month, there's nothing to pay until it ends."
4. **S7 and S7-LATE:** they name private boards and saving more than 3 boards.
5. **P3, a new entry:** what Resend sees now includes an email with an offer. The page has 55 entries, and the note above Part 2 says two changes.
6. **The days table:** the new-terms day is at least 15 days after the notice day.

The test follows all six. It also holds S7 to the tier table's board number and checks the free-month rule (D-08) in T3 and F8, a case the plan did not list.

### Other

- The plan says both that the reader imports nothing of the app and that its plan-name rule is built from `TIER_NAMES`. It imports the tier table, which itself imports nothing.

## For the plans after this one

- **31-02** does not know of P3: its list of entries held to the drafts is T1, T2, T3, P1 and P2, and the privacy draft's Resend row needs the P3 words.
- **31-02** refuses a new-terms day under 14 days after the notice day. The page now says at least 15. 31-04's own checks (the email a day after the pages, the new terms 14 days after the email) add up to 15 already.

## Issues Encountered

- F1 to F12, S11 and E4 have several quoted lines in a row. Read as plain text they stand line by line; a program that draws the page runs neighbouring lines together. They were kept exactly as the plan has them.

## Threat Flags

None - no new attack surface. The reader is test-only and the day helper is pure; no screen or server file uses either yet.

T-31-01, T-31-02 and T-31-03 are held by `words-page.test.ts`. No package was added (T-31-SC).

## User Setup Required

None.

## Next Phase Readiness

The page can go to the founder now, and 31-02 and 31-03 can start on it. A line he changes fails the later test of the same key. A changed rule sentence, price or board number may fail this plan's test too.

## Self-Check: PASSED

---
phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
plan: 02
subsystem: legal
tags: [terms, privacy, go-live, calendar-day, vitest]

requires:
  - phase: 31-terms-privacy-a-billing-faq-and-telling-the-shapers
    provides: "31-WORDS.md and its reader (wordsOf), and lib/launch/calendar-day.ts (plan 31-01)"
  - phase: 30-the-founders-reward
    provides: "termsEffectiveDay, and the rule that every yes names the terms' own day"
provides:
  - "The new terms and privacy page as finished drafts in content/legal/drafts/, served by no page"
  - "lib/legal/fill-days.ts: fillLegalDays, newTermsDayOf, noticeDayOf, slotLeftIn, LegalDaysRefusal, NEW_TERMS_NOTICE_DAYS, PAGES_LIVE_BEFORE_EMAIL_DAYS, EARLIEST_NEW_TERMS_GAP_DAYS"
  - "scripts/fill-legal-days.ts: the one command of go-live day, with --check"
  - "lib/legal/__fixtures__/legal-state.ts: liveLegalState (frozen or filled) for tests that must hold in both states"
  - "The go-live page for this phase's days"
affects: [31-04, 31-05, 31-06, 31-07, 32]

actuals:
  tokens: 21873
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "A live legal page is today's by checksum or its draft filled in; tests of today's words run under it.runIf(liveLegalState() === \"frozen\")"
    - "A failing test about a legal page gives a line number, never a line"

key-files:
  created:
    - content/legal/drafts/terms.md
    - content/legal/drafts/privacy.md
    - lib/legal/fill-days.ts
    - lib/legal/fill-days.test.ts
    - scripts/fill-legal-days.ts
    - lib/legal/__fixtures__/legal-state.ts
    - lib/legal/drafts.test.ts
    - .planning/todos/pending/2026-12-30-what-the-words-phase-leaves-for-go-live.md
  modified:
    - lib/legal/shop-paragraphs.test.ts
    - lib/legal/pro-files-paragraph.test.ts
    - components/legal/legal-document.test.ts

key-decisions:
  - "fillLegalDays throws a LegalDaysRefusal, so a refused page can never be used by mistake; the command prints that same sentence"
  - "The command fills both pages before it writes either"
  - "The billing-copy test that pins today's price-change sentence was left alone (the payment builder's folder) and reported"

patterns-established:
  - "On go-live day nobody edits a live legal page: change the draft, then run the command"

requirements-completed: [LEGAL-01, LEGAL-02]

coverage:
  - id: D1
    description: "The new terms and privacy page are finished text, true to the words page and to the app's own numbers"
    requirement: "LEGAL-01"
    verification:
      - kind: unit
        ref: "lib/legal/drafts.test.ts"
        status: pass
    human_judgment: true
    rationale: "The founder reads both drafts as pages at his end-of-phase look."
  - id: D2
    description: "One command fills in the two days, or refuses in a plain sentence and writes nothing"
    requirement: "LEGAL-01"
    verification:
      - kind: unit
        ref: "lib/legal/fill-days.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "A slot, a hand edit or one new page beside one old page fails the unit suite"
    requirement: "LEGAL-02"
    verification:
      - kind: unit
        ref: "lib/legal/drafts.test.ts#the guard: the live pages are today's, or the drafts filled in, and nothing between"
        status: pass
    human_judgment: false
  - id: D4
    description: "The filled pages open and read whole on a computer, an iPhone and an Android phone"
    requirement: "LEGAL-02"
    verification:
      - kind: e2e
        ref: "e2e/legal-pages.spec.ts and e2e/privacy.spec.ts, run against the filled pages in the rehearsal"
        status: pass
    human_judgment: false

duration: 52min
completed: 2026-12-30
status: complete
---

# Phase 31 Plan 02: The New Terms and Privacy Page, One Command from Live Summary

**The new terms and privacy page wait as finished drafts held to the app's own numbers, one command fills in their two days, and a test fails if anything but today's page or a filled draft is live**

## Performance

- **Duration:** about 52 min, 35 of them two runs of the whole unit suite
- **Tasks:** 3 of 3
- **Files:** 8 created, 3 changed

## Accomplishments

- Both drafts are the founder's own files with the words page's lines put in and nothing else changed. A line he changes on the words page fails a test until the draft follows.
- `scripts/fill-legal-days.ts` writes both live pages or neither. It says which days the email can go and what belongs in the same commit.
- Go-live day was walked once with made-up days and put back. The live pages are untouched.
- The go-live page says which days are filled in, by whom and when.

## Task Commits

1. **Task 1: the rule, the reader and the command** - `c454a7ba` (feat)
2. **Task 2: the drafts, the guard and the facts** - `1f34ce39` (feat)
3. **Task 3: the rehearsal, the old pins and the go-live page** - `364299f9` (test)

In task 1 the test was written first and seen to fail for want of the file, then committed with the code in one commit, as the plan asks.

## The changed lines of each draft

| Draft | Line | First words | From |
|---|---|---|---|
| terms | 57 | Paid plans start on launch day, | T2 |
| terms | 70 | **Early users.** Everyone with an account | T3 |
| privacy | 4 | Effective date: [NOTICE DAY] | P1 |
| privacy | 28 | **Your plan.** On your account we (one sentence inside it) | P2 |
| privacy | 57 | Resend: Delivers the site's email to (the last cell) | P3 |

T1 is the terms' line 4, already the founder's own.

## The rehearsal

| Step | Result |
|---|---|
| Notice day 2027-01-05, new-terms day 2027-01-19 | exit 1, nothing written |
| The same with 2027-01-20 | exit 0, both pages written |
| `npx vitest run lib/legal components/legal`, first pass | exit 1: five pins of today's words, listed below |
| The same after the pins were put under the guard | exit 0: 169 passed, 6 skipped |
| `npm test`, pages filled | exit 1: 5 failed, 23,952 passed. Three were expected or fixed, two are findings (below) |
| Both legal browser specs, filled pages | desktop exit 0, 16 passed; iphone exit 0, 16 passed; android exit 0, 16 passed |
| Live pages put back | `git status` shows neither |
| `npm test`, pages put back | exit 0: 456 files, 23,963 passed, 2 skipped |
| `npx tsc --noEmit`, `npm run lint` | exit 0 and exit 0 (three old lint warnings in other files) |

What each refusal said:

- One day short: "The new-terms day is too soon: with the pages live on January 5, 2027, the earliest it can be is January 20, 2027 (2027-01-20)."
- A slot typed back in: "content/legal/privacy.md still holds the slot [NOTICE DAY]: fill in both pages with scripts/fill-legal-days.ts."
- One word changed: "content/legal/terms.md was edited by hand: line 20 is not the draft's. Change content/legal/drafts/terms.md and fill in both pages with scripts/fill-legal-days.ts."
- Only the terms new: "content/legal/terms.md has changed and content/legal/privacy.md has not. The two pages go live together: put the changed one back, or fill in both with scripts/fill-legal-days.ts."

The 60 in the terms draft was changed to 90 by hand once: four cases failed, the half-price one by name. Changed back, all passed.

The two older words pages failed as expected, each because it quotes the terms' date. First lines: `29-WORDS.md is the code's own words, row for row > the page and the code agree` and `30-WORDS.md is the code's own words, line for line > the page below its heading is what the code builds today`.

## Findings: two things that would turn `npm test` red on go-live day

Both are on the go-live page. Neither file is this plan's.

1. **`lib/billing/billing-copy.test.ts` pins today's price-change sentence.** The case "what the founder cut is in the Terms of Service and in neither window" looks for "We may change prices with at least ... days' notice before your next renewal." The new terms say "we email you at least 30 days before the renewal the new price starts at", which `drafts.test.ts` holds. That test needs to take either sentence before go-live day. On failure it also prints the start of the terms page, so a true-or-false check would be better there.
2. **`components/billing/phase30-words.test.ts` has a case that fails if go-live day is January 5, February 5 or March 6, 2027.** Those days already stand on `30-WORDS.md` as made-up examples, and the case counts the lines that hold the terms' date (22 found, 19 expected). It was seen on all three days, and not with January 6. Writing the page again does not fix it. January 5 is a likely day: it is a week before the example launch day.

## Deviations from Plan

**1. [Rule 3 - Blocking] `components/legal/legal-document.test.ts` was changed, though it is not on the plan's list**
- **Issue:** it counted exactly 13 list items in the live terms. The new terms have 19.
- **Fix:** it now holds the drawn list items to the file's own bullet lines in both states, and still to 13 while today's page is live. The new count is held in `drafts.test.ts`.

**2. [Rule 1 - Bug] Two faults in this plan's own new test, found by the rehearsal**
- The "no page serves a draft" case took the name `drafts.test.ts` in a test's comment for a draft. It now leaves test files out.
- The guard's failure cut its own sentence short. It now throws the whole sentence.

**3. The two browser specs are unchanged.** Both read the founder's files, and all their cases passed on the filled pages.

**4. The browser port was 3295,** as the brief says, not the plan's 3321.

**5. The go-live page has one part more than the plan's six:** the test to bring up to date before go-live day.

The three older cases now run only while today's pages are live: three in `shop-paragraphs.test.ts` and one in `pro-files-paragraph.test.ts`, with their new truth in `drafts.test.ts`.

## Known Stubs

None. The two day slots in the drafts are meant to be there until go-live day, and the guard keeps them off the live pages.

## Threat Flags

None. No new page, address or service. T-31-10 to T-31-14 and T-31-16 are held by tests. T-31-15 is not fully closed: the two findings above are what would still be red. No package was added (T-31-SC).

## User Setup Required

None now. The days to fill in are on the go-live page.

## Next Phase Readiness

- 31-04 can read `newTermsDayOf`, `noticeDayOf` and the two counts from `lib/legal/fill-days.ts`.
- 31-07 can use the same reader, and its rehearsal can use the command. It should not use January 5 for anything that runs the Phase 30 words test.

## Self-Check: PASSED

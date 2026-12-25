---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 04
subsystem: print-sheets
status: complete
tags: [tiers, locks, order-form, pdf, rails, printing, vitest, playwright]

requires:
  - phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
    provides: "27-01's lock rule (lockOf, printNeedsAccount), useLock and usePrintNeedsAccount, the padlock, the lock window, the print window, their words, and the suite's two players in e2e/helpers/plan.ts"
  - phase: 19-premium-branding
    provides: "the branded sheet's Made with credit, and the free sheet's golden record"
provides:
  - "PageMarkCredit (made, designed or none) and pageMarkCreditOf: a sheet's foot carries one credit, never two"
  - "PAGE_MARK_DESIGNED, PAGE_MARK_MIN_GAP_MM (6) and pageMarkTitle, the rule that shortens a foot title too long to stand beside the line"
  - "OrderFormSheetInput.designedWith, set on SUMMARY from useLock(\"order-form-clean\")"
  - "Print Order Form asks a visitor for a free account; RAILS' View Full Sized Print carries the paid padlock"
  - "e2e/locks-paper.spec.ts: twelve browser tests of what the plans change on paper"
affects: [27-08, 27-09]

actuals:
  tokens: 9900   # chars/4 over the realized diff (about 39,600 characters of added and removed lines in 11 files)
  tasks: 2
  commits: 4     # two task commits, one extra test commit and this summary's

tech-stack:
  added: []
  patterns:
    - "One three-way value for a sheet's foot credit in place of a yes-or-no, so a sheet can never claim two"
    - "A print handler checks the paid lock first, then the account rule, and both before openPrintTab"

key-files:
  created:
    - components/print-sheets/order-form-foot.test.ts
    - e2e/locks-paper.spec.ts
  modified:
    - components/print-sheets/order-form-words.ts
    - components/print-sheets/order-form-input.ts
    - components/print-sheets/order-form-page-1.ts
    - components/print-sheets/order-form-page-2.ts
    - components/print-sheets/order-form-bottom-pages.ts
    - components/print-sheets/order-form-rail-instructions.ts
    - components/summary/use-order-form-sheet-input.ts
    - components/summary/order-form-pages.tsx
    - components/rails/view-full-sized-dialog.tsx

key-decisions:
  - "pageMarkItems takes the three-way credit only: no existing test calls it with a yes-or-no, so the old form was not kept"
  - "A window opened from inside View Full Sized is forgotten when that view closes, so it cannot come back by itself the next time the view opens"

patterns-established:
  - "A foot title is shortened by measuring it as it prints, never by a list of titles"

requirements-completed: [TIER-02, TIER-03, TIER-04, BILL-07]  # copied from the plan; TIER-04 and BILL-07 have more locks to come in 27-05 to 27-07

coverage:
  - id: D1
    description: "Once charging has started, a visitor's and a FAIR shaper's order form reads Designed with Shaper Assistant beside the address on every page; GOOD's reads the address alone; EPIC's with a logo reads Made with"
    requirement: TIER-03
    verification:
      - kind: unit
        ref: "components/print-sheets/order-form-foot.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/locks-paper.spec.ts p1 to p5 (desktop, iphone)"
        status: pass
      - kind: manual_procedural
        ref: "four PDFs printed from the running app and looked at page by page (FAIR twice, GOOD, EPIC)"
        status: pass
    human_judgment: false
  - id: D2
    description: "On every kind of page, as the last of 2 to 9 pages, the title ends at least 6 mm before the line; only Layout Marks and Reading the Tables are shortened, and only beside the line"
    requirement: TIER-02
    verification:
      - kind: unit
        ref: "components/print-sheets/order-form-foot.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "With the plans off or at interim every sheet is exactly today's, and an unreadable record never prints the line"
    requirement: TIER-02
    verification:
      - kind: unit
        ref: "phase19-free-sheet-golden.test.ts and order-form-branded-sheet.test.ts, both unedited; order-form-foot.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "A visitor who presses Print Order Form is shown Printing is free with an account and nothing prints; a signed-in FAIR shaper prints at once"
    requirement: TIER-03
    verification:
      - kind: e2e
        ref: "e2e/locks-paper.spec.ts p6 to p8 (desktop, iphone)"
        status: pass
    human_judgment: false
  - id: D5
    description: "RAILS' View Full Sized is free to open and look at; its Print carries a padlock below GOOD, is not greyed, opens the window naming GOOD, and Escape closes that window alone"
    requirement: TIER-04
    verification:
      - kind: e2e
        ref: "e2e/locks-paper.spec.ts p9 to p12 (desktop, iphone)"
        status: pass
    human_judgment: false
---

# Phase 27 Plan 04: The Order Form's Foot Line and RAILS' Full-Size Print Summary

**Once charging starts, a free shaper's order form reads "Designed with Shaper Assistant" at the foot of every page, a visitor needs a free account to print it, and the full-size rail print is GOOD's, behind a padlock that explains itself. Today's site prints exactly what it did.**

## Performance

- **Duration:** about 1 hour 10 minutes, much of it waiting on a crowded machine
- **Started:** 2026-12-25T17:49:18Z
- **Completed:** 2026-12-25T18:58:00Z
- **Tasks:** 2 of 2
- **Files changed:** 11 (2 new, 9 edited), every one on the plan's own list

## What each person sees

### The live site today, and the time before charging starts

Nothing changes. Every order form prints what it printed before, and both Print buttons print for everyone, a visitor included. The record of the free sheet taken in Phase 19 still matches item for item.

### Once the plans are switched on

| Who | The order form's foot | Print Order Form | RAILS, View Full Sized |
|-----|-----------------------|------------------|------------------------|
| A visitor | Designed with Shaper Assistant · www.ShaperAssistant.com · Page 1 of 2 | Asks for a free account; nothing prints | Opens and draws. Print has a padlock |
| FAIR | The same line | Prints at once | Opens and draws. Print has a padlock |
| GOOD | The address alone | Prints at once | Prints as today |
| EPIC with a logo | Made with www.ShaperAssistant.com, as today | Prints at once | Prints as today |
| EPIC with no logo | The address alone, like GOOD | Prints at once | Prints as today |

- The locked Print on RAILS keeps its place and colour and is never greyed. Pressing it opens "Full-Size Rail comes with GOOD", with the price, Not Now and See Plans. Escape closes that small window and leaves the full-sized rail open.
- A visitor who presses that Print gets the GOOD window, with its "Already have a plan? Sign in" line, and not the account window.
- A shaper whose plan could not be read for a moment gets no line on the paper, no padlock and no account window.

### Two titles print short, and only beside our line

On a big board whose bottom tables take sheets of their own, two titles were too long to stand beside the new line. They now read LAYOUT MARKS and READING THE TABLES on a sheet that carries the line. Whole, the first left 3.6 mm of air and the second ran 7.9 mm into the line. Short, they leave 48 mm and 36.5 mm. The tightest title that stays whole, Bottom Contours · Depths, has 19.7 mm. A screen reader still hears every title whole.

## The printed pages, looked at

Four order forms were printed from the running app and their PDFs turned into pictures: FAIR on a 9'10" board and on a 12'0" x 31" board, GOOD and EPIC on the 9'10" board, six pages each. Every foot was read. The line is small, grey, on the same baseline as the address, and clear of every title.

- A FAIR shaper's page 1 foot: `/private/tmp/claude-501/s/241440192481/scratchpad/a04-fair-page-1-foot.png`
- The Reading the Tables sheet's foot: `/private/tmp/claude-501/s/241440192481/scratchpad/a04-reading-the-tables-foot.png`
- All six feet together, FAIR: `/private/tmp/claude-501/s/241440192481/scratchpad/a04-foot-free-notes-stack.png`
- The whole of page 1, FAIR: `/private/tmp/claude-501/s/241440192481/scratchpad/a04-full-free-notes-p1.png`
- RAILS' padlocked Print and its window on a computer: `/private/tmp/claude-501/s/241440192481/scratchpad/a04-shot-rails-lock-desktop.png`

These are in a temporary folder and go when it is cleared.

## Task Commits

1. **Task 1: the foot line, on the screen and in the PDF** - `11336b64` (feat)
2. **Task 2: the account window at Print Order Form, and RAILS' padlock** - `04e7e469` (feat)
3. **An extra proof, plan by plan, of who gets the line** - `c94bd699` (test)

## Checks run

Three executors shared the machine, and its load went from 60 to over 400. Every failure below was a time limit, and every one passed when run again.

| Check | Result |
|-------|--------|
| `npx next typegen`, `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 (no errors; 3 warnings in test files this plan did not touch) |
| `components/print-sheets`, `components/summary`, `lib/units-isolation.test.ts` | One run, exit 1: 1,463 of 1,467 passed, 4 timed out in two files this plan did not touch. Re-run, 2 of the 4 passed; the last 2 passed on their own, one of them with a longer time limit |
| `components/print-sheets/order-form-foot.test.ts` (new) | 193 of 193, exit 0 |
| The print paths, board lock scope, `components/locks`, `lib/entitlements`, `lib/pricing` and every `*-source.test.ts` | 28 files, 1,207 tests, exit 0 |
| Task 1's browser gate (`locks-paper`, `brand-summary`; desktop and iPhone) | exit 1: 31 passed, 2 skipped by their own rules, 1 iPhone page load over 30 seconds; it passes alone |
| Task 2's browser gate (`locks-paper`, `summary-print-pdf`, `rails-full-size-print`; desktop and iPhone) | exit 1: 36 passed, 11 skipped by their own rules, 1 iPhone PDF over its 5 seconds; it passes alone |
| The free sheet's golden test, the branded sheet's test, the fixtures, `lib/geometry`, both Playwright configs, `package.json`, `package-lock.json`, `e2e/interim.spec.ts`, and the three older specs above | unchanged |

**The whole `npm test` was not run here.** The orchestrator ruled that it runs once, on the merged branch.

## Deviations from Plan

**1. [Rule 2 - Missing critical] A window opened inside View Full Sized could have come back by itself.** If the view closed with the lock window still remembered as open, the next opening would have shown the lock window with nobody pressing Print. The view now forgets both windows whenever it opens or closes. File: `components/rails/view-full-sized-dialog.tsx`, commit `04e7e469`.

**2. A third commit.** The plan asks for one commit per task. After Task 2 I found that the unit test did not yet show directly, as the plan promises, that GOOD, EPIC and an unreadable record never get the line. The proof was added in its own test commit.

**3. The page-count proof is one test per kind of page and count.** Walking every board at every count in one test took longer than the time limit on a busy machine. Every kind of page is still built by the real page builders at every count from 2 to 9, in both systems.

**4. The browser suite's server was started by hand.** On the loaded machine it needed longer than Playwright's two-minute limit, so it was started first with the same settings `playwright.config.ts` gives it, on port 3154, and stopped at the end.

No file outside the plan's list was edited, and 27-01's shared lock parts were used as they are.

## For the founder to see

On a phone, View Full Sized says "Shown smaller than actual size — tap Print for the full-sized rail." A FAIR shaper reads that above a padlocked Print. The plan did not ask for other words, so they stand. A different line for a locked Print would be a small change.

## TDD Gate Compliance

The foot's tests were written and seen failing before its code (25 of 61 failed; the rest hold today's behaviour). The brief orders one commit per task, so there is no separate `test(...)` commit before the `feat(...)` one.

## Known Stubs

None.

## Threat Flags

None. The two page-only locks are the ones the plan accepts by name (T-27-14).

## Issues Encountered

Only the machine's load, described under Checks run.

## Not checked here

- Paper from a real printer. The PDFs were looked at on the screen.
- A real sign-in inside the print window: the suite runs on fake sign-in keys. That is for the founder's walk in plan 27-09.
- Android: the plan names desktop and iPhone.

## User Setup Required

None.

## Next Phase Readiness

- Plan 27-08 can list the full-size rail print and the clean order form as page-only locks. Their gates are `useLock("full-size-printing")` in `components/rails/view-full-sized-dialog.tsx` and `useLock("order-form-clean")` in `components/summary/use-order-form-sheet-input.ts`.
- Plan 27-02's names test will find no plan name or price typed in this plan's non-test files.
- SUMMARY's Print Template button opens the template window, which is another plan's; nothing about it changed here.

## Self-Check: PASSED

- Both new files and this summary exist on disk.
- Commits `11336b64`, `04e7e469` and `c94bd699` are in `git log`.
- `git diff --name-only` from the plan's base lists 11 files, all on the plan's `files_modified` list.

---
*Phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page*
*Completed: 2026-12-25*

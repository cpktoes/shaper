---
phase: 28-saved-board-limits-that-never-take-a-board-away
plan: 11
subsystem: testing
tags: [saved-board-limits, source-test, typescript-compiler-api, words-page, walk-list, phase-gate, vitest, playwright]

requires:
  - phase: 28-saved-board-limits-that-never-take-a-board-away
    provides: "28-01 to 28-10: the rule, the guarded writes, the windows, the strip, the heading, the ask-first boxes and Import; 28-12: the word \"plan\" after a plan's name; the review fixes"
provides:
  - "lib/db/board-limits-source.test.ts: every place the boards table is written, and every caller of each writer, on one list that fails on a new one"
  - "A proof by reading the code that nothing reacting to a plan change can write a board (D-12)"
  - "28-WORDS.md: every new or changed word of the phase, held to the code by components/limits/phase28-words.test.ts"
  - "28-WALK.md: the founder's walk list, with the two proofs and their results"
affects: [the phase's verification, 29]

actuals:
  tokens: 26200
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "A source test that reads the syntax tree with the TypeScript compiler (already a dependency), so a comment or a string can't stand in for code, and follows imports to see what a file can reach."

key-files:
  created:
    - lib/db/board-limits-source.test.ts
    - components/limits/phase28-words.test.ts
    - .planning/phases/28-saved-board-limits-that-never-take-a-board-away/28-WORDS.md
    - .planning/phases/28-saved-board-limits-that-never-take-a-board-away/28-WALK.md
  modified:
    - components/limits/limit-copy.ts
    - components/limits/limit-copy.test.ts

key-decisions:
  - "The account webhook is the one plan reactor allowed to reach a file that writes boards (the account-deletion file), pinned to that one file, with a case proving its delete runs only for user.deleted."
  - "Over the private number the Make Private window now says \"To make this one private, get under 5 private boards\": \"make another board public or delete one\" is untrue there."

patterns-established:
  - "A new write of the boards table, or a new caller of a writer, is added to the list in board-limits-source.test.ts with its reason."

requirements-completed: [LIMIT-01, LIMIT-02, LIMIT-03]

coverage:
  - id: D1
    description: "Every write of the boards table is listed with what it may do; nothing that reacts to a plan change can write one; only board-making and going-private actions ask the limit"
    requirement: LIMIT-03
    verification:
      - kind: unit
        ref: "lib/db/board-limits-source.test.ts (22 cases, with detectors tried on made-up offenders)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every new or changed word of the phase is on one page that matches the code"
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "components/limits/phase28-words.test.ts#the page and the code agree, row for row and word for word"
        status: pass
    human_judgment: true
    rationale: "The wording is the founder's to mark up."
  - id: D3
    description: "Over the private number, the private window says what number to get under"
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "components/limits/limit-copy.test.ts#above the number the title says what the plan keeps and how many they have"
        status: pass
    human_judgment: true
    rationale: "A new sentence the founder has not seen."
  - id: D4
    description: "The founder has a walk list covering every limit, at and over the number, Import, the phone and the signed-in cases"
    requirement: LIMIT-01
    verification: []
    human_judgment: true
    rationale: "It is his walk to do."
  - id: D5
    description: "Nothing reaches the live site while the switch is at interim, and the phase's walks and the older specs pass"
    requirement: LIMIT-03
    verification:
      - kind: e2e
        ref: "e2e/interim.spec.ts (unedited, desktop)"
        status: pass
      - kind: unit
        ref: "npx vitest run: 419 files, 20255 passed, 2 skipped"
        status: pass
    human_judgment: false

duration: 100 min
completed: 2026-12-27
status: complete
---

# Phase 28 Plan 11: One List of Every Board Write, the Words, the Walk and the Gate Summary

**One test now holds the phase's promise: every place a saved board is written is on a list, a plan change writes none, and only a new board or a new private board asks the limit. The founder has every new word on one page and a walk list, and the gate is green. One first-draft sentence was untrue over the private number and is reworded.**

## Performance

- **Duration:** about 100 min, most of it the gate on a busy machine
- **Started:** 2026-12-28T04:25:45Z (2026-12-27 local time)
- **Completed:** 2026-12-28T06:06Z
- **Tasks:** 3 of 3
- **Files:** 6 changed before this summary (4 created, 2 modified)

## Task Commits

1. **Task 1: the list of every board write** - `f8fb86be` (test)
2. **Task 2: every new word on one page, and the private window's sentence** - `995f26b1` (docs)
3. **Task 3: the walk list** - `9f61382b` (docs)

## Nothing reaches the live site

While the switch is at `interim`, no shaper can meet a limit, a strip, a new window or a new word. The gate showed it:

- `e2e/interim.spec.ts` passed unedited on desktop.
- The interim cases in the phase's own walks passed (the heading, the ask-first presses, the strip, Import).
- The unit suite holds that `limitsInForce` answers null with the switch off or at interim, and that the actions then run today's statements.
- No change since before plan 28-01 to `package.json`, `package-lock.json`, `lib/geometry`, either Playwright config, `e2e/interim.spec.ts`, `drizzle` or `lib/db/schema.ts`. No file under a `-snapshots` or `__fixtures__` folder changed. There is no migration.

The review's IN-06 still stands: at interim two small things differ from before (the import preview reads the plan record once, and the rack cards' numbers are worked out on the server). Neither is a count, a word or a refusal.

## The gate, line by line

| Check | Result |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0; 0 errors, 3 warnings on older lines |
| `npx vitest run --maxWorkers=2` | 419 files, 20,255 passed, 2 skipped (both older) |
| Phase walks (7 specs) on desktop, iphone, android | 299 passed, 48 skipped by their own rules, 1 failed (see below) |
| `board-limits-heading` again, iphone, twice over | 59 passed, 1 failed (see below) |
| The two cases that had failed, iphone, four times each | 8 of 8 passed |
| 11 older specs, desktop | 111 passed, 13 skipped |
| `board-rack-phone` and `phone-chrome`, iphone | 29 passed, 50 skipped |

No baseline picture differed and none was updated. Port 3261 is free.

**The two failures were load.** `blp1` failed once in the long run and `bla6` failed once in the repeat, each on the iPhone profile after confirming an ask-first box, with the machine's load average between 9 and 20 (another run was going beside this one). Each passed on the same code before or after, and 8 of 8 together once the load eased. The one snapshot read showed the box saying "Couldn't duplicate", so the request to the test server came back as a failure. If either shows up again on a quiet machine, look there first.

**Older specs that an earlier plan of this phase had edited:**

- `e2e/save-box-lines.spec.ts`, by 28-08: the name box's new "This will be board N of M" line and the count it asks for (cases sb1, sb5, sb6).
- `e2e/tier-picker.spec.ts`, by 28-02: the picker's seventh button, "When my plan can't be read".

The rest of the regression list ran unedited.

## What the orchestrator still has to run

- `npm run test:e2e:prod`, which includes the phase's production cases (written and listed, never run).
- The whole browser suite, once, before the push.

This plan ran neither proof, nor the production-build suite, nor the whole browser suite. The two proofs were already run by the orchestrator on 2026-12-27 and passed; their results are on 28-WALK.md.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The private window gave advice that would not work over the number**
- **Found during:** Task 2, reading the finished page
- **Issue:** With 20 private boards on a plan that keeps 5, the window said "Make another board public or delete one". One is not enough.
- **Fix:** Over the number it now reads "To make this one private, get under 5 private boards, or the EPIC plan keeps every board private." At the number it is unchanged. The unit case was changed first and seen to fail.
- **Files modified:** `components/limits/limit-copy.ts`, `components/limits/limit-copy.test.ts`
- **Commit:** `995f26b1`

### Where the plan's wording and what was built differ

**2. The account webhook does reach a file that writes boards.** The plan says no plan reactor imports any file on the list. `app/api/webhooks/clerk/route.ts` imports the account-deletion file, so that Clerk's "user deleted" message removes the account's boards. That is an account being deleted, not a plan changing. The test allows that one file for that one route and proves `user.updated` and the subscription messages delete nothing.

**3. The scan is wider than asked.** It reads `components/`, `scripts/` and the root files as well as `app/` and `lib/`, so the race script's own test rows are on the list too. It also lists who calls each function that writes a board, which is what catches a new caller.

**4. Task 1 had no failing run first.** It is a test of code already written, so it could not fail for a missing feature. Its self-test cases run the detectors on made-up offenders and a clean file. One commit per task, as the brief asks.

**5. `components/account/your-data-copy.ts` was on the plan's list and was not edited.** No word in it needed settling.

**6. The words page has a few more rows than the plan listed:** the private window a shaper would meet if their plan ended with the page open, the "couldn't" line inside each ask-first box, and Phase 27's sentences that now say "plan".

**Total:** 1 auto-fixed wording fault, 5 differences. No file outside the plan's list was touched.

## Words to settle, and things found, still open

For the founder (all on 28-WORDS.md or 28-WALK.md):

- Every row of 28-WORDS.md not marked as his own words or ruling, including the new private-window sentence and the copy box's title.
- Signed out with "When my plan can't be read" picked, the app shows a visitor after charging starts, not today's site (28-02).
- Save on a rack that looks full can sit idle for up to five seconds with nothing to show for it (review IN-03).

Not fixed, for the orchestrator:

- A board not saved yet, with a bottom cut, probably shows flat litres on the rack (28-06; older than this phase; worth a quick task).
- A 500-board file takes 24 to 30 seconds to read on the test server's iPhone engine, in code older than this phase (28-09). A name over 200 characters is judged by its first 200.
- A late Rename from the rack uses the lock read at the press (28-10). The other gap 28-10 reported, the late Rename from the tab band, is closed (`4675b3b6`).
- With a limit in force, a count that can't be read fails the whole import call; nothing is written first (28-05). The opening comment of `lib/rack-stand-in-server.ts` does not name Import my designs (28-05).
- Review notes IN-02, IN-04, IN-05 and IN-06 are as the review left them.
- Not proven in any browser, and on the walk: a copy that succeeds from the box, See Plans closing the account window, and a late Delete or Rename.

This plan wrote nothing to `.planning/WINDOWS.md`, STATE.md, ROADMAP.md or REQUIREMENTS.md.

## Known Stubs

None.

## Threat Flags

None. Two tests, two planning pages and one sentence. No package, route, action or schema changed. T-28-46 and T-28-48 are held by the source test, T-28-49 by the words test.

## For the founder's look

- `.planning/phases/28-saved-board-limits-that-never-take-a-board-away/28-WALK.md`
- `.planning/phases/28-saved-board-limits-that-never-take-a-board-away/28-WORDS.md`

## Self-Check: PASSED

The four new files exist; commits `f8fb86be`, `995f26b1` and `9f61382b` are on `worktree-agent-a587ebba53ec22e9d`; six files differ from the base commit `426cfcb6` before this summary; port 3261 is free.

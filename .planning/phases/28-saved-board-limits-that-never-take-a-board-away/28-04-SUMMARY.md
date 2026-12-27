---
phase: 28-saved-board-limits-that-never-take-a-board-away
plan: 04
subsystem: database
tags: [saved-board-limits, advisory-lock, neon, drizzle, race-proof, script, vitest]

requires:
  - phase: 28-01
    provides: lib/db/board-writes.ts (ownerLock, boardCounts, guardedBoardInsert, guardedCopyBump, guardedGoPrivate)
  - phase: 26-pro-files-built-on-the-server
    provides: the guard (lib/pro-files/cap-check-guard.ts) and the script pattern (scripts/check-pro-file-cap.ts)
provides:
  - scripts/check-board-limits.ts, the race proof for the orchestrator to run on the development database
  - lib/db/board-limit-check.ts, the script's pure parts
affects: [28-05, 28-07, 28-09, 28-11]

actuals:
  tokens: 7600
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "A script no unit test can run is held by a source test: guard before the client loads, the app's own statements, every delete naming the invented owner, clean-up in a finally, no driver message printed."
    - "Requests sent together are awaited with allSettled, so none is still on its way when the clean-up runs."

key-files:
  created:
    - scripts/check-board-limits.ts
    - lib/db/board-limit-check.ts
    - lib/db/board-limit-check.test.ts
    - lib/db/board-limit-check-source.test.ts
  modified: []

key-decisions:
  - "The save rounds write private boards, with a private cap far out of reach, so only the saved limit decides and no test board is ever listed in the development Shop."
  - "The script also sends the same inserts with no lock and prints a note, never a failure, saying whether they overlapped. A pass means little if the requests never met."
  - "The Make Private race is run five rounds too, not once."

patterns-established:
  - "describeCheckFailure: an error's kind and code, with the driver's from inside Drizzle's wrapper, whose own message quotes the statement and its parameters."

requirements-completed: [LIMIT-01]

coverage:
  - id: D1
    description: "The script refuses to run without the Development settings, before anything connects, and is held to its guard, its statements and its clean-up"
    requirement: LIMIT-01
    verification:
      - kind: unit
        ref: "lib/db/board-limit-check-source.test.ts"
        status: pass
      - kind: other
        ref: "npx --no-install tsx scripts/check-board-limits.ts with no settings: exit 1, the guard's refusal"
        status: pass
    human_judgment: false
  - id: D2
    description: "The script's pure parts: an invented owner no real id can look like, the verdict on a race, failure words that never quote the database"
    requirement: LIMIT-01
    verification:
      - kind: unit
        ref: "lib/db/board-limit-check.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Two saves, or two Make Private changes, at once can never pass the limit, proven on the development database (D-18)"
    requirement: LIMIT-01
    verification:
      - kind: integration
        ref: "npx --no-install vercel env run -- npx --no-install tsx scripts/check-board-limits.ts (the orchestrator's, after the merge)"
        status: unknown
    human_judgment: false

duration: 9min
completed: 2026-12-27
status: complete
---

# Phase 28 Plan 04: The script that proves two saves at once can't pass the limit Summary

**The proof is written and refuses to run without the Development settings, but it has not been run against a database: whether the lock really holds two saves at once to the limit is still unproven until the orchestrator runs it.**

## Performance

- **Duration:** about 9 min
- **Completed:** 2026-12-27T23:28Z
- **Tasks:** 2 of 2
- **Files:** 4 new, none changed

## What this means for a shaper

Nothing on any screen changes. This is the check behind the promise that two phones or two tabs saving at the same moment cannot put more boards in a rack than the plan saves.

## Task Commits

1. **Task 1: the pure parts** - `0f921fb6` feat(28-04): the pure parts of the two-saves-at-once proof
2. **Task 2: the script and its source test** - `23a51fc6` feat(28-04): a script that asks the database whether two saves at once can pass the limit

## For the orchestrator

From the repository root of the checkout that holds the merged code:

```
npx --no-install vercel env run -- npx --no-install tsx scripts/check-board-limits.ts
```

**Pass:** exit 0, the lines below all `ok:`, and the last line `ok: every board-limit check passed`.

| Step | What it prints |
|------|----------------|
| 1 | `a batch runs at isolation level read committed` (A1) |
| 2 | `the lock's hash function, hashtextextended, exists and the lock is taken` (A3) |
| 3 | one at a time, limit 3: `saved, saved, saved, refused`, count 3 |
| 4 | five lines: 8 saves together, 3 landed |
| 5 | a `note:` line (not judged): the same inserts with no lock |
| 6 | five lines: 8 Make Private changes together, 5 landed |
| 7 | two lines: a refused copy leaves the original's copy count, a landed one adds one |
| end | `every row this check wrote was removed (0 left)`, then `every board-limit check passed` |

- **Read step 5's note.** If it says the unlocked inserts let more than 3 in, the rounds in step 4 met a real race and their pass is meaningful. If it says they never passed 3, the requests may simply not have overlapped, and step 4's pass says less.
- **A surprise at step 2** naming `hashtextextended` means plan 28-01's lock needs its fallback before any later plan relies on it. Research A3 names it: `hashtext` in place of `hashtextextended`, in `ownerLock` in `lib/db/board-writes.ts` and its pinned test.
- **One row is listed for a moment:** step 7's original has to be public and not hidden, so it stands in the development Shop while that step runs. Every other row is private, or public and hidden.
- **Speed:** about 70 short requests, so well under a minute is expected. That is an estimate, not a measurement.

## Checks run

| Check | Result |
|-------|--------|
| Task 1's test before the code | failed (the module did not exist) |
| `npx vitest run lib/db/board-limit-check.test.ts lib/db/board-limit-check-source.test.ts lib/pro-files/cap-check-guard.test.ts --maxWorkers=2` | 3 files, 33 tests passed |
| `lib/db`, `lib/entitlements`, `lib/pro-files` and the folder-scanning tests under `lib/` | 52 files, 1,970 tests passed |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0; 3 warnings, all in files this plan did not touch |
| The script with no settings | exit 1: `Stopped: no database address in this process. Nothing was read or changed. Run it as: ...` |
| `grep -c 'from "@/lib/db/board-writes"' scripts/check-board-limits.ts` | 1 |
| `grep -c "^import" lib/db/board-limit-check.ts` | 0 |
| The test board's snapshot, built in a scratch file the way the script builds it | builds and reads back (no database) |

**Not run:** the script against any database (the orchestrator's), the whole unit suite, and any browser test (the plan has none).

## Deviations from Plan

**1. [Rule 2 - what the proof needs to mean something] A control with no lock (step 5)**
- **Why:** research finding B and the pattern map both ask for one; the plan's order of work does not list it. Without it, "3 of 8 landed" reads the same whether the lock worked or the requests arrived one at a time.
- **What:** a `note:` line that never fails the run. It writes only under the invented owner, and the clean-up covers it.
- **Commit:** 23a51fc6

**2. Smaller differences**
- One extra export beyond the plan's list, `CheckSurprise`, so the script never reads any error's `.message` and the source test can hold that simply.
- `describeCheckFailure` also gives the kind and code of the error inside Drizzle's wrapper. A single statement's failure is wrapped, so without this step 2 would print no database code.
- A code or name that is not a plain short word is left out.
- The isolation level is read inside a batch, as the app's writes run.
- Task 1 is one `feat` commit, though marked test-first: the test was written and seen to fail first.
- The "not yet run" item was not added to `.planning/WINDOWS.md`, which is shared with the plan running beside this one. It is D3 above.

`lib/db/board-writes.ts` was not edited; the script needed nothing it lacks.

## Known Stubs

None.

## Threat Flags

None - no new attack surface beyond the plan's threat model. The script is the surface named in T-28-17 to T-28-20. No package was added or changed.

## Self-Check: PASSED

The four files exist, commits `0f921fb6` and `23a51fc6` are on the branch, and only those four files differ from the base commit before this summary.

## The orchestrator's run on the development database (2026-12-27, after the merge)

Exit 0, every step `ok:`, 14.5 seconds. Isolation level read committed; `hashtextextended` exists, so the fallback is not needed. Five rounds of eight saves sent together: exactly 3 landed each time against a limit of 3. Five rounds of eight Make Private changes: exactly 5 each time against a limit of 5. The control with no lock let 5 in past a limit of 3, so the rounds met a real race and the lock is what holds. A refused copy left the original's count alone; a landed copy raised it by one. Every row it wrote was removed (0 left).

---
phase: 28-saved-board-limits-that-never-take-a-board-away
plan: 01
subsystem: entitlements
tags: [saved-board-limits, server-actions, drizzle, advisory-lock, base-ui-dialog, playwright, vitest]

requires:
  - phase: 25-one-tier-table-behind-every-check
    provides: the tier table (LIMITS, TIER_NAMES, TIER_IDS) and the one reader (requireEntitlements, resolveEntitlements)
  - phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
    provides: the lock window's pattern (LOCK_EDGE, focus on Not Now), the pricing route, the practice rack and the tier picker stand-ins
provides:
  - lib/entitlements/board-limits.ts, the one pure rule (limitsInForce, newBoardRefusal, goingPrivateRefusal, asksBeforePublic, headingCount, nextTierOf, roomOf)
  - lib/db/board-writes.ts, the counting rule and the guarded statements (ownerLock, boardCounts, guardedBoardInsert, guardedCopyBump, guardedGoPrivate)
  - saveModel refuses a new board at a full rack inside the write, and answers the server's own numbers
  - components/limits/, the provider (showLimit), the one window (kinds save, copy, private) and every limit word in limit-copy.ts
  - the practice counts cookie and its server helpers, for the browser suite only (standInBoardCountsForRequest, standInLimitsForRequest, standInNewBoardRefusal)
  - e2e/helpers/limits.ts (practiceCounts, clearPracticeCounts) and the openSaveWindow helper in e2e/board-limits.spec.ts
affects: [28-02, 28-03, 28-04, 28-05, 28-07, 28-08, 28-09, 28-11]

actuals:
  tokens: 46292
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "A capped write is one db.batch: a transaction-long advisory lock on the owner, then an insert-select that writes only while the owner's count is under the cap. No row back is the refusal."
    - "The limit's rule is one pure file that imports the tier table alone; the server and the page both ask it, and null means no limit is in force and today's code runs untouched."
    - "A window that must never change a board is held by a source test: nothing under components/limits/ may import the design's state or a Server Action."
    - "Every word function is swept for every count from 0 to 120: no sentence may put a count in front of a smaller number."

key-files:
  created:
    - lib/entitlements/board-limits.ts
    - lib/db/board-writes.ts
    - components/limits/board-limit-provider.tsx
    - components/limits/board-limit-window.tsx
    - components/limits/limit-copy.ts
    - e2e/helpers/limits.ts
    - e2e/board-limits.spec.ts
    - e2e/prod/board-limits.spec.ts
  modified:
    - app/design/actions.ts
    - components/design/design-store.tsx
    - components/design/save-button.tsx
    - components/setup/board-name-prompt.tsx
    - app/layout.tsx
    - lib/rack-stand-in-server.ts
    - lib/models/rack-stand-in.ts
    - lib/shop/shop-refusal.ts

key-decisions:
  - "A full rack is said before any name is judged, so a shaper is never asked for a name and then told there is no room. The early count only saves a step; the guarded write is what decides."
  - "With no limit in force (switch off, interim, record unreadable) the save sends exactly the statements it always has: the limited path is a separate block that returns early, and today's lines are not reworded."
  - "A save refused for the private boards reads as the private window whatever was asked for, so a window never says the rack is full when it is the private boards that are used."
  - "The practice counts cookie can only refuse a save, never allow one, and each server helper opens with the literal production guard."
  - "The limit window passes no ground of its own (no overlay prop), because an existing test lists the only three windows allowed to. See Deviations."

patterns-established:
  - "showLimit({ kind, reason, room, name, fields }) from any refused press; the one window is mounted once in the root layout."
  - "Words for a plan's numbers are built from TIER_NAMES and the room the server answered, never typed."

requirements-completed: [LIMIT-01, LIMIT-02, LIMIT-03]

coverage:
  - id: D1
    description: "A shaper whose plan has no room presses Save on a new board: the server refuses it, a window says what the plan saves and how many they have, and the board on screen is exactly as it was"
    requirement: LIMIT-01
    verification:
      - kind: e2e
        ref: "e2e/board-limits.spec.ts#bl1 (desktop, iphone, android)"
        status: pass
      - kind: unit
        ref: "lib/db/board-limit-actions.test.ts"
        status: pass
    human_judgment: true
    rationale: "The window's words and look are the founder's to read on 28-WORDS.md and walk on his phone at the end of the phase (28-WALK.md, plan 28-11)."
  - id: D2
    description: "The rule answers one under, at and one over each plan's saved number and private number, as research finding C's table says"
    requirement: LIMIT-01
    verification:
      - kind: unit
        ref: "lib/entitlements/board-limits.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Two saves at once can never both pass: a new board is written by one batch that locks the owner and inserts only while their count is under the cap"
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "lib/db/board-writes.test.ts (exact SQL pinned)"
        status: pass
      - kind: integration
        ref: "plan 28-04's script against a real database, run by the orchestrator"
        status: unknown
    human_judgment: false
  - id: D4
    description: "Switch off, interim and an unreadable record: no count is read, no window opens, the save runs today's statements"
    requirement: LIMIT-03
    verification:
      - kind: unit
        ref: "lib/db/board-limit-actions.test.ts#off and interim cases, unreadable case"
        status: pass
      - kind: e2e
        ref: "e2e/board-limits.spec.ts#bl3 live-interim, bl3 live-today, bl4, bl5"
        status: pass
    human_judgment: false
  - id: D5
    description: "Save as a File in the window keeps the never-saved board as the app's own board file under the typed name"
    requirement: LIMIT-01
    verification:
      - kind: e2e
        ref: "e2e/board-limits.spec.ts#bl2 (desktop, iphone, android)"
        status: pass
      - kind: unit
        ref: "components/limits/limit-copy.test.ts#saveFileName"
        status: pass
    human_judgment: false
  - id: D6
    description: "Every limit word in one file, and no sentence ever writes a count above its limit as N of M"
    requirement: LIMIT-01
    verification:
      - kind: unit
        ref: "components/limits/limit-copy.test.ts#the 0 to 120 sweep"
        status: pass
    human_judgment: true
    rationale: "The wording itself is the founder's to settle; see Words to settle."
  - id: D7
    description: "The window fits a small phone upright, a phone upright and a phone on its side, with every control at least 44 dots tall"
    verification:
      - kind: e2e
        ref: "e2e/board-limits.spec.ts#bl7 (iphone, android; 360x740, 390x844, 844x390)"
        status: pass
    human_judgment: false
  - id: D8
    description: "Save over a saved board, Rename, Lock and Delete never read a count or take a lock; the window's files can't reach the board or a Server Action"
    requirement: LIMIT-03
    verification:
      - kind: unit
        ref: "lib/db/board-limit-actions.test.ts#D-04 source cases; components/limits/limits-source.test.ts"
        status: pass
    human_judgment: false
  - id: D9
    description: "A production build ignores the practice cookies: no limit window and no count for a signed-out caller"
    verification:
      - kind: e2e
        ref: "e2e/prod/board-limits.spec.ts (written and listed, not run: the orchestrator's)"
        status: unknown
    human_judgment: false

duration: 81min
completed: 2026-12-27
status: complete
---

# Phase 28 Plan 01: A Full Rack Refuses a New Board, and a Window Keeps the Work Summary

**With the new plans switched on, the server now counts a shaper's saved boards inside the same locked step that writes a new one, refuses the board when the plan has no room, and opens a small window that says why and lets the shaper keep the work as a file; with the plans off or at interim nothing changes.**

## Performance

- **Duration:** 81 min
- **Started:** 2026-12-27T21:47:49Z
- **Completed:** 2026-12-27T23:08:00Z
- **Tasks:** 3 of 3
- **Files:** 26 changed (13 created, 13 modified), 3,150 lines added, 15 removed

## What a shaper sees

- On a plan with no room left, pressing Save on a new board and typing a name opens a window titled "Your rack is full". It says what the plan saves, how many boards they have, the two ways to make room (delete a board, or the next plan up and its number) and that the board on screen stays open.
- The window's buttons are Not Now, Save as a File, Go to My Boards and See Plans. Focus starts on Not Now, so Enter on a window nobody asked for just closes it. The top plan's window has no See Plans, because there is no plan above it.
- Save as a File makes one board file named for the name that was typed. It is the same file Open a board file already reads. The window stays open and says the file's name.
- The board on screen is not touched: it is still the never-saved board it was, with every value and every drawn line the same.
- Saving over a board that is already saved, renaming, locking and deleting are never counted, at any count.
- With the new plans off, or in the time before charging starts, nothing is counted, no window opens and no new word appears.

## What was built

- **The rule** (`lib/entitlements/board-limits.ts`): one pure file that imports the tier table alone. It answers whether a limit is in force, whether a new board fits, whether a saved board may go private, whether Make Public should ask first, and how the rack's heading counts.
- **The statements** (`lib/db/board-writes.ts`): the counting rule in one place, the lock on the owner, the guarded insert, the guarded copy count and the guarded going-private update. Every statement's exact SQL is pinned by a test.
- **The save action** (`app/design/actions.ts`): a first save with a limit in force counts first, refuses a full rack before any name is judged, then writes through one batch (lock, guarded insert, guarded copy count). A lost race writes nothing and answers the refusal with freshly read numbers.
- **The window and its words** (`components/limits/`): a provider mounted above the design's own, one window in the root layout, and every word in `limit-copy.ts`: the three windows, the strip, the heading count, the over line, the name-box line and the two ask-first boxes.
- **For the browser suite**: a practice counts cookie that a test server reads in place of a database count. It is dead in a production build and can only refuse a save.

## Task Commits

1. **Task 1: the tracer** - `34993eca` feat(28-01): a full rack stops a new board from being saved, and a window says why
2. **Task 2: the rule's remainder and every word** - `2b66dd7f` feat(28-01): the words for every saved-board limit, and the rule for a board going private
3. **Task 3: the file, the no-limit views and the phone** - `6382af29` test(28-01): the full-rack window keeps the work as a file, fits a phone, and never appears where no limit applies

## Checks run

| Check | Result |
| --- | --- |
| `npx vitest run lib/entitlements lib/db components/limits components/design lib/models/rack-stand-in.test.ts --maxWorkers=2` (the plan's own set) | 41 files, 1,495 tests passed |
| Task 3's unit list (limits, action cases, enforcement, wiring tests) | 10 files, 263 tests passed |
| Every unit test once on the finished code (`npx vitest run --maxWorkers=2`) | 410 files passed, 19,890 tests passed, 2 skipped (both older than this plan) |
| `npx tsc --noEmit` | clean |
| `npm run lint` | 0 errors, 3 warnings, all on lines older than this plan |
| `IS_WEBPACK_TEST=1 PW_PORT=3251 npx playwright test e2e/board-limits.spec.ts --project=desktop --project=iphone --project=android --workers=1` | 27 passed, 3 skipped (the three phone sizes are skipped on the desktop project by design) |
| `npx playwright test -c playwright.prod.config.ts --list` | names `e2e/prod/board-limits.spec.ts` (9 entries across three projects) |
| `git diff --quiet HEAD~3 -- e2e/interim.spec.ts` | unchanged |
| Diff touches `lib/geometry/`, a migration, `package.json` or the lock file | none |

**Not run, and the orchestrator's:** the production build's browser tests (`vercel env run -- npm run test:e2e:prod`), which include the new `e2e/prod/board-limits.spec.ts`. It needs keys, so it was left as the brief says.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Two Shop test files could no longer load**
- **Found during:** Task 1, by running every unit test once
- **Issue:** `lib/rack-stand-in-server.ts` imported the plan reader at the top of the file. The reader brings the database client with it, and the Shop's actions import this file, so `lib/shop/remove-rating.test.ts` and `lib/shop/report-model.test.ts` failed to load with no database.
- **Fix:** the reader is loaded only inside `standInLimitsForRequest`, once a practice count is in play.
- **Files modified:** lib/rack-stand-in-server.ts
- **Commit:** 34993eca

**2. [Rule 1 - Bug] Go to My Boards drew no edge**
- **Found during:** Task 3, looking at the window's picture
- **Issue:** the link's style was not passed through `cn`, so the base style's see-through edge won over the outline's. The two buttons beside it had an edge and the link had none.
- **Fix:** the link's classes go through `cn`, as the Button itself does. The walk now checks all three draw the same visible edge.
- **Files modified:** components/limits/board-limit-window.tsx, e2e/board-limits.spec.ts
- **Commit:** 6382af29

### Changes to existing tests

**3. A pin in `components/design/design-store.test.ts` was changed from 1 to 2.** The test counted how many times `saveModel` answers `isPublic };` and expected one. The guarded write is a second first-save answer, and no arrangement kept one answer without rewording today's pinned lines. The pin now expects two and adds a position check: both answers sit in the first-save branch, before the save-over update. It is tightened, not loosened. The file is in the plan's list.

**4. `lib/shop/public-board-needs-name.test.ts`: the fake database and one case, as the plan directs.** The fake gained `execute` and `batch`, and the one tier-on case reads the guarded insert. Nothing else in the file changed.

**5. `lib/db/board-writes.test.ts` "exactly one update" became two.** `guardedGoPrivate` is built with the query builder, so the file now holds two updates. The check also pins what each one sets (a copy's count, and a board's visibility to private only) and that nothing in the file ever makes a board public or hides one.

### Findings, not fixed

**6. The window has no dimmed ground of its own.** The plan and the patterns file say to pass `overlay={LOCK_OVERLAY}`. `components/locks/locks-source.test.ts` lists the only three windows allowed an `overlay` prop, and that test is not mine to edit. The window therefore uses the shared lighter ground and keeps the lock window's edge. To match the lock window exactly, add `components/limits/board-limit-window.tsx` to that test's list and pass `overlay={LOCK_OVERLAY}`: a two-line change for the orchestrator or a later plan.

**7. Three lint warnings remain**, all on lines older than this plan (`lib/db/import-designs-action.test.ts`, and two in `lib/shop/public-board-needs-name.test.ts` on lines not written here).

### Smaller differences

- **Raw statements are pinned through `getQuery()`**, not `.toSQL()`: Drizzle's `database.execute` answers an object that has the first and not the second.
- **Extra exports beyond the plan's names:** `boardCountsQuery`, `wroteARow`, `NewBoard` (board-writes); `roomOf`, `HeadingCount`, `HEADING_NEAR_LIMIT`, `LimitsAnswer`, `BoardRoom` (board-limits); `limitWindowWords`, `LimitWindowAsk`, `StripWords`, `OverLineWords`, `AskWords` (limit-copy); `RACK_STAND_IN_COUNTS_MAX`, `StandInCounts`, `StandInLimits` (stand-in). `startsPublic` and `placeNewBoardFirst` are private to the action file.
- **The window's choice of words lives in the words file** (`limitWindowWords`), so it is tested without a browser.
- **A lost race answers `newBoardRefusal(...) ?? "board-limit"`** with freshly read counts. If the rack had room again by then, the window says "your rack was full a moment ago" and asks the shaper to press Save again.
- **The practice cookie is refused** when it says more private boards than saved ones, or more than 200 of either.
- **`components/design/board-name-tab.tsx` is a comment only**: the name tab already saves through the store's first-save path.
- **The stand-in's server helpers are tested inside `lib/models/rack-stand-in.test.ts`** through a dynamic import, so the existing boundary test's list of importers is unchanged.
- **The never-counted source cases check eight limit names**, not only the three the plan names. All eight are true of the same four pieces of code.
- **The no-limit, top-plan and phone walks open `/design/outline` directly** (the stock board) instead of a preset, to keep them short. The tracer and the file walk open a preset.
- **Requests to the count route are counted with `page.on("request")`**, the idiom `e2e/save-box-lines.spec.ts` already uses.
- **Task 3's commit is typed `test`** though it carries the one-line edge fix above.
- **Test order:** for the rule file in Task 1 the code was written just before its test. Elsewhere tests were written first but not always run red on their own before the code. Each task is one commit either way.
- **The defect ledger (`.planning/WINDOWS.md`) was not written to.** It is not in this plan's file list and a parallel worktree appending to it risks a merge conflict. The one entry it would hold is the production spec that was written and not run, named above.

## For the orchestrator: the production spec

`e2e/prod/board-limits.spec.ts` was written and listed, never run. Two things to know when it runs:

- **blp1** tells the browser a shaper is signed in with the same Clerk stand-in the dev suite uses, so Save should go on to its name box and ask the server, which answers as it always has ("Couldn't save"). If the real sign-in script takes over in a production build instead, Save asks for a sign-in. Both end with no limit window, and the test notes which path it took. If it took the sign-in path, the server was not asked for the save, and **blp2** is then the server-side proof.
- **blp2** asks `/api/private-boards` with every practice cookie set and expects no number in any field. It does not pin the whole answer, so plan 28-03's second field will not break it.

## Built here, used by later plans

Nothing below is a stub: each is finished and tested, and no screen calls it yet because a later plan owns the screen.

| Piece | Used by |
| --- | --- |
| `guardedGoPrivate`, `goingPrivateRefusal`, the window's `copy` and `private` kinds | 28-03 |
| `standInLimitsForRequest`, `standInBoardCountsForRequest` | 28-03, 28-05, 28-07 |
| `headingCount`, `headingCountWords`, `overLineWords`, `asksBeforePublic`, `publicAskWords`, `copyAskWords` | 28-07 |
| `stripWords`, `nameBoxLineWords`, the `openSaveWindow` helper | 28-08 |
| `practiceCounts` with `named: false` | 28-09 |

## Known Stubs

None. The only match in the stub scan is the name box's own input hint (`placeholder="e.g. 6'2 Fish"`), which is older than this plan.

## Threat Flags

None beyond the plan's threat model. The one new surface is the practice counts cookie (T-28-04): it is read only behind the literal production guard and the practice flag, and it can only refuse a save.

## Words to settle

Every sentence below was worded here, not given by a ruling. Each is in `components/limits/limit-copy.ts`.

- **Save window, over the number:** "FAIR saves 3 boards and you have 12. To save a new one, get under 3, or GOOD saves 25. This board stays open here."
- **Top plan's windows:** the same sentences with no next-plan clause, for example "... To save this one, delete a board. This board stays open here."
- **A lost race, three forms:** "... and your rack was full a moment ago. Press Save to try again. This board stays open here."; "... Press Duplicate to try again."; "Your private boards were all used a moment ago. Try again. Nothing changes on this board."
- **Copy window, over the number:** "FAIR saves 3 boards and you have 12. To copy Fish, get under 3, or GOOD saves 25." A board with no name is "this board".
- **Private window, above the number (title):** "GOOD keeps 5 boards private and you have 20".
- **Private window on a plan with none:** title "FAIR keeps no boards private", body "GOOD keeps 5 boards private. Nothing changes on this board." The plan's own lock answers first on the page, so this may never be seen.
- **A plan with one private board:** "Your 1 private board is used". No plan has one today.
- **The strip under the number:** "2 of 3 boards saved." The planned strip never shows then.
- **The over line at or under the number:** "FAIR saves 3 boards. You keep all 2, and they open, edit and save as before." The planned heading never shows it then.
- **Make Public ask box, title:** `Make "Salt Fish" public?`, the Shop's existing title, and "Make this board public?" for a board with no name. One private board reads "1 private board".
- **Duplicate ask box, title:** "Duplicate this board?"
- **After Save as a File:** "Saved as Salt Fish.shaper-board.json." and, if the browser refuses, "Couldn't save this board as a file. Try again."
- **The strip's close button, spoken:** "Dismiss", the sign-in strip's own word.
- **The heading's count at one:** "1 of 1 board"; at none, "0 of 3 boards".

## For plan 28-04

`hashtextextended` was kept as research wrote it: `select pg_advisory_xact_lock(hashtextextended($1, 0))`, keyed on the owner alone. Nothing here raised a doubt about it, and nothing here could have: the statement is held as text only and was never sent to a database. Whether Neon accepts it, whether the lock really lasts the batch, and whether two saves at once are really held to the cap are all for 28-04's script to prove. The same is true of the guarded insert's casts (`::uuid`, `::text`, `::jsonb`, `::boolean`) and of `on conflict ("id") do nothing` after an insert-select.

## Next Phase Readiness

- The rule, the statements, the words, the window and the practice count are all in place for 28-02 onward.
- Open for the orchestrator: the production browser run, the ground-of-its-own finding (Deviation 6), and the founder's read of the words.

## Self-Check: PASSED

- All 13 created files exist on disk.
- Commits 34993eca, 2b66dd7f and 6382af29 are on `worktree-agent-ade5447b0d57fc356`.
- The working tree was clean before this file was written, and nothing listens on port 3251.

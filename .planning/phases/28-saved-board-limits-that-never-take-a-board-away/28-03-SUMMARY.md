---
phase: 28-saved-board-limits-that-never-take-a-board-away
plan: 03
subsystem: entitlements
tags: [entitlements, board-limits, server-actions, board-rack, shop, drizzle, playwright]

# Dependency graph
requires:
  - phase: 28-saved-board-limits-that-never-take-a-board-away (plan 01)
    provides: the limit window and its words, `limitsInForce`, `boardCounts`, the guarded statements (`ownerLock`, `guardedBoardInsert`, `guardedGoPrivate`), the practice counts and the limited Save
  - phase: 28-saved-board-limits-that-never-take-a-board-away (plan 02)
    provides: `asUnreadable(page)`, the helper that plays a shaper whose plan can't be read
  - phase: 27-locks-and-the-charging-switch
    provides: the rack's private-boards line, the padlocked Make Private row and the rule for an unreadable plan
provides:
  - Duplicate refused by the server at a full rack, and Make Private refused when every private board the plan keeps is used, each inside the write that holds the owner's lock
  - both refusals carrying the server's own numbers (`room`) to the page
  - the Board Rack opening the limit window for either refusal
  - `/api/private-boards` answering `{ used, saved }` from the one counting rule
  - `RackModel.countsPrivate` and `rackPrivateFigure`, so the rack counts a private board the founder hid
  - `standInGoingPrivateRefusal`, the practice rack's stand-in for the Make Private limit
  - `e2e/board-limits-rack.spec.ts`, the walk of both windows on the practice rack
affects: [28-04, 28-05, 28-06, 28-07, 28-08, 28-09, 28-10, 28-11, the count line, the over line, the plan window]

# Actuals: chars/4 over the realized diff (119,541 characters across 16 files, before this SUMMARY).
actuals:
  tokens: 29900
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A limited write is one batch: the owner's lock, then a statement that writes only while the owner's own count is under the plan's number. No row back means refused; the server then re-counts and answers the numbers."
    - "With no limit in force (plans off, interim, plan unreadable) the limited branch is never entered and today's statements run untouched."
    - "A refusal's reason is handled by an exhaustive switch on the page, so a new reason from the server stops the build until the page handles it."
    - "The practice rack's stand-ins can only refuse; each opens with the literal build-and-flag guard, so a production build drops them."

key-files:
  created:
    - lib/db/board-limit-copy-private.test.ts
    - e2e/board-limits-rack.spec.ts
  modified:
    - app/design/actions.ts
    - app/api/private-boards/route.ts
    - lib/db/queries.ts
    - lib/shop/shop-refusal.ts
    - lib/models/rack-models.ts
    - lib/rack-stand-in-server.ts
    - components/setup/rack-config.ts
    - components/setup/board-rack.tsx
    - lib/private-boards-route.test.ts
    - lib/models/rack-models.test.ts
    - components/setup/rack-config.test.ts
    - lib/shop/public-board-needs-name.test.ts
    - e2e/prod/test-rack.spec.ts
    - lib/models/rack-stand-in.test.ts

key-decisions:
  - "Private means not public, hidden or not: the server, the count route and the rack's own figure all count a private board the founder hid, so the three always agree."
  - "The rack holds still under the limit window, as it does under its other boxes."
  - "A Make Private that changes nothing because the board is already private (another device got there first) answers as a success, not as a refusal."
  - "A late Make Private refusal about a board the shaper has since moved on from opens no window; the row still goes back."
  - "The copy made under a limit is written by the guarded statement with the board's lock left unset, which reads as unlocked, the same as today's copy."

patterns-established:
  - "Rack limit specs open the practice rack with four boards and press Duplicate only on a board the walk first made public, so later plans can add their own boxes without the spec changing."
  - "A browser helper that opens a menu first waits out the menu a press has just closed."

requirements-completed: [LIMIT-01, LIMIT-02, LIMIT-03]

coverage:
  - id: D1
    description: "With the plans on, Duplicate at a full rack is refused by the server and opens the window worded for a copy, with See Plans and Not Now only; no copy is made and no error line shows."
    requirement: LIMIT-01
    verification:
      - kind: unit
        ref: "lib/db/board-limit-copy-private.test.ts (the copy cases)"
        status: pass
      - kind: e2e
        ref: "e2e/board-limits-rack.spec.ts#blr1 (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The middle plan with all its private boards used presses Make Private on another: the row has no padlock, the window says all are used, and the row and the board's mark read as before."
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "lib/db/board-limit-copy-private.test.ts (the Make Private cases)"
        status: pass
      - kind: e2e
        ref: "e2e/board-limits-rack.spec.ts#blr2, blr3 (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Two devices at once: each limited write is one batch that takes the owner's lock first and writes only while the owner's count is under the plan's number."
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "lib/db/board-limit-copy-private.test.ts (the batch's order and statements)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A board the founder hid still counts as saved, and a private board he hid still counts as private, on the server, in the count route and in the rack's own figure."
    requirement: LIMIT-03
    verification:
      - kind: unit
        ref: "lib/private-boards-route.test.ts; lib/models/rack-models.test.ts; components/setup/rack-config.test.ts#rackPrivateFigure; lib/models/rack-stand-in.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "A shaper whose plan can't be read: Duplicate and Make Private open no limit window and claim no limit."
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "lib/db/board-limit-copy-private.test.ts (the unreadable cases: both actions stop with try again and count nothing)"
        status: pass
      - kind: e2e
        ref: "e2e/board-limits-rack.spec.ts#blr4 (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Plans off and interim: both presses run today's statements and no limit window can open."
    requirement: LIMIT-01
    verification:
      - kind: unit
        ref: "lib/db/board-limit-copy-private.test.ts (plans off and interim); lib/db/ownership.test.ts and lib/entitlements/server-trust.test.ts, unedited"
        status: pass
      - kind: e2e
        ref: "e2e/board-limits-rack.spec.ts#blr5; e2e/shop-make-public.spec.ts, unedited (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D7
    description: "The count route answers the caller's own saved and private counts as { used, saved }, takes nothing from the request and reads no tier; a production build ignores the practice cookies."
    requirement: LIMIT-03
    verification:
      - kind: unit
        ref: "lib/private-boards-route.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/prod/test-rack.spec.ts (edited, not run: the orchestrator runs the production suite after the merge)"
        status: unknown
    human_judgment: false
  - id: D8
    description: "Both windows on a phone at 360 by 740, 390 by 844 and 844 by 390: whole on the screen, nothing cut off, every control a thumb tall."
    verification:
      - kind: e2e
        ref: "e2e/board-limits-rack.spec.ts#blr6 (iphone, android)"
        status: pass
    human_judgment: false

duration: 52min
completed: 2026-12-27
status: complete
---

# Phase 28 Plan 03: Duplicate and Make Private are limited on the server Summary

**With the new plans switched on, the server now refuses Duplicate at a full rack and Make Private when every private board the plan keeps is used, the Board Rack answers each with the one limit window in its own words, and the server, the count route and the rack all count the same boards.**

## Performance

- **Duration:** 52 min
- **Started:** 2026-12-27T23:21:02Z
- **Completed:** 2026-12-28T00:13:00Z
- **Tasks:** 3
- **Files modified:** 16 (2 new, 14 changed)

## What changed, in plain English

Nothing here changes what a shaper sees today. All of it sits behind the charging switch, which is still at interim on the live site: until the plans are switched on, Duplicate and Make Private run exactly as they do now.

Once the plans are on:

- **Duplicate at a full rack is refused, and says why.** A shaper on FAIR with 3 saved boards who presses Duplicate gets the window "Your rack is full", worded for the board they were copying ("FAIR saves 3 boards and you have 3. To copy Shortboard, delete a board, or GOOD saves 25."), with Not Now and See Plans. No copy is made, no error line appears on the rack, and the rack holds the same boards in the same order.
- **Make Private past the plan's private boards is refused, and says why.** A shaper on GOOD with 5 private boards who presses Make Private on another gets "All 5 private boards are used" ("Make another board public or delete one, or EPIC keeps every board private. Nothing changes on this board."). The menu row looks as it always did, with no padlock and no new word. After Not Now the row still reads "Board is public - Make private" and the board keeps its globe.
- **With a private board to spare, Make Private just works**, with no window.
- **Two devices can't slip past the number.** Each of these writes takes a lock on the shaper's own boards first and writes only while their count is still under the plan's number, in one step. If a second device used the last place a moment earlier, this one is refused and nothing is written.
- **A private board the founder hid is counted as private everywhere.** Before, the rack's "3 of 5 private boards used" line left such a board out while the server would have counted it. Now the server, the count the page asks for and the rack's own figure use one rule: every board that is not public is private, hidden or not. A hidden board also still counts as saved.
- **The page's count answer carries both numbers.** `/api/private-boards` now answers how many boards the shaper has saved as well as how many are private. It reads nothing the page sends and knows nothing of plans.
- **Where no limit applies, neither window can open.** A shaper whose plan can't be read for a moment is told to try again and is never told they are at a limit. With the plans off or at interim both presses run today's code untouched.

## Task Commits

1. **Task 1: the server, the count route and the rack's own figure count the same boards** - `1ea8ba00` (feat)
2. **Task 2: the server refuses a copy at a full rack and a Make Private past the plan's private boards** - `eaf7f4f8` (feat)
3. **Task 3: the Board Rack opens the limit window for a refused copy and a refused Make Private** - `28a936e6` (feat)

**Plan metadata:** this SUMMARY's own commit (docs).

## Files Created/Modified

- `app/design/actions.ts` - `duplicateModel` and `setModelPublic` each gain a limited branch entered only when a limit is in force: the owner's lock and the guarded write in one batch, and on no row a re-count and a refusal that carries the numbers. Today's statements stay below, unchanged. Neither action gains a parameter.
- `lib/shop/shop-refusal.ts` - the Shop's refusal reasons gain `private-limit`.
- `app/api/private-boards/route.ts` - answers `{ used, saved }` from `boardCounts`; both null signed out with no practice rack, and on a failed read.
- `lib/db/queries.ts` - `countPrivateBoards` reads through `boardCounts`.
- `lib/models/rack-models.ts` - each rack board carries `countsPrivate` (true when it is not public).
- `components/setup/rack-config.ts` - `rackPrivateFigure`, the rack's own count of private boards, which counts a hidden private board.
- `components/setup/board-rack.tsx` - uses `rackPrivateFigure`; `handleDuplicate` handles every refusal reason in an exhaustive switch and opens the limit window for the two limit reasons; `handleTogglePublic` opens it for `private-limit` after putting the row back; the rack holds still while the window is open.
- `lib/rack-stand-in-server.ts` - the practice rack's private count follows the practice counts and the same not-public rule; new `standInGoingPrivateRefusal`.
- `lib/db/board-limit-copy-private.test.ts` (new) - 36 cases over both actions: refused at the number, allowed under it, the batch's order and exact statements, the room answered, another shaper's board, an already-private board, unreadable, plans off, interim, the practice branches, and source checks that neither action takes a count, cap or tier from the page.
- `e2e/board-limits-rack.spec.ts` (new) - the walk (see below).
- `lib/private-boards-route.test.ts`, `lib/models/rack-models.test.ts`, `components/setup/rack-config.test.ts`, `lib/models/rack-stand-in.test.ts` - the counting rule in each place.
- `lib/shop/public-board-needs-name.test.ts` - one copy case reads the guarded insert now that a limited copy is written by it.
- `e2e/prod/test-rack.spec.ts` - expects `{ used: null, saved: null }` in a production build with the practice cookies set. Not run here.

## What the walk covers

`e2e/board-limits-rack.spec.ts`, on the practice rack opened with four boards, on `desktop`, `iphone` and `android`:

| Case | Who | What is held |
|------|-----|--------------|
| blr1 | FAIR at its saved number | The first board is made public, then Duplicate opens the copy window with the words the words file gives for that board and those numbers, focus on Not Now, See Plans going to the plans page, and no Save as a File or Go to My Boards. After Not Now the rack holds the same four boards in the same order, with no error line. |
| blr2 | GOOD with all its private boards used | Make Private's row has no padlock; the press opens the private window whose title carries the plan's own number and whose body ends "Nothing changes on this board."; after Not Now the row's words are exactly what they were, the board keeps its globe, and the rack's "couldn't save" pill never shows. |
| blr3 | GOOD with one private board left | Make Private opens no window and the board goes private. |
| blr4 | A shaper whose plan can't be read, practice counts at the top plan's numbers | The menu says "Board is private" in words alone with nothing to press; Duplicate is answered by the rack's ordinary line and no limit window opens. |
| blr5 | Interim, same practice counts | Duplicate and Make Private run as today; no limit window opens. |
| blr6 | GOOD at both numbers, phones only | Both windows at 360 by 740, 390 by 844 and 844 by 390: inside the screen on every side, nothing cut off, Not Now and See Plans each at least 44 dots tall, no sideways scroll. |

Every word checked is read from `components/limits/limit-copy.ts` and `lib/shop/shop-copy.ts`; no plan name, number or price is typed in the spec.

One limit of the walk, the same one 28-02 recorded: the suite has nobody really signed in, so in blr4 and blr5 Duplicate stops for the missing sign-in before it reaches the plan. What those two cases prove in a browser is that no limit window opens. That the server itself stops with try again for an unreadable plan, and runs today's statements at interim, is held by the unit tests in `lib/db/board-limit-copy-private.test.ts`.

## Decisions Made

- **One counting rule.** Private is "not public", whether or not the founder hid the board. `countPrivateBoards`, the count route, the practice rack and the rack's own figure all follow it.
- **The rack holds still under the window.** The limit window being open now freezes the rack's hover and turning, the same as its rename, delete and Make Public boxes. The plan did not ask for this in so many words. It was added so the rack behaves under this window as it does under its other boxes; the rack was not seen misbehaving without it.
- **A late refusal is dropped by board.** If a Make Private refusal comes back after the shaper has pressed another board's Shop row, the first board's row still goes back but no window opens about it.
- **No error line for a limit.** A refused copy writes nothing under the board's caption; the window alone says it.

## Deviations from Plan

### Differences from the plan's wording

**1. One file outside the plan's list was edited: `lib/models/rack-stand-in.test.ts`**
- The plan changes `standInPrivateCountForRequest` and adds a practice helper in `lib/rack-stand-in-server.ts`, and this is the test file that already holds that module's helpers. It gained cases for the practice private figure and for `standInGoingPrivateRefusal` (refuses at and over the number, never under; null for no counts, a visitor, an unreadable plan, plans off and interim; null in a production build with no cookie read; the literal guard). No existing case in it was changed.

**2. Make Private on a board that is already private answers success**
- The plan says that when the guarded update changes nothing and the board is not public, the answer is "today's answer for a board not theirs". The read that tells the cases apart is scoped to the owner, so a board that is not the caller's does get today's answer (`not-public`) and never a room. But when the caller's own board is already private (another device made it private a moment earlier), the action answers success, because the board is in the state that was asked for. Today's code answers success there too.

**3. Duplicate still reads the source board before it asks about the plan**
- The plan's behaviour list says an unreadable plan throws "before any read". Today's `duplicateModel` reads the board to be copied first, and `lib/db/ownership.test.ts` pins that order, so it was kept. For an unreadable plan the action throws before any count is read and before anything is written; the one read that runs is the owner-scoped read of the caller's own board.

**4. The practice rack's private count**
- `standInPrivateCountForRequest` now answers the practice counts' private number when those are set, and otherwise counts every practice board that is not public. It no longer looks at which boards the practice rack has un-hidden, since hidden no longer changes the count.

**5. `countPrivateBoards` is kept though the route no longer calls it**
- The plan asks for both to read through `boardCounts`. The route calls `boardCounts` itself so it can answer both numbers from one read; `countPrivateBoards` now reads through it too and stays for its other callers.

**6. One commit per task, though Tasks 1 and 2 are marked test-first**
- Task 1's tests were written first and seen to fail (25 failing of 181) before the code. Task 2's tests were written before the code but not run red on their own. The brief's "one commit per task" was followed, so there are three `feat` commits and no separate `test` commits.

**7. A case that cannot happen today is still tested**
- A copy refused for the private number on the top plan (its saved and private numbers are equal, so the saved number always refuses first). The page handles the reason and the unit tests cover it, so a later change to the table does not find it unhandled.

### Auto-fixed Issues

**1. [Rule 1 - Test fault] A unit case assumed the default practice rack holds a hidden board**
- **Found during:** Task 1. The practice rack's hidden and copy boards only appear from sixteen boards up; the default is fifteen, all private. The case now asserts fifteen.
- **Committed in:** `1ea8ba00`

**2. [Rule 1 - Test fault] A unit case compared a statement too strictly**
- **Found during:** Task 2. Drizzle's rendered statement also carries type hints; the case now compares the SQL and its values.
- **Committed in:** `eaf7f4f8`

**3. [Rule 1 - Test fault] The new browser spec once pressed a row in a menu that was fading out**
- **Found during:** Task 3, the first desktop run (blr5 failed, 4 passed). After a press closes the menu, the old menu stays in the page for a moment while it fades; the spec's helper saw it, took it for the new one and pressed a row that then vanished. The helper now waits out the closing menu before opening the next. The app was not at fault: a shaper cannot press a row in a menu that has already closed.
- **Verification:** the file then passed on all three projects (21 of 21 cases that apply) and again on desktop in the plan's last run.
- **Committed in:** `28a936e6`

**Total deviations:** 3 auto-fixed test faults, 7 differences from the plan's wording.
**Impact on plan:** No scope creep. One test file outside the plan's list was edited (item 1). No pinned test was weakened; `lib/db/ownership.test.ts`, `lib/entitlements/server-trust.test.ts`, `components/setup/rack-source.test.ts`, `components/setup/rack-lock-source.test.ts`, `lib/db/board-limit-actions.test.ts`, `e2e/shop-make-public.spec.ts` and `e2e/save-box-lines.spec.ts` pass unedited.

## Checks run

| Check | Result |
|-------|--------|
| Task 1 tests failing before the code (4 files) | 25 failed, 156 passed, as expected |
| Task 1 unit files (9 files, `--maxWorkers=2`) | 430 tests passed |
| `e2e/save-box-lines.spec.ts`, desktop, unedited (Task 1) | 8 passed |
| Task 2 unit files (10 files, `--maxWorkers=2`) | 497 tests passed |
| Task 3 unit files: `components/setup components/limits components/entitlements-provider-source.test.ts components/locks/phase27-words.test.ts lib/shop/public-board-needs-name.test.ts` | 9 files, 269 tests passed |
| `npx tsc --noEmit` (after each task) | exit 0 |
| `npm run lint` (after Tasks 2 and 3) | exit 0; 3 warnings, all on lines older than this plan (`lib/db/import-designs-action.test.ts:70`, `lib/shop/public-board-needs-name.test.ts:31` and `:71`) |
| `e2e/board-limits-rack.spec.ts` + `e2e/shop-make-public.spec.ts` on desktop, iphone, android (`--workers=1`, port 3253) | 60 passed, 12 skipped (the 3 phone-size cases on desktop, the 7 picture cases that do not run on android, and the iPhone-only case on the other two) |
| of those, `e2e/board-limits-rack.spec.ts` | 21 passed (5 desktop, 8 iphone, 8 android), 3 skipped on desktop |
| Plan's unit list: `lib/db lib/private-boards-route.test.ts lib/models/rack-models.test.ts components/setup components/limits lib/entitlements` | 37 files, 1,505 tests passed |
| Plan's browser list, desktop: `board-limits-rack`, `shop-make-public`, `save-box-lines` | 21 passed, 11 skipped |
| Acceptance greps | `boardCounts(` once in the route and once in `queries.ts`; `rackShopState` gone from both; `guardedGoPrivate(` once and `limitsInForce(entitlements)` three times in `actions.ts`; `handleDuplicate` and `handleTogglePublic` each call `showLimit(`; `rackPrivateCountText(` still once in `board-rack.tsx`; the pinned handler names and lines intact |
| Every unit test in the project, once, after the last task (`npx vitest run --maxWorkers=2`) | 411 files, 19,988 tests passed, 2 skipped (both skips are older than this plan) |
| Port 3253 | free before and after every browser run |

## Not run, and whose it is

- **`e2e/prod/test-rack.spec.ts` was edited and not run.** It needs a production build with the account keys, which is the orchestrator's step after the merge: `IS_WEBPACK_TEST=1 PW_PROD_PORT=3281 npx --no-install vercel env run -- npm run test:e2e:prod`. Its changed case (the route answers `{ used: null, saved: null }` with the practice cookies set) is unproven until then. The unit tests already hold that every practice helper answers nothing in a production build.
- **No database was used.** The guarded statements are checked as rendered SQL against a fake database, as in 28-01. Whether Postgres really serialises two devices on the owner's lock is plan 28-04's check script against the development branch.
- This entry was not added to `.planning/WINDOWS.md`: that file is shared with the plan running beside this one, and the orchestrator owns the planning records. STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched.

## Issues Encountered

None beyond the three test faults above.

## Known Stubs

None.

## Threat Flags

None - no new surface beyond the plan's threat list. The two actions take no new parameter and read the plan and the counts on the server (T-28-11, T-28-12). A board that is not the caller's gets today's answer and never a room (T-28-13). The count route is scoped to the session's own id, reads nothing from the request and logs no id (T-28-14). A copy's visibility is the plan's alone and a refused Make Private writes nothing (T-28-15). The practice stand-ins open with the literal build-and-flag guard and can only refuse (T-28-16). No package was added or changed (T-28-SC).

## For the founder to look at

Pictures of both windows, taken by the walk (scratch files; they do not survive a restart):

- On a computer: `/private/tmp/claude-501/s/331965065238/scratchpad/pics-28-03/copy-window-desktop.png` and `/private/tmp/claude-501/s/331965065238/scratchpad/pics-28-03/private-window-desktop.png`
- On the narrowest phone: `/private/tmp/claude-501/s/331965065238/scratchpad/pics-28-03/copy-window-360x740-android.png` and `/private/tmp/claude-501/s/331965065238/scratchpad/pics-28-03/private-window-360x740-iphone.png`
- A phone on its side: `/private/tmp/claude-501/s/331965065238/scratchpad/pics-28-03/copy-window-844x390-android.png`

Two things worth his eye, neither a fault:

- The rack's heading line ("3 of 5 private boards used") is the rack's own count of the boards on it, while the window quotes the server's count. On the practice rack the two differ by design (four boards on the rack, practice counts of 25 and 5). For a real shaper they are the same boards.
- The copy window names the board being copied in the middle of a sentence. A very long board name wraps; it was not measured at the name's longest length here.

## Next Phase Readiness

- Later plans can read `room` off a refused `duplicateModel` or `setModelPublic` and can call `/api/private-boards` for both the saved and the private count.
- `RackModel.countsPrivate` and `rackPrivateFigure` are there for the count line and the over line.
- Plan 28-04's check script is what proves the lock against a real database; nothing in this plan stands in for that.
- The production suite owes one run for `e2e/prod/test-rack.spec.ts` after the merge.

## Self-Check: PASSED

All 16 files named above exist in the worktree, and the three task commits (`1ea8ba00`, `eaf7f4f8`, `28a936e6`) are on the branch. The only files changed since the base commit are those 16: the 15 in the plan's list and `lib/models/rack-stand-in.test.ts`. No planning record other than this SUMMARY was touched.

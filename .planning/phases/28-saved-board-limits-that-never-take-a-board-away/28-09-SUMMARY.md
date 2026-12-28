---
phase: 28-saved-board-limits-that-never-take-a-board-away
plan: 09
subsystem: ui
tags: [saved-board-limits, import-my-designs, tick-list, react, vitest, playwright]

requires:
  - phase: 28-saved-board-limits-that-never-take-a-board-away
    provides: "28-05: importFit, tickableKeys, canTickMore, listMyBoardIds(names) with the room and the name marks, importMyDesigns with leftOut and the no-display-name stop, the practice answer; 28-02: LIMIT_COPY; 28-01: practiceCounts and the board-limit rule"
provides:
  - "ImportTickList: a file of two or more new boards is a tick list held to the plan's room, with Tick all that fit and Untick all"
  - "A name box on a row left out for its name, and a display-name field in the import section"
  - "leftOutAfterImport and ImportLeftOutList: every board that did not come in and could not have, once, under its reason"
  - "tickRows, importShowsList, ticksFilledToRoom, ticksAfterRefit, nameToSend: the pure parts behind them"
  - "YOUR_DATA_COPY.import.choose, .displayName and .leftOut: every new word"
  - "e2e/board-limits-import.spec.ts: the limited import walked on a computer and two phones"
affects: [28-11, 28-12, the phase's verification]

actuals:
  tokens: 28900
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A list that may hold 500 rows skips laying out off-screen rows only when it is long enough to fill its box anyway; a short one is measured whole so nothing under it moves."
    - "A memoised row that needs the newest handler is given one stable function that calls a ref."

key-files:
  created:
    - e2e/board-limits-import.spec.ts
  modified:
    - components/account/import-designs-section.tsx
    - components/account/import-designs-view.tsx
    - components/account/import-designs-view.test.ts
    - components/account/your-data-copy.ts
    - components/account/your-data-copy.test.ts

key-decisions:
  - "A row's reason is read as the ticks stand, so freeing a place clears No room left from every row it lets in."
  - "After the list or the room changes, the only boards ticked for the shaper are ones they never had the chance to tick: one that has just joined the list, or one a name had kept out."
  - "Import waits, reading Checking…, while the server is being asked about a new name, so a press right after typing never leaves that board out."
  - "A copy's row always ends up named Copy of …, because the server puts those words there; they are taken off what is typed first."

patterns-established:
  - "tickRows(candidates, room, ticked) is the one place a row's state is worked out; the list and the left-out list both read it."

requirements-completed: [LIMIT-02]

coverage:
  - id: D1
    description: "A file of two or more new boards is a tick list before anything is added: the count line, the first that fit ticked, no more ticked than fit; all ticked when all fit"
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "components/account/import-designs-view.test.ts#the tick list (three describe blocks) and Tick all that fit"
        status: pass
      - kind: e2e
        ref: "e2e/board-limits-import.spec.ts#bi1, bi2, bi3, bi4, bi11"
        status: pass
    human_judgment: false
  - id: D2
    description: "A board left out for its name can be renamed on its row; one that fits as a private board is ticked and says it comes in private"
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "components/account/import-designs-view.test.ts#a row left out for its name; what a row says"
        status: pass
      - kind: e2e
        ref: "e2e/board-limits-import.spec.ts#bi5, bi6, bi7, bi8, bi16"
        status: pass
    human_judgment: false
  - id: D3
    description: "A shaper with no display name gives one in the import section, never in the pop-up"
    requirement: LIMIT-02
    verification:
      - kind: e2e
        ref: "e2e/board-limits-import.spec.ts#bi9, bi10, bi15"
        status: pass
    human_judgment: false
  - id: D4
    description: "After Import the page names every board that did not come in and could not have, once, with its reason"
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "components/account/import-designs-view.test.ts#leftOutAfterImport; after Import"
        status: pass
      - kind: e2e
        ref: "e2e/board-limits-import.spec.ts#bi1, bi6"
        status: pass
    human_judgment: false
  - id: D5
    description: "Switch off, interim and an unreadable plan: today's preview, no list, no count, no name field"
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "components/account/import-designs-view.test.ts#with no room answered the preview is today's, element for element"
        status: pass
      - kind: e2e
        ref: "e2e/board-limits-import.spec.ts#bi12, bi13"
        status: pass
    human_judgment: false
  - id: D6
    description: "It fits a phone at 360 and 390 dots upright and on its side, with 5 boards and with 500"
    requirement: LIMIT-02
    verification:
      - kind: e2e
        ref: "e2e/board-limits-import.spec.ts#bi14 on iphone and android"
        status: pass
    human_judgment: false
  - id: D7
    description: "The new words, and the import tried signed in inside Clerk's own account panel"
    verification: []
    human_judgment: true
    rationale: "The words are first drafts for the founder, and the browser suite cannot open Clerk's panel, so only a signed-in walk sees the list inside it."

duration: about 70 min
completed: 2026-12-27
status: complete
---

# Phase 28 Plan 09: Choose Which Boards an Import Adds Summary

**With the new plans switched on, a file of two or more new boards is now shown as a list with tick boxes before anything is added: the first ones the plan has room for are ticked, the shaper can swap them for others, a board can be renamed on its row, and afterwards the page names every board that couldn't come in. With the plans off or at interim, Import looks and works exactly as before.**

## Performance

- **Duration:** about 70 min
- **Tasks:** 3 of 3
- **Files:** 6 changed (1 created)

## What a shaper sees

- "This file has 8 new boards. The FAIR plan has room for 2." with the first two ticked and "2 of 8 chosen" beside Tick all that fit and Untick all. At two, no third can be ticked; untick one and any other can be.
- When everything fits, everything is ticked and Import is one press. A file with one new board that fits looks as it always has.
- A row that can't be ticked says why: "No room left." or "The Shop can't show this name." The second has a box to type another name in. Once the Shop can show it, the board is ticked if there is room.
- On the GOOD plan with private boards left, that same board is ticked and says "Comes in private." On the EPIC plan its row says nothing, because every board there starts private.
- A shaper with no display name is asked for one right in the section. Saving it ticks the first boards that fit.
- After Import: "Added 2 boards to your account", then "6 boards were left out." with their names under the reason. A board the shaper chose to leave, with room still free, is not listed.
- Boards already on the account are not in the list, and the line about them now adds "They take no room."
- On a phone the list scrolls in its own box, at most half the screen tall, with the counts, the buttons and Import in reach at 360 wide, 390 wide and on its side.

## Task Commits

1. **Task 1: the tick list** - `6d36d53a` feat(28-09): a file with two or more new boards becomes a tick list, held to the room the plan has
2. **Task 2: names, the display name and the left-out list** - `f4610813` feat(28-09): a board left out for its name can be renamed on its row, and Import names every board that didn't come in
3. **Task 3: the browser walk and what it found** - `975ec0e6` test(28-09): the limited import is walked in a browser, and Import stays put under a press

## Checks run

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | clean |
| `npm run lint` | 0 errors, 3 warnings, all there before |
| `npx vitest run components/account lib/account` with the two entitlements source tests | 267 passed |
| Task 1's and Task 2's new tests before the code | failed first (20, then 18) |
| `grep -c askForDisplayName` on both import files | 0 and 0 |
| The three browser specs on desktop, iphone and android, final code | 98 passed, 7 skipped (the phone-only cases on the computer), exit 0 |

That last run was the third full one. Each of the first two had one failure, both on the iPhone:

- **bi5, first run:** the page said "Couldn't check the boards on your account" after a new name was typed. The question to the server was lost. Why was not established; the log shows no server error. Alone it passed 6 of 6. The section now asks once more (below), and bi16 walks a connection that is really down.
- **bi11, second run:** the 500-board case ran out of its 30 seconds, and did so again in 1 of 5 runs alone. The time goes on reading the file, not on the list (see Findings). The case now has 240 seconds, as the rack's walks do. Each press is still held to five seconds.

Not run here: `npm run test:e2e:prod`, the full browser suite, and anything needing the database or a key. Those are the orchestrator's.

## Words to settle

Every one is a first draft in `components/account/your-data-copy.ts`, for the founder to mark up. Plan names come from the tier table and numbers from the server.

| Where | Words |
| --- | --- |
| Count line | This file has 40 new boards. The FAIR plan has room for 3. |
| Count line, nothing left | This file has 1 new board. The FAIR plan has no room left. |
| Count line with copies | This file has 3 new boards and 2 copies. / This file has 2 boards to add as copies. |
| Chosen line | 3 of 40 chosen |
| Buttons | Tick all that fit / Untick all / See Plans |
| After "already on your account…" | They take no room. / It takes no room. |
| On a row that fits as private | Comes in private. |
| Why a row can't be ticked | No room left. / The Shop can't show this name. / No private board left. / Needs a display name. |
| Over a row's name box | Give it another name to add it. |
| Import while the server is asked | Checking… |
| Display-name field | Your account has no display name yet, and the Shop shows one with every board. Pick one here and these boards can go in. |
| Left-out list | 3 boards were left out. / No room left on your plan: / The Shop can't show these names: / No room for private boards: |

The display name's label, its Save and its refusals are the sentences the app already uses, read from the Shop's words.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Import moved under a finger pressing it**
- **Found during:** Task 3, on the iPhone and Pixel walks.
- **Issue:** The plan asked every row to skip its layout while off the screen, counting as one plain row tall. In a short list, a row with a name box then grew as it came onto the screen and pushed Import down, so a press missed it.
- **Fix:** Rows skip layout only in a list of more than 40, which fills its box whatever its rows measure, so nothing around it can move. A shorter list is measured whole.
- **Files modified:** `components/account/import-designs-view.tsx`, its test
- **Commit:** `975ec0e6`

**2. [Rule 1 - Bug] A late answer could wipe the import's last line**
- **Found during:** Task 3, re-reading the section.
- **Issue:** A question to the server still unanswered when an import ended would clear the line saying what was added.
- **Fix:** Every ending now retires the file it was about, so a late answer changes nothing.
- **Files modified:** `components/account/import-designs-section.tsx`
- **Commit:** `975ec0e6`

**3. [Rule 2 - Missing] One lost question meant typing the name again**
- **Found during:** Task 3, from bi5's failure.
- **Issue:** If the check of a new name was lost on the way, the row stayed left out and the shaper had to try again.
- **Fix:** That check is asked once more by itself. It only reads. If the second is lost too, the page says so and keeps the typed name in its box.
- **Files modified:** `components/account/import-designs-section.tsx`
- **Commit:** `975ec0e6`

### Where the plan's wording and what was built differ

- **`ticksFilledToRoom` walks `importFit` once** instead of asking `canTickMore` board by board. It is the same rule in one pass. `canTickMore` decides whether Tick all that fit has anything to do, and the per-row answer is 28-05's `tickableKeys`.
- **The stopgap was a describe block of four cases, not one.** All four tested `doneLineTotals` and its use, which are gone. They are replaced by two cases for the done line and the list under it, as the brief directs. No other earlier case changed.
- **Interim and an unreadable plan in the browser (bi12, bi13).** This signed-out suite is answered `signedIn: false` in both, so it would only see the signed-out line. The walk turns that one answer into what the server gives a signed-in shaper with no limit (the ids and no room), so that today's preview itself is walked. The server's half is held by 28-05's unit tests.
- **Copies are walked by unit tests only.** The practice account has no boards, so no file board is ever already there.
- **One commit per task**, as the plan's rules say. Tests were written and seen failing before Tasks 1 and 2 were built.
- **`.planning/WINDOWS.md` was not written to**, as in 28-01 and 28-05: it is outside this plan's files and a parallel worktree.

### Smaller additions

- See Plans also closes Clerk's account panel, which would otherwise stay open over the pricing page. This could not be seen here, because the suite never draws that panel.
- Turning on Include copies asks the server again, because a copy goes in under a name it has not judged yet.
- Extra marks for the walk: `data-import-tick-chosen`, `data-import-see-plans`, `data-import-left-out-reason`.

## Findings, not fixed

- **Reading a very big file is slow on the iPhone's engine.** A 500-board file (1.3 MB) took 24 to 30 seconds between choosing it and the first question to the server, on the test server. It takes as long with no limit in force, so it is not from this plan: it is `readDesignsFileText` checking each board, in `lib/account/import-designs.ts`, which this plan may not change. The same step takes about 3 seconds in Node. It has not been timed on a production build or a real phone. The page says it is reading meanwhile, but it can't be used. Worth one try on a real iPhone.

- **At the moment the last place is filled or freed, every unticked row redraws**, because its own word and box really change. Any other tick redraws one row.
- **A name of more than 200 characters is judged by its first 200**, since the server ignores the whole list of names if one is longer.

## Known Stubs

None.

## Threat Flags

None - no new attack surface. Names from a file are drawn as text, the ticks only choose what is sent, the word list never reaches the page, and the server is asked about a name when its box is left, not as it is typed.

## User Setup Required

None.

## Next Phase Readiness

- LIMIT-02's import half is on the page. The founder's walk (28-11) should import a file of more boards than the FAIR plan saves, signed in, on his phone, and press See Plans from inside the account panel.
- Plan 28-12 has nothing to reword here: every sentence that names a plan already says "the … plan".

## Self-Check: PASSED

Commits `6d36d53a`, `f4610813` and `975ec0e6` are on the branch, the new browser spec and the five changed files are there, no file was deleted, and none outside the plan's list was touched.

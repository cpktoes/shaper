---
phase: 28-saved-board-limits-that-never-take-a-board-away
plan: 10
subsystem: ui
tags: [design-store, save, board-rack, late-answers, playwright, vitest]

requires:
  - phase: 28-saved-board-limits-that-never-take-a-board-away (plan 01)
    provides: "`saveForFirstTime`'s limit refusal and `showLimit`"
  - phase: 28-saved-board-limits-that-never-take-a-board-away (plan 07)
    provides: the rack's files as they stand
  - phase: 28-saved-board-limits-that-never-take-a-board-away (plan 08)
    provides: "`useRackFullCheck`, the wait of up to five seconds in front of Save"
provides:
  - "`unlinkDeletedBoard(modelId)` and `noteBoardRenamed(modelId, name, locked)` on the design store, each doing nothing unless that board is open"
  - "`boardOnScreen` on the design store: a number that rises each time another board takes the screen"
  - a Save button whose waiting states, name box and remembered save all belong to one board
  - "`e2e/late-answers.spec.ts` and `components/design/save-button-source.test.ts`"
affects: [28-11, 28-12]

# chars/4 over the realized diff (40,488 characters across 6 files, before this SUMMARY).
actuals:
  tokens: 10100
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "A press that waits compares the board on screen after the wait with the board it was pressed on."
    - "A component that stays mounted across boards keeps each thing it waits for with the store's `boardOnScreen` number, and reads it as off for any other."

key-files:
  created:
    - components/design/save-button-source.test.ts
    - e2e/late-answers.spec.ts
  modified:
    - components/design/design-store.tsx
    - components/design/design-store.test.ts
    - components/design/save-button.tsx
    - components/setup/board-rack.tsx

key-decisions:
  - "`boardOnScreen` is its own piece of state beside the existing ref, set in the same four places, so the saved fields and undo never see it."
  - "The remembered name and its board number are two refs, not one object, so the line an older test pins stays word for word."
  - "The name box is tied to its board as well, though the plan names only three states."

patterns-established:
  - "The rack names the board an answer is about and compares nothing itself; the store decides."

requirements-completed: [LIMIT-02]

coverage:
  - id: D1
    description: "A late Delete or Rename answer from the rack changes nothing on another board that is now open."
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "components/design/design-store.test.ts#a late answer about a saved board changes only the board it was about"
        status: pass
      - kind: e2e
        ref: "e2e/board-rack.spec.ts, e2e/board-lock.spec.ts, unedited"
        status: pass
    human_judgment: false
  - id: D2
    description: "With a first save on its way, another board's Save reads Save and can be pressed, and the late answer changes nothing there."
    requirement: LIMIT-02
    verification:
      - kind: e2e
        ref: "e2e/late-answers.spec.ts#la1, la2"
        status: pass
    human_judgment: false
  - id: D3
    description: "Not saved stays with the board whose save failed."
    verification:
      - kind: e2e
        ref: "e2e/late-answers.spec.ts#la3"
        status: pass
    human_judgment: false
  - id: D4
    description: "A new board is never saved under the last board's name, whether the save was waiting for a display name or for the rack's count."
    requirement: LIMIT-02
    verification:
      - kind: e2e
        ref: "e2e/late-answers.spec.ts#la4 (the wait for the count)"
        status: pass
      - kind: unit
        ref: "components/design/save-button-source.test.ts (the wait for a display name)"
        status: pass
    human_judgment: false

duration: about 52min
completed: 2026-12-27
status: complete
---

# Phase 28 Plan 10: An answer about one board can no longer reach another Summary

**When a shaper opens another board while the server is still answering about the last one, the new board now has a clean Save, can't lose its saved place to a late Delete, and is never saved under the last board's name.**

## What a shaper sees

Nothing new, and no word changed. On one board everything works as before. What changed is the moment another board is opened:

- **A late Delete or Rename** on the rack touches only the board it was about. Before, a very late Delete could make the open board forget it was saved, and its next Save would have made a second copy, which now costs a place on the rack.
- **Save reads Save** and can be pressed on the new board, even while the last board's first save is on its way.
- **"Not saved"** stays with the board that failed.
- **A save that was waiting for a display name** is forgotten when another board is opened.

## Task Commits

1. **Task 1: a late Delete or Rename answer** - `7212be8b` (fix)
2. **Task 2: the Save button's waiting states** - `f4b11e07` (fix)

## Deviations from Plan

### Auto-fixed

**1. [Rule 1 - bug] A press waiting for the rack's count could save the new board under the last one's name**
- **Found during:** Task 2, reading plan 28-08's wait of up to five seconds in front of Save.
- **Issue:** with a named board and a rack that looked full, Save asks for a fresh count. If the shaper opened another preset in that wait and the count came back with room, the new board was sent under the old name. Seen happen: la4 failed this way on the button as it was.
- **Fix:** after the wait, the press goes on only if the same board is on screen.
- **Commit:** `f4b11e07`

**2. [Rule 1 - bug] The last board's answer could shut the new board's name box**
- **Issue:** the name box closes when its save is answered. If a second board's box was open by then, it closed too and the typed name was lost.
- **Fix:** the box belongs to the board it was opened for. la1 and la2 type a name in the new board's box, let the old answer land, and check that both stay.
- **Commit:** `f4b11e07`

### Smaller differences

- **The remembered save is two refs, not one object.** `lib/shop/public-board-needs-name.test.ts` pins the line that keeps the name, so the board number sits beside it, and the name is forgotten the moment the number moves.
- **`boardOnScreen` also rises when the browser brings back the board it kept,** as a page loads. The existing count already did, and the plan asks for the same places.
- **One commit per task.** Each task's unit tests were run and seen to fail first (5, then 7).

No file outside the plan's list was touched, and no existing test was weakened. Two lists of names in `design-store.test.ts` gained the two new methods, and its block about late answers now covers four setters.

## Findings, not fixed

- **The same late Rename is still possible from the name in the tab band.** `components/design/board-name-tab.tsx` (`handleRename`) names the open board when its answer lands, without checking it is the same board. A shaper would have to press Save in the rename box, close it, and open another board before the answer came. This plan was told not to edit that file, and its test pins the two lines. **The fix is one line:** `noteBoardRenamed(modelId, name, locked)`, with the pin changed to match. Worth doing before the phase closes.
- **A late Rename uses the lock the rack read at the press.** If an unlocked board is open while the shaper renames a different, locked one, and they open that locked board before the answer comes, the store keeps its old name until it is opened again. The plan fixes both the signature and the two calls, so it is left.

## Not proven in a browser

- **A late Delete and a late Rename:** the suite has no stand-in for a delete. Held by the store's unit tests, which read the source.
- **A save waiting for a display name:** held by a source test. The Pick a display name box can't be put away without a name (D-36), so the plan's "closes that box" isn't a step a shaper can take today.
- **A first save that succeeds late:** nobody is signed in to the suite, so held saves come back as a failure (la1) or a refusal (la2).

## Checks run

| Check | Result |
| --- | --- |
| Task 1's unit list, with `lib/db` and `components/limits` | 27 files, 742 passed |
| Task 2's unit list (`components/design` and the display-name test) | 258 passed |
| Type check and lint, each task | clean; 0 errors, 3 warnings on older lines |
| `late-answers`, twice over, desktop | 8 passed |
| `late-answers` against the Save button as it was | 4 failed, as they should |
| Task 1's four browser specs, desktop | 76 passed, 15 skipped, 1 timed out (k1), then k1 alone twice: 2 passed |
| Task 2's five browser specs and `board-name-band`, desktop | 58 passed, 13 skipped, 1 timed out (e1), see below |
| `late-answers`, `board-lock`, `board-rack`, `board-limits-rack`, `board-limits-heading`, desktop, on the finished code | 81 passed, 15 skipped, exit 0 |
| Every unit test once on the finished code (`--maxWorkers=2`) | 417 files, 20,162 passed, 2 skipped (both older) |

**The two timeouts were the machine.** Both ran out of the suite's 30 seconds with two executors running. k1 passed alone, and passed again in the full run. e1 is in `board-name-band`, which the plan does not name; it walks eight pages, and alone it timed out once more at a different step while the server built them, then passed twice.

**Not run:** the phone profiles, since the plan asks for desktop and the phone's bar draws the same button; and the production build's browser tests, which need keys and are the orchestrator's.

## Known Stubs

None.

## Threat Flags

None - no new attack surface. T-28-43, T-28-44 and T-28-45 are closed as planned. No package was added (T-28-SC).

## Self-Check: PASSED

All 6 files are on disk, both commits are on this branch, no file was deleted, and port 3260 is free.

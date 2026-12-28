---
phase: 28-saved-board-limits-that-never-take-a-board-away
plan: 08
subsystem: ui
tags: [saved-board-limits, design-pages, save, name-box, playwright, vitest]

requires:
  - phase: 28-saved-board-limits-that-never-take-a-board-away (plan 01)
    provides: the limit window, `showLimit`, every limit word in `limit-copy.ts`, `limitsInForce`, `roomOf`, the practice counts
  - phase: 28-saved-board-limits-that-never-take-a-board-away (plan 02)
    provides: `asUnreadable(page)`
  - phase: 28-saved-board-limits-that-never-take-a-board-away (plan 03)
    provides: `/api/private-boards` answering `{ used, saved }`
provides:
  - the strip on the design pages (`RackFullStrip`), for a never-saved board at a full rack
  - the page's one known count on `useBoardLimit()` (`count`, `askCount`, `askCountOnLoad`)
  - `useRackFullCheck()`, which opens the full-rack window before any name is asked
  - `useBoardNumberLine(open)`, the name box's "This will be board 2 of 3."
  - `boardCountOf` and `looksFull` in `components/limits/board-count.ts`
  - `snapshotFields()` on the design store
  - `e2e/board-limits-strip.spec.ts`
affects: [28-07, 28-09, 28-11]

actuals:
  tokens: 24800
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A check in front of a press answers `false` on the spot when there is nothing to check, and a promise only when it must ask. The press then runs straight through for everyone the rule doesn't touch."
    - "A walk that must prove a box never opened watches every change to the page from before the press, rather than looking once afterwards."

key-files:
  created:
    - components/limits/board-count.ts
    - components/limits/board-count.test.ts
    - components/design/rack-full-strip.tsx
    - components/design/use-rack-full-check.ts
    - components/design/rack-full-check.test.ts
    - e2e/board-limits-strip.spec.ts
  modified:
    - components/limits/board-limit-provider.tsx
    - lib/models/banner-dismissal.ts
    - lib/models/banner-dismissal.test.ts
    - app/design/layout.tsx
    - components/design/design-store.tsx
    - components/design/design-store.test.ts
    - components/design/save-button.tsx
    - components/design/board-name-tab.tsx
    - components/design/board-name-tab.test.ts
    - components/setup/board-name-prompt.tsx
    - components/setup/board-name-prompt.test.ts
    - e2e/board-limits.spec.ts
    - e2e/save-box-lines.spec.ts

key-decisions:
  - "The Shop line keeps its own request, so GOOD's name box makes two small reads as it opens and the other plans' boxes make one."
  - "A press waits at most five seconds for the fresh count, then goes on and lets the server decide."
  - "One check runs at a time on the page, shared by Save and the name in the tab band."
  - "The strip asks for the count even after it has been put away, because Save reads the same count."
  - "The board-number line reads only the answer to the box's own request, never an older known count."

patterns-established:
  - "useBoardLimit().count is for words only. Nothing hands it to a Server Action."

requirements-completed: [LIMIT-02, LIMIT-03]

coverage:
  - id: D1
    description: "A shaper with a full rack sees one thin strip over a never-saved board, with See Plans and a way to put it away for the visit; never over a saved board, never on paper, and with no count in front of a smaller number."
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "lib/models/banner-dismissal.test.ts#shouldShowRackFullStrip"
        status: pass
      - kind: e2e
        ref: "e2e/board-limits-strip.spec.ts#bls1 to bls6, bls8 (desktop, iphone, android)"
        status: pass
    human_judgment: true
    rationale: "The strip's look and words are the founder's to read on 28-WORDS.md and see on his phone (28-WALK.md, plan 28-11)."
  - id: D2
    description: "Save, or a press on the board's name in the tab band, opens the full-rack window at once with fresh numbers and no name asked; Save as a File works from it; the board and its last edit are as they were."
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "components/design/rack-full-check.test.ts"
        status: pass
      - kind: e2e
        ref: "e2e/board-limits-strip.spec.ts#bls9, bls10, bls13; e2e/board-limits.spec.ts#bl1, bl6, bl7 (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A count that has gone out of date, is unknown or can't be read never stops a save: the name box opens and the server decides."
    requirement: LIMIT-02
    verification:
      - kind: e2e
        ref: "e2e/board-limits-strip.spec.ts#bls11, bls14, bls18; e2e/board-limits.spec.ts#bl2"
        status: pass
    human_judgment: false
  - id: D4
    description: "Saving over a saved board at a full rack is never checked."
    requirement: LIMIT-03
    verification:
      - kind: e2e
        ref: "e2e/board-limits-strip.spec.ts#bls12"
        status: pass
    human_judgment: false
  - id: D5
    description: "The name box says which board this will be, and nothing in it moves when the number arrives."
    requirement: LIMIT-02
    verification:
      - kind: unit
        ref: "components/setup/board-name-prompt.test.ts#the save box says which board this will be"
        status: pass
      - kind: e2e
        ref: "e2e/board-limits-strip.spec.ts#bls15 to bls18"
        status: pass
    human_judgment: true
    rationale: "The line's words and place are the founder's to see at the look."
  - id: D6
    description: "Plans off, interim and an unreadable plan: no strip, no line, no room held for one and no count asked for."
    requirement: LIMIT-03
    verification:
      - kind: e2e
        ref: "e2e/board-limits-strip.spec.ts#bls7, bls19; e2e/save-box-lines.spec.ts#sb7 (unedited); e2e/board-limits.spec.ts#bl3 (unedited)"
        status: pass
    human_judgment: false
  - id: D7
    description: "The strip and the name box fit a phone at 360 by 740, 390 by 844 and 844 by 390, with controls at least 44 dots tall and no sideways scroll."
    verification:
      - kind: e2e
        ref: "e2e/board-limits-strip.spec.ts#bls20, bls21 (iphone, android)"
        status: pass
    human_judgment: false

duration: 52min
completed: 2026-12-27
status: complete
---

# Phase 28 Plan 08: A full rack is said before a name is asked, and the name box says which board this will be Summary

**On the design pages, a shaper with a full rack now sees one thin strip saying so, gets the full-rack window the moment they press Save instead of after naming the board, and everyone on a counted plan reads "This will be board 2 of 3." in the box that names a new board.**

## Performance

- **Duration:** about 52 min
- **Started:** 2026-12-28T00:23Z
- **Tasks:** 3 of 3
- **Files:** 19 changed (6 new, 13 changed), every one on the plan's list

## What a shaper sees

All of this sits behind the charging switch. With the plans off or at interim, or when a plan can't be read, nothing is drawn and no count is asked for.

- **The strip.** With a full rack, a new board has one thin line above it: "Your rack is full: 3 of 3 boards saved.", See Plans and a cross. The cross puts it away for the visit, on every design page. Over the number it reads "Your rack is full: FAIR saves 3 boards and you have 12." The top plan's strip has no See Plans. It never shows over a saved board and never prints.
- **Any board still opens.** Presets and board files open as usual with the strip above them.
- **Save opens the window at once.** No name is asked first. The count is asked again at that press, so if a board was deleted on another device a minute ago the name box opens as usual and the strip goes away. Pressing the board's name in the tab band does the same.
- **Save as a File from that window** names the file "Untitled Board" when the board has no name, and uses the board's own name when it has one.
- **The name box's new line** sits under the field and above the Shop line. Its room is held from the start, so nothing moves when the number arrives.
- **On a phone upright** the strip takes a second line, 56 dots in all, with "3 of 3" kept together. On its side it is one line, 36 dots.

## Task Commits

1. **Task 1: the strip and the page's known count** - `ce7349e3` (feat)
2. **Task 2: the window before any name is asked** - `21717102` (feat)
3. **Task 3: the name box's line, and the phone** - `bd27b6d4` (feat)

## Browser cases changed

**`e2e/save-box-lines.spec.ts`: exactly the three the plan names.**

- **sb1** keeps its title. "No page asks as it loads" became two checks: the rack asks nothing as it loads, and a design page asks once, for the strip.
- **sb5** is renamed and now expects two requests: the strip's as the page loaded and the board-number line's as the box opened.
- **sb6** is renamed and expects the same two.
- sb2, sb3, sb4 and sb7 are not edited and pass.

**`e2e/board-limits.spec.ts`:**

- The `openSaveWindow` helper waits for the strip, presses Save and checks that the name box was never on the page. **bl1, bl6 and the three bl7 sizes** go through it and check what they checked before. bl1 is renamed, and waits for the strip before it reads the drawing, because the strip takes a line of the page.
- **bl2** is the one case on the server's own path: the count route fails for that page, a name is typed, the server refuses with its own numbers, and Save as a File keeps the board under the typed name. It is renamed for that.
- bl3, bl4 and bl5, the no-limit cases, are not edited and pass.

## Decisions Made

- **Two small reads in GOOD's name box.** The Shop line keeps `usePrivateCount(open, allowance)` and its own request untouched, as the plan says, so on the plan with a counted private allowance the box asks twice as it opens. The other plans' boxes ask once.
- **The strip asks for the count even when it has been put away.** Save reads the same known count to open the window first, and a shaper who dismissed the strip should still not be asked for a name.
- **The board-number line never shows an older count.** If the box's own request fails, the line says nothing.
- **When the line has no words, its empty room stays.** Taking the room away would move the box, so a box whose count can't be read is one 12-dot line taller than today's. With no limit in force there is no room and no line.

## Deviations from Plan

### Auto-added

**1. [Rule 2 - a save must not hang] A press waits at most five seconds for the fresh count**
- **Found during:** Task 2
- **Issue:** the plan has Save wait for a fresh count. On a stalled connection that could wait a very long time, with nothing on screen.
- **Fix:** after five seconds the press goes on and the server decides, as when the count can't be read. A unit test holds it.
- **Commit:** `21717102`

**2. [Rule 2] A saved board that takes the screen during that wait gets no window and no name box**
- **Fix:** the check looks at the board on screen when the answer lands, not at the press. Held by a source test, not walked in a browser.
- **Commit:** `21717102`

**3. [Rule 1 - look] The phone strip split its count across two lines ("3 / of 3 boards")**
- **Found during:** Task 3, in the 360 and 390 pictures
- **Fix:** the count stays on one line. The phone walk checks it.
- **Commit:** `bd27b6d4`

### Smaller differences

- **`checkFull` answers `false` at once, not a promise, when nothing looks full.** The plan has it always resolve. This way Save runs exactly as today, with nothing awaited, for everyone with room, with the plans off, or at interim.
- **`looksFull` was added beside `boardCountOf`**, so the strip and the check read a full rack by one rule.
- **The strip also carries `print:hidden`.** The sign-in strip carries only `data-print-hide`, and no style sheet in the app reads that mark any more, so the mark alone would have hidden nothing. See Findings.
- **The known count is forgotten when limits stop applying**, such as on signing out.
- **A saved board that is loaded afresh may still cost one count request.** The browser brings the saved board back a moment after the page loads, and until then the page holds a new board. No strip is drawn.
- **One commit per task**, though the tasks are marked test-first. The tests were written alongside the code and were not run red on their own.

### Findings, not fixed

- **The sign-in strip and other pieces marked `data-print-hide` alone are no longer hidden by that mark if a page is printed from the browser's own menu.** The app's own printouts are PDFs and are not affected. It is older than this plan, and `components/auth/sign-in-banner.tsx` is not in its files.

## Checks run

| Check | Result |
| --- | --- |
| Task 1's unit list, type check, lint | 1,204 tests passed; clean; 0 errors |
| Task 2's unit list, with all of `components/design` | 1,324 tests passed; clean; 0 errors |
| Task 3's unit list, with all of `components/setup`, `components/locks`, `lib/entitlements` | 1,374 tests passed; clean; 0 errors |
| Every unit test once on the finished code (`--maxWorkers=2`) | 415 files, 20,048 passed, 2 skipped |
| `board-limits-strip`, `save-box-lines`, `phone-chrome` on desktop | 52 passed, 40 skipped |
| Those three and `board-limits` on iphone | 70 passed, 32 skipped |
| Those three and `board-limits` on android | 64 passed, 38 skipped |
| `board-limits` and `board-name-band` on desktop | 15 passed, 7 skipped |

Lint's 3 warnings are on lines older than this plan. The skips are cases written for another screen size: the phone sizes on a computer, and `phone-chrome`'s own per-phone cases. `components/limits/limits-source.test.ts`, `components/entitlements-provider-source.test.ts`, `components/setup/use-private-count.ts` and `e2e/phone-chrome.spec.ts` are not edited.

Two runs failed on the way, both for faults in the new spec and not in the app: a wrong name for the board-file button (bls10), and a check for a Shop line that the suite's stand-in shaper doesn't have with the plans off (bls19). Both were corrected and pass.

**Not run:** the production build's browser tests, which need keys and are the orchestrator's. This plan adds no case there.

## Known Stubs

None.

## Threat Flags

None - no new attack surface. The count is read from the existing route, chooses words only, and is handed to no Server Action (T-28-35). It is masked and forgotten when no limit applies (T-28-36). Nothing is retried or polled (T-28-37). No package was added (T-28-SC).

## Words to settle

No word was changed in `components/limits/limit-copy.ts`. The founder will see these for the first time:

- **The strip at the number:** "Your rack is full: 3 of 3 boards saved." with "See Plans".
- **The strip over the number:** "Your rack is full: FAIR saves 3 boards and you have 12."
- **The name box's line:** "This will be board 2 of 3."
- **The file from a board with no name:** "Untitled Board". The tab band calls the same board "Untitled".

## For the founder's look

Scratch pictures, which do not survive a restart, in `/private/tmp/claude-501/s/331965065238/scratchpad/pics-28-08/`:

- The strip on a computer: `strip-desktop.png`, and over the number `strip-over-desktop.png`
- The strip on a phone upright: `strip-3-390x844-iphone.png`, `strip-3-360x740-iphone.png`
- The name box with "board 2 of 3" on a computer: `name-box-free-desktop.png`; on a phone: `name-box-free-iphone.png`
- The window at the press: `window-at-once-desktop.png`

## Next Phase Readiness

- `useBoardLimit().count` and `askCount()` are there for any later screen that needs the page's count for its words.
- Plan 28-11's walk should include Save at a full rack on a real phone, upright and on its side.

## Self-Check: PASSED

All 19 files are on disk, the three commits are on this branch, no file was deleted, and port 3258 is free.

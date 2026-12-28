---
phase: 28-saved-board-limits-that-never-take-a-board-away
plan: 07
subsystem: ui
tags: [saved-board-limits, board-rack, alert-dialog, community-shop, playwright, vitest]

requires:
  - phase: 28-saved-board-limits-that-never-take-a-board-away (plan 01)
    provides: "`limitsInForce`, `headingCount`, `asksBeforePublic`, every limit word in `limit-copy.ts`, the practice counts"
  - phase: 28-saved-board-limits-that-never-take-a-board-away (plan 03)
    provides: "`rackPrivateFigure`, `RackModel.countsPrivate`, and the server's refusals of a copy and a Make Private"
  - phase: 28-saved-board-limits-that-never-take-a-board-away (plan 06)
    provides: the rack's files as they stand, with the server's own numbers on each board
provides:
  - "`rackHeadingFor` and `rackSavedElsewhere`: the rack heading's words for every plan and count"
  - "`savedElsewhere` from both pages through `SetupScreen` to `BoardRack`, null when the list could not be read"
  - the over line under the heading, with see plans as a link
  - "`AskFirstDialog`, the short box in front of two presses"
  - "`rackCountsPrivate`, the one rule for whether a board on the rack counts as private"
  - "`e2e/board-limits-heading.spec.ts`"
affects: [28-10, 28-11, 28-12]

# chars/4 over the realized diff (79,192 characters across 9 files, before this SUMMARY).
actuals:
  tokens: 19800
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A box that asks before a press keeps the words it opened with, so they don't change while the press runs or blank out as it closes."
    - "A press answers false only when it failed for no reason of its own, so the box in front of it knows whether to stay open."
    - "A walk that proves nothing scrolls sideways pushes each scroller and checks that none moved, because the swipe rack runs past the page's margins on purpose."

key-files:
  created:
    - components/limits/ask-first-dialog.tsx
    - e2e/board-limits-heading.spec.ts
  modified:
    - components/setup/rack-config.ts
    - components/setup/rack-config.test.ts
    - components/setup/board-rack.tsx
    - components/setup/setup-screen.tsx
    - components/setup/rack-source.test.ts
    - app/page.tsx
    - app/test-rack/page.tsx

key-decisions:
  - "Saved boards are counted from the list the page was given, not from the ones the browser managed to draw."
  - "The ask-first box stays open, dimmed, while the press runs, and says so there if it fails."
  - "The box closes before any other window opens, so only one is ever up."
  - "A refused copy opens no window once Duplicate has been pressed on another board."

patterns-established:
  - "The menu's rows call a press handler that may ask first; the save handlers behind them keep their names and their jobs."

requirements-completed: [LIMIT-02, LIMIT-03]

coverage:
  - id: D1
    description: "The rack's heading counts saved boards against the plan, keeps the top plan plain until 90, and never puts a larger number in front of a smaller one."
    requirement: LIMIT-03
    verification:
      - kind: unit
        ref: "components/setup/rack-config.test.ts#rackHeadingFor (0 to 120 boards on every plan)"
        status: pass
      - kind: e2e
        ref: "e2e/board-limits-heading.spec.ts#blh1 to blh6 (desktop, iphone, android)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A shaper over the number reads the plain count and one calm line, with every board still on the rack and its whole menu."
    requirement: LIMIT-03
    verification:
      - kind: e2e
        ref: "e2e/board-limits-heading.spec.ts#blh7, blf2"
        status: pass
    human_judgment: true
    rationale: "The line's words are the founder's to settle; plan 28-12 rewords them for D-23."
  - id: D3
    description: "Plans off, interim, a visitor, an unreadable plan and a failed read of the list all read today's line."
    requirement: LIMIT-03
    verification:
      - kind: unit
        ref: "components/setup/rack-config.test.ts; components/setup/rack-source.test.ts (the failed read)"
        status: pass
      - kind: e2e
        ref: "e2e/board-limits-heading.spec.ts#blh8 to blh11; e2e/board-rack.spec.ts, unedited"
        status: pass
    human_judgment: false
  - id: D4
    description: "Duplicate on a private board asks before the server is asked wherever the copy would be public; public boards, the top plan and interim go straight through."
    requirement: LIMIT-02
    verification:
      - kind: e2e
        ref: "e2e/board-limits-heading.spec.ts#bla1 to bla6"
        status: pass
    human_judgment: true
    rationale: "The founder reads the box on 28-WORDS.md and presses it in his walk (plan 28-11)."
  - id: D5
    description: "Make Public asks first only above the plan's private number; at the number it switches at once, and the plan with no private boards keeps its one-way box."
    requirement: LIMIT-02
    verification:
      - kind: e2e
        ref: "e2e/board-limits-heading.spec.ts#blp1 to blp3; e2e/shop-make-public.spec.ts, unedited"
        status: pass
    human_judgment: true
    rationale: "The words are the founder's to read; plan 28-12 rewords them for D-23."
  - id: D6
    description: "At a full rack a locked board can be unlocked, and then deleted."
    requirement: LIMIT-02
    verification:
      - kind: e2e
        ref: "e2e/board-limits-heading.spec.ts#blk1"
        status: pass
    human_judgment: false
  - id: D7
    description: "The heading, the over line and both boxes fit a phone at 360 by 740, 390 by 844 and 844 by 390."
    verification:
      - kind: e2e
        ref: "e2e/board-limits-heading.spec.ts#blf1 to blf3 (iphone, android)"
        status: pass
    human_judgment: true
    rationale: "The founder looks at the heading on his own phone (28-WALK.md, plan 28-11)."

duration: about 70min
completed: 2026-12-27
status: complete
---

# Phase 28 Plan 07: The rack counts against the plan, and two presses ask first Summary

**With the plans on, the Board Rack's heading says "2 of 3 boards", a shaper holding more than the plan saves reads one calm line that they keep every board, and copying a private board into the Shop or making one public for good asks first.**

## What a shaper sees

All of this sits behind the charging switch. With the plans off or at interim, for a visitor, or when a plan can't be read, the rack reads as it does today.

- **The count.** The two smaller plans always read like "2 of 3 boards" and "12 of 25 boards". The top plan reads "37 boards" until it has 90, then "94 of 100 boards". A board not saved yet stands on the rack and is not in the number.
- **More boards than the plan saves.** The heading reads "12 boards", with one muted line under it: what the plan saves, that every board is kept, and see plans as a link. Every board stays on the rack with the menu it had.
- **Duplicate on a private board** says first that the copy will be in the Shop. Cancel asks the server nothing. A public board's copy goes straight through, and so do all copies on the top plan, because they stay private.
- **Make Public** asks first only when the shaper has more private boards than the plan keeps. At the number or under, it switches at once.
- **If the press fails**, the box stays open and says so.
- **On a phone** the count sits beside the heading, and the over line takes three lines at 360 wide. See plans takes a thumb without making the line taller.

## Task Commits

1. **Task 1: the heading and the over line** - `a0f8a2ba` (feat)
2. **Task 2: the two presses that ask first** - `ffd3fc54` (feat)
3. **Task 3: the phone, and the locked board** - `293a9da2` (test)

Task 3 needed no change to the app; its walk found nothing to fix.

## Deviations from Plan

**1. A failed press keeps the box open.** The plan asks for a busy state and an error line but not when each is used. The box stays up, its button dimmed, until the server answers. A press that lands closes it. A press answered by another window (a full rack, Rename, the display name) closes the box first. A plain failure is said in the box, and also where the rack already says it: in the caption for a copy, in the pill for Make Public.

**2. `AskFirstDialog` takes a `kind` as well,** for the `data-ask-first` mark the plan names.

**3. `rackCountsPrivate` was split out of `rackPrivateFigure`,** so the box asks about exactly the boards the count calls private, including one the founder hid. The count did not change.

**4. Ruling D-23 arrived during Task 1** (inside a sentence, "the FAIR plan"). No word file was edited. One unit test had typed the over line's sentence; it now compares with the word function's own answer, as every other test here does. The pictures show the old wording.

**5. My first sideways-scroll check was wrong, not the page.** It measured a box that can't scroll. It now pushes each scroller and checks that none moves.

**6. One commit per task.** Task 1's unit cases were run and seen to fail first (10 failing).

No file outside the plan's list was touched, and no existing test was changed.

## Findings, not fixed

- **The private count can still read "12 of 5 private boards used".** After a drop from the top plan to the middle one, the heading says "12 of 25 boards" and beside it that line. It is Phase 27's rule (D-29: a count over the allowance is said as it is), and this plan keeps it, but D-20 says no surface ever says "12 of 3". **The founder should choose.** One way is "12 private boards" above the number.
- **The top plan over 100** reads the plain count and an over line with no link, since there is no plan above it. Held by a unit test, not walked.

## Not proven in a browser

- **A copy that succeeds from the box.** The suite has nobody signed in, so every allowed copy ends in "Couldn't duplicate". The walk proves the box, the one request and the failure line. A real copy is for the founder's walk (28-WALK.md).
- **A refusal that arrives after Duplicate was pressed on another board** is dropped in code and was not walked.
- **The home page's failed read** is held by unit and source tests. The walk plays the same null through the practice rack.
- **The production build's browser tests** need keys and are the orchestrator's. This plan adds none.

## Checks run

| Check | Result |
| --- | --- |
| Task 1's unit list | 14 files, 532 passed |
| Task 2's unit list, with all of `lib/entitlements` | 27 files, 1,402 passed |
| Type check and lint, each task | clean; 0 errors, 3 warnings on older lines |
| Heading spec and `board-rack`, desktop, Task 1 | 50 passed, 1 skipped |
| Heading spec, `shop-make-public`, `board-limits-rack`, desktop, Task 2 | 40 passed, 4 skipped |
| Heading spec and `board-rack-phone`, all three profiles, Task 3 | 114 passed, 57 skipped |
| `board-rack`, `shop-make-public`, `board-limits-rack`, `unreadable`, all three profiles, on the finished code | 103 passed, 113 skipped |
| Every unit test once on the finished code | 416 files, 20,100 passed, 2 skipped (both older) |

The skips are cases written for another screen or pointer. No baseline picture changed. A 90-letter name with no spaces was also tried in the Make Public box at 360 wide, and it wraps inside.

## Words to settle

No word file was edited. The founder sees these for the first time:

- **The over line:** "FAIR saves 3 boards. You keep all 12, and they open, edit and save as before. To save a new one, get under 3 or see plans." Plan 28-12 rewords it.
- **The copy box:** "Duplicate this board?" over his own sentence. The title is ours.
- **The Make Public box:** "You have 6 private boards and GOOD keeps 5. You won't be able to make this one private again until you're under 5." Plan 28-12 rewords it.
- **The private count over its number,** under Findings.

## For the founder's look

Scratch pictures, which do not survive a restart, in `/private/tmp/claude-501/s/331965065238/scratchpad/pics-28-07/`. Each has a computer and an upright phone version:

- `heading-FAIR-2-of-3-desktop.png`, `heading-FAIR-2-of-3-iphone.png`
- `heading-GOOD-12-of-25-with-private-count-desktop.png`, `heading-GOOD-12-of-25-with-private-count-iphone.png`
- `heading-EPIC-94-of-100-desktop.png`, `heading-EPIC-94-of-100-iphone.png`
- `heading-over-desktop.png`, `heading-over-390x844-iphone.png`
- `ask-copy-desktop.png`, `ask-copy-390x844-iphone.png`
- `ask-public-desktop.png`, `ask-public-390x844-iphone.png`

## Known Stubs

None.

## Threat Flags

None - no new attack surface. The heading only shows, and no count goes to the server (T-28-31). A private board's copy is asked about before the server is, on both plans where it would be public (T-28-32). A failed read claims no count (T-28-33). No package was added (T-28-SC).

## Self-Check: PASSED

All 9 files are on disk, the three commits are on this branch, no file was deleted, and port 3257 is free.

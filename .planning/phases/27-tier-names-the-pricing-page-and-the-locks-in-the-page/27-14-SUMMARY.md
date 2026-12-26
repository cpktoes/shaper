---
phase: 27-tier-names-the-pricing-page-and-the-locks-in-the-page
plan: 14
subsystem: ui
tags: [board-rack, community-shop, private-boards, top-bar, entitlements]
requires:
  - phase: 27-01
    provides: the server's hand-off with the two board limits, `signedIn` and `unreadable`
provides:
  - A private saved board is marked on the Board Rack (a tag with the word PRIVATE) and on the eight design screens (D-28)
  - The private count on the rack's heading line, for the plan whose private boards are counted apart (D-29)
affects: [28, 29, board-rack, site-nav, phone-top-bar]
actuals:
  tokens: 18500
  tasks: 2
  commits: 2
tech-stack:
  added: []
  patterns:
    - "ShopMark takes a `tag` prop: `always` (the rack) or `wide` (the computer's top row, from 1120 wide)"
key-files:
  created: []
  modified:
    - lib/shop/shop-mark.ts
    - lib/shop/shop-copy.ts
    - components/shop/shop-mark.tsx
    - components/setup/rack-caption.tsx
    - components/setup/rack-config.ts
    - components/setup/board-rack.tsx
    - components/site-nav.tsx
    - lib/models/open-board.ts
    - components/design/design-store.tsx
key-decisions:
  - "The word PRIVATE draws in the computer's top row from 1120 dots wide: the narrowest round width where the logo keeps its full size with Saved or Unlock showing"
  - "The private mark is in the main ink everywhere; the globe and the crossed eye stay muted"
  - "A board that comes back from the browser with no word of where it stands shows no mark, never PRIVATE"
requirements-completed: [TIER-04, BILL-07]
coverage:
  - id: D1
    description: "A private board carries the outlined PRIVATE tag on the Board Rack, on a computer and a phone, in four themes"
    requirement: TIER-04
    verification:
      - kind: e2e
        ref: "e2e/shop-mark-on-pages.spec.ts#pm10, pm14; e2e/shop-make-public.spec.ts#mp1, mp3"
        status: pass
    human_judgment: true
    rationale: "The founder judges whether the mark is distinct enough"
  - id: D2
    description: "Every design screen shows the crossed-out globe for a private saved board, the word beside it where the row has room, and no page slides sideways"
    requirement: TIER-04
    verification:
      - kind: e2e
        ref: "e2e/shop-mark-on-pages.spec.ts#pm2, pm3b, pm3c, pm4, pm5, pm9c"
        status: pass
    human_judgment: true
    rationale: "The founder judges the look"
  - id: D3
    description: "The heading line says how many of the private allowance are used, for that one plan only"
    requirement: BILL-07
    verification:
      - kind: unit
        ref: "components/setup/rack-config.test.ts#rackPrivateCountText"
        status: pass
      - kind: e2e
        ref: "e2e/shop-make-public.spec.ts#mp8, mp9"
        status: pass
    human_judgment: false
duration: 2h30m
completed: 2026-12-26
status: complete
---

# Phase 27 Plan 14: A plain private mark, and GOOD's private count Summary

**A private board now carries a crossed-out globe with the word PRIVATE on the Board Rack and beside Save, and GOOD's shaper reads "2 of 5 private boards used" beside the rack's heading.**

## What a shaper sees

- **On the Board Rack**, a private saved board's name is followed by a small outlined tag, a crossed-out globe and PRIVATE. It is the same on a computer and on a phone. A long name is cut short first; the tag never is. The caption is exactly as tall as before.
- **On the eight design screens**, the crossed-out globe stands where a public board's globe does. In the computer's top row it is the full tag from 1120 dots wide. Below that, on a phone and in the tab band, it is the picture alone.
- **A public board keeps its globe**, a board the founder hid keeps its crossed eye, and an unsaved board shows nothing. The mark changes at once with the rack's menu.
- **The count** reads "3 of 5 private boards used" in darker ink at the end of the heading's line on a computer. On a phone the two go on a line of their own under the heading. It moves with the tick, and says "7 of 5" if it is over. FAIR, EPIC, a visitor, today's live site, the interim state and a plan that can't be read show no count.
- **The private mark shows on the live site too**, whatever the switch says. The count does not.

## Measured

| Where | Result |
|---|---|
| Rack caption on a computer, 272 wide, locked, longest name | name 114, tag 87.6 x 21.4, nothing wraps |
| Same on a phone | name 200 at 390 wide, 170 at 360 |
| Top row at 820 | ends 24 inside the window, logo 105 (102.5 with Unlock) |
| Top row at 1024 | logo 157 (154.5 with Unlock) |
| Top row at 1120 and 1280, with the word | logo whole at 175.4, with Saved and with Unlock |
| iPad held upright (820, touch) | ends 13 inside (10.3 with Unlock) |
| Phone's bar at 390, 375, 360 | 20 dots of air by Saved, 17.3 by Unlock, the same as for a public board |

## Task Commits

1. **Task 1: the private mark** - `125e5918`
2. **Task 2: the private count** - `8eee217c`

## The rack holds every saved board

Checked before counting there. `listModels` reads every one of the shaper's boards with no limit and no paging. The one gap is a stored board too damaged to read: it is left off the rack, so it is not in the count either, just as it is not in "16 boards".

## Deviations from Plan

**1. [Rule 1 - Bug] A board could have been called private when it was not known to be.**
A board kept in the browser from before the Shop's mark existed carries no word of where it stands, and was read back as private. That was harmless while private showed nothing. It would now have told a shaper that only they can see a board that may be in the Shop. It now reads as not known and shows no mark until it is opened again from the rack. Files outside the plan's list: `lib/models/open-board.ts`, `lib/models/open-board.test.ts`, `components/design/design-store.tsx` (two types and their comments). Commit `125e5918`.

**2. [Rule 1 - Bug] An iPad held upright slid sideways by 7 dots with any private board open.**
Found while measuring: at 820 dots wide with a finger's larger account button, the top row was already too wide for a saved board. While a mark draws, the logo now stands 24 dots from the links instead of 40, below 1024 wide. A test holds it. Same commit.

**3. `components/noted-mark.test.ts`** gained the two new notes; it is not in the plan's list by name.

**4. The count needs a signed-in shaper** as well as the two limits, so a visitor never reads one, whatever is picked in the See the app as picker.

## Known limit

The mark on a design screen is what this browser last knew. If a shaper makes the open board public on another device, this one says PRIVATE until the board is opened again from the rack. The globe has always worked this way, but PRIVATE is the stronger claim. A fix would have each save's answer carry the board's Shop state; that is not in this plan.

## For the orchestrator

- `27-WORDS.md` still says at its top "No shaper sees any of them yet." The new rows for the mark are marked "on the live site too". I left the line alone, since the other plan of this wave edits the same page.

## Tests

- Unit: every suite under `lib/shop`, `lib/models`, `lib/entitlements`, `components/setup`, `components/locks`, `components/design` and `components/shop`, with the marks' and the units' source checks, passes. Type check and lint are clean.
- Browser, this plan's own: `shop-mark-on-pages` and `shop-make-public`, 54 passed and 1 failed. The failure was a real race in the new `mp8` (it opened the rack again before the save had landed). The test now waits for the save, and `mp8`, `mp9` and the new `pm3c` then passed on every project they run on.
- Browser, what reads the changed files: `tier-picker`, `locks-never-strip`, `site-nav-width`, `phone-sideways-top-bar`, `phone-layout`, `board-lock`, `board-name-band`, `board-rack` and `board-rack-phone` gave 197 passed, 8 failed; `open-board-reload`, `phone-chrome` and `shop-unhide` gave 91 passed, 3 failed. The machine's load was between 7 and 198 through these runs.
- Those 11 failures were re-run by themselves: 9 passed the first time. The other two (`board-rack-phone` 6 and `phone-chrome` RAILS upright on the iPhone) were each first in line on a cold server and failed again on their short page-load waits; both passed behind another test on a warm one.
- The large runs used a 240-second limit per test instead of the usual 30, so a pass at the usual limit is not shown for all of them. `pm1`, `pm9` and `pm13` ran past 30 seconds under load.
- Not run: `npm test` in full, the whole browser suite, the production-build specs.
- Pictures of the tag, the top row and the phone in all four themes were looked at. Nothing is a stub.

## Self-Check: PASSED

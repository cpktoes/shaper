---
created: 2026-12-27
title: A never-saved board's litres on the Board Rack leave out its bottom cut
area: ui
files:
  - components/setup/use-rack-boards.ts:86-97
  - lib/geometry/design.ts:699-704
---

## Problem

A board that has a bottom cut and has never been saved can read different litres on the Board Rack than on VOLUME. VOLUME counts the cut; the rack's card does not, until the board is saved. Saved boards are right: their litres come from the server, which reads the whole board.

The cause, read in the code on 2026-12-27 and not yet seen on screen: `useRackBoards` hands `rackBoardFigures` the unsaved board's outline, rails, foil, rocker, blank and volume, but not its `bottom` or its fins. `summarizeDesignWith` counts a cut only when it is handed one, and places the cut using the fins. Older than Phase 28 (found by plan 28-06, which left it alone).

## Solution

The founder, 2026-12-27: fix it later. A quick task of its own.

- See it first: a preset, a bottom cut, never saved, then the rack's card beside VOLUME.
- Hand the unsaved board's bottom and the fin fields `designFinPlacement` reads to `rackBoardFigures`, and add them to the memo's list so the card follows a change.
- Hold it with a test that the unsaved board's litres equal `summarizeDesign` of the same whole board, with a cut and without one, so the next field added can't be forgotten the same way.
- Check that a flat board's card does not change by a digit.

---
phase: quick-261213-btk
plan: 01
subsystem: shop
tags: [shop, preview, 3d, zoom, viewBox, svg]
status: complete
requires:
  - phase: quick-261213-3ah
    provides: the ball drag (1bb78f5f) and the glide on release (01041e70), both kept
provides:
  - the Shop preview's 3D fits its window at every turn again (bc63511b's one frame taken out whole)
  - a unit case pinning the fit rule at four turns, and browser case t6 (the old t6's opposite)
affects: [shop-preview, wire-view]
actuals:
  tokens: 3100    # chars/4 over the realized diff (12,393 changed characters in 6 files)
  tasks: 2        # Task 3 is the orchestrator's look, the push and the founder's feel
  commits: 1
tech-stack:
  added: []
  patterns:
    - "an exact undo of one commit with `git show <sha> | git apply -R`, proved byte for byte against the commit before it"
key-files:
  created: []
  modified:
    - lib/geometry/wire-view.ts
    - lib/geometry/wire-view.test.ts
    - components/shop/shop-wire-view.tsx
    - lib/shop/shop-wire.test.ts
    - lib/shop/shop-source.test.ts
    - e2e/shop-preview.spec.ts
key-decisions:
  - "The founder, 2026-12-13: keep 3ah's drag and glide, bring back the zoom that fits the board to the window at every turn"
requirements-completed: [BTK-R1, BTK-R2, BTK-R3, BTK-R4]
duration: about 45 min
completed: 2026-12-13
---

# Quick 261213-btk: The Shop preview's 3D zooms to fill its window again — Summary

**The 3D drawing in a Shop card's preview fills its window at every turn again, as it did before this morning's
one-frame change. Turned end-on, the board grows to fill the window; laid over to show its deck, it shrinks to fit
rather than running off the edge. The drag and the glide the founder kept are untouched, and the preview opens exactly
as it always has, pixel for pixel.**

## What the founder will feel

- **The board fills the window whatever its turn.** Turn it end-on and it grows until it fills the window's height
  (about 1.4 times its opening size on a computer). Drag down to look at the deck and the whole board shows, smaller,
  with nothing cut off at an edge. Bring it about level and it fills the window's width.
- **The drag is the one he kept.** The board turns like a ball under the hand. A drag across the drawing's height is
  half a turn, at any zoom, because that length is measured in the drawing's own dots on the screen when the finger
  lands, never in the zoomed picture. A flick glides to rest, a press stops a glide, and nothing glides when the phone
  or computer is set to reduce motion.
- **It opens exactly as before**, and dragging straight back brings that opening back exactly.
- **What comes back with the zoom** is the trade the one-frame change was made to avoid: the board swells and shrinks a
  little as it turns, and its middle moves a little with the fit, so the spot under the finger is followed less exactly
  while the size changes. That is the founder's own choice.

## What changed in the code

- `bc63511b` was taken out whole with `git show bc63511b | git apply -R`. Nothing else from 3ah was touched.
- `lib/geometry/wire-view.ts` and `components/shop/shop-wire-view.tsx` are again byte for byte what shipped at
  `01041e70`: `projectWire` gathers the box round every point it draws for that turn (the rings and long lines, the
  outline, the fins; never the skin), pads it by 4% of its width and 8% of its height either side, rounds it to whole
  millimetres and returns it as `viewBox`; the drawing takes `viewBox={picture?.viewBox}` on every painted frame.
  `wireFrame` and the svg's `overflow-hidden` are gone.
- `lib/shop/shop-wire.test.ts` is byte for byte `01041e70`'s; `lib/geometry/wire-view.test.ts` and
  `e2e/shop-preview.spec.ts` are `01041e70`'s plus one new case each; `lib/shop/shop-source.test.ts` differs from the
  commit before only in its `"wire-view"` allow-list line, which no longer names `wireFrame` (every 34o and 363 line
  kept).
- **New unit case** (in "the drawing held as a turn of the board…"): "the frame fits each turn, as before the
  one-frame change … (quick 261213-btk)". On the phase-16 Shortboard it works out the frame from the points themselves
  at the opening, a quarter turn right, down a quarter and up a fifth, and checks `projectWire`'s viewBox against it;
  then checks the quarter turn's frame is under three quarters of the opening's width at the same top and height
  (within 1).
- **New browser case t6**: "the drawing fits the board at every turn: a quarter turn re-frames it, the drag straight
  back brings the opening frame back, and a glide moves it (quick 261213-btk)". It reads the opening frame
  `-892 -327 1760 636`, drags a quarter turn right and sees a new frame under 0.75 of the width at the same top and
  height (within 2), drags straight back and sees the opening frame exactly, then flicks and sees the frame change while
  the board glides. t1-t5 are exactly their `01041e70` form.

## Source identity

- `git diff --exit-code 01041e70 -- lib/geometry/wire-view.ts components/shop/shop-wire-view.tsx lib/shop/shop-wire.test.ts`
  → exit 0 (right after the reverse apply, the two test files with new cases also matched exactly, before those cases
  were added).
- Scratch `btk-identity.mts` (`/private/tmp/claude-501/s/877293803707/scratchpad/btk-identity.mts`), four stand-in
  boards × seven views:
  - the lines, fill, outline and fins (`far`, `near`, `solid`, `outline`, `fins`, `finsBehind`) identical to HEAD's
    one-frame module at **28/28** views;
  - all seven keys, viewBox included, identical to `01041e70`'s module at **28/28** views;
  - the opening viewBox identical to HEAD's one frame on every board: Shortboard 6'0" `-892 -327 1760 636`, Longboard
    12'0" `-1788 -649 3542 1296`, Channel Bottom Thruster `-916 -332 1808 644`, Keel Twin `-858 -342 1655 662`.
  - Per-turn frames now (Shortboard 6'0"): the founder's view `-892 -71 1760 254`, side-on `-988 -81 1975 268`, end-on
    `-257 -81 514 268`, from below `-892 -362 1760 819`, oblique `-587 -339 1127 753`, steepest `-432 -939 912 1887`.

## Timing

Scratch `btk-timing.mts`: 200 frames of a drag (`dragWireTurn(turn, 3, 1, 380)` each frame), 7 rounds, ms per frame.
Run while the first browser run was busy, so the machine was loaded.

| Board | HEAD, one frame: best / median | restored, fitted per turn: best / median |
|---|---|---|
| Longboard stretched to 12' (`longboard\|asis\|soft`) | 5.25 / 6.95 | 5.96 / 6.25 |
| Longboard with two wings (`wing\|longboard\|two`) | 5.34 / 6.26 | 5.39 / 6.04 |
| stand-in Longboard 12'0" | 5.69 / 6.78 | 5.79 / 6.73 |

Every frame at or under 8 ms: worst median 6.73 ms. The fit costs nothing you can measure against the noise.

## Gates

| Gate | Exit | Counts |
|---|---|---|
| `vitest run` wire-view, shop-wire, shop-source, view-3d | 0 | 4 files, 113 tests |
| Playwright `e2e/shop-preview.spec.ts -g "261213-3ah\|261213-btk"`, desktop + iphone + android | 0 | 18 passed (t1-t6 and the reduced-motion t5 on three profiles) |
| `npx next typegen` | 0 | |
| `npx tsc --noEmit` | 0 | |
| `npm run lint` | 0 | 0 errors, 1 old warning (`lib/db/import-designs-action.test.ts` `_calls`, not touched here) |
| `npm test` | 1, then 0 file by file | 308 of 314 files and 16,359 tests passed; 8 tests in 6 files failed on time alone under a load average of 22-31 (another project's work). Each of the six files passed alone: bottom-sheet-fit 370, board-surface 1,258, bottom-draw 329, brd-fit 165, rack-art 505, shaping-bay 166 tests. None is a file this task touched. |
| Playwright `e2e/shop-preview.spec.ts e2e/shop-home.spec.ts`, desktop + iphone + android | 0 | 71 passed, 16 skipped (profile skips already in the specs) |
| `PW_PROD_PORT=3138 npm run test:e2e:prod` | 0 | the build succeeded; 54 passed, 3 skipped (the skips already in the specs) |

`components/3d/` and `lib/geometry/view-3d.ts` are untouched (`git diff --stat 3e88041f -- components/3d lib/geometry/view-3d.ts` is empty).

## Pictures

In `.planning/quick/261213-btk-shop-wire-auto-zoom-back/pictures/`, the stand-in Shortboard 6'0", taken by the scratch
script `/private/tmp/claude-501/s/877293803707/scratchpad/btk-pictures/pictures.spec.ts`. Every one was opened and looked
at. None has specks, holes or stray triangles, and nothing is cut at an edge.

| Picture | Turn reported | viewBox | What it shows |
|---|---|---|---|
| before-desktop-opening.png (HEAD, one frame) | `0.2956 0.0755 -0.2356 0.9227` | `-892 -327 1760 636` | The board turned a little, seen from above: tail top left with two fins showing under it, nose bottom right, deck grid over the pale fill. |
| after-desktop-opening.png | `0.2956 0.0755 -0.2356 0.9227` | `-892 -327 1760 636` | The same picture as the one before. |
| after-desktop-preview.png | same | same | The whole preview: header, dims, Rate This Board, the 3D on the left with the Bottom and Rocker drawings on the right, Close and Open as a Copy. |
| after-desktop-right-half.png (a quarter turn right) | `0.1556 0.2624 0.4859 0.8191` | `-504 -327 932 636` | Nearly end-on: the board runs from top left to bottom right, the three fins hanging off it, and it now fills the window's height top to bottom, not cut anywhere. |
| after-desktop-back.png | `0.2956 0.0755 -0.2356 0.9227` | `-892 -327 1760 636` | The opening again. |
| after-desktop-down-quarter.png | `0.6262 0.1599 -0.1888 0.7394` | `-892 -560 1760 1071` | The deck from nearly straight above, the whole outline inside the window with room round it, shrunk to fit. |
| after-desktop-up-fifth.png | `-0.004 -0.001 -0.2474 0.9689` | `-892 -85 1760 277` | About level, seen from the side: the rocker line across the full width, nose kick at the right, the three fins below the tail. |
| before-iphone-opening.png (HEAD, one frame) | `0.2956 0.0755 -0.2356 0.9227` | `-892 -327 1760 636` | The opening on the iPhone's wide short window. |
| after-iphone-opening.png | same | same | The same picture as the one before. |
| after-iphone-preview.png | same | same | The phone's preview stacked: header, dims, Rate This Board, the 3D, then Bottom and the start of Rocker, Close and Open as a Copy at the foot. |
| after-iphone-right-half.png | `0.1556 0.2624 0.4859 0.8191` | `-504 -327 932 636` | Nearly end-on, filling the window's height, in the middle of the wide window. |
| after-iphone-back.png | `0.2956 0.0755 -0.2356 0.9227` | `-892 -327 1760 636` | The opening again. |
| after-iphone-down-quarter.png | `0.6262 0.1599 -0.1888 0.7394` | `-892 -560 1760 1071` | The deck from nearly straight above, the whole board in the window, smaller, nothing off an edge. |
| after-iphone-up-fifth.png | `-0.004 -0.001 -0.2474 0.9689` | `-892 -85 1760 277` | About level from the side, across the whole width, three fins below. |

Every viewBox is exactly the plan-time figure for that turn. The drawing's shorter side was 406 dots on the computer
(the drawing about 808×406 dots) and 120 on the iPhone (the drawing 366×120 dots).

For contrast, 3ah's one-frame pictures at the same turns are in
`.planning/quick/261213-3ah-shop-wire-drag-like-3d/pictures/` (`after-desktop-right-half.png`,
`after-desktop-down-quarter.png`, `after-desktop-up-fifth.png` and the iPhone's): the board one size at every turn, and
cut at the window's edge where it reaches past it.

## Pixel comparison

Scratch `btk-compare.mts`, tolerance 0.

| Pair | Size | Pixels different |
|---|---|---|
| before-desktop-opening vs after-desktop-opening | 808×407 | **0** |
| before-iphone-opening vs after-iphone-opening | 1098×363 | **0** |
| after-desktop-opening vs 3ah's before-desktop-opening (before 1bb78f5f) | 808×407 | **0** |
| after-iphone-opening vs 3ah's before-iphone-opening | 1098×363 | **0** |
| after-iphone-back vs after-iphone-opening | 1098×363 | **0** |
| after-desktop-back vs after-desktop-opening | 808×407 | 18,540, each by 1-6 levels of 255 |

The desktop back picture: 17,283 pixels differ by 1 level, 1,172 by 2, 41 by 3, 18 by 4, 15 by 5 and 11 by 6, all
inside the board (x 30-686, y 77-258). The turn and the viewBox read exactly the opening's. These are the very same
counts, level by level, that 3ah recorded for its desktop back picture under the one frame, so they do not come from the
fit; 3ah proved the drawing's path data identical and found the shading steps come from the browser's rasteriser. The
browser cases t1 and t6 prove again that after the drag back the outline's path and the viewBox are the opening's
exactly. Reported, not retaken.

## Commit

- `ca5b7b76` fix(quick-261213-btk): the Shop preview's 3D zooms to fill its window at every turn again

The pictures and this SUMMARY are left uncommitted for the orchestrator's docs commit. Nothing pushed.

## Deviations from Plan

1. **The full unit suite needed its timed-out files rerun one at a time.** 8 tests in 6 files failed on time alone under
   a load average of 22-31; each file passed alone (counts above), as the plan allows.
2. **The desktop back picture differs from the opening by 18,540 faint shading steps**, not 0 (see Pixel comparison):
   identical in count to 3ah's finding, unrelated to the fit, reported and not retaken.

Otherwise the plan ran as written. `AGENTS.md` was not rewritten by `next dev` this time.

## Known Stubs

None.

## Self-Check: PASSED

All fourteen pictures and this SUMMARY exist; commit `ca5b7b76` exists and holds only the six code and test files.

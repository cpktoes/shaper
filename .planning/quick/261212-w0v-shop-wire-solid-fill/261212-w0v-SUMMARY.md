---
quick_id: 261212-w0v
slug: shop-wire-solid-fill
phase: quick-261212-w0v
plan: 01
status: complete
subsystem: community-board-shop
tags: [shop, 3d-preview, wire-view, geometry, rocker]
requires: [lib/geometry/board-surface.ts BoardSurface.rings, undrawnSpans, indices and faceKinds]
provides: [WireModel.skin, WireProjection.solid, WIRE_SKIN_RING_GAP, WIRE_SKIN_TOLERANCE_MM, data-shop-wire-solid, WireLine, WireModel.rings, wireFaces, surfaceFacing, WIRE_HOLLOW_MM, SHOP_SIDE_FACTOR = 1]
affects: [components/shop/shop-wire-view.tsx, lib/shop/shop-wire.ts, components/shop/shop-wire.worker.ts (unchanged), components/shop/shop-preview-drawings.tsx, lib/shop/preview-fit.ts (unchanged)]
tech-stack:
  added: []
  patterns: ["one filled SVG path of the board's skin, every patch wound one way so the nonzero rule joins them", "each piece of a wire line drawn over or under the fill by whether the skin there faces the eye"]
key-files:
  created: [lib/geometry/wire-facing.ts, lib/geometry/wire-facing.test.ts]
  modified: [lib/geometry/wire-view.ts, lib/geometry/wire-view.test.ts, components/shop/shop-wire-view.tsx, e2e/shop-preview.spec.ts, lib/shop/shop-wire.ts, lib/shop/shop-wire.test.ts, components/shop/shop-preview-drawings.tsx, lib/shop/shop-copy.ts, lib/shop/shop-source.test.ts, .planning/phases/21-community-board-shop/21-UI-SPEC.md]
decisions:
  - "The Shop preview's 3D board is filled across its whole skin, not just inside the rail line, so it reads solid from any turn and tip"
  - "The skin keeps a ring wherever the board's width, deck or bottom bends by more than half a millimetre, and never skips more than 4 rings (about 2 inches)"
  - "Each piece of every grey line is drawn over the fill exactly where the board there faces the eye, so at level the rings run all the way down the near rail (the founder, 2026-12-13); a channel's or a concave's only from its own side"
  - "The preview's rocker is drawn at true height, captioned Rocker · true height (the founder, 2026-12-13)"
metrics:
  completed: 2026-12-13
  duration: about 70 minutes for Tasks 1-2, about 60 minutes for Tasks 3-4
actuals:
  tokens: 19300
  tasks: 4
  commits: 4
---

# Quick 261212-w0v: The Shop preview's 3D board reads solid from any angle, its lines run all the way down, and the rocker is at true height — Summary

**The 3D drawing in a Community Board Shop preview now fills the board's whole skin in the board colour, deck to bottom and
nose to tail, with the grey lines and the dark rail line on top — so tipped toward level it shows the board's whole side,
not the thin "paper" band along the rail the founder saw on the live site.**

## What the founder will see

- **Tipped toward level (his view):** the whole side of the board is in its colour, from the deck line down to the bottom
  line, nose to tail, with the grey ring lines and the dark rail line drawn over it. Before, only a thin band along the
  rail was coloured and the deck's and the bottom's lines hung above and below it with nothing behind them.
- **As it opens, seen from above:** the board looks as it did. The only difference is that the colour now reaches two or
  three dots past the dark rail line on each side. That is the top of the far rail and the underside of the near rail,
  which you really do see from that angle (from there the fill is about 6% larger than the area inside the rail line).
  Before, the grey ring lines stuck out past the colour there with nothing behind them.
- **From below:** the bottom is filled the same way, and the fins stand in front of it. From above and at level the
  fins sit behind the board, exactly as before.
- **A swallow tail:** the notch stays open, with the background showing between the two prongs.
- The fill itself moves nothing else: the lines, the dark rail line, which fins show in front and how the picture is
  framed are the same as before, and the tests check these character for character. (Task 3 then changed which pieces
  of the lines show on top, on the founder's ruling — see below.)

## The open question, answered

After Tasks 1 and 2, the grey ring lines at level showed only on the **upper half** of the rail (see
`after-desktop-level.png`). The founder's answer, 2026-12-13: **"yes, add lines all the way down too."** Task 3 does that
(below). His second ruling the same day, **"For rocker, just show 1x please"**, is Task 4.

## The pictures

All are in `.planning/quick/261212-w0v-shop-wire-solid-fill/pictures/`. Each one was opened and looked at.

| Picture | What it shows |
|---|---|
| `before-desktop-opening.png` | The Shortboard 6'0" as it opens, from above: filled inside the rail line, the grey lines poking just past the rail on the far side. |
| `before-desktop-level.png` | Tipped to level (pitch 0.02): only a thin band of colour along the rail. The deck's and the bottom's lines are grey stripes above and below it, with white showing between them. This is what the founder saw. |
| `before-desktop-level-preview.png` | The whole preview on a computer at that tip: the same thin band in the 3D window, beside the bottom and rocker drawings. |
| `before-iphone-opening.png` | The iPhone's 3D drawing as it opens: the same as the computer's, larger. |
| `before-iphone-level.png` | The iPhone at level: a grey smear of lines with a thin coloured band. |
| `before-iphone-level-preview.png` | The iPhone's whole preview at level, the thin band in the 3D. |
| `after-desktop-opening.png` | As it opens, after: it reads as before, with the colour reaching a couple of dots past the dark rail line. No specks, holes or seams. |
| `after-desktop-level.png` | Tipped to level, after: the whole side is in the board colour, nose to tail. The ring lines run on the upper half of the rail and the lower half is plain colour (the open question). The fins hang behind the board. |
| `after-desktop-level-preview.png` | The whole preview on a computer at level, after: a solid board in the 3D window. |
| `after-desktop-below.png` | Tipped on to below (pitch −0.58): the bottom is filled solid, with its lines on top and the three fins standing in front of it. |
| `after-desktop-fish-opening.png` | The Fish as it opens: the swallow's notch is open, with white between the near prong's inside edge and the far prong's wall (checked on an enlarged crop). The fill follows the prongs to their tips. |
| `after-iphone-opening.png` | The iPhone as it opens, after: the same as before, with a faint rim of colour just past the rail line. |
| `after-iphone-level.png` | The iPhone at level, after: a solid board side with the lines on its upper half. |
| `after-iphone-level-preview.png` | The iPhone's whole preview at level, after. (The dark "Compiling…" pill in its corner is the development server's own badge, not the app.) |

Checks (a) to (e) from the plan, as seen: (a) at level the whole side is coloured — yes. (b) from above it reads as before,
with the colour a couple of dots past the rail line — yes. (c) the fins are in front from below and behind from above and
at level — yes. (d) the Fish's notch is open — yes. (e) no specks, holes, seams or stray triangles in any picture — none seen.

## The numbers

Measured on this Mac. "Corners" are the points in the fill's one path at the opening view. "Per frame" is the time to work
out the whole 3D picture once (lines and fill together) during a drag, averaged over 200 frames.

| Board (fixture) | Kept rings per sheet | Corners | Per frame before | Per frame after |
|---|---|---|---|---|
| Shortboard 6'0" (squash) | 56 | 11,881 | 0.96 ms | 2.94 ms |
| Fish (swallow) | 56 | 11,933 | 0.91 ms | 2.77 ms |
| Shortboard with two wings | 70 | 14,970 | 1.15 ms | 3.59 ms |
| Longboard with two wings | 90 | 19,865 | 1.64 ms | 4.65 ms |
| Channelled Fish, 8 channels (gap at the prong tips) | 59 | 12,263 | 0.91 ms | 2.93 ms |
| Longboard stretched to 12' | 97 | 21,450 | 1.81 ms | 5.38 ms |

- The corner counts match the planner's prototype exactly. The heaviest board stays under the 25,000 ceiling, and the
  slowest frame (5.4 ms) is well under the 8 ms stop line. A screen frame at 60 per second allows 16 ms.
- Side-on, the Shortboard's fill is the board's side profile **+0.82%** (the test allows 3%).
- At the founder's view the fill is **10.66 times** the old band (the test requires more than 4).
- Against the 3D page's own full surface, at 2-mm cells: no cell of the fill strays, and no cell of the surface is missed,
  by more than two cells (4 mm). This holds from all seven turns on the Shortboard and from four turns each on the Fish,
  the two-wing Shortboard and the channelled Fish.

## How it works (for the record)

- `lib/geometry/wire-view.ts`: `wireModel` now also builds the board's **skin** from the surface's own cross-sections.
  A section is kept wherever the board's width, deck or bottom bends by more than half a millimetre, and never more than
  4 sections (about 2 inches) apart. Sections are always kept at both tips, where a swallow's notch begins and ends, and on
  both sides of a gap the loft leaves at a channelled prong's tip. Each kept section keeps 29 points per side (31 with
  channels), including the rail's widest point and the bottom edge.
- `projectWire` turns the skin into one filled path, `solid`, without moving the frame. Each little patch is wound the same
  way on the screen, so they join into one colour instead of cancelling. A patch that folds over itself near the edge of
  the board goes in as its two triangles.
- `components/shop/shop-wire-view.tsx`: the old filled copy of the rail line is replaced by one `data-shop-wire-solid`
  path, drawn in the same place (after the far lines and the fins behind, before the near lines). The dark rail line is
  still stroked on top.
- `e2e/shop-preview.spec.ts`: the v1 case also waits for the fill's path.
- **No change was needed** in `lib/shop/shop-wire.ts`, which already passes the whole surface to `wireModel`, or in
  `components/shop/shop-wire.worker.ts`. The skin is plain nested lists and travels to the page in the same message.

## Task 3 — the grey lines run all the way down the rail (the founder, 2026-12-13)

**What changed on screen.** Before, the drawing cut every ring at its own mid-height and showed the deck's half from
above and the bottom's half from below, so at level the rings stopped halfway down the near rail. The far rail's half
rings also showed through, criss-crossing the near rail. Now each little piece of every ring and every long line is drawn
over the board's colour exactly where the board there faces you, and under it where it turns away:

- **At level:** every ring runs from the deck line, past the dark rail line, down to the bottom line, nose to tail. The
  criss-cross of the far rail's rings over the near rail is gone.
- **As it opens, from above:** the board reads exactly as before. The only new lines are the near rail's rings carrying
  on a few dots past the dark rail line, into the colour that already reached there. Each ring is now also closed across
  the deck's stringer: the old drawing left one 3 to 4 mm step of every ring open there.
- **From below:** the mirror. The far rail's rings stop where that rail turns away from you, the near rail's carry on
  up past the dark line, and the fins still stand in front.
- **Channels and concaves:** their lines show only from their own side (the bottom's from below), so at level no
  channel line shows through the near rail. A swallow's notch wall stays undrawn, as before.
- The framing does not move: the picture's box at all seven test turns is identical, character for character, to the one
  recorded before the change.

**How it works.** A new pure calculator, `lib/geometry/wire-facing.ts` (`surfaceFacing`), works out once per board,
in the background beside the 3D board, which way the skin faces at every point of the wire lines. It uses the deck's
and the bottom's own surfaces, as the 3D page's smooth shading does. It also marks whether a point sits in a hollow
(a channel or a concave) more than 0.05 mm inside the section's outer edge. `wireFaces` in `wire-view.ts` then splits
every line, piece by piece, into near and far for the turn being drawn. The page's own download never loads the new
calculator: only the worker does (`lib/shop/shop-wire.ts` passes `surfaceFacing(surface)`).

**Measured** (the planner's table, re-run with the code as built; W is the ring's half-width; "away from the tips" is
more than 6 inches from either end). Every figure matches the plan-time prototype exactly:

| Board | Level: middle-half rings reaching below mid-height on the near rail | Level: far-rail pieces drawn on top | Opening: old on-top pieces lost | Opening: new pieces, all at | Below: old on-top pieces lost, all at | Below: new pieces, all at | Hollow points (−1 / +1) |
|---|---|---|---|---|---|---|---|
| Shortboard (squash) | 25 of 25 | 0 | 0 | 276, y ≤ −0.92 W | 201, y ≥ 0.91 W | 41, y ≤ −0.92 W | 0 / 0 |
| Fish (swallow) | 23 of 23 | 0 | 0 | 238, y ≤ −0.91 W | 191, y ≥ 0.91 W | 52, y ≤ −0.92 W | 0 / 0 |
| Channelled Fish, 8 channels | 23 of 23 | 0 | 0 | 236, y ≤ −0.91 W | 191, y ≥ 0.88 W | 52, y ≤ −0.92 W | 443 / 8 |
| Channel Bottom Thruster (Shop stand-in) | 25 of 25 | 0 | 0 | 260, y ≤ −0.93 W | 201, y ≥ 0.91 W | 41, y ≤ −0.93 W | 1,535 / 2 |

(The few +1 hollow points all sit within an inch of the tail's end, where the section is thinner than a channel is deep;
the tests check only points more than 6 inches from either end, and every one of those is −1.)

**Timing.** The planner's timings came off a heavily loaded machine. I re-measured with the old and new `wire-view.ts`
loaded side by side in one process, alternating them, best and median of 7 rounds of 200 frames. Load average was 4.7
to 10 during the runs.

| | 12-foot Longboard | Longboard with two wings |
|---|---|---|
| Whole frame, before Task 3 (best / median) | 5.30 / 6.36 ms | 5.21 / 5.64 ms |
| Whole frame, after Task 3 (best / median) | 6.07 / 6.54 ms | 5.74 / 5.98 ms |
| Lines only, before → after (best) | 1.79 → 2.18 ms | 1.70 → 2.15 ms |
| The 3D board's own build (best / median) | 119 / 138 ms | 103 / 118 ms |
| Facing + model, once per board (best / median) | 75 / 83 ms | 68 / 74 ms |

A whole frame stays well under the 8 ms stop line. The facing costs about two-thirds of the surface's own build, under
the plan's stop line, and it runs once per board in the background, never during a drag. My first version
cost as much as the surface's build (126 against 126 ms best). It measured every off-hull point's distance to every hull
edge with no early stop, so I made it stop at the first edge within tolerance and remember each vertex's answer. Every
answer is the same; only the speed changed.

**Pictures (Task 3)**, each read beside Task 2's picture of the same name:

| Picture | What it shows |
|---|---|
| `after-t3-desktop-level.png` | (f) At level the rings now run from the deck line, past the dark rail line, to the bottom line along the whole board. Set beside `after-desktop-level.png` on an enlarged crop: the far rail's arcs over the upper half are gone and the rings carry on down the lower half. |
| `after-t3-desktop-opening.png` | (g) As it opens: reads as Task 2's; on an enlarged crop the near rail's rings carry on as short ticks a few dots past the dark rail line. |
| `after-t3-desktop-below.png` | (h) From below: the mirror of the opening, the fins still in front of the bottom. |
| `after-t3-desktop-fish-opening.png` | (j) The Fish: the notch is open, no wall lines over the near prong (enlarged crop); the same as Task 2's. |
| `after-t3-desktop-channel-level.png` | (i) The Channel Bottom Thruster at level: rings all the way down the rail, no long grey lines along the lower rail. Every pixel between the two dark lines is the board colour (sampled), so the fill has no gap there. |
| `after-t3-desktop-level-preview.png` | The whole preview on a computer at level, the rocker still at twice its height (before Task 4). |
| `after-t3-iphone-level.png` | The iPhone at level: rings all the way down the rail. |
| `after-t3-iphone-opening.png` | The iPhone as it opens: as before, the near rail's ring ticks just past the dark line. |
| `after-t3-iphone-level-preview.png` | The iPhone's whole preview at level, the rocker still at ×2 (before Task 4). |

All of (f) to (j) are as the plan asks.

## Task 4 — the rocker at true height (the founder, 2026-12-13)

The side view under the bottom drawing was stretched to twice the board's real height. It now shows the board's real
side: a thinner sliver that still reads as the deck, the bottom and the rocker's curve. The caption changes from
`ROCKER · 2× HEIGHT` to **`ROCKER · TRUE HEIGHT`** (the words live once, in `SHOP_COPY.preview.rocker` in
`lib/shop/shop-copy.ts`, as `Rocker · true height`; the caption's style draws them in capitals). The change is one
number, `SHOP_SIDE_FACTOR = 1` in `components/shop/shop-preview-drawings.tsx`. Two tests pin the words and the number,
and the design record's "Captions as built" row (21-UI-SPEC.md) notes the founder's change with its date.

**The preview's fit needed no change.** `lib/shop/preview-fit.ts` is untouched (`git diff --quiet` confirms it). The
number reaches the fit only through the rocker's own shape, box height and frame, and `preview-fit.test.ts` passes.

**Pictures (Task 4):**

| Picture | What it shows |
|---|---|
| `before-t4-desktop820-shortboard-preview.png` | Before, on a computer 820 dots wide: one row — the 3D window, the bottom, and the rocker standing nose up at twice its height. |
| `after-t4-desktop820-shortboard-preview.png` | (k, l) After, at 820: still one row, nothing clipped or overlapping, no sideways scroll. The rocker is a thin true-height sliver with its curve, captioned ROCKER · TRUE HEIGHT on one line. That caption is a little wider than the old one, so the rocker's column is a few dots wider and the 3D window a few dots narrower. |
| `after-t4-desktop819-shortboard-preview.png` | (m) At 819 the preview stacks as before: the 3D on top, the bottom, then the rocker lying under it, thin, with the 3D taking the room. |
| `after-t4-desktop-shortboard-preview.png` | A computer at its usual 1280: one row, the rocker a thin standing sliver with its nose lift. |
| `after-t4-desktop-longboard-preview.png` | (n) The 12'0" Longboard on a computer: its rocker still shows as a curve (the nose and tail lift), not a flat line. |
| `after-t4-iphone-shortboard-preview.png` | (m) The iPhone: stacked, the rocker lying under the bottom at true height, caption on one line. |
| `after-t4-iphone-longboard-preview.png` | (n) The iPhone Longboard: the rocker reads as a long gentle curve with the nose lift. |

All of (k) to (n) are as the plan asks.

## Gates

- Unit: `npx vitest run lib/geometry/wire-view.test.ts lib/shop/shop-wire.test.ts lib/shop/shop-source.test.ts` — 43 passed.
  `wire-view.test.ts` alone has 19 tests and takes about 13 s.
- `npm test` — EXIT 1 on the first run: 16,130 passed, 2 skipped, 4 failed, all four "timed out in 5000ms" under the
  full suite's load. Two were in the new Shortboard block of `wire-view.test.ts`, which had no explicit timeout; it now has
  60 s, like the other slow blocks. The other two were in `blank-fit.test.ts`, which this task does not touch. Rerun
  alone: `wire-view.test.ts` and `blank-fit.test.ts` — EXIT 0, 105 passed.
- `npx next typegen` then `npx tsc --noEmit` — EXIT 0. `npm run lint` — EXIT 0. The new test file adds no warnings; the
  one remaining warning (`_calls`) is in another file and was already there.
- `PW_PORT=3130 npx playwright test e2e/shop-preview.spec.ts` (iPhone, Android, desktop) — EXIT 1: 36 passed, 13 skipped
  (Android is skipped by the spec itself), 2 failed. Both failures were on the iPhone and both were 5-second waits: v1
  Longboard 12'0" (a drag's turn not seen within 5 s) and v4 Sign in to rate (the popup not seen within 5 s). Each rerun
  alone passed: EXIT 0, 1 passed, both times.
- Task 1's own check, the desktop v1 cases — EXIT 0, 2 passed.

**Tasks 3 and 4:**

- Task 3 red/green: `wire-facing.test.ts` and `wire-view.test.ts` failed first (the facing module did not exist), then
  passed. `npx vitest run lib/geometry/wire-facing.test.ts lib/geometry/wire-view.test.ts lib/shop/shop-wire.test.ts
  lib/shop/shop-source.test.ts` — EXIT 0, 61 passed.
- Task 4 red/green: the two pins (9c, 9d) failed first, then passed. `npx vitest run lib/shop/shop-source.test.ts
  lib/shop/preview-fit.test.ts` — EXIT 0, 32 passed.
- `npx next typegen` then `npx tsc --noEmit` — EXIT 0 (after each task). `npm run lint` — EXIT 0, the same one old
  warning in another file.
- `npm test` once for both tasks — EXIT 1: 16,144 passed, 2 skipped, 3 failed, all three "timed out in 5000ms" under load,
  in files these tasks do not touch (`finished-rail.test.ts`, `guide-rails.test.ts`, `rail-bands.test.ts`). Rerun alone:
  EXIT 0, 158 passed.
- `PW_PORT=3130 npx playwright test e2e/shop-preview.spec.ts` on all three projects — after Task 3: EXIT 0, 38 passed,
  13 skipped; after Task 4: EXIT 0, 38 passed, 13 skipped (Android is skipped by the spec itself). Its row and fit checks
  passed unchanged with the rocker at true height.

## Deviations from Plan

1. **[Rule 1 - Test timing] The Shortboard block of the tests got an explicit 60 s timeout.** It passed alone in under
   5 s but timed out under the full suite's load. No tolerance was changed. This is in commit 168f55ae.
2. **The picture script's drag.** On the iPhone profile the first move of a scripted drag is dropped, so 100 dots of drag
   reached pitch 0.08, not 0.02. The scratch script now makes one move that goes nowhere before the real drag, which
   lands exactly on `-0.5 0.02`. This only affects the scratch script; the app is unchanged.
3. **Picture count:** the plan's "three before pictures" means three per profile. There are six before pictures (desktop
   and iPhone) and eight after.
4. **The tracer's interactive checkpoint was not taken.** The orchestrator asked for the whole plan in one run. The
   tracer's own end-to-end check (desktop v1) passed before any further work.

5. **[Task 3] The old rule rebuilt in the from-above test includes a ring's closing piece.** My first rebuild left out
   each ring's closing piece, the 3 to 4 mm step across the deck's stringer that the old drawing never drew. That made
   the test call those deck pieces "new and off the rail". The plan defines the old rule by mid-height alone ("both
   ends at or above its ring's mid-height"), and that definition includes this piece, so the test now follows it. No
   threshold changed. On screen, each ring is now closed across the stringer.
6. **[Task 3, Rule 1 - performance] The facing's hollow check was made faster** (squared distances with an early stop,
   and each vertex's answer remembered). See the Task 3 timing for why. The answers are unchanged, and the hull is built
   exactly as the plan specifies. I tried keeping collinear points on the hull as well; it gained nothing, so I took it
   back out.
7. **[Task 3] `shop-wire.test.ts`'s new cases were written beside the code** rather than seen failing first. The two new
   test files were seen failing first, because the module did not exist yet.
8. **[Task 3] A one-line test was added to `shop-wire.test.ts`:** the Shortboard stand-in has no hollow points (the plan
   lists it under the Channel Bottom Thruster's bullet: "the Shortboard's has none").

`wire-view.ts` did not change in Task 2: every new test passed against Task 1's rule as written. Nothing in `AGENTS.md`
was rewritten by `next dev` in any task.

## Self-Check: PASSED

- FOUND: lib/geometry/wire-view.ts, lib/geometry/wire-view.test.ts, components/shop/shop-wire-view.tsx, e2e/shop-preview.spec.ts,
  lib/geometry/wire-facing.ts, lib/geometry/wire-facing.test.ts, lib/shop/shop-wire.ts, lib/shop/shop-wire.test.ts,
  components/shop/shop-preview-drawings.tsx, lib/shop/shop-copy.ts, lib/shop/shop-source.test.ts
- FOUND: dd8c4cca (Task 1), 168f55ae (Task 2), 009b86d0 (Task 3), 5906d2b8 (Task 4)
- FOUND: 30 pictures in pictures/ (Tasks 1-2: 6 before and 8 after; Task 3: 9 after-t3; Task 4: 1 before-t4 and 6 after-t4)

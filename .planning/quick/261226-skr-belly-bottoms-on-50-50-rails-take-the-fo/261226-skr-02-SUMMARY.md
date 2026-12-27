---
phase: quick-261226-skr
plan: 02
status: complete
subsystem: RAILS' marks and drawing, the printed order form, BOTTOM's note
tags: [rails, bottom, order-form, symmetrical-rails, e2e]
requires:
  - plan 01 of this task (liftedUnderside in lib/geometry/rail-lift.ts)
provides:
  - a Symmetrical rail marked from the full board on RAILS, DATA, View Full-Size and the order form
  - railBottomDrawn, the one bottom line the screen and the paper both draw
  - cutsThatTakeNothing and BOTTOM's note under Depth
  - e2e/symmetrical-belly.spec.ts
affects:
  - the go-live of this task: both plans are pushed together
tech-stack:
  added: []
  patterns:
    - a drawing shared by screen and paper is worked out once in lib/geometry and only placed by each
key-files:
  created:
    - e2e/symmetrical-belly.spec.ts
  modified:
    - lib/geometry/rail-bottom.ts
    - lib/geometry/design.ts
    - lib/geometry/rail-bands.ts
    - lib/geometry/symmetrical-lift.test.ts
    - components/design/design-store.tsx
    - components/rails/rail-section-plot.tsx
    - components/print-sheets/drawings/rail-section.ts
    - components/bottom/bottom-editor.tsx
    - components/bottom/bottom-controls.tsx
    - components/bottom/bottom-copy.ts
decisions:
  - "Under a lift on a Symmetrical rail, RAILS' Finished Rail is worked out by plan 01's own rule at each spot, not by RAILS' old map, so it is the rail the litres count"
  - "The deck side of that rail is the flat board's own, whatever is cut under it"
  - "BOTTOM's note is judged by working the board out again without that one cut, so it shows only when the cut truly takes nothing"
actuals:
  tokens: 30500
  tasks: 3
  commits: 3
completed: 2026-12-27
---

# Quick 261226-skr Plan 02: a 50/50 rail is marked from the full board Summary

RAILS and the order form now mark a Symmetrical (50/50) rail from the full board, before the belly is cut, and draw the belly
running into the rail's own roll. BOTTOM says so when a cut takes no foam off.

## The marks on the stock Longboard with its 3/8" belly, center rail

| | Before | Now |
|---|---|---|
| Board Thickness | 2 5/8" | 3" |
| Apex Thickness | 15/16" | 1 1/16" |
| Apex Center | 1 5/16" | 1 1/2" |
| Rail Mark 1 | 1 3/4" | 2" |
| Rail Tuck 1 | 7/8" | 1" |
| Deck Mark 1 and Bottom Tuck 1 | 2 5/8" | 3" |
| Deck Mark 2 and Bottom Tuck 2 | 1 5/16" | 1 1/2" |
| Deck Mark 3 and Bottom Tuck 3 | 4 3/4" | 5 3/8" |

The nose's third marks go from 3 3/8" to 3 7/16" and the tail's Apex Center from 1 1/16" to 1 1/8": a belly this long just reached
those rails too. Every figure is now the flat board's own, and the card's caption goes back to "From ROCKER & FOIL".

With Deck Profile at 85% on all three sections, center rail:

| | Before | Now |
|---|---|---|
| Tapered Rail Thickness | 2 1/4" | 2 9/16" |
| Apex Thickness | 13/16" | 7/8" |
| Apex Center | 1 1/8" | 1 5/16" |
| Rail Mark 1 | 1 1/2" | 1 3/4" |
| Rail Tuck 1 | 3/4" | 13/16" |
| Domed Deck Band | 6 5/16" | 7 3/16" |

The other marks read as in the first table. The deck side is exactly the flat-bottomed board's, at 85% and at 75%, whatever the
belly's Depth.

A rail that is not Symmetrical, and a Hard Edge tail, still read as they always did.

## RAILS against the litres

494 lifted Symmetrical sections were compared: every one on the 458 boards of plan 01's record, and ten domed boards.

- The most a lift itself adds is 0.021 mm. Vees and bellies are held to 0.02 mm, and to 0.05 mm where a concave is beside them.
- Where a section is further off than that (a pin tail 0.86 mm, a winged tail 0.3 mm, a wide single tuck 0.04 mm), the flat board
  is already that far off, because the litres fit a narrow tail differently. The lift adds nothing to it.
- **With channels,** within an inch of the rail's edge the litres' own drawing is coarse, up to 0.24 mm. It is the same with no lift. The test lets a
  point there match the same board with no channels instead.
- **On very thin boards** (1/2" and 3/4" thick with a 1/2" belly) the foam ends in one clean point before the rail. RAILS and the litres
  put it 0.04 to 1.1 mm apart; the test allows 1/16".
- Channel walls stand straight up under a lifted Symmetrical rail, and no line crosses itself, falls below the cut or passes the deck.

The channels, the thin boards and the domed deck all did what the plan asks; none had to be stopped for. Picture:
`pictures/unusual-boards.png`.

**Litres, 3D and files did not move.** Plan 01's 937-board record passes, its sixteen boards' files match, and no record was made again.

## BOTTOM's note (draft words, for the founder)

> Your Symmetrical rail already rolls deeper than this cut, so it takes no foam off.

Under Depth, in the muted hint style, on a vee or a belly only. The Longboard's Tri-Plane shows it at every Depth. Its belly never does.
On the Fish, Shortboard and Midlength with all rails made Symmetrical, a Tri-Plane shows it up to 1/4" and not at 3/8" or 1/2".

## Deviations from Plan

**1. RAILS calls `liftedUnderside` at each spot.** The plan would have run RAILS' old map for the concave and then added the lift. Plan 01
corrected the litres' rule beside a concave, so RAILS uses that rule itself, sampled at 1/64" or finer.

**2. [Rule 1 - Bug] The deck stayed put.** The old map moved a domed deck by up to 0.13 mm where a concave sits beside a vee. On these
sections the deck is now left alone.

**3. [Rule 1 - Bug] A vee's crease at the stringer was missed by 0.05 mm.** The bottom is now read at the stringer itself too.

**4. The plan expected the Fish's Tri-Plane never to be named.** Up to 1/4" it takes exactly nothing there (0.0000 L; 0.0045 L at 3/8",
0.044 L at 1/2"), so the note shows, and it is true. The test checks the note against the litres at all 32 Depths.

**5. The screen and the paper share one bottom line** (`railBottomDrawn`). Each had its own copy of that search.

**6. The board file preview follows by itself.** `lib/export/brd-fit-preview.ts` was not changed, but its rail rows for a Symmetrical
board with a belly now read the full board too, through the same function.

**7. The domed deck's litres read 69.59 and 70.84 L in the tests, not 69.65 and 70.90.** The test boards carry a recorded copy of the
blank, about 0.07 L under the live one on every board, the flat one included. The change itself is the same.

The 02-PLAN file has stray leftover text before `<plan_check_additions>`. It was ignored.

## Checks

- Unit: 43 files, 2,242 tests after the marks; 30 files, 2,654 tests after the note (the two overlap). All passing. `tsc` and `eslint` clean.
- Browser, passing cases by device:

| | Desktop | iPhone | Android |
|---|---|---|---|
| The new spec | 3 | 3 | 3 |
| Eight BOTTOM and RAILS specs | 41 | 15 | 18 |
| Printing, locks, file kinds, board sizes | 48 | 17 | 15 |
| `brd-fit-preview` | not asked | 15 of 16 | not asked |

- **Five iPhone channel cases failed first,** while another project's browser suite had the Mac at a load over 100. Run alone, twice each, all passed.
- **One case still fails, and it is not from this work:** `brd-fit-preview` b10 wants the blank suggestions within 5 seconds of picking a
  file. It took 13 to 53 seconds here. The app as it stood before plan 01, run in its place, took 15 to 18 and failed the same way three times
  out of three. The fit itself takes the same time before and after. Worth running again on a freshly started Mac before the push.
- Of the eight specs the plan check named, `board-size-walk` puts a lift (a Spiral Vee) under Symmetrical rails, and was run. The rest never
  do: `bottom-screen` and `bottom-metric` use the Shortboard, whose rails are not Symmetrical; `new-board`, `summary-planing`,
  `three-d-show` and `shop-preview` cut nothing in the bottom; `pro-files` cuts only the Fish, whose rails are not Symmetrical.
- **Not run here:** the whole unit suite, the full browser suite, the production build. They are the coordinator's.

## For the founder

1. The note's words, above.
2. Two ideas from planning, not built: the same kind of note for a nose Rail Roll that takes nothing, and a line on RAILS' Symmetrical
   GUIDE card saying the marks are made before the belly.

## Before it goes live

1. The founder runs plan 01's report on production (read only) and looks at the list:
   `CHECK_ENV_FILE=<file> npx --no-install tsx scripts/check-saved-boards.ts --belly-rail-report`. Its last line must say 0.
2. He approves the pictures and the words.
3. Both plans are pushed together. There is no migration.

## Pictures

In `pictures/`: `rails-sheet.png` is the one to look at, made for a phone. Beside it are RAILS before and after, DATA after, the order
form's two pages, BOTTOM's note on a computer and an iPhone, the 3D board from the tail, and the unusual boards.

## Known Stubs

None.

## Commits

- 50b73ba0 feat: RAILS marks a 50/50 rail from the full board, before the belly
- 76f3f312 feat: BOTTOM says when a cut takes no foam off a 50/50 board
- 3859d483 test: a belly on 50/50 rails, walked on a computer and two phones

## Additions, 2026-12-27

The founder: "note wording is good, add the Rail Roll note and GUIDE line". (CONTEXT D-05 to D-07.)

**The Rail Roll note.** Under a nose concave's Rail Roll: "Your Symmetrical rail already rolls deeper than this Rail Roll, so it takes
no foam off." It shows when the whole board is the same with that Rail Roll at 0, the concave kept (`railRollTakesNothing`).

- On the stock Longboard with all rails Symmetrical, it shows up to 13/64" on the Teardrop and goes at 7/32". On the Blended Nose
  Concave it goes at 9/32", on the Slight Single Concave Entry at 1/4".
- Held to the litres at all 32 steps: four presets under three nose concaves, plus a Hard Edge tail, the nose alone, channels, other
  cuts and a 12' board. An ordinary nose rail never shows it.
- At Off Rail 0 the roll has no width, so it takes nothing at any depth. The note shows if the nose rail is Symmetrical. If only
  another rail is, it stays silent, because its reason would be untrue there.
- While a drag runs ahead of the working out, a roll deeper than the last one judged never has the note beside it.
- The Rail Roll row now always sits in its own box, so a note coming or going mid-drag never takes the slider out of the hand.

**The GUIDE line.** RAILS' Symmetrical card ends its How to shape note with "With a belly or a vee, do this on the flat bottom first,
then sand the belly or vee in." Nothing on the card is cut off on a computer, an iPhone or an Android phone.

**Not built:** the same question of a Spiral Vee's Vee Lift. Measured on the four presets with all rails Symmetrical, and with the tail
alone, it always takes some foam: 0.004 L on the Longboard at 1/64", more on the others. It lifts all the way from the stringer,
where the rail's roll does not reach.

Checks: 2,269 unit tests in 24 files; `tsc` and `eslint` clean. Browser: this task's spec, RAILS' GUIDE and the Rail Roll spec, 10 on
the desktop, 6 on the iPhone, 8 on Android, all passing. No recorded figure was made again.

Commits: 174f546d (the note), c0e0f94c (the GUIDE line), 23d95358 (the browser test).

## Self-Check: PASSED

# 261226-skr: belly bottoms on Symmetrical (50/50) rails take the foam off once

Measurements and the rule's exact form: `261226-skr-RESEARCH.md` beside this file. The founder chose from its comparison sheet on
2026-12-26.

## Decisions (the founder, 2026-12-26)

- **D-01: Rule 1, "once, sanded".** Under a Symmetrical rail, foam comes off once: at each spot the cut's lift or the rail's own
  lower roll wins, whichever goes deeper, and the faint edge where they meet is sanded round. The formula, the sanding amount
  (0.5), the edge cases and the blend between a Symmetrical station and one that is not are in RESEARCH § 2.
- **D-02: All of them.** Every lift follows the rule: bellies, vees, the Spiral Vee's vee, the Tri-Plane and a nose concave's Rail
  Roll. Concaves and channels stay as they are. He was told that on the stock Longboard the Tri-Plane then changes nothing at any
  depth, and that BOTTOM will say so in a short note.
- **D-03: RAILS marks a Symmetrical rail from the full board, before the cut.** Yes, from full 3". On the Longboard with a 3/8"
  belly: Board Thickness 3", Rail Mark 1 2", Bottom Tuck 3 5 3/8" (from 4 3/4"). RAILS' drawing, its marks, the printed rail
  instructions, the litres and the 3D board must all show the same rail. This reverses "contour before rail shaping" (Phase 17
  D-41) for Symmetrical sections with a lift only; every other section stands as ruled then.
- **D-04 (26-CONTEXT D-15, still binding):** a before-and-after litres list of the live saved boards, which the founder runs
  himself and approves, before this goes live. A read-only flag on `scripts/check-saved-boards.ts`: short board ids, cuts, which rails are
  Symmetrical, litres before and after; never a name, a user id or the connection string.

## Must hold

- A board with no lift, or with no Symmetrical rail, is identical to today to the last digit: litres, RAILS, prints, 3D, .brd, STEP, .dxf.
- The stringer is untouched, no lip, no crease, nothing jumps as a slider moves or along the board.
- Saved boards are never rewritten; only what is worked out from them changes.

## The note on BOTTOM (words approved by the founder, 2026-12-27)

Shown only when a cut takes no foam because the rail's roll is already deeper everywhere. First draft: "Your Symmetrical rail already
rolls deeper than this cut, so it takes no foam off." Which cuts and stations it is judged at is the planner's to settle; it must
never show for a cut at Depth 0, nor for one that still takes foam somewhere.

## Added by the founder, 2026-12-27

His words: "note wording is good, add the Rail Roll note and GUIDE line".

- **D-05: the note's words above are approved** as they stand.
- **D-06: a nose concave's Rail Roll gets the same note,** under its own row: "Your Symmetrical rail already rolls deeper than this
  Rail Roll, so it takes no foam off." Shown only when the whole board reads the same with that Rail Roll at 0, the concave kept.
- **D-07: one more sentence on RAILS' GUIDE,** at the end of the Symmetrical card's How to shape note: "With a belly or a vee, do this
  on the flat bottom first, then sand the belly or vee in."

## Not in this task

- Making a log .brd open with Symmetrical on (the import's choice on a tie). The fit must not get worse on the sample files, nor slow
  enough to trip the iPhone limits.

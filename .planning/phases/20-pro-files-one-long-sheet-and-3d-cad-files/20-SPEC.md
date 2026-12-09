# Phase 20 — Pro Files: One Long Sheet and 3D CAD Files — SPEC

**Status:** the founder's brief, written from his message of 2026-12-07; its own discussion comes when Phase 19's
premium mark exists.
**Branch:** to be decided when it opens (Phase 19 is on `premium-branding`).
**Milestone:** v1.6 — Premium: Your Brand and Pro Files.

## The founder's words (2026-12-07)

> Additionally, as part of the premium features, I'd like to add additional file format outputs. One needs to be a
> file that allows printing on a long single sheet of paper. I've also been asked for 3D files in .dxf and .shp
> files for CAD programs.

Then, the same day: "i meant STEP file." — so `.shp` reads as STEP (`.step` / `.stp`) everywhere below.

## Requirements

1. **One long single sheet.** The full-size template as a single page the board's own length, for a roll printer
   or a print shop's plotter, beside today's Full Sized Template that tiles onto letter paper.
2. **3D files in `.dxf`.** A 3D file of the board a CAD program opens.
3. **3D files in STEP (`.step` / `.stp`).** As asked of the founder by shapers (he first wrote `.shp`; corrected to STEP the same day).
4. **Premium only**, on the same mark Phase 19 sets.

## What is already there

- `lib/export/dxf.ts` writes a wireframe DXF (outline, stringer profile, slices) and `stl.ts`, `xyz.ts` and
  `zip.ts` sit beside it, all tested, since Phase 16; the 3D page no longer offers them (the `.brd` replaced
  them, CLAUDE.md Layout). The board's surface is `boardSections` / `board-surface.ts`, the same foam the litres
  count and the 3D page draws.
- The full-size template is a page description in `components/print-sheets/` drawn by jsPDF; a long page is a
  page size, not a new drawing.

## Ambiguity report — to settle in the discussion

| # | Open point | Why it matters |
|---|------------|----------------|
| A | **STEP, which flavour.** STEP AP203/AP214 as a B-rep solid or surfaces (what Fusion 360, Rhino, SolidWorks and BoardCAD exchange), built from the board's cross-sections; whether the surface is lofted (NURBS) or faceted; which CAD program it is checked in. | A faceted STEP is as poor as an STL to a CAD user; a lofted one is new maths to write and test. |
| B | **"3D .dxf".** A 3D mesh (3DFACE entities) or the Phase 16 wireframe polylines brought back to the 3D page; which CAD program it is checked in (Fusion 360, Rhino, SolidWorks). | Phase 16's wireframe exists; a mesh DXF is new. |
| C | **The long sheet's paper.** Roll widths of 24", 36" or 42" (plotters misprint at the roll's full width; 35.5" on a 36" roll); whether the sheet is the outline alone, half the outline (the template a shaper cuts), or the outline with the rail and rocker; the scale check square. | Decides the page's width and what a print shop is told. |
| D | **Where the buttons live.** SUMMARY beside Print Order Form, the TEMPLATE page, or the 3D page's export. | The 3D page already has one export button and a preview. |

*(Planning note, 2026-12-09: the four numbered requirements above are cited as R1–R4 by the roadmap, the research and the plans — R1 the long sheet, R2 the 3D .dxf, R3 the STEP file, R4 premium only. The locked text is unchanged.)*

## Edge Coverage

To be filled by the planning research (2026-12-09); the placeholder row is replaced by the research's table.

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| (placeholder — the research fills this table) | R1–R4 | unresolved | pending the planning research |

## Prohibitions

To be filled by the planning research (2026-12-09); the placeholder row is replaced by the research's table.

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|---|---|---|---|
| (placeholder — the research fills this table) | R1–R4 | unresolved | pending the planning research |

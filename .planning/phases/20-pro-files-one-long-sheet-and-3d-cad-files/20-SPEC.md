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

Filled by the planning research (20-RESEARCH.md, 2026-12-09).

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| Shortest board, 4'0" | R1, R2, R3 | resolved | Long sheet: 1 page, 584.2 × 1239.2 mm, furniture placed. STEP: 1 valid solid, 158 sections, −0.058% vs litres |
| Longest board, 12'0" | R1, R2, R3 | resolved | Page 1656 × 10,424.69 pt (< 14,400). STEP: 1 valid solid, 350 sections, +0.309%, 19.8 MB. DXF 24.2 MB |
| Widest board, 31" (7'0"+) | R1 | resolved | Curve reaches half-width 393.7 mm; shop slot at 484.2 and square at 513.4 stay clear |
| Swallow tail | R2, R3 | resolved | 14 faces, notch walls carried, crotch split; tip-row fix gives tolerance 4.1e-7 mm |
| Diamond tail | R3 | resolved | 6 faces, valid, +0.134% |
| Squash / square tail with width | R3 | resolved | planar cap face, normal −x |
| Pin / round tail (tip with no width) | R3 | resolved | pole closure, no cap; valid |
| Channels (4, 6, 8) | R2, R3 | resolved | wall strips between rows r, r+1, cut where each wall starts and stops; 4 ch. 51 faces, 8 ch. swallow 168 faces; valid; DXF carries the drawn wall triangles |
| Wings (one, square step) | R1, R2, R3 | resolved | no extra split; pchip follows the step; −0.17% / −0.28%; wing marks on the sheet via `computeTemplateMarks(geometry, placed)` |
| Concaves, vees, bellies | R2, R3 | resolved | in the rings already (`designCrossSectionInput(..., { bottom, board })`); Rolled Vee board proven |
| A board with no name | R1, R2, R3 | resolved | `boardFileStem` gives the stem; `templateNameBlockText` prints `Untitled Board`; the STEP product falls back to `Board` |
| A name with `'` or `"` | R2, R3 | resolved | file names through `boardFileStem`; STEP strings cut to a safe set |
| Metric | R1 | resolved | labels in cm, the square `50.8 mm`, the roll `610 mm`; files are mm regardless |
| Imperial default | R1 | resolved | `24"`, `2"` |
| Free visitor / signed out | R4 | resolved | card and pair `aria-disabled`, one line each; no builder chunk fetched |
| Lapsed account mid-visit | R4 | resolved | takes effect at the next page load (Phase 19's accepted lag) |
| Premium with an unreadable brand | R4 | resolved | `proFiles` true for `unreadable` (`brand-preference.ts:399-402`) |
| A failed dynamic import | R1, R2, R3, R4 | resolved | button returns from `Preparing…` to enabled; the next press retries the import; failure line on error |
| The surface can't be built | R2, R3 | resolved | buttons `disabled`; the existing line under Export .brd File says why |
| The Home Screen app (no `print()`) | R1 | resolved | the long sheet never prints; it downloads |
| iPhone / iPad Safari download | R1, R2, R3 | unresolved | Does a `.pdf`/`.step`/`.dxf` Blob download save, or open a preview? The founder's real-device check (UI-SPEC open item 8) |
| Android download | R1, R2, R3 | resolved | `download` event proven on Playwright's Android project today (`board-lock-screens.spec.ts:786`); bytes read back in e2e |
| WebKit project in Playwright | R1, R2, R3 | resolved | the repo already waits on `download` on the iPhone project (`three-d-export.spec.ts:36`, `:152`) |
| Opened from SUMMARY | R1 | resolved | the same dialog (UI-SPEC "where this contract reads CONTEXT"); the card is the same |
| Speed on a phone (CAD files) | R2, R3 | unresolved | Build in a worker ahead of the tap, or keep it synchronous in the tap? (Open Question 1; Node 0.5–0.9 s at 12'0") |
| File size | R2, R3 | unresolved | Accept STEP 9–21 MB and DXF 11–24 MB? (Open Question 2) |
| Fusion opens the STEP as one solid | R3 | unresolved | The founder's D-02 check on the sample files (OpenCascade proves validity; Fusion not tried) |
| Fusion Upload opens the DXF with layers and mesh | R2 | unresolved | The founder's D-07 check on the sample files |
| A board locked against edits | R1, R2, R3 | resolved | `data-lock-exempt` as Print and Export .brd File are |
| A 12'0" sheet in a PDF viewer | R1 | resolved | 10,424.69 pt < 14,400 (ISO 32000-1 default user space) |

## Prohibitions

Filled by the planning research (20-RESEARCH.md, 2026-12-09).

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|---|---|---|---|
| The long sheet must not call `print()` or take `print-pdf.ts`'s paths | R1 | resolved | `print-paths.test.ts:50-68` (one `.print(` caller) stays green; source test that `build-long-sheet-pdf.ts` and the dialog's download branch contain no `print(` |
| No `25.4` (or `mmToInches` / `inchesToMm` / `formatMark`) in `lib/export/step.ts`, `dxf.ts`, `cad-files.ts` | R2, R3 | resolved | new source test (§ H.3); `units-isolation.test.ts` walks the sheet |
| No raw conversion factor on the long sheet | R1 | resolved | `LONG_SHEET_*` from `inchesToMm` in `template.ts`; ledger entry `converted: true` |
| The CAD files must not carry fins, fin boxes or a stringer plane | R2, R3 | resolved | writers read only `BoardSurface`; `readStep` counts one solid; DXF layers = the four + `MESH` |
| The `.brd` bytes and its preview must not change | R3 | resolved | `brd.test.ts` and `three-d-export.spec.ts` unchanged and green |
| The CAD files must not be built from the `.brd`'s square-tail / no-channels surface | R2, R3 | resolved | test: the STEP of the channelled fixture has channel-wall faces; built from `built.surface` |
| The tiled Full Sized Template and Paper Saver must not change by a byte | R1 | resolved | `template.test.ts` frozen digests and `build-template-pdf.test.ts` green; helpers exported in place, bodies untouched |
| The wireframe layers of the DXF must not change by a byte | R2 | resolved | test: `cncFiles(...).files[0]` up to `ENDSEC` is a prefix of the new file (proven in research) |
| No free-path file may statically import the long-sheet builder, the STEP writer or the CAD DXF builder | R4 | resolved | source test (§ H.1); only `import(` |
| No server, database, Clerk or migration change | R4 | resolved | the premium answer already reaches every page through `useBrand()`; `git diff --stat` shows no `app/api`, `lib/db`, `drizzle` |
| No new `/privacy` sentence and no new stored data | R1–R4 | resolved | files made in the browser from the board on screen (D-18) |
| Nothing under the CAD buttons about anything left out | R2, R3 | resolved | e2e: `[data-three-d-cad-export]` text has no "square", "channel" or "left out" note |
| No done line may quote a typed number | R2, R3 | resolved | counts come from writer returns (`sectionCount`, `sliceCount`, `faceCount`); test reads them back |
| No roll-width chooser | R1 | resolved | one layout constant pair (D-09) |
| No preview of the STEP or DXF | R2, R3 | resolved | D-14; the buttons download directly |
| `[data-three-d-export] [role='status']` must not match more than one element | R2, R3 | resolved | the pair is a sibling block (`three-d-export.spec.ts:118`) |
| No fourth screen switch (no new media query) | R1–R4 | resolved | UI-SPEC § 10; review |
| The premium decision must not be made in the browser | R4 | resolved | `brand-source.test.ts:76-96` unchanged and green |

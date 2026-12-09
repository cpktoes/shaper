# Phase 20: Pro Files — One Long Sheet and 3D CAD Files - Research

**Researched:** 2026-12-09
**Domain:** writing a STEP solid and a mesh DXF by hand (no dependency), a one-page jsPDF template, premium gating on the client
**Confidence:** HIGH for the STEP solid's validity and the long sheet (proven in a CAD kernel and by reading the PDFs back); MEDIUM for Fusion 360's
reading of both CAD files (the founder's check, D-02/D-07); MEDIUM for phone timings (a Node measurement times an assumed factor)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
(Copied from `20-CONTEXT.md` § Implementation Decisions — the text there is authoritative.)

- **D-01:** The STEP file is **one smooth closed solid**: surfaces fitted through the board's cross-sections (the same rings `board-surface.ts`
  builds for the 3D page and the litres), closed into a single solid body a CAD program can measure, section, shell and machine. Not the
  screen's triangles written as faces, and not an open surface body. The surface maths is new, lives in `lib/geometry/` or `lib/export/`
  pure and tested, and reads the board back from the file in its tests the way `readDxf` and `readStl` do.
- **D-02:** **Fusion 360 is the acceptance test** for the STEP file: opens on the founder's Mac as one solid body with no repair, its length,
  width and thickness read as the board's, and its volume agrees with VOLUME's litres to the tolerance the planner names. The founder does it
  before go-live.
- **D-03:** The STEP carries **the bare shaped foam only**: no fins, no fin boxes, no stringer plane.
- **D-04:** The STEP is **true to the board in every detail**: a swallow's notch, the wings, and every BOTTOM cut — concaves, vees, bellies
  and channels with their straight walls. The `.brd`'s square-tail and no-channels rule does not apply; nothing is said under this button about
  leaving anything out.
- **D-05:** The `.dxf` is **one file holding both the wireframe and a mesh**: Phase 16's curves on their layers (`OUTLINE`, `PROFILE-DECK`,
  `PROFILE-BOTTOM`, `SLICES`) plus the board's surface as 3D faces on one more layer (a `MESH` layer named beside the others in `CNC_LAYERS`).
  The R12 writer gains a face entity; the wireframe entries are unchanged so Phase 16's tests still pass byte for byte on their part.
- **D-06:** The `.dxf` follows **D-04's rule, everything true**.
- **D-07:** **Fusion 360's Upload is the acceptance test** for the `.dxf`: opens with its layers, the curves lie on the mesh, the mesh's
  extent reads as the board's. The founder does it before go-live.
- **D-08:** The long sheet draws **the half outline exactly as today's templates do** (stringer to rail, station marks and labels, wing marks,
  tail closure, the name and dims block, the two-inch square), all from `lib/geometry/template.ts`'s existing placements — on one page. No
  rocker, no rail sections, no second half.
- **D-09:** The page is made for **a 24" roll and is 23" wide** (`inchesToMm(23)`), **as long as the board plus its margins**. One layout; no
  chooser of roll widths.
- **D-10:** The long sheet **downloads as a PDF named for the board** (through `boardFileStem`), started inside the tap, saved on iPhone, iPad
  and Android the same way `saveBrdExport` does. A line under its card says so.
- **D-11:** The sheet carries **the scale square and one print line for the shop** (print at 100% on a 24" roll, no fit-to-page, check the
  two-inch square). The tape-together how-to box does not apply. The square's caption follows the chosen system (`2"`, `50.8 mm`).
- **D-12:** The long sheet is **a fourth card in TEMPLATE's Print Template picker**; Full Sized Template stays the default; with this card
  picked the accent button downloads and its label says so.
- **D-13:** **Export STEP File and Export 3D .dxf File sit under Export .brd File on the 3D page**, each its own button, each a download named
  for the board. Export .brd File and its preview are untouched.
- **D-14:** The CAD files **download at once inside the tap**, no preview; the done line names the file saved, quoting nothing it did not count.
- **D-15:** A free shaper sees **the fourth card and the two CAD buttons locked and labelled**. Premium is decided on the server by
  `isPremiumClaims`; a free account's page never receives a way to make the file.
- **D-16:** No code before the founder approves the plan; pictures before each merge; his go before any push; one go-live unless the planner
  proposes two. The full browser suite once before the push; scoped gates per wave.
- **D-17:** Every number in every file is the board's own millimetres from the surface — no conversion in `lib/export/`;
  `lib/units-isolation.test.ts` stays green with the new sheet in its walk.
- **D-18:** `/privacy` needs no new sentence.

### Claude's Discretion
- The STEP flavour's technicalities: AP214 or AP242, how the surfaces are fitted, how the nose and tail close, how channels' straight walls are
  carried, the file's unit and product words; `.step` or `.stp`.
- The mesh layer's name and how fine the DXF mesh is.
- The long sheet's margins, which end of the roll the nose is at, where the name block and the shop line sit, the shop line's words.
- The three buttons' labels and done lines; the premium lines' words; the download file names' suffixes.
- Whether the premium answer reaches the pages through the brand hand-off already built or a smaller one.
- The tolerance the Fusion 360 volume check allows against VOLUME's litres.

### Deferred Ideas (OUT OF SCOPE)
- Previews of the STEP and `.dxf` drawn from their own bytes.
- A 36" roll or a shaper's choice of roll.
- The full outline (both rails) or rocker and rail on the long sheet.
- Fin boxes or a stringer plane in the CAD files.
- Billing (M5).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (20-SPEC.md) | Research Support |
|----|--------------------------|------------------|
| R1 | One long single sheet — the full-size template as a single page the board's own length | § E: a one-page layout that every existing placement function accepts; jsPDF 4.2.1 writes one custom page (MediaBox read back for 4'0", 6'0", 5'10" and 12'0"); built in 1.5–5 ms; pictures made |
| R2 | 3D files in `.dxf` | § D: `3DFACE` records after the polylines; the wireframe proven a byte-for-byte prefix; reader extended and round-tripped; sizes and counts measured |
| R3 | 3D files in STEP | §§ A–C: a hand-written AP214 writer (prototype, about 330 lines, no dependency) whose files OpenCascade 8.0 reads as exactly one valid closed solid for 11 boards, volume within 0.36% of VOLUME's litres |
| R4 | Premium only, on Phase 19's mark | § H: `useBrand()`'s hand-off; a new derived flag (the name `premium` is already taken inside the provider); dynamic import in an effect; source tests; `brandStandIn` e2e |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- **Rule 1:** every formula in `lib/geometry/` (or `lib/export/` for writers), pure (no React, browser, database import), every exported
  function unit-tested; expected values come from the app's own functions, never typed by hand.
- **Rule 2:** metric in the data; every design-value conversion through `lib/geometry/units.ts`; no `25.4` anywhere else; paper sizes from
  `inchesToMm`; the scale square's caption is `2"` / `50.8 mm`; marks in whole mm, dims in cm.
- **Plain English** in everything a shaper reads (commit messages, summaries, done lines).
- **Next.js 16 is not the Next you know:** read `node_modules/next/dist/docs/` before writing code (AGENTS.md).
- `npm run build` only from the main checkout; one `next dev` per checkout; the suite's server on 3100 (`PW_PORT`).
- **Three screen switches** (width → layout, pointer → size, height → short screen), never a fourth; nothing in this phase adds one.
- **Database order rules** — not touched by this phase (nothing stored).
- **GSD workflow:** no repo edits outside a GSD command; plans committed by the planner.

## Summary

The hard part is proven. A STEP AP214 file written by about 330 lines of plain TypeScript, with no dependency, reads in OpenCascade 8.0 as
**exactly one valid, closed solid** for every board tried: the Shortboard, the Fish (swallow), the Longboard (9'0") stretched to 12'0", the
Midlength, a 4'0" board, a diamond tail, a 4-channel board, an 8-channel swallow with a Rolled Vee, and two winged boards. Its volume
sits between −0.28% and +0.31% of VOLUME's litres, and its bounding box matches the board's length and width to a millionth of a millimetre.
The method: every ring of the 3D page's surface shares the same point slots, so each run of the half-section (deck, rail, bottom, each
channel wall, a notch wall) becomes one bicubic B-spline strip through every ring. Strips are cut along the board only where the
topology changes (a swallow's crotch, where a channel starts or stops). The interpolation is a C1 cubic Hermite (pchip) in both
directions. Every edge curve is the same 1D pchip of the same mesh vertices, so neighbouring faces meet exactly. The tips close by the
strips' own rows pinching to a point, the way OpenCascade's own writer does it (shown by a re-export). A plain board is 6 or 7 faces, a
swallow 14, a 4-channel board 51.

The one thing the kernel found wrong, and its fix, is the most useful sentence here. At a tip, the mesh puts 32 rail slots on only
6 distinct points. A surface whose boundary stalls like that gives the kernel wrong parameter-space curves, so the Fish read back with
a 1.885 mm tolerance on its swallow tips. Spreading a repeated row evenly along its own straight edge, before fitting, brings every
board to ≤ 4.5e-4 mm (most to 1e-7).

The 3D `.dxf` is a small change: `3DFACE` records after the polylines. The wireframe part stays a byte-for-byte prefix of today's file,
proven against `cncFiles`. The long sheet is a one-page layout fed to the existing placement functions. jsPDF writes it as one page:
MediaBox 1656 × 10,424.69 pt for a 12'0" board, inside the 14,400-pt limit. It builds in under 6 ms. The costs worth deciding:
- **File size:** the STEP is 9–21 MB and the mesh DXF 11–24 MB.
- **Speed on a phone:** a 12'0" STEP takes 0.5 s and its DXF 0.9 s in Node, which makes a synchronous tap on an iPhone about 1.5–3 s.

**Primary recommendation:**
- STEP: put `lib/export/step.ts` (writer + `readStep`) in the shape of the prototype at
  `/private/tmp/claude-501/s/901488334674/scratchpad/research20/proto/step.ts`. Make it AP214, millimetres, pchip strips, the tip-row fix
  built in, and named `{stem}.step`.
- DXF: give `writeDxf` an optional `faces` argument that writes the screen's triangles on `MESH`.
- Long sheet: one page from a one-page layout, drawn by a third jsPDF module that shares the tiled builder's helpers.
- All three: build the bytes off the tap for the CAD files (Open Question 1), and hand the founder the sample files before the plan is
  approved.

## How every number here was produced

All scripts live in `/private/tmp/claude-501/s/901488334674/scratchpad/research20/proto/`. They are run from the repo root with
`node_modules/.bin/tsx --tsconfig /Users/kontoes/Code/shaper/tsconfig.json <script>`, so they import the repo's own functions through `@/`.
The repo was not copied: a full rsync was refused because it would carry `.env*` files.
- **Boards:** `boards.ts` builds every surface exactly as `components/3d/three-d-screen.tsx:333-340` does:
  `buildBoardSurface({ sections: designCrossSectionInput(geometry, profile, rails, length, { bottom, board }), … })`. The fields come from the
  repo's fixtures:
  - `phase16Boards()`: `shortboard|asis|hard`, `fish|asis|hard`, `longboard|asis|soft`, `midlength|asis|hard`, `shortboard|diamond|hard`.
  - `phase17ChannelBoards()`: `shortboard|hard|flat|4`, `fish|hard|rolled-vee|8`.
  - `phase16WingBoards()`: `wing|shortboard|one`, `wing|shortboard|square`.
  - Stretched boards (`outline.length = inchesToMm(48 | 72 | 70 | 144)`), plus one at `widePointWidth = inchesToMm(31)`. These are research
    boards, not fixtures.
- **Litres and checks:** VOLUME's litres come from `computeCrossSectionVolume(sections).volumeLitres` (`lib/geometry/volume.ts:1890`). Mesh
  litres come from `enclosedVolumeMm3(surface)/1e6`, and `meshCheck` was all zeros for every board.
- **STEP:** `run-step.ts` (writer timed with `performance.now()` around `writeStep` alone, after one warm-up call; Node v24.19.0 on this Mac).
  `check_step.py` (OCP / OpenCascade 8.0 via `cadquery-ocp`, run with `python -I`) reads each file with `STEPControl_Reader` and reports:
  - the number of solids, shells and faces;
  - `BRepCheck_Analyzer.IsValid`, and whether the shell is closed;
  - the volume from `BRepGProp.VolumeProperties`, and the optimal bounding box;
  - the largest edge and vertex tolerance, and how many degenerated edges the reader added.

  `bad_edges.py` found the tip-row failure. `rewrite.py` re-exports a file through OpenCascade's own writer, for comparison.
- **DXF:** `run-dxf.ts` (the `3DFACE` writer, timing, prefix proof against `cncFiles(...).files[0]`, the face reader).
- **Long sheet:** `long-sheet.ts` (the real `nameBlockPlacement`, `howToBoxPlacement`, `scaleSquarePlacement`, `markPlacements`,
  `markLineSegments` and `tailClosureSegments` on a one-page layout; jsPDF 4.2.1 from the repo's `node_modules`). Page count and MediaBox were
  read twice: by a regex over the bytes, and by `pypdf 7.3.1`. The pictures were made with `qlmanage -t -s 3000`.
- **Not measured:** anything on a phone, in Fusion 360, Shape3D or a browser. Those figures are marked as estimates.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Premium answer | Frontend Server (root layout, `isPremiumClaims`) | Browser (`useBrand()`) | Phase 19 D-05: the server decides, the browser is told |
| STEP solid (fit + text) | Browser, pure `lib/export/step.ts` | Web Worker (Open Question 1) | Built from the surface the screen holds; nothing uploaded |
| Mesh DXF | Browser, pure `lib/export/dxf.ts` + `cad-files.ts` | Web Worker (Open Question 1) | Same surface, same rule |
| Long-sheet layout | Browser, pure `lib/geometry/template.ts` | — | Template geometry beside `PAPER_MM` |
| Long-sheet drawing | Browser, `components/template/build-long-sheet-pdf.ts` (jsPDF) | — | Sibling of the tiled builder |
| Download | Browser, one shared `download()` | — | Inside the tap (Safari) |
| Server / database | none | — | No server change; nothing stored (D-18) |

## Standard Stack

No new runtime dependency. Everything is already installed.

| Library | Version (verified) | Purpose | Why |
|---------|--------------------|---------|-----|
| jspdf | 4.2.1 (`node_modules/jspdf/package.json`) | the long sheet's one page | already draws the three templates; a `format: [w, h]` page in mm is proven here |
| (none) | — | STEP AP214 text | hand-written like `brd.ts`, `dxf.ts` and `stl.ts`; about 330 lines in the prototype |
| (none) | — | `3DFACE` | about 12 lines more in `writeDxf` |
| vitest | ^4 (repo) | writer and reader tests | repo standard |
| @playwright/test | ^1.63 (repo) | free/premium e2e with `brandStandIn` | repo standard |

**Dev-only tooling used for this research (NOT for the app):** `cadquery-ocp` (OpenCascade 8.0 Python bindings) and `pypdf 7.3.1`, in a
scratch venv made with `uv`. `cadquery` itself failed to install: `llvmlite` would not build. The plan should not add a Python check to the
suite. The unit tests use `readStep`, and the kernel check stays a research and founder-side step. A tests-only OCCT dependency (for
example `opencascade.js`, about 30 MB of WASM) is possible but not recommended: it is heavy, and Fusion is the real acceptance test.

## Package Legitimacy Audit

No package is installed by this phase. The research venv's `cadquery-ocp` and `pypdf` are scratch-only and never enter `package.json`.

**Packages removed due to [SLOP] verdict:** none. **Packages flagged [SUS]:** none.

## Architecture Patterns

### System Architecture Diagram

```
TEMPLATE / SUMMARY "Print Template" dialog                 3D page (three-d-screen.tsx)
        │ outlineGeometry, marks, dims, system                     │ built.surface (the very surface drawn)
        ▼                                                          ▼
 useBrand() ── proFiles? ──no──► locked card / locked pair (aria-disabled, one line)
        │yes                                                       │yes
        ▼ effect: import("…/build-long-sheet-pdf")                 ▼ effect: import("@/lib/export/cad-files") [or worker]
 computeLongSheetLayout(geometry) ──► existing placements ──► buildLongSheetPdf ──► doc.output("arraybuffer")
                                                                   │
              writeStep(surface) ─► pchip strips ─► Part 21 text   │   cadDxf(surface) ─► wireframe polylines + 3DFACE on MESH
                                                                   ▼
                                     shared download(name, bytes, type)  (inside the tap; hidden <a download>)
                                                                   ▼
                     {stem}-long-sheet.pdf   ·   {stem}.step   ·   {stem}-3d.dxf   →  print shop / Fusion 360
```

### Recommended Project Structure
```
lib/export/step.ts              # writeStep(surface, name) → { text, sectionCount, faceCount }; readStep(text) (tests)
lib/export/step.test.ts
lib/export/dxf.ts               # writeDxf(polylines, faces = []) + DxfFace; readDxf gains faces
lib/export/cad-files.ts         # cadDxf(surface, name), cadStep(surface, name) → bytes + counts + file names (or inside cnc-files.ts)
lib/geometry/template.ts        # LONG_SHEET_* constants, computeLongSheetLayout, longSheetCaption, longSheetSquareCaption, longSheetShopLines
components/template/template-drawing.ts   # the tiled builder's private helpers lifted (or exported in place)
components/template/build-long-sheet-pdf.ts
components/download.ts          # one download() for .brd, board file, and the three new files
```

### Pattern 1: one strip per run, cut only where the topology changes (STEP)
**What:** each face is `grid[i][j]` of mesh vertex indices (i = ring, j = slot within a run). Right side: slots ascending. Left side: slots
reversed, so `Su × Sv` points out of the foam on both sides; the mesh's own winding (`board-surface.ts:438-442`) proves the direction.
Patches along the board are cut where a span's signature changes: notch walls present, or which channel walls have height.
**Splits across:** `[0, 47 (deck/rail = the apex, the outline line), 78 (BOTTOM_EDGE), each channel wall row r and r+1, last]`. On a swallow,
notch-wall strips use `ring.walls.right/left`.
**Edges:** keyed by the de-duplicated vertex-index sequence, so the two faces of every edge find the same entity, and a reversed match
gives `ORIENTED_EDGE … .F.`. A sequence that de-duplicates to one point is a pole and is left out of the loop.
**Caps:** only a ring with width (a squash or square tail). That cap is a `PLANE` with axis ∓x, bounded by the across-edges of every strip
at that ring.

### Pattern 2: pchip both ways, written exactly as a B-spline
Along the board the parameter is the station (mm), and across it is the slot index. The tangents are Fritsch–Carlson per component, so
nothing overshoots at a wing's step. Each 1D run becomes a degree-3 B-spline: control points `P0, a0, b0, a1, b1, …, P_{n-1}` with
`a_k = P_k + h·m_k/3` and `b_k = P_{k+1} − h·m_{k+1}/3`. The knots are the parameters, multiplicity 4 at the ends and 2 inside (exactly
C1). For the surface: rows along x first, then each control row across. Its boundary iso-curves are therefore exactly the edge curves,
with no tolerance gap.

### Anti-Patterns to Avoid
- **Global cubic interpolation along the board:** rings at a wing's square step stand a hair apart with different widths, and a global C2
  fit rings (oscillates) there. pchip does not.
- **Feeding a tip's repeated slots straight into the fit:** this is the 1.885 mm failure. Spread the row first (`regularRow` in the
  prototype).
- **Writing a degenerate `EDGE_CURVE` at a pole:** OpenCascade's own writer omits it (a 3-edge loop; `rewrite.py` output). Ours does the
  same, and the reader adds its own degenerated edges.
- **Building the STEP from the `.brd`'s square-tail / no-channels surface** (`three-d-screen.tsx:484-492`): D-04 forbids it.
- **One `PRODUCT` name with unescaped characters:** the board's name goes only into quoted STEP strings, cut to a safe set
  (`[A-Za-z0-9 .\-_]`, ≤ 80 characters), as `boardFileStem` does for the file name.

## Don't Hand-Roll / Do Hand-Roll

| Problem | Decision | Why |
|---------|----------|-----|
| STEP Part 21 text | **Do hand-roll** (pure TS) | about 330 lines, no WASM, synchronous, testable; OpenCascade accepts it as written |
| Surface fitting | **Do hand-roll** pchip → B-spline (about 60 lines) | exact, local, no overshoot; no JS NURBS library needed |
| Validating STEP in CI | **Don't hand-roll a B-rep checker** | `readStep` checks structure (counts, closure by edge use, box, unit); the kernel check is the research's and the founder's |
| Download | **Don't re-write** | lift `export-cnc.ts:14-25` into one shared module |
| Long-sheet placement maths | **Don't write new placement code** | the six existing functions place everything on a one-page layout (§ E2) |
| PDF | **Don't hand-roll** | jsPDF 4.2.1 |
| Page-size read-back in tests | **Do hand-roll** | a `/MediaBox \[([^\]]*)\]` regex over `doc.output()`; jsPDF writes it uncompressed |

**Key insight:** the 3D page's surface already solved the hard topology: shared slots, a welded stringer, swallow walls, channel rows and
tip edges. The STEP writer only has to read that topology, never invent it.

## Answers by question

### A. The STEP solid

**Flavour:** AP214, `FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'))`. That is the exact string OpenCascade 8.0's own writer
emits (seen in `rewrite.py`'s output) [VERIFIED: OCC rewrite of our file]. Fusion imports STEP `.ste/.step/.stp` on all licences
[CITED: help.autodesk.com/cloudhelp/ENU/Fusion-Import/files/TPD-SUPPORTED-FILE-FORMATS.htm]. The Fusion blog describes AP214 as a supported
progression of AP203 [CITED: autodesk.com/products/fusion-360/blog/import-step-file-into-fusion-360/]. AP242 buys nothing for a bare
solid. Use the `.step` extension (UI-SPEC call 10).

**The entity graph (as written and accepted):**
- Header: `FILE_DESCRIPTION(('Shaper Assistant board, bare foam'),'2;1')`; `FILE_NAME('{name}.step','{ISO time}',(''),(''),'Shaper Assistant','Shaper Assistant','')`; `FILE_SCHEMA` as above.
- Geometry and topology, bottom up:
  - `CARTESIAN_POINT`, `B_SPLINE_CURVE_WITH_KNOTS('',3,(…),.UNSPECIFIED.,.F.,.F.,(mults),(knots),.UNSPECIFIED.)`, `VERTEX_POINT`,
    `EDGE_CURVE('',#v1,#v2,#curve,.T.)`, `ORIENTED_EDGE('',*,*,#edge,.T.|.F.)`, `EDGE_LOOP`, `FACE_OUTER_BOUND('',#loop,.T.)`.
  - `B_SPLINE_SURFACE_WITH_KNOTS('',3,3,((…),…),.UNSPECIFIED.,.F.,.F.,.F.,(umults),(vmults),(uknots),(vknots),.UNSPECIFIED.)`, or for a cap
    `PLANE('',#AXIS2_PLACEMENT_3D)`; then `ADVANCED_FACE('',(#bound),#surface,.T.)`.
  - `CLOSED_SHELL`, `MANIFOLD_SOLID_BREP('{name}',#shell)`.
- No `SURFACE_CURVE` / `PCURVE` is written; OpenCascade computes its own. OCC's writer adds them, so a control file with them is in the
  samples (Open Question 3).
- Context:
  - `(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))`, plane-angle radian, steradian;
    `UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-03),#mm,'distance_accuracy_value','confusion accuracy')`;
    `(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#u))GLOBAL_UNIT_ASSIGNED_CONTEXT((#mm,#rad,#sr))REPRESENTATION_CONTEXT(…))`.
  - `ADVANCED_BREP_SHAPE_REPRESENTATION('{name}',(#origin,#solid),#ctx)`.
  - `APPLICATION_CONTEXT('core data for automotive mechanical design processes')`,
    `APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#ac)`, `PRODUCT_CONTEXT`, `PRODUCT`,
    `PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,…)`, `PRODUCT_DEFINITION_FORMATION`, `PRODUCT_DEFINITION_CONTEXT('part definition',…,'design')`,
    `PRODUCT_DEFINITION('design','',…)`, `PRODUCT_DEFINITION_SHAPE`, `SHAPE_DEFINITION_REPRESENTATION`.
- Reals always carry a decimal point (`0.`, `12.5`); 6 decimals.

**Face decomposition:** yes, one strip per run is right, and it keeps every sharp line an edge: the bottom edge (row 78), the channel walls'
top and foot, the notch walls' corners, and the apex line (row 47, which reads in CAD as the outline). Measured face counts:

| Board | Faces | Why |
|-------|-------|-----|
| Shortboard (squash tail) | 7 | deck/rail/bottom × 2 + the tail cap |
| Midlength, diamond (tips with no width) | 6 | no cap |
| Longboard 9'0", 12'0", 4'0" | 7 | |
| Fish (swallow) | 14 | notch patch: deck/rail/bottom/wall × 2; after the crotch: 6 |
| Shortboard, 4 channels | 51 | the bottom split at 2 walls per side; cut along the board where each wall starts and stops having height |
| Fish, 8 channels, Rolled Vee | 168 | 4 walls per side × the notch × wall starts and stops |
| Winged (one, square) | 7 | **no split needed at the wing**: the rings already stand at the step (`surfaceStations`, `board-surface.ts:224-238`), and pchip follows the step without overshoot (bounding-box widths exact) |

**How the tips close:** by pinching. At a tip with no width, the deck and bottom rows collapse to a point (a pole; the edge is left out, so
the face has 3 edges) and the rail row is the tip's vertical edge. The right and left rail faces share that edge, and at a swallow's prong
the rail and the notch wall share it. OpenCascade accepts this as written, adds 4–44 degenerated edges itself on reading, and reports
valid. Its own re-export writes the same 3-edge loops [VERIFIED: `Shortboard-OpenCascade-rewrite-control.step`, 13 `EDGE_CURVE`s like
ours]. A tail with width gets a planar cap. Whether Fusion accepts poles without repair is the founder's D-02 check. Poles are a standard B-rep
construct, so confidence is MEDIUM–HIGH.

**Degree and fitting:** cubic both ways, interpolating every ring and every slot (so the solid passes through every vertex of the drawn mesh),
pchip with knots at the stations (mm) and the slot indices. Between rings the surface is the C1 cubic through the neighbouring rings, never
the mesh's straight chords. That is why the solid's litres sit a little above the mesh's on most boards (+0.004% to +0.36%). Ring counts
(measured, `surface.rings.length`):

| Board | Length (mm) | Rings |
|-------|-------------|-------|
| Shortboard | 1879.6 | 210 |
| Fish | 1727.2 | 198 |
| Midlength | 2184.4 | 239 |
| Longboard | 2743.2 | 278 |
| 4'0" | 1219.2 | 158 |
| 12'0" | 3657.6 | 350 |

These counts are more than the brief's "about 150 / 290" because rings are added at the 12" stations, the tail roll (14), the blends and the wings.

### B. Proven (OpenCascade 8.0 via OCP)

Every file below read as **1 solid, 1 shell, BRepCheck valid, shell closed**. "Tol" is the largest edge tolerance after reading, and "deg" is
the number of degenerated edges the reader added at the poles.

| Board | Sections | Faces | Size | Build (Node) | Tol / deg | Solid L | VOLUME L | Mesh L | Solid vs VOLUME | Solid vs mesh | Box L × W × H (mm) | App L × W |
|-------|---------:|------:|-----:|-------------:|-----------|--------:|---------:|-------:|----------------:|--------------:|--------------------|-----------|
| Shortboard | 210 | 7 | 12.0 MB | 338 ms | 1e-7 / 4 | 29.594 | 29.612 | 29.599 | −0.060% | −0.018% | 1879.60 × 476.25 × 118.28 | 1879.60 × 476.25 |
| Fish (swallow) | 198 | 14 | 11.5 MB | 345 ms | 4.1e-7 / 8 | 34.648 | 34.645 | 34.631 | +0.010% | +0.050% | 1727.20 × 514.35 × 124.92 | 1727.20 × 514.35 |
| Longboard 9'0" | 278 | 7 | 16.1 MB | 572 ms | 1e-7 / 4 | 73.487 | 73.567 | 73.530 | −0.110% | −0.059% | 2743.20 × 571.50 × 128.65 | 2743.20 × 571.50 |
| Longboard 12'0" | 350 | 7 | 19.8 MB | 507 ms | 1e-7 / 4 | 87.743 | 87.473 | 87.426 | +0.309% | +0.362% | 3657.60 × 571.50 × 131.70 | 3657.60 × 571.50 |
| Shortboard 4'0" | 158 | 7 | 8.7 MB | 201 ms | 1e-7 / 4 | 20.375 | 20.387 | 20.378 | −0.058% | −0.012% | 1219.20 × 476.25 × 69.72 | 1219.20 × 476.25 |
| Midlength | 239 | 6 | 13.8 MB | 347 ms | 1e-7 / 8 | 49.388 | 49.398 | 49.386 | −0.021% | +0.004% | 2184.40 × 539.73 × 114.87 | 2184.40 × 539.75 |
| Shortboard diamond | 208 | 6 | 11.9 MB | 292 ms | 1e-7 / 8 | 30.227 | 30.187 | 30.175 | +0.134% | +0.173% | 1879.60 × 476.25 × 118.28 | 1879.60 × 476.25 |
| Shortboard 4 channels | 210 | 51 | 13.2 MB | 440 ms | 4.2e-4 / 22 | 29.220 | 29.232 | 29.217 | −0.038% | +0.011% | 1879.60 × 476.25 × 118.28 | 1879.60 × 476.25 |
| Fish 8 ch. Rolled Vee | 198 | 168 | 13.4 MB | 359 ms | 4.5e-4 / 44 | 34.022 | 34.020 | 34.005 | +0.005% | +0.049% | 1727.20 × 514.35 × 124.92 | 1727.20 × 514.35 |
| Shortboard one wing | 236 | 7 | 13.5 MB | 343 ms | 1e-7 / 4 | 29.513 | 29.564 | 29.555 | −0.173% | −0.141% | 1879.60 × 476.25 × 118.28 | 1879.60 × 476.25 |
| Shortboard square wing | 224 | 7 | 12.8 MB | 286 ms | 1e-7 / 4 | 29.435 | 29.518 | 29.510 | −0.280% | −0.252% | 1879.60 × 476.25 × 118.28 | 1879.60 × 476.25 |

(The "H" in the box is the whole rocker plus thickness, as it should be, since z = 0 is the lowest point of the bottom.)

**What the kernel refused, and the fix:** the first Fish file read as valid but with a **1.885 mm** tolerance on the two swallow-tip edges
(x = 0, y = ±127, z 50.47 → 63.17). At a tip, the mesh's rail run puts 32 slots on 6 distinct points (`tipEdge`, `board-surface.ts:253-262`).
The fitted surface's boundary then stands still over whole parameter intervals, and the kernel's projection of the edge onto it becomes
ill-defined. **Fix:** before fitting, any row with repeated vertices (always a straight tip edge) is spread evenly along its own polyline.
The Fish dropped to 4.1e-7 mm and every other board stayed at or under 4.5e-4 mm. The channelled boards' 4e-4 mm comes from channel walls
that pinch to nothing where a channel starts and ends. It is under the file's own 1e-3 mm uncertainty.

**Recommended tolerance for the founder's Fusion check (D-02):** **within 0.5% of VOLUME's litres**. The worst measured is +0.36% against the
mesh and +0.31% against VOLUME, so 0.5% leaves margin. The same bound goes in the unit test as a check of the control net's box and of litres
by `enclosedVolumeMm3` of a sampled tessellation (Open Question: the planner may decide the unit test asserts structure only and leaves volume
to the kernel and Fusion).

**Sample files for the founder** (all in `/private/tmp/claude-501/s/901488334674/scratchpad/research20/samples/`): `Shortboard.step`,
`Fish-swallow-.step`, `Longboard.step`, `Longboard-12ft.step`, `Shortboard-4ft.step`, `Midlength.step`, `Shortboard-diamond.step`,
`Shortboard-4-channels.step`, `Fish-8-channels-rolled-vee.step`, `Shortboard-one-wing.step`, `Shortboard-square-wing.step`, plus
`Shortboard-OpenCascade-rewrite-control.step` (our Shortboard re-exported by OpenCascade, with pcurves): a control, in case ours fails
in Fusion and this one opens.

Not tried: opening any file in Shape3D X or Fusion 360.

### C. `readStep(text)` for the tests

Prototype in `proto/step.ts`. The reader parses `^#(\d+)=(.*);$` lines and returns:
- `counts` by entity type, and `entityCount`;
- `shellFaces` (references in `CLOSED_SHELL`);
- `box` over every `CARTESIAN_POINT` (the control net's box);
- `unitMm` (the `LENGTH_UNIT … SI_UNIT(.MILLI.,.METRE.)` complex entity is present);
- `product` (the `PRODUCT` name) and `schema` (the `FILE_SCHEMA` string).

**Round-trip assertions, on the preset boards plus the swallow, channel and wing fixtures:**
1. Exactly one `MANIFOLD_SOLID_BREP`, one `CLOSED_SHELL`, `shellFaces === faceCount` returned.
2. **Closed by construction:** every `EDGE_CURVE` id is referenced by exactly two `ORIENTED_EDGE`s, once `.T.` and once `.F.`. This is the
   structural form of "watertight, consistently wound" — the same idea as `meshCheck`.
3. Every `EDGE_CURVE`'s two `VERTEX_POINT`s equal (exactly) vertices of `surface.positions`.
4. The control-net box contains the surface's own box and stays within a few mm of it: x 0 → length, |y| ≤ width / 2 + ε.
5. The unit is mm, the schema is AP214, the product name is the safe name.
6. Face counts: 7 for the Shortboard, 14 for the Fish, 6 for the Midlength (and pin by fixture label, not typed: compute it from the split rule).
7. `sectionCount === surface.rings.length`.
8. Every line ends `;` and every `#ref` resolves.
9. Byte-stable: the same board gives the same text, with an injected timestamp.

**Done-line counts:** `sectionCount` = the rings fitted through (210 Shortboard, 198 Fish, 278 Longboard, 350 at 12'0"). UI-SPEC's
"One solid from {n} cross-sections" quotes that figure. Note: it is not the CNC "slices" count (50 on every board, the litres stations).

### D. The 3D .dxf

**Record (R12, ENTITIES section, after the POLYLINE/VERTEX/SEQEND records):**
```
0 3DFACE
8 MESH
10 x1  20 y1  30 z1
11 x2  21 y2  31 z2
12 x3  22 y3  32 z3
13 x3  23 y3  33 z3      ← a triangle repeats its third corner as the fourth
```
Each group code and value goes on its own line, CRLF, with numbers through `formatMm` (3 decimals), like the polylines. Group 70
(invisible edges) is left out. The prototype is `writeDxf2(polylines, faces = [])` in `proto/dxf-mesh.ts`. With `faces` empty its loop
writes nothing, so today's output is unchanged. [ASSUMED: the DXF R12 reference's 3DFACE group codes 10–13/20–23/30–33 and the
triangle-repeats-fourth-corner rule are from training knowledge; Autodesk's online DXF reference was not fetched this session — low risk,
the founder's Fusion Upload proves it.]

**Layer:** `MESH`, added as `CNC_LAYERS.mesh` beside `OUTLINE`, `PROFILE-DECK`, `PROFILE-BOTTOM`, `SLICES` (`cnc-files.ts:39-44`).

**Measured** (`run-dxf.ts`; every face is one screen triangle):

| Board | Triangles = faces | Slices | Size | Build (Node) | Wireframe alone |
|-------|------------------:|-------:|-----:|-------------:|----------------:|
| Shortboard | 84,446 | 50 | 14.6 MB | 586 ms | 0.72 MB |
| Fish | 79,604 | 49 | 13.8 MB | 465 ms | 0.71 MB |
| Longboard 9'0" | 111,918 | 50 | 19.3 MB | 731 ms | 0.74 MB |
| Longboard 12'0" | 141,006 | 50 | 24.2 MB | 940 ms | — |
| Shortboard 4'0" | 63,438 | 50 | 11.0 MB | 378 ms | — |

**Byte-identical wireframe:** for all four boards checked, today's zip `.dxf` from `cncFiles(surface, name).files[0]`, up to its final
`0/ENDSEC`, is a byte-for-byte prefix of the new file (`wireframeBytePrefix: true`). The Phase 16 tests stay green: `writeDxf(polylines)`
with no faces is unchanged.

**Round trip:** `readDxfFaces` read back as many faces as were written, all on `MESH`, each fourth corner equal to its third, and every corner
within 0.0005 mm of its surface vertex (3-decimal rounding).

**Fineness:** keep the screen's triangles. They are D-06's "true" (every notch, wing and channel wall exactly as drawn), the size is
11–24 MB, and the file is made locally with no upload. A coarser set (every other ring) would cut it about 4× but drop the rings that make
the wings and channel ends exact. Fusion cannot convert a mesh over about 10,000 elements to a B-rep
[CITED: autodesk.com/support/technical/article/How-to-insert-a-mesh-body-into-Fusion-360, via search summary], so even a 4× coarser mesh
(about 20–35k) would not reach that. The STEP is the file for a solid, the DXF mesh is for seeing and lofting.

**Fusion's Upload:** a forum answer says 3D DXFs import through the Data Panel's Upload, mesh faces arrive as a mesh body, and sketches with
thousands of 3D lines are slow [CITED: forums.autodesk.com/t5/fusion-support/how-can-i-open-3d-dxf-files-in-fusion-360/m-p/8016407;
forums.autodesk.com/t5/fusion-design-validate-document/3dpoly-import-in-fusion/m-p/12921612]. One Autodesk reply says 3D surface geometry in a
DXF was unsupported, while a later user reports it imports. **Unverified for `3DFACE` specifically; this is the founder's D-07 check.**
Sample files: `Shortboard-3d.dxf`, `Fish-swallow--3d.dxf`, `Longboard-3d.dxf`.

**Done-line counts:** `sliceCount` from `boardSlices` (49–50), and `faceCount` = `surface.triangleCount`, for example
`The curves, 50 slices and 84,446 faces`.

### E. The long sheet

**(1) jsPDF custom page:**
`new jsPDF({ unit: "mm", format: [584.2, h], orientation: "portrait" })` wrote **one page** every time. These MediaBox figures come from pypdf:

| Board | Page (mm) | MediaBox (pt) |
|-------|-----------|---------------|
| 4'0" | 584.2 × 1239.2 | 1656 × 3512.69 |
| 6'0" | 584.2 × 1848.8 | 1656 × 5240.69 |
| 5'10" Fish | 584.2 × 1798.0 | 1656 × 5096.69 |
| 12'0" | 584.2 × 3677.6 | 1656 × **10,424.69** |

All are inside the **14,400-unit (200 in) per side** limit that ISO 32000-1 sets for default user space (PDF 1.6 added `UserUnit` to go
further). Acrobat may crop pages beyond it [CITED: community.adobe.com/t5/indesign/maximum-width-of-a-pdf/td-p/9217372 — forum, quoting the
spec; MEDIUM]. Preview and Chrome were not tested. 12'0" is 72% of the limit, so nothing in the app's range (`BOARD_LENGTH_RANGE_IN` max 12'0")
can exceed it. Each file is about 20 KB.

**(2) A one-page layout:** none of the six placement functions reads `layout.paper`. The only reads of `layout.paper` are in the dialog's
diagram sizing (`export-preview-dialog.tsx:133`, `:163`).
- **Recommendation:** leave `TemplateLayout` and `computeTemplateLayout` untouched. Narrow the placement functions' parameter type to what they
  read, `Pick<TemplateLayout, "pages" | "rows" | "overlap">`, the way `tailClosureSegments` already takes a structural slice
  (`template.ts:707-709`).
- `computeLongSheetLayout(geometry)` then returns `{ width, height, layout }`, where `layout` is that slice: one page, `stationRange [0, length]`,
  `halfWidthRange [0, 564.2]`, `rows 1`, `overlap 0`.
- This is a type-only change, so the frozen digests cannot move. Widening `paper` to `PaperSize | "long-sheet"` would force guards into
  `PAPER_MM[layout.paper]`.

Run on the real functions, for both systems (the prototype hard-codes `paper: "letter"` only because the type still demands it):

| Board | Name block (inside the outline) | Shop slot 80 × 10 | Square | Curve's widest half (mm) | Free to the right margin |
|-------|-------------------------------|--------------------|--------|-------------------------:|--------------------------|
| 4'0" Shortboard | top 1123.2, x 4, h 25.6 (Imp) / 21.4 (Met) | outboard, top 1160.4, x 484.2 | corner, top 1219.2 (nose station), x 513.4 | 238.1 | yes |
| 6'0" Shortboard | top 1690.8, x 4 | outboard, top 1770.0, x 484.2 | corner, top 1828.8, x 513.4 | 238.1 | yes |
| 5'10" Fish | top 1712.0, x 4 | outboard, top 1719.2, x 484.2 | corner, top 1778.0, x 513.4 | 257.2 | yes |
| 12'0" Longboard | top 3632.6, x 4 | outboard, top 3598.8, x 484.2 | corner, top 3657.6, x 513.4 | 285.8 | yes |
| 12'0" × **31"** | top 3645.6, x 4 | outboard, top 3598.8, x 484.2 | corner, top 3657.6, x 513.4 | 393.7 | yes (484.2 − 393.7 = 90.5 mm) |

- Coordinates are in the board's frame: station from the tail, half-width from the stringer. The printable right edge is 564.2.
- `markPlacements` put every mark on page 0 with labels such as `Nose 12" — 11 7/16"` / `Nose 30.5 cm — 29.1 cm`, `Tail Block — 4"` /
  `10.2 cm`, and `Wide point — 31"`.
- `tailClosureSegments` gave one segment on every board.
- So UI-SPEC § 2 holds: the name block sits inside near the nose, the square in the top-outward corner, the shop line under it, and none
  touches the curve or another.
- Shop-slot candidate: `top − SQUARE − 8 mm` (the tiled `HOWTO_BOX_TOP_GAP_MM`), which equals the square's caption footprint
  (`SCALE_SQUARE_FOOTPRINT_HEIGHT_MM` = 50.8 + 5 + 3).
- **Watch:** Metric's caption wraps to two 8 pt lines, the lower baseline at 6.4 mm (`build-template-pdf.ts:129`). The planner's test must
  use `scaleSquareCaptionRects` against the shop slot's rect, as the tiled tests do.

**(3) The tiled builder's private helpers** (`components/template/build-template-pdf.ts`):
- `stationToY :213`, `halfWidthToX :220`, `pointsForPage :227`, `drawOutlineCurve :243`, `scaleSquareRect :321`, `drawScaleSquare :356`,
  `drawMarks :484`, `drawTailClosure :572`, `drawNameBlock :1021`, `resolvePageZeroNameBlock :921`.
- The private constants: `SCALE_SQUARE_MM :95`, line weights `:96-99`, `SCALE_SQUARE_FOOTPRINT_HEIGHT_MM :138`, `NAME_BOX_*` `:139-162`,
  `MARK_*` `:166-184`.
- Already exported: `drawScaleSquareCaption :412`, `scaleSquareCaptionText :351`, `templateMarkLabelText :463`, `nameBlockContent :881`,
  `templateNameBlockText :776`, `wrapTextToWidth :623`.
- **Cheapest safe route:** add `export` to the helpers and constants in place and import them from `build-long-sheet-pdf.ts`. A moved helper
  re-imported is the same code, but in-place export is a zero-diff body. The frozen digests in `template.test.ts` and the jsPDF byte tests in
  `build-template-pdf.test.ts` stay green because no body changes.
- `drawScaleSquare` hard-codes `scaleSquareCaptionText(system)` (`…before taping`). The long sheet needs `…before cutting`, so give it an
  optional caption argument (defaulting to today's), or have the long builder call `drawScaleSquareCaption` itself.
- The two page-0/paper-bound wrappers, `templateHowToBoxPlacement :1150` and `templateScaleSquarePlacement :1166`, build
  `new jsPDF({ format: paper })` and use `templatePageBoxes(layout)[0]`. Leave them alone and add `longSheetFurniture(options)` beside them,
  returning the same three placements for the long page (the test seam).

**(4) Pictures:** these were rendered by `qlmanage`.
- `/private/tmp/claude-501/s/901488334674/scratchpad/research20/samples/Shortboard-6ft-long-sheet.pdf.png` shows nose at the top, the dashed
  stringer down the left margin, the four marks, the name block inside near the nose, the square top-right, and the shop line under it.
- `…/Longboard-12ft-31in-wide-long-sheet-metric.pdf.png`.
- The PDFs sit beside them (both systems, five boards).

**(5) Speed:** the build (layout, placements, drawing and `output("arraybuffer")`) takes 1.5–5.3 ms in Node.

### F. The download on every device

Today every file goes through the hidden `<a download>` on a Blob URL, clicked synchronously and revoked after 60 s
(`components/3d/export-cnc.ts:14-25`; a duplicate is in `components/setup/board-file-download.ts`).
- The order form is different: it opens a tab inside the tap and fills it after the fonts arrive (`print-order-form.ts`, 261202-v6c — the
  Home Screen app ignores `print()`, hence PDFs).
- The long sheet, STEP and `.dxf` all take **the `download` path**: the bytes made synchronously, then `download(name, bytes, type)` with
  `application/pdf`, `application/step` (or `application/octet-stream`; Open Question 4) and `application/dxf` /
  `application/octet-stream`.
- Not `jsPDF.save()`: it uses its own FileSaver path and a name the builder doesn't control.
- On iOS a downloaded PDF may open in Safari's Quick Look preview instead of going straight to Files. [ASSUMED — no current Apple source was
  read; this is the founder's real-device check, UI-SPEC open item 8.]
- **Dynamic import seam:** Phase 19's pattern is `YourBrand`, now at `components/brand/your-brand.tsx`, not `components/settings/` as the
  brief says. It uses `next/dynamic` for the section (`:24-26`) plus an effect that preloads with `void import("./your-brand-section")` when
  premium (`:37-40`).
- For a *function*, not a component, the equivalent is an effect keyed on the flag: `import("…").then(m => { ref.current = m })`. The tap
  calls `ref.current.build…()` synchronously, and while `ref.current` is null the button is `disabled` with `Preparing…`.
- A free page's bundle gains nothing static. Next splits each `import()` into its own chunk, which is fetched only when the effect runs.
  [VERIFIED pattern in repo: `open-board-file.tsx:140` `await import("@/lib/export/brd-look")`.]

### G. Speed on a phone (D-14, UI-SPEC open item 9)

| Build in Node (this Mac) | Measured | ×3 phone estimate [ASSUMED factor] |
|--------------------------|---------:|---------------------------------------:|
| Long sheet | 1.5–5.3 ms | < 20 ms |
| STEP 12'0" | 507 ms | about 1.5 s |
| STEP 9'0" | 572 ms | about 1.7 s |
| DXF mesh 12'0" | 940 ms | about 2.8 s |

The ×3 factor is an assumption: single-thread JS on an A-series iPhone is typically 1.5–3× slower than an Apple-silicon Mac under Node, and
the upper end was taken. The surface itself is already built (memoised, `three-d-screen.tsx:333-354`).

The **long sheet** is safely synchronous in the tap. The **CAD files** are not: a 1.5–3 s frozen main thread inside a tap is bad UX. The
download may also outlast WebKit's activation window. WebKit moved transient activation to 5 s [CITED: bugs.webkit.org/show_bug.cgi?id=239832],
but it keeps a 1 s limit for forwarding a gesture through async work [CITED: webkit.org/blog/13862/the-user-activation-api/ and bug 239832
discussion], and a long synchronous handler's behaviour on iOS is unproven.

**Recommendation (Open Question 1):** build the CAD bytes **ahead, in a module Worker**, when the 3D page is premium and the surface is ready.
Hold `{ stepText, dxfText, counts }` keyed on the surface, and have the tap only call `download()` on cached bytes: synchronous, instant,
inside the gesture.
- **Prior art:** `components/setup/open-board-file.tsx:150-160` creates
  `new Worker(new URL("./brd-look.worker.ts", import.meta.url), { type: "module" })`, falls back to the page (`lookOnPage`) if the worker can't
  start, and keeps a ref.
- The worker can rebuild the surface from the same serialisable design inputs, or receive `positions` / `indices` / `rings` by structured clone.
- Until the bytes arrive the buttons read `Preparing…`, disabled. That is the UI-SPEC's existing "code still arriving" state, extended to
  "file still being made".
- UI-SPEC § 12 told the planner to bring any shortfall to the founder rather than move the build off the tap, so this is a founder question,
  with the numbers above as the reason.

### H. The premium seam and the tests (R4, D-15)

- **Hand-off kinds:** `BrandHandoff = { kind: "locked" } | { kind: "unreadable" } | { kind: "premium"; brand }`
  (`lib/brand-preference.ts:213`, read). `brandHandoffFor` returns `locked` for a non-premium account and `unreadable` only for a premium one
  whose read failed (`:399-402`, read).
- **Name clash:** `BrandProvider` already has a *local* `const premium = handoff.kind === "premium"` (`components/brand-provider.tsx:106`).
  It drives `stored`, `activeBrand` and `bayLogo`, and it is *not* in the context value (`:219-224`). Adding a context field called
  `premium` that is also true for `unreadable` would put two meanings on one word in one file.
- **Recommendation:** add the derived field under its own name, `proFiles: boolean` (`handoff.kind !== "locked"`), computed beside line 106,
  and leave the local alone. Or derive it in a two-line hook (`useProFiles()`) inside `brand-provider.tsx`.
- **Source tests** (in the manner of `components/brand/brand-source.test.ts:76-96` and `:151-158`, which read files with `readFileSync`):
  1. No file under `components/template/` or `components/3d/` and no `app/` route has a *static* `import … from` of
     `components/template/build-long-sheet-pdf`, `lib/export/step` or `lib/export/cad-files`. Only `import(` calls are allowed.
  2. The `lib/premium` / `lib/brand-server` bans stay unchanged.
  3. The new writers contain no `25.4`, no `inchesToMm` / `mmToInches` / `formatMark` (D-17).
- **Playwright:** `brandStandIn(page, choice)` (`e2e/helpers/brand.ts:11-15`, read) sets the cookie before the first `goto`. Any
  `BRAND_STAND_IN_CHOICES` key is premium, and `unreadable` is premium-with-a-failed-read (`lib/brand/brand-stand-in.ts:66-82`, read).
  - **Free** (no cookie): the card has `aria-disabled="true"` and the line; both CAD buttons have `aria-disabled="true"` and
    `aria-describedby` → `[data-three-d-cad-locked]`; clicking produces no download.
  - **Premium** (`wide`): the card downloads `{stem}-long-sheet.pdf`, and both buttons download `{stem}.step` / `{stem}-3d.dxf`. Read the bytes
    back with `readStep` / `readDxf`, as `three-d-export.spec.ts:152` reads the `.brd`.
  - **`unreadable`:** stays unlocked.
  - **Downloads on every project:** the brief expected WebKit/iPhone not to raise Playwright's `download` event. The repo shows it does:
    `three-d-export.spec.ts` waits on `page.waitForEvent("download")` on all three projects (header comment `:36`: "the iPhone project is
    WebKit, so these cases prove it there too"). So assert downloads on desktop, Android and the iPhone project. Playwright's iPhone is desktop
    WebKit emulating a device, not iOS Safari, so the real iPhone/iPad/Home Screen checks remain human (UI-SPEC open item 8).
- **Specs that must keep passing unchanged in meaning:**
  - `three-d-export.spec.ts:118`: `[data-three-d-export] [role='status']` must still match one element. The pair is a sibling *outside*
    that block (UI-SPEC § 5).
  - `board-lock-screens.spec.ts:761-808` `printEveryArtifact`: its three regexes stay; a fourth branch is added for premium (download) and
    for free (assert locked; never click).
  - `e2e/prod/phone-controls-clear-undo.spec.ts`: extend it to the new last row.
  - `e2e/prod/brand-stand-in.spec.ts`: the stand-in is dead in production, so a production page is free; add the card and pair locked there.

### I. Rule 2 and the units ledger (D-17)

- `lib/units-isolation.test.ts` walks `components/summary`, `components/template`, `components/print-sheets` (and `/drawings`), fresh on every
  run (`findPrintSurfaceFiles`, around `:190-225`).
  - So `components/template/build-long-sheet-pdf.ts` is walked automatically.
  - Also add it to `PRINT_SURFACE_DISPLAY_FILES` (`:63-68`, read) as `{ file: "components/template/build-long-sheet-pdf.ts", converted: true }`,
    beside `build-template-pdf.ts` and `lib/geometry/template.ts`. The latter is already listed and will hold the `LONG_SHEET_*` constants
    (`inchesToMm(23)`, `inchesToMm(24)`) and the three word functions.
- `lib/export` and `components/3d` are in no walk, so the new source test in § H.3 is what enforces "no conversion" there.
- In the prototypes, no number in the STEP or DXF is converted. Positions are written as `surface.positions` (mm) through `real()` (6
  decimals) or `formatMm` (3 decimals). The STEP declares `SI_UNIT(.MILLI.,.METRE.)`, and the DXF keeps `$INSUNITS 4` / `$MEASUREMENT 1`
  (`dxf.ts:27-31`).
- **Roll and square wording:**
  - `formatMark(inchesToMm(24), system)` gives `24"` / `610 mm`, and the page width `23"` / `584 mm` (whole mm: `measure-display.ts`
    `formatMark`).
  - `formatCalibrationMark(inchesToMm(2), system)` gives `2"` / `50.8 mm`.
  - The prototype printed `Print at 100% on a 24" roll — turn off "Fit to page."` and `Check the 2" x 2" square with a ruler.`

### J. Prior art and pitfalls

- **From Phase 16 / `.brd` work:**
  - Axes: x along the board with the tail at 0, y across, z up, z = 0 at the lowest bottom point (`board-surface.ts:7-9`). CAD programs take
    the file as is.
  - Files are always built from the drawn surface (never recomputed), named through `boardFileStem` with fixed suffixes, and read back in
    tests.
  - The `.brd`'s square-tail / no-channels compromise (`three-d-screen.tsx:477-492`) must not leak in.

| STEP pitfall | How it shows | Caught by |
|-------------|--------------|-----------|
| Tip slots repeated → surface stalls | kernel tolerance balloons (1.885 mm here) | unit test: every surface row/column fed to the fit has distinct consecutive points (`regularRow` applied) |
| Edge used by one face or three | OCC: shell not closed / not manifold | `readStep` edge-use count = 2, `.T.` once and `.F.` once |
| Inward normals | negative OCC volume or `BRepCheck_BadOrientation` | test: right-side strips ascend in slot, left descend (pinned); sign of the control net's signed volume > 0 |
| Decreasing knot vector (reversed edge built backwards) | invalid B-spline | the writer always builds the curve in increasing parameter and flips `ORIENTED_EDGE` (fixed during the prototype); test: knots strictly non-decreasing |
| Reals without a decimal point / `-0` | some readers refuse | `real()` always writes `.`; test regex over every number |
| Unescaped `'` in a name | breaks the string | the name is cut to a safe set; test with `Fish 5'10"` |
| Forward references | none: Part 21 allows them | — |
| Uncertainty too small | healing grows tolerances | 1e-3 mm written; measured tolerances ≤ 4.5e-4 |
| Pole faces (3-edge loops) | some kernels want a degenerate edge | matches OCC's own writer; **Fusion is the check (D-02)** |
| Long lines | Part 21 has no line-length limit on read; OCC wraps at 80 when writing | not needed |

## Edge Coverage (for the SPEC)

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

## Prohibitions (for the SPEC)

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

## Open Questions (RESOLVED — the founder's rulings, 2026-12-09)

| # | Ruling | Decision |
|---|--------|----------|
| 1 | Build the CAD files ahead in a module Worker; the tap saves cached bytes; `Preparing…` until ready | D-19 |
| 2 | Accept the sizes (STEP 9–21 MB, DXF 11–24 MB); fit every ring, write every triangle | D-20 |
| 3 | The founder tries the samples in Fusion 360 at his convenience; planning proceeds; a refusal becomes a gap plan (parameter-space curves) | D-22 |
| 4 | Volume tolerance 0.5% of VOLUME's litres | D-21 |

Also recorded from this research: the flag is `proFiles` (D-23); the branch is `premium-branding` (D-24).

The questions as they were put:

1. **The CAD files: build ahead in a background worker, or inside the tap?** *Recommended:* build both files in a worker as soon as a premium
   shaper opens the 3D page, show `Preparing…` until ready (a second or two on a phone), then the tap saves instantly. *Cost of the other:* a
   synchronous build freezes the 3D page for an estimated 1.5–3 s on an iPhone for a long board, and may lose Safari's permission to save.
   UI-SPEC § 12 asked that this come to him.
2. **File sizes: accept a 9–21 MB STEP and an 11–24 MB DXF?** *Recommended:* yes. They pass through every vertex the screen draws, are made
   on the phone with nothing uploaded, and are ordinary sizes for CAD. *Cost of the other:* fitting every other ring roughly halves the STEP
   and quarters the DXF, but rounds the wing steps and channel ends that D-04/D-06 say must be true.
3. **Before the plan is approved, open the sample files in Fusion 360** (`Shortboard.step`, `Fish-swallow-.step`,
   `Fish-8-channels-rolled-vee.step`, `Longboard-12ft.step`; then Upload `Shortboard-3d.dxf`). *Recommended:* yes. It is D-02/D-07 done early,
   on files proven valid in OpenCascade. If a STEP needs repair in Fusion and `Shortboard-OpenCascade-rewrite-control.step` does not, the
   writer adds parameter-space curves (a known, bounded change). *Cost of the other:* finding out after the code is written.
4. **The volume check's tolerance: within 0.5% of VOLUME's litres?** *Recommended:* 0.5%. The measured worst is +0.31% at 12'0", −0.28% on a
   square-stepped wing. *Cost of the other:* 0.25% would fail the 12'0" and square-wing boards as built.

(Smaller calls the planner makes without him: the MIME types, `proFiles` as the flag's name, in-place `export` of the tiled helpers.)

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | build, tests | ✓ | v24.19.0 | — |
| jspdf | long sheet | ✓ | 4.2.1 | — |
| vitest / Playwright (Chromium, WebKit) | tests | ✓ (repo) | ^4 / ^1.63 | — |
| OpenCascade (OCP) | research proof only | ✓ in scratch venv | 8.0 | not for the suite |
| Fusion 360 | D-02, D-07 | installed, needs the founder's sign-in | — | none: the founder's check |
| Real iPhone / iPad / Android | download checks | the founder's | — | none: human verification |

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest ^4 (unit, node env); Playwright ^1.63 (e2e; iphone, android, desktop projects) |
| Config file | `vitest.config.*` and `playwright.config.ts` (existing) |
| Quick run command | `npx vitest run lib/export/step.test.ts lib/export/dxf.test.ts lib/geometry/template.test.ts components/template/build-long-sheet-pdf.test.ts` |
| Full suite command | `npm test && npm run test:e2e && npm run test:e2e:prod` |

### Layers
1. **Unit, the writers and layouts, read back:** `writeStep` → `readStep` (§ C assertions) on the preset fixtures plus the swallow, channel and
   wing fixtures. `writeDxf(polylines, faces)` → `readDxf` gains faces (prefix proof, counts, corners equal to vertices). `computeLongSheetLayout`
   (page sizes from `inchesToMm`; furniture inside the page, off the curve and apart, for 4'0", 6'0", 12'0" and 12'0" × 31"; both systems).
   `buildLongSheetPdf` (1 page; MediaBox read back; label text).
2. **Unit, the guards:** the units-isolation ledger plus the walk; a writers' no-conversion source test; a no-static-import source test;
   `brand-source.test.ts` unchanged; `print-paths.test.ts` unchanged; `template.test.ts` frozen digests unchanged; `brd.test.ts` unchanged.
3. **e2e (`brandStandIn`):** free → locked card and pair, no download; premium → three downloads read back with the same readers; `unreadable` →
   unlocked; `printEveryArtifact` extended; `three-d-export.spec.ts` unchanged; `phone-controls-clear-undo` extended.
4. **e2e:prod:** the stand-in is dead → locked card and pair on a production build.
5. **Human:** Fusion 360 opens each sample STEP as one solid within 0.5% of litres (D-02) and Uploads the DXF with layers and mesh (D-07);
   real iPhone Safari, iPad, Home Screen app and Android download all three; the phone timing.

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| R1 | one page, 23" wide, board-long; furniture placed by existing functions; both systems | unit | `npx vitest run lib/geometry/template.test.ts components/template/build-long-sheet-pdf.test.ts` | template.test ✅ / build-long-sheet-pdf.test ❌ Wave 0 |
| R1 | tiled templates byte-identical | unit | `npx vitest run lib/geometry/template.test.ts components/template/build-template-pdf.test.ts` | ✅ |
| R1 | the card downloads `{stem}-long-sheet.pdf` (premium) / locked (free) | e2e | `npx playwright test e2e/pro-files.spec.ts` | ❌ Wave 0 |
| R2 | wireframe prefix byte-identical; faces round trip; counts | unit | `npx vitest run lib/export/dxf.test.ts lib/export/cad-files.test.ts lib/export/cnc-files.test.ts` | cnc-files.test ✅ / dxf.test, cad-files.test ❌ Wave 0 |
| R3 | one closed shell, edge use = 2, vertices on the surface, unit mm, AP214, counts | unit | `npx vitest run lib/export/step.test.ts` | ❌ Wave 0 |
| R3 | Fusion opens one solid within 0.5% | human | the founder (D-02) | — |
| R2, R3 | both CAD buttons download and read back (premium) / locked (free, prod) | e2e | `npx playwright test e2e/pro-files.spec.ts e2e/three-d-export.spec.ts` and `npm run test:e2e:prod` | three-d-export ✅ / pro-files ❌ |
| R4 | no static import from a free path; server-only premium | unit | `npx vitest run components/brand/brand-source.test.ts lib/export/pro-files-source.test.ts` | brand-source ✅ / pro-files-source ❌ |
| R1–R3 | no conversion; ledger | unit | `npx vitest run lib/units-isolation.test.ts` | ✅ (ledger entry added) |

### Sampling Rate
- **Per task commit:** the quick run command above.
- **Per wave merge:** `npm test` plus the touched specs plus `npm run test:e2e:prod`.
- **Phase gate:** the full suite once before the push (D-16).

### Wave 0 Gaps
- [ ] `lib/export/step.test.ts`: covers R3
- [ ] `lib/export/dxf.test.ts` (or extend `cnc-files.test.ts`) plus `lib/export/cad-files.test.ts`: covers R2
- [ ] `components/template/build-long-sheet-pdf.test.ts`: covers R1
- [ ] `lib/export/pro-files-source.test.ts` (or extend `brand-source.test.ts`): covers R4 and D-17
- [ ] `e2e/pro-files.spec.ts`: covers R1–R4

## Security Domain

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — (Clerk, unchanged) |
| V3 Session Management | no | — |
| V4 Access Control | yes (product gate) | the server decides premium (`isPremiumClaims` in the root layout); the browser gets the hand-off only; builders loaded only when unlocked. A product gate, not a security boundary: the files are made from the shaper's own board, as Phase 19 accepted |
| V5 Input Validation | yes | the board name only reaches file names through `boardFileStem` and STEP strings through a safe-character cut; numbers are from the surface (finite-checked by `buildBoardSurface`) |
| V6 Cryptography | no | — |

| Threat | STRIDE | Mitigation |
|--------|--------|------------|
| A board name that shapes a path or breaks a STEP string | Tampering | `boardFileStem` (fixed suffixes); `[A-Za-z0-9 .\-_]`, ≤ 80 characters inside `'…'` |
| A free visitor fetching the builder chunk by URL | Elevation (product) | accepted as Phase 19 did; no server data withheld |
| A huge allocation freezing the tab | DoS (self) | worker build (Open Question 1); sizes bounded by the 12'0" maximum (about 20–24 MB) |

## Sources

### Primary (HIGH)
- Repo files read this session:
  - `lib/geometry/board-surface.ts` (whole); `lib/export/dxf.ts`, `cnc-files.ts`, `export-cnc.ts`.
  - `lib/geometry/template.ts`: 40-232, 505-560, 640-712, 749-1162.
  - `components/template/build-template-pdf.ts`: 54-94, 210-270, 356-424, 602-612, 660-712, 881-1200.
  - `export-preview-dialog.tsx`: 225-275.
  - `brand-provider.tsx`: 40-58, 100-110, 216-262; `brand-preference.ts`: 213, 392-402.
  - `your-brand.tsx`: 20-60; `e2e/helpers/brand.ts`; `brand-stand-in.ts`: 55-90.
  - `units-isolation.test.ts`: 55-75, 185-230.
  - `e2e/three-d-export.spec.ts`: 30-45, 110-122; `board-lock-screens.spec.ts`: 755-810.
  - The fixtures `phase16-boards.ts` and `phase17-channel-boards.ts`.
- OpenCascade 8.0 (`cadquery-ocp`) read-back of every sample; OpenCascade's own STEP writer output (`rewrite.py`).
- pypdf 7.3.1 MediaBox read-back.

### Secondary (MEDIUM)
- [Fusion import formats](https://help.autodesk.com/cloudhelp/ENU/Fusion-Import/files/TPD-SUPPORTED-FILE-FORMATS.htm) — STEP `.ste/.step/.stp`
- [Autodesk: import a STEP file into Fusion](https://www.autodesk.com/products/fusion-360/blog/import-step-file-into-fusion-360/)
- [WebKit: the User Activation API](https://webkit.org/blog/13862/the-user-activation-api/); [WebKit bug 239832 (5 s transient activation)](https://bugs.webkit.org/show_bug.cgi?id=239832)
- [Adobe community: maximum width of a PDF (14,400 units)](https://community.adobe.com/t5/indesign/maximum-width-of-a-pdf/td-p/9217372)

### Tertiary (LOW)
- [Autodesk forum: open 3D DXF in Fusion](https://forums.autodesk.com/t5/fusion-support/how-can-i-open-3d-dxf-files-in-fusion-360/m-p/8016407); [3DPOLY import in Fusion](https://forums.autodesk.com/t5/fusion-design-validate-document/3dpoly-import-in-fusion/m-p/12921612); [Insert a mesh body into Fusion](https://autodesk.com/support/technical/article/How-to-insert-a-mesh-body-into-Fusion-360)

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | A ×3 phone slowdown over this Mac's Node | G | the synchronous-tap option is better or worse than estimated; the worker recommendation holds either way |
| A2 | 3DFACE group codes and the repeated fourth corner, from the R12 reference (not fetched) | D | low: the writer's own reader agrees; Fusion's Upload is the check |
| A3 | iOS may open a downloaded PDF in a preview rather than saving straight away | F | the founder's device check decides any wording |
| A4 | Fusion accepts pole-closed faces (3-edge loops) without repair | A | if not, add PCURVEs / a degenerate edge per pole (a bounded change); the OCC control file tests this |

## Metadata

**Confidence breakdown:**
- STEP solid: HIGH (kernel-proven, 11 boards); Fusion acceptance MEDIUM (untested).
- DXF: HIGH for the bytes; MEDIUM for Fusion's Upload of `3DFACE`.
- Long sheet: HIGH (placements and MediaBox measured, picture made).
- Premium seam: HIGH (code read); phone timing MEDIUM (estimated).

**Research date:** 2026-12-09 · **Valid until:** 2027-01-08 (stable code; re-check if `board-surface.ts` changes its slot layout).

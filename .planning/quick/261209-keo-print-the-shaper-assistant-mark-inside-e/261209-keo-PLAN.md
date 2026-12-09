---
phase: quick-261209-keo
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - lib/site/shaper-qr.ts
  - lib/site/shaper-qr.test.ts
  - lib/geometry/template.ts
  - lib/geometry/print-mark.ts
  - lib/geometry/print-mark.test.ts
  - components/print-sheets/drawings/wordmark.ts
  - components/print-sheets/drawings/mark-block.ts
  - components/print-sheets/drawings/mark-block.test.ts
  - components/template/draw-mark-block.ts
  - components/template/build-template-pdf.ts
  - components/template/build-template-pdf.test.ts
  - components/template/build-strip-pdf.ts
  - components/template/build-strip-pdf.test.ts
  - components/template/build-long-sheet-pdf.ts
  - components/template/build-long-sheet-pdf.test.ts
  - components/template/build-overview-pdf.ts
  - components/template/build-overview-pdf.test.ts
  - components/template/export-preview-dialog.tsx
  - components/print-sheets/order-form-layout.ts
  - components/print-sheets/rail-full-size-sheet.ts
  - components/print-sheets/rail-full-size-sheet.test.ts
  - components/rails/view-full-sized-dialog.tsx
  - lib/units-isolation.test.ts
  - e2e/long-sheet.spec.ts
  - e2e/rails-full-size-print.spec.ts
  - .planning/quick/261209-keo-print-the-shaper-assistant-mark-inside-e/pictures/
  - .planning/quick/261209-keo-print-the-shaper-assistant-mark-inside-e/261209-keo-SUMMARY.md
autonomous: false
requirements: [KEO-R1, KEO-R2, KEO-R3, KEO-R4, KEO-R5]

estimate:
  tokens: 220000
  raw_tokens: 220000
  tasks: 3
  confidence: low
  # estimate-calibration: factor 1, 0 samples. Task 1 (about 95k): the QR module and its reader test, the pure
  # composition and placement module with a 248-board sweep, the jsPDF drawing helper, the tiled builder and its tests.
  # Task 2 (about 85k): four more sheets on the same helpers (the Overview by a fixed bottom-left box, an 18,656-case sweep and the spec list's new floor), the rail page's description, two dialogs, two browser
  # specs and the gate. Task 3 (about 40k): rendering about thirty pictures, the Vision QR read-back, the SUMMARY.

must_haves:
  truths:
    - "KEO-R1: a free shaper's Full Sized Template (Letter and A4), Paper Saver and One Long Sheet each print, inside the board's outline, one block: the QR code that opens https://www.shaperassistant.com, the shaperassistant.com wordmark beside it, and under the wordmark the line 'Designed and printed with www.ShaperAssistant.com'; the Overview Sheet and the full-sized rail page print the same three things on the page, outside the drawing"
    - "KEO-R1: on the three full-size sheets the wordmark's tall letters (the h, ascender to baseline) measure exactly 1/2 inch (12.7 mm) and the wordmark 142.26 mm (5.60 in) long; the QR's squares are 1 mm, the code 25 mm across inside a 4 mm blank quiet zone"
    - "KEO-R1: the QR matrix lives in the app's own code (lib/site/shaper-qr.ts), nothing under marketing/ is imported, and a unit test decodes it back to SITE_URL with an independent reader; the Mac's Vision reader reads the URL off every rendered page that carries the block, the Overview's corner and the 5-inch rail included"
    - "KEO-R2 (answer A4, 2026-12-09): a premium shaper with a stored logo (useBrand().activeBrand) gets their logo in the wordmark's place, as large as fits a box 1 inch (25.4 mm) tall and 142.26 mm (the wordmark's 5.6 in) long, left-aligned, its top on the QR's top row of squares, its shape kept (a square logo prints 1 x 1 in, a 4:1 logo 4 x 1 in); under a logo taller than 19.83 mm the line drops to stand 2 mm below it, so the block is 35.63 mm tall instead of 33; the line and the QR code still print; a logo the PDF cannot read is left off and the line and QR still print"
    - "KEO-R3: on the Full Sized Template and the Paper Saver the block lies wholly inside one page's own box, 4 mm off every box line and outside every overlap strip, so it never crosses a page seam or prints twice"
    - "KEO-R3: on the One Long Sheet the block sits under the D-25 measurement block (square, caption, shop lines) and clear of it and of the name block"
    - "KEO-R3 (answer A3 and its follow-up, the founder's principle): sheets that get cut out carry the mark inside the outline, because a cut-out template is kept and seen by others; the Overview Sheet is never cut out, so its block sits in the page's bottom-LEFT corner, outside the drawing, as one left-aligned column — the wordmark (or logo), then the line, then the QR — its ink on the left and bottom margins, inside the fixed 76 x 30 mm corner box that clears the drawn outline, every dashed station line and its labels and the length label by 2 mm on every board (Letter and A4, with and without a name, Imperial and Metric); scaled as one piece to fit that box (free 0.534 of full size; a premium logo 1 inch tall 0.495); its QR squares never under 0.25 mm"
    - "KEO-R3: the Overview's spec list never reaches the mark — its last row's descenders stay at least 2 mm above the corner box; every list of up to 40 rows (every board without both wings and a cut bottom) keeps its 5 mm pitch and prints exactly as before, and only a longer list is drawn tighter, never closer than 4 mm a row"
    - "KEO-R3 (answers A1 and A2): on the full-sized rail page the block prints at full size, centred at the foot of the same page under the rail drawing and its key and clear of both; on a rail too thick to leave room (from about 3.95 in free, about 3.85 in with a 1-inch premium logo) the block and the air above it shrink together as one piece, so the QR squares stay at least 0.27 mm up to the slider's 5-inch limit"
    - "KEO-R4: the block keeps 4 mm (2 mm on the Overview) of daylight from the stringer, the curve, every station and wing mark line and its label, the tail closure, the name block, the how-to box, the scale square, the Paper Saver's numeral and label rows; every existing piece of furniture prints exactly where it printed before, but for one ruled exception: an Overview spec list longer than 40 rows is drawn tighter to stop above the corner"
    - "KEO-R4: every placement and composition figure is computed in lib/geometry/print-mark.ts (pure, tested); the block's paper and type sizes live in lib/geometry/template.ts and order-form-layout.ts, built with inchesToMm; lib/units-isolation.test.ts stays green"
    - "KEO-R5: the founder has looked at free and premium pictures of every sheet, rendered from the real PDFs, and said approved, before the orchestrator merges into premium-branding"
  artifacts:
    - path: "lib/site/shaper-qr.ts"
      provides: "SHAPER_QR_ROWS (25 rows, 334 dark squares), SHAPER_QR_SIZE, SHAPER_QR_QUIET_MODULES, shaperQrDarkRuns()"
      contains: "SHAPER_QR_ROWS"
    - path: "lib/geometry/print-mark.ts"
      provides: "markBlockLayout (row and column arrangements), logoInBox, markBlockPlacement, tiledMarkWindows, stripMarkWindows, stripMarkKeepOutBands, longSheetMarkWindows, tailClosureKeepOutBand, overviewMarkCorner, footMarkRect"
      contains: "overviewMarkCorner"
    - path: "components/print-sheets/drawings/wordmark.ts"
      provides: "markLogoSlotMm (the wordmark at 1/2-inch letters) and markBlockFor(brandLogo, arrangement), the one place a sheet gets its block"
      contains: "markBlockFor"
    - path: "components/template/draw-mark-block.ts"
      provides: "drawMarkBlock: the block drawn with jsPDF at any scale, wordmark or logo"
      contains: "drawMarkBlock"
    - path: "components/print-sheets/drawings/mark-block.ts"
      provides: "markBlockItems: the same block as page-description items for the full-sized rail page"
      contains: "markBlockItems"
  key_links:
    - from: "components/template/export-preview-dialog.tsx"
      to: "buildTemplatePdf / buildStripPdf / buildLongSheetPdf / buildOverviewPdf"
      via: "brandLogo: activeBrand?.logo ?? null from useBrand(), a required option on every builder"
      pattern: "brandLogo"
    - from: "components/rails/view-full-sized-dialog.tsx"
      to: "railFullSizeFrame"
      via: "RailFullSizeInput.brandLogo from useBrand().activeBrand"
      pattern: "brandLogo"
    - from: "every builder"
      to: "lib/geometry/print-mark.ts"
      via: "the block placed after the sheet's own furniture, from that furniture's rects and the marks' keep-out bands"
      pattern: "markBlockPlacement|overviewMarkCorner|footMarkRect"
    - from: "components/template/draw-mark-block.ts and components/print-sheets/drawings/mark-block.ts"
      to: "lib/site/shaper-qr.ts"
      via: "shaperQrDarkRuns(), drawn as one path filled once"
      pattern: "shaperQrDarkRuns"
---

<objective>
Print the Shaper Assistant mark inside every printed template and beside the full-sized rail, as the founder ruled on
2026-12-09 (his question card in the planning session; locked). The rulings, numbered for traceability:

- **KEO-R1** — free account, or premium without its own brand: inside the board's outline, the long `shaperassistant.com`
  wordmark with its tall letters exactly 1/2" high, the line "Designed and printed with www.ShaperAssistant.com", and the
  marketing card's small QR code, carried into the app's own code and proven to decode to the site.
- **KEO-R2** — premium with a Phase 19 brand (the `SheetBrand` the order form already receives): their logo takes the
  wordmark's place, up to 1" tall (answer A4 below); our line and the QR still print.
- **KEO-R3** — the five sheets: Full Sized Template tiled on Letter or A4 (never across a page seam), Paper Saver, One
  Long Sheet (clear of D-25's square, caption, shop lines and the name block), Overview Sheet (its bottom-left corner,
  answer A3 below), and the full-sized rail page (under the rail, answers A1 and A2 below).

The founder answered the first plan's four questions on 2026-12-09 (relayed by the orchestrator; locked):

- **A1 — rail page: "Under the rail (Recommended)".** Full size, centred at the foot of the same page, under the drawing
  and its key.
- **A2 — thick rails: "Shrink to fit (Recommended)".** Past about 4" thick the block prints smaller, on those pages only.
- **A3 — Overview Sheet: "The logo, note, and QR can sit outside of this Overview sheet template. How about bottom right
  corner on that sheet? the reason for inside the template on the others is because they get cut out and people may
  keep those and others may see them."** The principle, recorded in the code and the SUMMARY: **sheets that get cut out
  carry the mark inside the outline; the Overview is never cut out, so its mark sits in the page's corner.** Shown the
  bottom-right corner's numbers (about a third of full size), he answered the same day: **"Bottom left corner? Logo,
  line, QR stacked on eachother?"** So the Overview's block is one column in the bottom-LEFT corner, outside the
  drawing: the wordmark (or logo), the line under it, the QR under that. Full size does not fit that corner either
  (measurements), so — as the orchestrator relayed — it prints at the largest size that fits every board, with its QR
  squares kept above the smallest size the Mac's Vision reader read. No quarter turn, no search inside the outline.
- **A4 — premium logo: "Bigger, 1" tall".** The logo may stand up to `inchesToMm(1)` tall, in a box no longer than the
  free wordmark's 5.6", left-aligned, its shape kept. A taller logo makes a taller block, so "free and premium land in
  the same spot" now holds only where the block's height is the same (measurements say where it differs).
- **KEO-R4** — inside the outline and clear of the stringer, station marks, labels and every other printed mark;
  placement maths pure and tested in `lib/geometry/` (CLAUDE.md Rule 1); no raw inch factor, units-isolation green
  (Rule 2); paper and type sizes in the existing layout files, built with `inchesToMm`.
- **KEO-R5** — lands on `premium-branding` before Phase 20's go-live (20-05) and ships in the same push; the founder sees
  real rendered pages, free and premium, of every sheet before the merge; the last task is a blocking human-verify.

Purpose: every template a shaper prints carries the app with it — on the foam, after the waste paper is cut away.
Output: the QR matrix module, one pure composition-and-placement module, one jsPDF drawing helper and one
page-description helper, the five sheets wired for free and premium, tests, about thirty pictures and the saved PDFs.

Related earlier decisions honoured: Phase 20 D-25 (the long sheet's measurement block inside the outline under the name
block — the mark goes under it, never moves it); Phase 19 D-09..D-13 and D-23 (a brand prints only for a premium shaper
with a stored paper logo — `activeBrandOf`; the order form itself is not touched here). The Phase 19 order form, the
`.brd` import's Print Overview (`build-brd-overview-pdf.ts`) and every screen are out of scope — the founder did not
select them.

Skill note: the drafting grammar (sketch-findings-shaper) says no text inside a board on the VIEWERS; the founder's
ruling puts this block inside the outline on PAPER only. Nothing on any screen changes.
</objective>

<execution_context>
@$HOME/.claude/gsd-core/workflows/execute-plan.md
@$HOME/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@AGENTS.md
@.planning/phases/20-pro-files-one-long-sheet-and-3d-cad-files/20-CONTEXT.md
@lib/geometry/template.ts
@components/template/build-template-pdf.ts
@components/template/build-long-sheet-pdf.ts
@components/template/build-strip-pdf.ts
@components/template/build-overview-pdf.ts
@lib/geometry/overview-layout.ts
@components/print-sheets/rail-full-size-sheet.ts
@components/print-sheets/order-form-layout.ts
@components/print-sheets/drawings/wordmark.ts
@components/print-sheets/sheet-path.ts
@components/print-sheets/sheet-pdf.ts
@components/wordmark-path.ts
@lib/brand-preference.ts
@lib/site/metadata.ts
@components/template/export-preview-dialog.tsx
@components/rails/view-full-sized-dialog.tsx
@lib/units-isolation.test.ts

Environment (from the orchestrator, binding): you run in a git worktree. Absolute paths only, never `cd`. Run
`npx next typegen` before `npx tsc --noEmit`. Browser runs use `PW_PORT=3105 IS_WEBPACK_TEST=1` only (never 3000, 3005,
3100 or 3107). No `npm run build` in the worktree. Never stage anything under `marketing/` — the founder has uncommitted
files there; you may READ files under the main checkout's `/Users/kontoes/Code/shaper/marketing/` and run its two Swift
scripts, but the app imports nothing from it. The machine is heavily loaded: a unit test that times out is re-run alone
before it is called a failure. Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Commit
messages in plain English a shaper can read (what changes on the printed page, not which function).
</context>

<interfaces>
Existing code the tasks build on (read, do not re-derive):

- `components/wordmark-path.ts`: `WORDMARK_PATH`, `WORDMARK_WIDTH = 1629.93`, `WORDMARK_HEIGHT = 188.77` (i's dot top to
  the p's tail), `WORDMARK_BASELINE = 147.95`. Generated file — never hand-edit, add nothing to it.
- `components/print-sheets/sheet-path.ts`: `parsePath(d, { scaleX, scaleY, offsetX, offsetY })` → `SheetPathCommand[]`
  (M, L, C, Z only; quadratics already turned into cubics). Imports only types — light enough for the template builders.
- `components/print-sheets/drawings/wordmark.ts`: `wordmarkItem(x, baselineY, widthMm, color, part)`.
- `components/print-sheets/sheet-pdf.ts`: the private `pathOps` shows the M/L/C/Z → jsPDF `m/l/c/h` mapping, then
  `pdf.path(ops)` + `pdf.fillEvenOdd()` / `pdf.fill()`; its image case leaves off a logo that will not decode.
- `lib/geometry/template.ts`: `NAME_BOX_CLEARANCE_MM = 4`, `NAME_BOX_WIDTH_MM = 74`, `NAME_BLOCK_SEARCH_STEP_MM = 1`
  (private), the private fine sampler `minMaxHalfWidthOverStationSpanFine(geometry, top, bottom)`,
  `templatePageBoxes(layout)`, `computeTailClosure(geometry)` → `{ corner, tip }` stations, `stripLabelRows`,
  `stripMarkSegments`, `STRIP_FURNITURE_ROW_GAP_MM = 6`, `STRIP_FURNITURE_NUMERAL_GAP_MM = 10`,
  `longSheetSquareBlockPlacement(...)` (the D-25 pattern this plan mirrors), `PlacementLayout`, `StripLayout`,
  `LongSheetLayout`.
- `components/template/build-long-sheet-pdf.ts`: `markKeepOutBands(placements)` (each mark's line plus its label's
  reach, 4 mm either side), `longSheetFurniture(...)`, `SQUARE_BLOCK_WIDTH_MM`, `SQUARE_BLOCK_HEIGHT_MM`.
- `components/template/build-template-pdf.ts`: `stationToY`, `halfWidthToX`, the private `resolvePageZeroFurniture`
  (name block, how-to box, scale square, each with its placement and size), `templatePageZeroFurnitureRects`.
- `lib/brand-preference.ts`: `BrandLogo { src: string /* PNG data URL */; width; height }`; `SheetBrand.logo`.
  `components/brand-provider.tsx`: `useBrand()` → `{ activeBrand: SheetBrand | null, proFiles, ... }`, mounted in
  `app/layout.tsx` around every page.
- `lib/site/metadata.ts`: `SITE_URL = "https://www.shaperassistant.com"` — exactly the QR's URL.
- Fixtures: `lib/brand/__fixtures__/logo-wide.png`, `logo-square.png`; `lib/geometry/__fixtures__/phase16-boards`
  (`phase16WingBoards`); `components/print-sheets/__fixtures__/order-form-inputs.ts` (`orderFormInput({ preset, size:
  { lengthIn, widthIn }, foilThicknessIn })`); e2e `brandStandIn(page, "wide" | "unreadable")` plays premium.
</interfaces>

<measurements>
Measured at plan time with `npx tsx` scratch scripts (in `/private/tmp/claude-501/s/247806814685/scratchpad/keo/`,
m1–m9g, qr.mjs, qrpdf.mjs; the 2026-12-09 revision re-ran m2, m3 and m6 with the premium block and added m9g (bottom-right) and m10 /
m10a (bottom-left; the longest spec list) for the Overview's corner) on the real builders' own furniture, marks and outlines, with a prototype of the placement
rule in Task 1. Re-measure; these are the numbers the tests and pictures should agree with.

**The wordmark at 1/2" letters.** The h's top is at y = 2.44 units, the baseline at 147.95, so its tall letters stand
145.51 units (the founder's "about 145.5"). Scale = 12.7 / 145.51 = 0.08728 mm per unit: the wordmark is 142.26 mm
(5.60") long and 16.48 mm tall in all (12.91 mm above the baseline, the p's tail 3.57 mm below).

**The credit line.** Helvetica 12 pt (the template sheets' type) measures 99.86 mm; the order form's own sheet type at 12
pt (the rail page) measures 107.75 mm. Both fit under the 142.26 mm wordmark.

**The QR code.** `marketing/qr/qr-small.svg`: version 2, 25 x 25 squares, error correction L, 4-square quiet zone, 334
dark squares, first row `#######.##.#.#.##.#######`; jsQR (the marketing folder's own copy, scratch only) reads it back as
`https://www.shaperassistant.com`. Drawn by jsPDF as ONE path of squares filled once and rendered at 300 dpi, the Mac's
Vision reader (`marketing/scripts/check-qr.swift`) read it at square sizes 1.0, 0.47, 0.37, 0.28 and 0.20 mm, and did not
at 0.16 mm.

**Square size chosen: 1.0 mm** — a 25 mm (0.98") code, the founder's "about 1"", 33 mm with its quiet zone. Why: a phone
reads a printed square of about 0.4–0.5 mm from arm's length; twice that lets it read the code from 40–60 cm, standing
over a blank on the stands, and leaves margin for what paper on foam goes through (pencil, dust, resin, toner spread, a
curl in the sheet). Error correction L repairs only about 7%, so the square size is the safety margin. A whole millimetre
also lands every edge on exact PDF coordinates, so the squares print crisp.

**The row block (the three full-size sheets and the rail page): the QR at the left, the wordmark (or logo) to its
right, the line under it.** In block millimetres from its top-left: the QR's quiet-zone box 0..33 x 0..33, its dark
squares 4..29; the wordmark at x 33 → 175.26, y 4 → 20.48 (its top on the QR's top row of squares); the line's baseline
at x 33, y = max(29 — the QR's bottom row, the logo's bottom + 2 mm gap + 3.175 mm — three quarters of the 12 pt em);
block height = max(33, baseline + 1.058 mm — a quarter em, the descenders). Free: **175.26 x 33.00 mm (6.90" x 1.30")**.
Inside the outline it needs a half-width of 4 + 175.26 + 4 = **183.26 mm (7.21")** — the board at least 14.43" wide —
over its height.

**A premium logo (answer A4)** fits a box 142.26 mm long and 25.4 mm (1") tall, left-aligned, top at y 4, shape kept.
The four fixtures: `logo-square.png` (600 x 600) 25.4 x 25.4; `logo-tall.png` (300 x 600) 12.7 x 25.4; `logo-wide.png`
(1024 x 256) 101.6 x 25.4; `logo-very-wide.png` (1024 x 119) 142.26 x 16.53. A logo up to 19.83 mm tall leaves the line
on the QR's bottom row and the block exactly the free 175.26 x 33; a logo a full inch tall puts the line's baseline at
34.575 and makes the block **175.26 x 35.63 mm** — the tallest block any sheet places. Most real logos are less than
5.6 times as long as they are tall, so most print the full inch tall and take the taller block.

**The column block (the Overview's corner only — the founder's "Logo, line, QR stacked on eachother"): left-aligned,
measured from its ink.** The logo at (0, 0) → (its width, its height); the line's baseline at x 0, y = logo height +
2 mm gap + 3.175 (three quarters of the em); the QR's dark squares from x 0, y = logo height + 10.233 (the line's
quarter-em descent, then the QR's own 4-square quiet zone as the air between line and code), 25 mm square. The QR's
quiet zone reaches 4 mm (scaled) past the block's left and bottom edges, into the page margin, which is blank by rule.
Width: the slot's 142.26 whatever the logo (as the row block's is fixed); height: logo height + 35.233. Free **142.26 x
51.71 mm**; a 1"-tall premium logo **142.26 x 60.63 mm**. Left-aligned, not centred (my call), so the wordmark, the
line and the QR share one left edge with the spec list printed above them, which starts on the same margin. The line
is not wrapped: the wordmark (142.26 mm) is already wider than the line (99.86 mm), so a two-row line would not narrow
the column, and with a short logo the corner's height binds, where a second row only adds height.

**Where it lands** — the first spot from the nose, under the sheet's own furniture, inside the outline with 4 mm all
round, clear of every mark band (prototype of Task 1's rule):

| Board | Full Sized, Letter | Full Sized, A4 | Paper Saver, Letter / A4 | One Long Sheet |
|-------|--------------------|----------------|--------------------------|----------------|
| Fish 5'6" (66 x 20.25) | page 3 of 14 (second row), top 257 mm from the nose | page 3 of 14, 310 mm | page 2, 309 / 309 mm | 252 mm (square block ends at 160) |
| Shortboard 6'2" (preset) | page 3 of 16, 456 mm | page 3 of 16, 457 mm | page 3, 475 / 460 mm | 456 mm (square block ends at 240) |
| Longboard 12'0" (144 x 22.5) | page 1 of 30, 182 mm | page 1 of 28, 182 mm | page 2, 200 / 194 mm | 181 mm (square block ends at 123) |
| Shortboard 4'0" x 16" | page 3 of 10, 412 mm | page 3 of 10, 412 mm | page 3, 411 / 460 mm | 411 mm |
| Longboard 12'0" x 31" | page 1 of 45, 155 mm | page 1 of 42, 155 mm | page 1, 108 mm (page slid, 18 mm off the stringer) / 105 mm | 114 mm |

Sweep: every preset outline at every 6" from 4'0" to 12'0", widths 16", 20.5", 25" (and 31" from 7'0") — 248 boards —
on Letter and A4: the block found a spot inside the outline on the Full Sized Template, the Paper Saver and the One Long
Sheet every time (0 misses; 5.8 s for the whole sweep). Re-run with the tallest premium block (175.26 x 35.63): 0 misses
again. On the named boards the premium block lands exactly where the free one does on every sheet but one — the Fish
5'6" Full Sized Template on Letter, where the taller block moves from 257 to 309 mm from the nose (still page 3 of 14).
That is the only measured place the "same spot free or premium" rule gives way (answer A4).

**Overview Sheet — the bottom-LEFT corner (answer A3 and its follow-up).** The drawing fills the page's height (the
6'2" on Letter is 57.9 x 228.4 mm, its tail on the bottom margin) and its left-hand width figures sit about 78–94 mm
from the page's left edge, so the corner is the space under the spec list and left of the tail's rail and the lowest
dashed station's width figure. Measured over the same **18,656 cases** as the bottom-right (each preset outline at
every 2" from 4'0" to 12'0", widths every 1" from 16" to 25" plus 27", 29" and 31" from 7'0", Letter and A4, with and
without a board name, Imperial and Metric), 2 mm clear of the drawn outline (sampled every 1 mm of station), every
dashed station line, its width figure and name, the spec list and the length label (scratch m10.ts):

- The widest box anchored on the left and bottom margins, by height, clear on every case: 15 mm tall → 91.0 mm wide;
  20 → 83.0; 25 → 78.9; 28 → 77.3; **30 → 76.4**; 32 → 75.9; 35 → 74.2; 40 → 73.7; 50 → 70.8. The blockers are boards
  drawn wide near the tail on A4 (a 7'6" x 24" fish, a 7'4"–8'2" x 24"–25" longboard), whose tail rail and tail-station
  width figure come furthest left.
- **Chosen box: 76 x 30 mm** (x 10 → 86, its bottom on the bottom margin), clear on all 18,656 cases. A taller box
  costs the spec list room (next point) and gains the free block nothing: at 30 mm the free column is already held by
  the box's width.
- **The spec list's floor.** Lists without both wings and a cut bottom run 16–26 rows and end above 165 mm on Letter,
  far above the box. But the fullest list a board can carry — two wings, a cut in every section, eight channels (the
  existing test's fixture) — runs 45–47 rows (a diamond tail, two locked wings or the wing-rule note could add up to
  three more) and today reaches the bottom margin. So the list's floor, where its last row may stand, becomes the box's
  top less the 2 mm clearance and the row's descent (a quarter of the 9 pt em, 0.79 mm): 236.61 mm on Letter, 254.21 on
  A4. Every list of up to 40 rows (Letter with a name; 44 on A4) keeps its 5 mm pitch and prints byte-for-byte as
  before; a longer list is drawn just tight enough — the fullest measured (47 rows) at 4.35 mm on Letter and 4.73 on A4,
  a 50-row list at 4.09 — above the existing test's 4 mm floor. That is the one thing already printed that moves, and
  only on those boards (scratch m10a.ts counted the rows).
- The block is scaled as one piece to fit the box, anchored to its bottom-left:

| Overview block | Scale | Letters / logo | QR, with its squares | Line | Drawn size |
|----------------|-------|----------------|----------------------|------|------------|
| Free (column 142.26 x 51.71) | 0.534 | letters 6.8 mm, wordmark 76.0 mm long | 13.4 mm, 0.53 mm squares | 6.4 pt | 76.0 x 27.6 mm |
| Premium, a logo 1" tall (142.26 x 60.63) | 0.495 | logo 12.6 mm (0.5") tall | 12.4 mm, 0.49 mm squares | 5.9 pt | up to 70.4 x 30.0 mm |
| Premium, a logo up to 20.9 mm (0.82") tall | 0.534 | logo up to 11.2 mm tall | 13.4 mm, 0.53 mm squares | 6.4 pt | up to 76.0 x 30.0 mm |

**Against the bottom-right corner measured first** (box 46.8 x 15.8, the block wordmark-over-QR-and-line): free 0.534
here against 0.319 there, 1.67 times (QR 13.4 mm against 8.0, letters 6.8 mm against 4.05, line 6.4 pt against 3.8);
a 1"-tall premium logo 0.495 against 0.271, 1.83 times (QR 12.4 mm against 6.8, line 5.9 pt against 3.2). The QR
squares now keep 2.5 times the smallest Vision read (0.20 mm) or more; `OVERVIEW_MARK_MIN_QR_MODULE_MM = 0.25` stays,
held by a test. The bottom-left is better in every figure; its one cost is the fullest spec lists drawn up to about an
eighth tighter.

**Full-sized rail page (answers A1, A2).** The rail drawing is centred and nearly page-wide: the room BESIDE it is 4–51
mm, so the block sits UNDER the key, centred at the foot of the content box (A1). The room under the key is 61–104 mm on
every normal board (the 12'0" centre section, 3" thick, is the least at 61 mm) and, by rail thickness, the same on every
board: 2.5" 74 mm, 3" 61, 3.5" 49, 4" 36, 4.5" 23, 5" 11 (the FOIL slider stops at 5"). With 4.23 mm of air above it the
free block (33) prints full size up to about 3.95" thick and the 1"-premium block (35.63) up to about 3.85" (A2 shrinks
it beyond). Shrinking the block alone and keeping the 4.23 mm air whole would leave it 0.205 of full size free and 0.19
premium at 5" — QR squares at or under the smallest Vision read — so **the block and its air shrink together as one
piece**: scale = min(1, room / (block height + air)), giving 0.295 free (QR 7.4 mm) and 0.276 premium (6.9 mm) at 5", and
1.25 mm of air left above it there.
</measurements>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Tracer — the mark printed inside the Full Sized Template's outline, free and premium, end to end</name>
  <files>lib/site/shaper-qr.ts, lib/site/shaper-qr.test.ts, lib/geometry/template.ts, lib/geometry/print-mark.ts, lib/geometry/print-mark.test.ts, components/print-sheets/drawings/wordmark.ts, components/print-sheets/drawings/mark-block.test.ts, components/template/draw-mark-block.ts, components/template/build-template-pdf.ts, components/template/build-template-pdf.test.ts, components/template/build-long-sheet-pdf.ts, components/template/export-preview-dialog.tsx</files>
  <behavior>
    - shaper-qr: SHAPER_QR_ROWS is 25 strings of 25, 334 dark squares, the three finder patterns in place; an independent version-2 reader written in the test (format information, unmasking, the zigzag codeword read, a Reed-Solomon check with every syndrome zero, the byte-mode parse) decodes it to SITE_URL exactly; shaperQrDarkRuns() covers every dark square once and nothing else.
    - wordmark helpers: the h's ascender-to-baseline, measured from parsePath's own commands at markLogoSlotMm()'s scale, is inchesToMm(0.5) within 0.01 mm; the slot is 142.26 x 16.48 mm (to 0.01); markBlockFor(null, arrangement) is the free block and markBlockFor(logo, arrangement) the premium one, from the same two functions below.
    - markBlockLayout(logo, "row") with the wordmark (142.26 x 16.48) gives a 175.26 x 33 block, the QR box 33 x 33 at the block's left with its dark squares 4 mm in, the logo at (33, 4), the line's baseline at (33, 29); with a 25.4 mm-tall logo the block is 175.26 x 35.63 and the baseline 34.575; a logo 19.83 mm tall still gives 33. "column" gives 142.26 x 51.71 free and 142.26 x 60.63 with a 25.4 mm logo, the logo at (0, 0), the line's baseline at (0, logo height + 5.175), the QR's dark squares from (0, logo height + 10.233), its box overhanging the block by 4 mm on the left and below. logoInBox fits the four fixtures (square, tall, wide, very wide) into 142.26 x 25.4 at exactly the sizes in the measurements (to 0.01), left-aligned, top on the box's top, shape kept.
    - markBlockPlacement: on synthetic windows and keep-outs, the first fit from the nose; never inside a keep-out band or within clearance of a keep-out rect; always inside its window shrunk by clearance; the outline clears the block's outboard edge by clearance over its whole height; insideOutline false only on the last-resort fallback.
    - Tiled sheet, the sweep (every preset outline at every 6" from 4'0" to 12'0", widths 16, 20.5, 25 and 31 from 7'0", Letter and A4, plus phase16WingBoards), run twice — the free block and the tallest premium block (175.26 x 35.63): the block is insideOutline, wholly inside its page's box 4 mm off every box line, clear of every page-0 furniture rect, every mark band and the tail closure band; the three named boards land on the page and station in the measurements table (within 1 mm).
    - Tiled PDF: free prints the credit line once and no image; premium (logo-wide.png) prints exactly one image, drawn 101.6 x 25.4 mm, and the credit line; a logo whose bytes will not decode leaves the image off and still prints the line; every existing furniture placement is identical with and without a logo.
  </behavior>
  <action>
**1. The QR code in the app's own code (KEO-R1).** With a scratch script (never committed), read the main checkout's
`/Users/kontoes/Code/shaper/marketing/qr/qr-small.svg`, take every `M{x} {y}h1v1h-1z` square, subtract the 4-square
quiet zone, and print the 25 rows as `#`/`.` strings. Check: 334 dark, first row `#######.##.#.#.##.#######`; cross-read
it with jsQR from `/Users/kontoes/Code/shaper/marketing/node_modules` (createRequire, scratch only) — it must say
`https://www.shaperassistant.com`. Create `lib/site/shaper-qr.ts` (pure, no imports beyond types): `SHAPER_QR_ROWS`
(readonly, the 25 strings, one per line so a diff reads as a picture), `SHAPER_QR_SIZE = 25`, `SHAPER_QR_QUIET_MODULES =
4`, and `shaperQrDarkRuns()` returning `{ row, col, length }` for every horizontal run of dark squares. Its doc comment
says in plain English: copied from the counter card's small code (made by `marketing/scripts/qr.mjs` with the `qrcode`
library, version 2, error correction L); never hand-edited; the app imports nothing from `marketing/`; the test reads it
back to `SITE_URL`. Create `lib/site/shaper-qr.test.ts` with the behaviour above. The reader is written from the QR
standard (ISO/IEC 18004) for version 2 only: function patterns are the three 7x7 finders with their separators, the
timing row 6 and column 6, the 5x5 alignment pattern centred at row 18, column 18, the dark square at row 17, column 8,
and both copies of the 15 format bits (row 8 and column 8 beside the top-left finder; row 8 columns 17–24 and column 8
rows 18–24). Unmask the format bits with 101010000010010, match them against the 32 valid BCH codes, take the error
level (L = 01) and the mask (one of the eight standard formulas). Read the data squares two columns at a time from the
bottom right, zigzagging up and down, skipping column 6 and every function square: 44 codewords (34 data + 10 error
correction, one block) plus 7 left-over bits. Check the Reed-Solomon code over GF(256) with the 0x11D polynomial: the
received word evaluated at alpha^0..alpha^9 must be zero for all ten. Then parse: mode 0100 (bytes), an 8-bit count,
that many bytes; the string must equal `SITE_URL` imported from `lib/site/metadata.ts`. No new package — dev or runtime.

**2. The block's paper and type sizes (KEO-R4)** go in `lib/geometry/template.ts`, the template sheets' existing layout
file, beside `NAME_BOX_*`, each with a one-line plain-English doc: `MARK_LETTER_HEIGHT_MM = inchesToMm(0.5)` (the
founder's 1/2" tall letters), `MARK_QR_MODULE_MM = 1` (one QR square on paper — the reason from the measurements, in
two sentences), `MARK_LINE_FONT_SIZE_PT = 12`, `MARK_CREDIT_LINE = "Designed and printed with www.ShaperAssistant.com"`,
`MARK_CLEARANCE_MM = NAME_BOX_CLEARANCE_MM` (the 4 mm daylight rule), `MARK_BRAND_LOGO_MAX_HEIGHT_MM = inchesToMm(1)`
(a premium logo stands up to an inch tall — the founder's "Bigger, 1" tall", A4), `MARK_LINE_GAP_MM = 2` (the air
between a tall logo and the line under it), `OVERVIEW_MARK_CLEARANCE_MM = 2` (the Overview's daylight, in paper
millimetres), `OVERVIEW_MARK_BOX_MM = { width: 76, height: 30 }` (the bottom-left corner the Overview leaves clear
on every board — its doc names the 18,656-case sweep that proves it and the test that holds it, and records the
founder's principle in one sentence: cut-out sheets carry the mark inside the outline, the Overview is never cut out, so its mark sits in the bottom-left
corner as a column),
`OVERVIEW_MARK_MIN_QR_MODULE_MM = 0.25` (the smallest QR square any shrunk block may print — the Vision reader read 0.20
and missed 0.16). Export the existing fine sampler `minMaxHalfWidthOverStationSpanFine` and
`NAME_BLOCK_SEARCH_STEP_MM` unchanged (one word each) so the new module scans exactly as `longSheetSquareBlockPlacement`
does. Change nothing else in template.ts: its characterisation snapshots must not move.

**3. The wordmark at 1/2" letters.** In `components/print-sheets/drawings/wordmark.ts` add `WORDMARK_ASCENDER_TOP` (the
h's top, about 2.44 units — take the exact value from the h's own outline points: the second subpath of
`parsePath(WORDMARK_PATH)`, the smallest y among its points), `wordmarkScaleForLetterHeight(letterMm)` = letterMm /
(WORDMARK_BASELINE − WORDMARK_ASCENDER_TOP), and `markLogoSlotMm()` → `{ widthMm, heightMm }` = WORDMARK_WIDTH and
WORDMARK_HEIGHT at that scale for `MARK_LETTER_HEIGHT_MM` (142.26 x 16.48). Add `markBlockFor(brandLogo: BrandLogo |
null, arrangement: "row" | "column")` → `MarkBlockLayout`: free = `markBlockLayout(markLogoSlotMm(), arrangement)`;
premium = `markBlockLayout(logoInBox(logo, markLogoSlotMm().widthMm, MARK_BRAND_LOGO_MAX_HEIGHT_MM), arrangement)` —
the one place every sheet gets its block, so no sheet can size a logo differently (lib/geometry stays free of
component imports: the slot's size is passed in). Test in `components/print-sheets/drawings/mark-block.test.ts`: the
constant equals the smallest y of every subpath taller than 50 units except the i's dot, the drawn h measures
inchesToMm(0.5), and markBlockFor gives the free and premium block sizes in the measurements.

**4. The pure composition and placement module (KEO-R4, Rule 1)** — create `lib/geometry/print-mark.ts`, pure (no
jsPDF, React, browser or components import), each export with a plain-English doc comment:
- `markBlockLayout(logo: { widthMm, heightMm }, arrangement: "row" | "column", slotWidthMm = logo.widthMm)` →
  `MarkBlockLayout { widthMm, heightMm, qr: { x, y, boxMm, moduleMm, quiet }, logo: { x, y, w, h }, line: { x,
  baselineY } }` exactly as in the measurements. Row: QR box at the left; the logo to its right, top on the QR's top row
  of squares; the line's baseline at max(the QR's bottom row, the logo's bottom + `MARK_LINE_GAP_MM` + 0.75 em); height
  max(QR box, baseline + 0.25 em); width QR box + the slot's length (142.26 — fixed, whatever the logo's length). Column (the
  Overview's corner): left-aligned on the logo's left edge — the logo; the line's baseline at the logo's bottom +
  `MARK_LINE_GAP_MM` + 0.75 em; the QR's dark squares from the line's descent (0.25 em) plus the quiet zone; the QR box
  overhanging the block by its quiet zone on the left and below (into the page margin); width the slot's length, height
  to the QR's bottom row of squares. The em is `inchesToMm(MARK_LINE_FONT_SIZE_PT / 72)`. The
  callers pass `markLogoSlotMm().widthMm` as the slot length (through `markBlockFor`). A free block and a premium block
  with a logo up to 19.83 mm tall have the same footprint and so land in the same spot; a taller logo makes a taller
  block that may land further from the nose (A4; recorded in the SUMMARY).
- `logoInBox(logo: { width, height }, boxWidthMm, boxHeightMm)` → `{ widthMm, heightMm }`: the logo as large as fits the
  box with its shape kept (min of the two ratios); the layout places it left-aligned with its top on the box's top
  (answer A4).
- `markBlockPlacement(geometry, windows, blockWidthMm, blockHeightMm, keepOut, clearanceMm = MARK_CLEARANCE_MM)` →
  `MarkBlockPlacement { pageIndex, topStation, halfWidthStart, insideOutline }`. `windows` is `MarkWindow[]`
  (`{ pageIndex, stationRange: [bottom, top], halfWidthRange: [left, right] }`, in reading order), `keepOut(pageIndex)`
  returns `{ bands: {top, bottom}[], rects: {top, bottom, left, right}[] }` in the board's own station / half-width
  frame. For each window in order: left edge = window left + clearance; skip the window if left + width + clearance
  passes its right edge; scan the block's top from min(window top − clearance, board length) toward the tail in
  `NAME_BLOCK_SEARCH_STEP_MM` steps while its bottom stays ≥ window bottom + clearance; reject a spot that overlaps any
  band, or comes within clearance of any rect; accept the first spot where the fine sampler's minimum half-width over the
  block's height is ≥ left + width + clearance. Last resort (no board in the sweep reaches it): the first window's
  deepest band, `insideOutline: false`.
- `tiledMarkWindows(layout)` — one window per page from `templatePageBoxes(layout)` (the boxes already stop at the
  overlap midlines; the clearance keeps the block 4 mm off them, more than the half-overlap a neighbour prints, so the
  block never appears on two sheets), half-width left edge max(0, box left).
- `tailClosureKeepOutBand(geometry, clearanceMm)` → `{ top: max(corner, tip station) + clearance, bottom: −Infinity }`
  or none for a tail without a closure.
- Tests in `lib/geometry/print-mark.test.ts`: both arrangements' numbers, logoInBox on the four fixtures' sizes, the
  scan's rules on synthetic windows and keep-outs, and the three named boards' tiled windows (Letter and A4) landing
  inside the outline.

**5. Drawing it with jsPDF** — create `components/template/draw-mark-block.ts` with
`drawMarkBlock(doc, origin: { x, y }, block: MarkBlockLayout, options: { brandLogo: BrandLogo | null; scale: number })`
returning `"wordmark" | "logo" | "logo-left-off"`. All ink pure black (the template sheets' ink). It maps a block point
(u along its width, v down its height) to the page as x = origin.x + u·scale, y = origin.y + v·scale — always upright
(the Overview's corner needs no turn, A3). The QR: every run from `shaperQrDarkRuns()` as one closed rectangle in ONE
`doc.path(...)` filled once with the nonzero rule, so no hairline seams appear between squares. The wordmark:
`parsePath(WORDMARK_PATH, ...)` scaled into `block.logo`, converted to jsPDF path ops locally (M→m, L→l, C→c, Z→h; do
not import sheet-pdf.ts into the template builders), `fillEvenOdd()` so the letters' holes stay open. A premium logo:
`doc.addImage(logo.src, "PNG", x, y, w, h, ...)` at `block.logo` (already fitted by `markBlockFor`) inside try/catch — if jsPDF cannot read it the logo
is left off and the line and QR still print (mirrors Phase 19's IN-05). The line: Helvetica normal at
`MARK_LINE_FONT_SIZE_PT · scale`. Import sizes from template.ts and print-mark.ts; no units import, so the
units-isolation ledger needs no new entry (if its "every print-surface file that imports units is named" test names this
file anyway, add it to `PRINT_SURFACE_OUT_OF_SCOPE_FILES` with a one-line reason).

**6. The Full Sized Template (tracer sheet).** In `build-template-pdf.ts`: add a REQUIRED `brandLogo: BrandLogo | null`
to `BuildTemplatePdfOptions` (required, never defaulted, like `system`: a caller that forgets it fails to compile). Move
`markKeepOutBands` and its label-reach constant here from `build-long-sheet-pdf.ts` (they describe `drawMarks`, which
lives here) and re-export them from `build-long-sheet-pdf.ts` so its test imports keep working. Resolve the block ONCE
beside the page-0 furniture (extend `resolvePageZeroFurniture`'s result, the same once-only rule as quick 260903-h7t):
block = `markBlockFor(options.brandLogo, "row")` (its height follows the logo, A4); windows = `tiledMarkWindows(layout)`;
keep-out bands = `markKeepOutBands` of the placements plus `tailClosureKeepOutBand`; keep-out rects on page 0 = the name
block (NAME_BOX_WIDTH_MM x its content height), the how-to box (its width x height) and the scale square (square x
footprint height), each from its resolved placement, in the board frame. In the page loop draw it on its own page only, at `halfWidthToX` / `stationToY` of its placement, after everything else. Export `templateMarkBlock(options)` → `{ pageIndex, rect }` (page
mm) and the placement, built from the same resolved object, for tests. Nothing that is already on any page moves.

**7. The dialog.** In `export-preview-dialog.tsx` read `activeBrand` from the existing `useBrand()` call and pass
`brandLogo: activeBrand?.logo ?? null` into `printTemplatePdf` (null whenever the server did not say premium or no paper
logo is stored — `activeBrandOf`, D-23). Keep the single `useUnits()` read and the `system` field on every call
(units-isolation pins both).

**8. Tests** in `build-template-pdf.test.ts` for the behaviour above (the sweep is about 6 s; give it a generous
timeout). Update any existing test that counts what is drawn on a page, deliberately and with a comment that the mark
is new — never loosen a containment or no-overlap rule.

**9. One real path, end to end:** a scratch script builds the Shortboard 6'2" Full Sized Template on Letter through
`buildTemplatePdf` with `brandLogo: null`, saves it, renders the block's page (page 3) at 300 dpi with a scratch copy of
`/Users/kontoes/Code/shaper/marketing/scripts/render-pdf.swift` changed to take a page number, and runs
`swift /Users/kontoes/Code/shaper/marketing/scripts/check-qr.swift https://www.shaperassistant.com <png>` — it must print
OK. Commit (tests and code, nothing under marketing/): "Every Full Sized Template now prints the Shaper Assistant mark —
a QR code, the wordmark at half-inch letters and a credit line — inside the board's outline, whole on one page; a
premium shaper's logo takes the wordmark's place".
  </action>
  <verify>
    <automated>npx vitest run lib/site/shaper-qr.test.ts lib/geometry/print-mark.test.ts lib/geometry/template.test.ts components/print-sheets/drawings/mark-block.test.ts components/template/build-template-pdf.test.ts components/template/build-long-sheet-pdf.test.ts lib/units-isolation.test.ts components/wordmark.test.ts && npx next typegen && npx tsc --noEmit</automated>
  </verify>
  <done>The QR matrix decodes to SITE_URL in a unit test; the tiled sheet prints the block inside the outline on one page for all 248 sweep boards on both papers, clear of every mark and piece of furniture; free prints the wordmark, premium the logo; the dialog passes the logo; Vision reads the QR off the rendered Shortboard page; committed.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: The same mark on the Paper Saver, the One Long Sheet, the Overview Sheet and the full-sized rail page</name>
  <files>lib/geometry/print-mark.ts, lib/geometry/print-mark.test.ts, components/template/build-strip-pdf.ts, components/template/build-strip-pdf.test.ts, components/template/build-long-sheet-pdf.ts, components/template/build-long-sheet-pdf.test.ts, components/template/build-overview-pdf.ts, components/template/build-overview-pdf.test.ts, components/template/export-preview-dialog.tsx, components/print-sheets/order-form-layout.ts, components/print-sheets/drawings/mark-block.ts, components/print-sheets/drawings/mark-block.test.ts, components/print-sheets/rail-full-size-sheet.ts, components/print-sheets/rail-full-size-sheet.test.ts, components/rails/view-full-sized-dialog.tsx, lib/units-isolation.test.ts, e2e/long-sheet.spec.ts, e2e/rails-full-size-print.spec.ts</files>
  <behavior>
    - Paper Saver, the sweep (Letter and A4): the block is insideOutline on one strip page, outside that page's overlap bands, 4 mm off its printable edges, clear of the name block, the scale square, every label row by STRIP_FURNITURE_ROW_GAP_MM, the page numeral's station by STRIP_FURNITURE_NUMERAL_GAP_MM, every mark line and the tail closure; on a slid page it starts 4 mm off the page's left edge (the 12'0" x 31" Letter case, 18 mm off the stringer).
    - One Long Sheet, the sweep: the block sits below the D-25 measurement block and clear of it, the name block, every mark band and the tail closure, insideOutline; the existing longSheetFurniture placements (name block, square block) are unchanged.
    - overviewMarkCorner: on Letter and A4 the box's left and bottom edges sit on the 10 mm margins; the free column scales to 0.534 and the 1"-premium column to 0.495 (to 0.001), never above 1, drawn wholly inside the box (all but the QR's quiet zone, which lies in the margin) and anchored to its bottom-left; the QR square (scale x MARK_QR_MODULE_MM) is at least OVERVIEW_MARK_MIN_QR_MODULE_MM for both.
    - Overview, the corner sweep (the measurements' 18,656 cases: each preset at every 2" from 4'0" to 12'0", widths every 1" from 16" to 25" plus 27/29/31" from 7'0", Letter and A4, with and without a board name, Imperial and Metric): OVERVIEW_MARK_BOX_MM at the bottom-left stays OVERVIEW_MARK_CLEARANCE_MM clear of the drawn outline (sampled every 1 mm of station over the box's height), every dashed station line, its width figure, its name and the WP OFFSET line, every spec row and the length label. Each text's rect is its jsPDF width by 0.8 em centred on its middle (the station labels, drawn with baseline middle) or from 0.75 em above to 0.25 em below its baseline (the spec rows, the length label) — the model the measurements used. If that model finds a case the box does not clear, the box shrinks to the largest that clears every case (never the clearance) and the new size is reported. Nothing else the sheet already prints moves.
    - The spec list's floor, through overviewFrame: every preset's plain list and the winged Fish's list keep the 5 mm pitch on Letter and A4 (the same rows at the same places as before); the fullest list (two wings, a cut in every section, eight channels — the existing fixture), on Letter and A4, named and unnamed, Imperial and Metric, ends with its last row's descent at least OVERVIEW_MARK_CLEARANCE_MM above the box, at a pitch above 4 mm (about 4.35 on Letter with a name); on Letter with a name a 40-row list keeps 5 mm and a 41-row list does not.
    - Rail page, every board in orderFormTestBoards plus thickness 2.5–5" in 0.25" steps, free and with the 1"-premium logo: the block is centred at the content box's foot, its air (scaled with it) below the key and the plot, inside the content box; scale 1 whenever the room allows (up to about 3.95" free, 3.85" premium), otherwise room / (block height + air); the QR square never under OVERVIEW_MARK_MIN_QR_MODULE_MM (0.295 free and 0.276 premium at 5").
    - Every sheet: free prints the wordmark and the line and no image (the rail page's PDF has no image when free); premium prints exactly one image (the logo) and the line; a broken logo leaves only the image off.
  </behavior>
  <action>
**1. More pure placement in `lib/geometry/print-mark.ts`** (tests in `print-mark.test.ts`):
- `stripMarkWindows(layout: StripLayout)` — one window per strip page, its station range less `layout.overlap` on each
  edge that borders another page (exactly `scanPagesForNameBlock`'s floor and ceiling), its half-width range from
  max(0, page left) to page right.
- `stripMarkKeepOutBands(page, labelRows, markSegments, clearanceMm)` — every label row on that page ±
  `STRIP_FURNITURE_ROW_GAP_MM`, the page numeral's station ± `STRIP_FURNITURE_NUMERAL_GAP_MM`, every mark segment's
  station ± clearance (the label rows and the numeral overlap the block sideways, so they are kept out by station, as
  the name block already is).
- `longSheetMarkWindows(layout, ceilingStation)` — the one page, its top at the ceiling the builder passes (the square
  block's bottom), the page's full half-width range.
- `overviewMarkCorner(paperWidthMm, paperHeightMm, marginMm, block: { widthMm, heightMm }, box =
  OVERVIEW_MARK_BOX_MM)` → `{ box: { x, y, w, h }, x, y, scale }` in page millimetres (answer A3 and its follow-up):
  the box's bottom-left corner on the page's margins; scale = min(1, box width / block width, box height / block
  height); the block anchored to the box's bottom-left (x = left margin, y = bottom margin − block height·scale). No
  search and no
  board input: the box is the same on every board, and the sweep test in `build-overview-pdf.test.ts` is what proves
  it clear (pure here; the text widths it needs come from jsPDF, which lib/geometry may not import).
- `overviewSpecFloorMm(paperHeightMm, marginMm, specFontSizePt)` → the lowest baseline the Overview's spec list may
  use: the box's top less `OVERVIEW_MARK_CLEARANCE_MM` and a quarter of the spec type's em
  (`inchesToMm(specFontSizePt / 72) / 4`) — 236.61 mm on Letter, 254.21 on A4.
- `footMarkRect(content: {x, y, w, h}, occupiedBottomMm, blockWidthMm, blockHeightMm, gapMm)` → `{ x, y, scale }` (answers
  A1, A2): scale = min(1, (content bottom − occupiedBottom) / (blockHeight + gapMm), content width / blockWidth) — the
  block and its air shrink together, so a 5" rail still prints QR squares of 0.27 mm or more (measurements); the block
  centred across the content box with its bottom on the content box's bottom edge.

**2. Paper Saver** (`build-strip-pdf.ts`): REQUIRED `brandLogo: BrandLogo | null` on `BuildStripPdfOptions`; resolve
the block once beside `stripFurniture` (keep-out rects: the name block and the scale square on their pages, in the board
frame; bands: `stripMarkKeepOutBands` plus `tailClosureKeepOutBand`); draw it with `drawMarkBlock` on its page at this
file's own `halfWidthToX` / `stationToY`; export `stripMarkBlock(options)` for tests (beside `stripFurnitureRects`).

**3. One Long Sheet** (`build-long-sheet-pdf.ts`): REQUIRED `brandLogo` on `BuildLongSheetPdfOptions`; `longSheetFurniture`
gains a fourth result, `mark`, placed by `markBlockPlacement` on `longSheetMarkWindows(layout, square block's bottom
station)` with the name block and square block as rects and `markKeepOutBands` + the tail closure as bands — the first
three results are computed exactly as now (D-25 untouched). Draw it after the shop lines. Update its header comment's
list of what the sheet carries.

**4. Overview Sheet — the bottom-left corner** (`build-overview-pdf.ts`, answer A3 and its follow-up): REQUIRED `brandLogo` on
`BuildOverviewPdfOptions`. Export one `overviewFrame(options, doc)` holding everything the page's layout decides before
it draws — content top, the wrapped spec rows and their pitch (measured to the mark's floor, `overviewSpecFloorMm`, in place of the bottom
margin — pass it as specLinePitch's page edge with a zero margin, or give specLinePitch a floor argument; its rule is
unchanged), drawing top, drawing box, outline scale, outline left
and top, centre x, the station mapping — and make `buildOverviewPdf` draw from it, so the test's frame and the printed
frame cannot disagree (the page's own bytes do not change: the existing overview tests stay green untouched). Export the
label constants the test needs to measure text (`STATION_TEXT_GAP_MM`, the three label font sizes, the spec font size)
rather than copying their numbers. Block = `markBlockFor(options.brandLogo, "column")`; place it with
`overviewMarkCorner(paper width, paper height, margin, block)`; draw it LAST with `drawMarkBlock` at its (x, y, scale).
Export `overviewMarkBlock(options)` → `{ box, rect, scale }` for tests. Add the founder's principle to the file's
header comment in his terms: cut-out sheets carry the mark inside the outline because they are kept and seen; the
Overview is never cut out, so its mark sits in the bottom-left corner as a column — logo, line, QR (2026-12-09). In `build-overview-pdf.test.ts`, the corner
sweep in the behaviour: for each case build the frame, then the rects of the outline over the box's height (the fine
outline half-width × scale either side of the centre line), each dashed station line, each station's width figure
(right-aligned at `STATION_TEXT_GAP_MM` left of the line, bold 9 pt), name (left-aligned right of the line, bold 7 pt)
and secondary WP OFFSET line (6.5 pt, 4 mm below), each spec row (Courier 9 pt at its pitch) and the length label,
measuring widths with a jsPDF doc at the builder's fonts; assert `OVERVIEW_MARK_CLEARANCE_MM` of daylight from all of
them. Measuring one fixed box per case is quick; if the 18,656 cases run past about 20 s on the loaded machine, keep
every A4 case (every case that set the bottom-left box's width was on A4) and thin the Letter cases to every 6", saying so in the test's comment.

**5. Full-sized rail page.** In `order-form-layout.ts` `railFullSize`, add `mark: { minGapAboveMm: 16 * DOT_MM }` (the air
kept between the key or the plot and the block, about 4.2 mm) with a plain-English note. Create
`components/print-sheets/drawings/mark-block.ts` with `markBlockItems(origin, block, scale, brandLogo, ink)` → `SheetItem[]`
— the same block as page-description items: the QR as one `path` item filled with the ink (one rectangle per dark run),
the wordmark through `wordmarkItem` filling `block.logo` (or the logo as an `image` item at `block.logo`), the line as a
`textItem` at 12 pt · scale, weight 400, the ink; parts `mark-qr`, `mark-wordmark` / `mark-logo`, `mark-line`. In
`rail-full-size-sheet.ts`: REQUIRED `brandLogo` on `RailFullSizeInput`; block = `markBlockFor(input.brandLogo, "row")`;
after the key, `footMarkRect(content, max(plot bottom, key bottom), block width, block height, F.mark.minGapAboveMm)`;
push `markBlockItems`; add `mark: Rect & { scale }` to `RailFullSizeFrame` and fold it into the overrun sums. The
founder ruled both halves on 2026-12-09: under the rail at full size, centred at the page's foot (A1), and shrunk to fit
on a rail too thick for it (A2) — the block and its air together, so the QR stays readable at 5".
`view-full-sized-dialog.tsx`: read `activeBrand` from `useBrand()` and pass `brandLogo: activeBrand?.logo ?? null` into
`printRailFullSize`.

**6. The dialog's other three calls** — `printStripPdf`, `printOverviewPdf` and `buildLongSheetPdf` in
`export-preview-dialog.tsx` each get `brandLogo: activeBrand?.logo ?? null`.

**7. Unit tests** for every behaviour above, in the builders' own test files (the strip and long-sheet sweeps reuse Task
1's board list and run free and with the tallest premium block; the Overview's corner sweep is its own 18,656 cases;
give the sweeps a generous timeout). Update count-of-drawn-things tests deliberately,
never loosen a containment rule. If `lib/units-isolation.test.ts`'s ledger names a new file, add it with its reason.

**8. Browser specs** (the PDFs are uncompressed, so their bytes can be searched): `e2e/long-sheet.spec.ts` — the
premium download's saved PDF contains the text `Designed and printed with www.ShaperAssistant.com` and, with the `wide`
stand-in, `/Subtype /Image`; with `unreadable` (premium, brand failed to load) the line and no image.
`e2e/rails-full-size-print.spec.ts` — the free frame PDF has no `/Subtype /Image`, and a new case with
`brandStandIn(page, "wide")` has exactly one.

**9. Gate** (all from the worktree root, nothing in marketing/ staged): `npx next typegen`, `npx tsc --noEmit`,
`npm run lint`, the unit files below plus `components/template` whole, then `PW_PORT=3105 IS_WEBPACK_TEST=1 npx playwright
test e2e/long-sheet.spec.ts e2e/rails-full-size-print.spec.ts` and `PW_PORT=3105 IS_WEBPACK_TEST=1 npx playwright test
e2e/board-lock-screens.spec.ts -g "x-template|x-rails"` (all three profiles). A browser test that fails under load is
re-run alone before it counts. Commit: "The Shaper Assistant mark now prints on the Paper Saver, the One Long Sheet (under
the measurement square), the Overview Sheet (in the page's bottom-left corner, logo over line over QR — that sheet is never cut out) and
the full-sized rail page (under the rail, smaller on a rail over about 4 inches thick), with a premium shaper's logo up
to an inch tall in the wordmark's place".
  </action>
  <verify>
    <automated>npx vitest run lib/geometry/print-mark.test.ts components/template components/print-sheets/rail-full-size-sheet.test.ts components/print-sheets/drawings/mark-block.test.ts lib/site/shaper-qr.test.ts lib/units-isolation.test.ts && npx next typegen && npx tsc --noEmit && npm run lint && PW_PORT=3105 IS_WEBPACK_TEST=1 npx playwright test e2e/long-sheet.spec.ts e2e/rails-full-size-print.spec.ts && PW_PORT=3105 IS_WEBPACK_TEST=1 npx playwright test e2e/board-lock-screens.spec.ts -g "x-template|x-rails"</automated>
  </verify>
  <done>All five sheets print the block, free and premium, placed by lib/geometry/print-mark.ts and proven by sweeps; both dialogs pass the logo; the gate is green; committed.</done>
</task>

<task type="checkpoint:human-verify" gate="blocking">
  <name>Task 3: The founder looks at every sheet, free and premium, before the merge</name>
  <what-built>
First make the pictures and the PDFs (a scratch script through the real builders and `renderSheetDoc` / the rail
page's own PDF path, never hand-drawn). Premium uses `lib/brand/__fixtures__/logo-wide.png` (4:1, so it prints the
full inch tall, 4" x 1" — the tallest block), with `logo-square.png` and `logo-very-wide.png` for two close-ups, each
one's width and height read from its PNG header. Save every PDF to
`/private/tmp/claude-501/s/247806814685/scratchpad/keo-pdfs/` (the orchestrator's scratchpad; if it cannot be written,
your own scratchpad, and say which). Render with the page-number copy of `render-pdf.swift` from Task 1 (full pages at
about 3000 px on the long side; the One Long Sheet as its top 700 mm, cut from the page as 20-03 did, so the block is
readable) into the worktree's `.planning/quick/261209-keo-print-the-shaper-assistant-mark-inside-e/pictures/`:

1. `keo-full-letter-shortboard-free.png` and `-premium.png` — the 6'2" Full Sized Template, Letter, page 3 of 16.
2. `keo-full-a4-shortboard-free.png` — the same on A4 (the page box lines show the block clear of the seams).
3. `keo-paper-saver-letter-shortboard-free.png` and `-premium.png` — the block's strip page.
4. `keo-long-sheet-shortboard-free.png` and `-premium.png` — the top 700 mm: name block, square block, then the mark.
5. `keo-overview-letter-shortboard-free.png` and `-premium.png` — the whole page, the block in its bottom-left corner;
   and `keo-overview-corner-free.png` / `keo-overview-corner-premium.png` — that corner alone at about 12 px/mm, so the
   small type and QR can be judged at their printed size.
6. `keo-rail-center-shortboard-free.png` and `-premium.png` — the centre section, the block under the key.
7. `keo-closeup-free.png`, `keo-closeup-premium-wide-logo.png`, `keo-closeup-premium-square-logo.png` and
   `keo-closeup-premium-very-wide-logo.png` — the block alone at about 12 px/mm, from the 6'2" Full Sized page (the
   half-inch letters and the QR legible; a 4:1 logo at 4" x 1", a square one at 1" x 1", a very wide one at the full
   5.6" and about 0.65" tall).
8. Free, the other two boards: `keo-full-letter-fish.png`, `keo-long-sheet-fish.png`, `keo-overview-letter-fish.png`
   (5'6" x 20.25"); `keo-full-letter-longboard-12ft.png`, `keo-long-sheet-longboard-12ft.png`,
   `keo-overview-letter-longboard-12ft.png`, `keo-rail-center-longboard-12ft.png` (12'0" x 22.5"); and
   `keo-full-letter-fish-premium.png` (the one measured sheet where the inch-tall logo moves the block: 309 mm from the
   nose instead of 257).
9. The tight cases: `keo-rail-center-4.5in-thick.png` and `keo-rail-center-5in-thick-premium.png` (the block shrunk
   under the key, A2 — the 5" premium one is the smallest rail mark); `keo-overview-a4-fish-7ft6-24in.png` (the
   board that sets the corner's width) and `keo-overview-letter-fullest-list-premium.png` (the winged Fish with every
   bottom cut and eight channels: the spec list drawn tighter above the corner, the premium column under it).

Then run the Vision reader on a 300 dpi render of every page that carries the block (crop the long sheet; the full
Overview page is fine): `swift /Users/kontoes/Code/shaper/marketing/scripts/check-qr.swift
https://www.shaperassistant.com <png...>`. Expect OK everywhere — the 5" premium rail (0.276 mm squares) is the closest to the 0.20 mm the reader
managed at plan time (the Overview's corner now prints 0.49–0.53 mm squares); a miss is reported to the founder in
the message below, plainly, before anything else. Record every line in the SUMMARY. Commit the pictures (only the pictures folder): "Pictures of the Shaper Assistant mark on every
printed sheet, for the founder's look".

Then stop and hand the orchestrator this summary, in these words or very close, with the absolute paths of the
pictures and of the PDF folder:

"Every template you cut out now carries the Shaper Assistant mark inside the board's outline, so it stays on the
template when you cut the waste paper away — the Full Sized Template, the Paper Saver and the One Long Sheet. It is one
block about 6.9" long and 1.3" tall: a QR code about an inch square at the left that opens www.shaperassistant.com, the
shaperassistant.com wordmark beside it with its tall letters exactly half an inch high, and under the wordmark the line
'Designed and printed with www.ShaperAssistant.com'. It sits on the stringer side, under everything already printed
near the nose, at least 4 mm from the stringer, the curve and every line or label; on the taped pages it is always whole
on one page, never across a join (6'2": page 3 of 16; 5'6" fish: page 3; 12'0": page 1). On the One Long Sheet it sits
under your measurement square. The QR squares are 1 mm, so a phone reads it from about half a metre — standing over a
blank — and it survives pencil and dust. Nothing else on any sheet has moved.

As you asked: on the full-sized rail page it prints full size, centred at the foot of the page under the rail and its
key, and on a rail over about 4" thick it prints smaller to fit (pictures: 4.5" and 5" thick — even at 5" the QR still
reads). A premium logo now stands up to an inch tall, as long as the wordmark at most, left-aligned, its shape kept: a
4:1 logo prints 4" x 1", a square one 1" x 1" (close-ups). An inch-tall logo makes the block a little taller, so on one
board measured — the 5'6" fish's Full Sized Template on Letter — the premium block sits 2" further down page 3 than the
free one; everywhere else it lands in the same spot.

The Overview Sheet, as you asked, carries it in the bottom-left corner, since that sheet is never cut out: the
wordmark (or your logo), the line under it and the QR under that, lined up on the left edge with the spec list above.
It is the same size on every board, the largest that clears every board's drawing and labels: about half of full size
— the QR about 13 mm square, the wordmark's letters about 7 mm, the line in 6-point type (with an inch-tall premium
logo: the logo about half an inch tall, the QR about 12 mm, the line 6 point). That is about 1.7 times what the
bottom-right corner allowed (QR 8 mm, letters 4 mm, the line under 4 point; with a premium logo the QR 7 mm and the line
3 point). One thing moves to make that room: on a board with both wings and most of its bottom cut, the spec list is
long enough to reach the corner, so its rows are drawn a little closer together (5 mm apart becomes about 4.4 mm on
Letter — picture: the fullest list); every other board's list prints exactly as before. The Mac's reader read every
QR code off the rendered pages [or: say plainly which did not]."
  </what-built>
  <how-to-verify>
    1. Open keo-full-letter-shortboard-free.png and -premium.png: the block inside the outline, on the stringer side, clear of the curve and the Nose 12" line; the premium page shows the logo in the wordmark's place, an inch tall.
    2. Open keo-closeup-free.png and the three premium close-ups: the letters read, the logos keep their shape, the QR scans with your phone off the screen.
    3. Open keo-full-a4-shortboard-free.png: the block well inside the page's box lines.
    4. Open the Paper Saver and One Long Sheet pictures, free and premium: the block inside the outline, clear of everything.
    5. Open the Overview pictures and the two corner close-ups: the block in the bottom-left corner under the spec list, clear of the drawing and its labels; on the fullest-list picture the rows a little closer but clear of each other and of the mark.
    6. Open the rail pictures, including 4.5" and 5" thick: the block under the key, smaller on the thick rails.
    7. Optionally print one PDF from the scratch folder at 100% and scan the QR codes off the paper, the Overview's corner included.
  </how-to-verify>
  <resume-signal>Type "approved", or describe what to change</resume-signal>
  <action>
On "approved": write the SUMMARY and finish; the orchestrator merges into premium-branding.

On a change: make only the change he describes — for the Overview's size or place, `OVERVIEW_MARK_BOX_MM`, the
`overviewMarkCorner` rule or the Overview call; for the rail, `footMarkRect`'s rule or call; for a logo's size,
`MARK_BRAND_LOGO_MAX_HEIGHT_MM` or `logoInBox` — with its tests, re-run Task 2's gate, re-render only the pictures it
touches, commit in plain English, and come back to this checkpoint with the new pictures.
  </action>
  <verify>
    <automated>swift /Users/kontoes/Code/shaper/marketing/scripts/check-qr.swift https://www.shaperassistant.com .planning/quick/261209-keo-print-the-shaper-assistant-mark-inside-e/pictures/keo-closeup-free.png</automated>
  </verify>
  <done>The founder has said "approved" to the pictures, recorded in the SUMMARY.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| server premium answer → client print | `useBrand().activeBrand` is non-null only when the server said premium and a paper logo is stored (D-05, D-23) |
| stored logo bytes → jsPDF | a premium shaper's own PNG data URL, already checked at upload (`parseStoredLogo`), handed to `addImage` |
| source code → printed QR | the 25 rows in `lib/site/shaper-qr.ts` decide where every printed code sends a phone |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-keo-01 | Tampering | `lib/site/shaper-qr.ts` | high | mitigate | `shaper-qr.test.ts` decodes the matrix with an independent reader and requires exactly `SITE_URL`; any edit that points the code elsewhere fails the suite; Vision reads the URL off the rendered pages in Task 3 |
| T-keo-02 | Denial of service | `drawMarkBlock` / `markBlockItems` logo | medium | mitigate | `addImage` in try/catch on the template sheets and sheet-pdf's existing inline-image rule on the rail page: a logo that will not decode is left off, the line and QR still print, the print never fails (tested) |
| T-keo-03 | Information disclosure / Elevation | brand on a free sheet | low | mitigate | the logo comes only from `activeBrand` (server-decided premium + stored logo); free, signed-out, lapsed and unreadable all print our wordmark (tested through the dialogs' single source) |
| T-keo-04 | Tampering | placement off the outline (a mark cut through when the template is cut) | medium | mitigate | `insideOutline` asserted true across the 248-board sweep on the three cut-out sheets, both papers, free and with the tallest premium block; the fallback is flagged and unreachable; the Overview's corner box asserted clear of the drawing and its labels on all 18,656 cases |
| T-keo-05 | Denial of service | a QR shrunk past reading (the Overview's corner, a 5" rail) | medium | mitigate | `OVERVIEW_MARK_MIN_QR_MODULE_MM = 0.25` held by tests on the Overview (free 0.53, inch-tall premium 0.49) and the rail page to 5" (0.295 / 0.276, block and air shrinking together); Vision reads both off the rendered pages in Task 3 |
| T-keo-SC | Tampering | npm installs | low | accept | nothing is installed; jsQR and the Swift scripts in the main checkout's marketing folder are used only in scratch checks, never imported by the app |
</threat_model>

<verification>
- `npx vitest run lib/site/shaper-qr.test.ts lib/geometry/print-mark.test.ts lib/geometry/template.test.ts components/template components/print-sheets/rail-full-size-sheet.test.ts components/print-sheets/drawings/mark-block.test.ts lib/units-isolation.test.ts components/wordmark.test.ts` green (a timeout re-run alone).
- `npx next typegen && npx tsc --noEmit` and `npm run lint` clean.
- `PW_PORT=3105 IS_WEBPACK_TEST=1 npx playwright test e2e/long-sheet.spec.ts e2e/rails-full-size-print.spec.ts` and the two `board-lock-screens` print cases green on all three profiles.
- Vision reads `https://www.shaperassistant.com` off every rendered page carrying the block, the premium Overview corner and the 5" premium rail included (a miss reported to the founder first).
- `git status` shows nothing under `marketing/` staged or committed by this task.
- The orchestrator runs `npm run test:e2e:prod` after the merge.
</verification>

<success_criteria>
- Every template that gets cut out — Full Sized (Letter, A4), Paper Saver, One Long Sheet — carries the QR, the wordmark (or a premium shaper's logo, up to an inch tall) and the credit line inside the board's outline, clear of everything already printed, never across a page seam; the Overview Sheet carries it in its bottom-left corner as a column (logo, line, QR), clear of the drawing and the spec list (the founder's principle: cut-out sheets inside the outline, the Overview never cut out); the full-sized rail page carries it under the rail, smaller only on a rail too thick for it.
- Full-size letters measure exactly 1/2"; the QR is 25 mm of 1 mm squares and decodes to the site in a unit test and off the rendered paper; no shrunk QR prints squares under 0.25 mm.
- All placement maths is pure and tested in `lib/geometry/print-mark.ts`; sizes in the layout files through `inchesToMm`; units-isolation green; nothing imported from `marketing/`.
- The founder approved the pictures before the merge.
</success_criteria>

<output>
Create `.planning/quick/261209-keo-print-the-shaper-assistant-mark-inside-e/261209-keo-SUMMARY.md` when done: what each
sheet now prints in plain English, the measured placements for the three named boards (page and distance from the nose
per sheet, free and premium; the Overview's corner box and scales), the QR square size and its reason, the Vision
read-back lines, the founder's four answers of 2026-12-09 (A1–A4) with his principle for the Overview in his words, the
discretion calls (the row block on the cut-out sheets and the rail page, the left-aligned column in the Overview's bottom-left corner, its line left unwrapped; the spec list's floor above it;
the block's height following the logo, so "same spot free or premium" holds only up to a 19.83 mm logo — the Fish 5'6"
Letter case; the line dropping under a tall logo; one corner size on every Overview; the rail's air shrinking with the
block), and the commits.
</output>

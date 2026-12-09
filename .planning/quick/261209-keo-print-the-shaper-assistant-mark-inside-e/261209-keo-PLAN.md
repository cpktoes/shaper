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
  # Task 2 (about 85k): four more sheets on the same helpers, the rail page's description, two dialogs, two browser
  # specs and the gate. Task 3 (about 40k): rendering about twenty pictures, the Vision QR read-back, the SUMMARY.

must_haves:
  truths:
    - "KEO-R1: a free shaper's Full Sized Template (Letter and A4), Paper Saver, One Long Sheet and Overview Sheet each print, inside the board's outline, one block: the QR code that opens https://www.shaperassistant.com, the shaperassistant.com wordmark beside it, and under the wordmark the line 'Designed and printed with www.ShaperAssistant.com'"
    - "KEO-R1: on the three full-size sheets the wordmark's tall letters (the h, ascender to baseline) measure exactly 1/2 inch (12.7 mm) and the wordmark 142.26 mm (5.60 in) long; the QR's squares are 1 mm, the code 25 mm across inside a 4 mm blank quiet zone"
    - "KEO-R1: the QR matrix lives in the app's own code (lib/site/shaper-qr.ts), nothing under marketing/ is imported, and a unit test decodes it back to SITE_URL with an independent reader; the Mac's Vision reader reads the URL off every rendered full-size and rail page"
    - "KEO-R2: a premium shaper with a stored logo (useBrand().activeBrand) gets their logo in the wordmark's place, fitted into the wordmark's own 142.26 x 16.48 mm box at the wordmark's height; the line and the QR code still print; a logo the PDF cannot read is left off and the line and QR still print"
    - "KEO-R3: on the Full Sized Template and the Paper Saver the block lies wholly inside one page's own box, 4 mm off every box line and outside every overlap strip, so it never crosses a page seam or prints twice"
    - "KEO-R3: on the One Long Sheet the block sits under the D-25 measurement block (square, caption, shop lines) and clear of it and of the name block"
    - "KEO-R3: on the Overview Sheet the block sits inside one half of the small outline, turned a quarter turn to read tail to nose, scaled down as one piece as large as fits"
    - "KEO-R3: on the full-sized rail page the block prints at full size on the same page, under the rail drawing and its key and clear of both; on a rail too thick to leave room (thicker than about 4 inches) it is drawn smaller as one piece to fit (provisional, the founder's question 2)"
    - "KEO-R4: the block keeps 4 mm (2 mm on the Overview) of daylight from the stringer, the curve, every station and wing mark line and its label, the tail closure, the name block, the how-to box, the scale square, the Paper Saver's numeral and label rows; every existing piece of furniture prints exactly where it printed before"
    - "KEO-R4: every placement and composition figure is computed in lib/geometry/print-mark.ts (pure, tested); the block's paper and type sizes live in lib/geometry/template.ts and order-form-layout.ts, built with inchesToMm; lib/units-isolation.test.ts stays green"
    - "KEO-R5: the founder has looked at free and premium pictures of every sheet, rendered from the real PDFs, and said approved, before the orchestrator merges into premium-branding"
  artifacts:
    - path: "lib/site/shaper-qr.ts"
      provides: "SHAPER_QR_ROWS (25 rows, 334 dark squares), SHAPER_QR_SIZE, SHAPER_QR_QUIET_MODULES, shaperQrDarkRuns()"
      contains: "SHAPER_QR_ROWS"
    - path: "lib/geometry/print-mark.ts"
      provides: "markBlockLayout, logoInSlot, markBlockPlacement, tiledMarkWindows, stripMarkWindows, stripMarkKeepOutBands, longSheetMarkWindows, tailClosureKeepOutBand, overviewMarkBlockFit, footMarkRect"
      contains: "markBlockPlacement"
    - path: "components/template/draw-mark-block.ts"
      provides: "drawMarkBlock: the block drawn with jsPDF, upright or a quarter turn, at any scale, wordmark or logo"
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
      pattern: "markBlockPlacement|overviewMarkBlockFit|footMarkRect"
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
  wordmark's place at a matching height; our line and the QR still print.
- **KEO-R3** — the five sheets: Full Sized Template tiled on Letter or A4 (never across a page seam), Paper Saver, One
  Long Sheet (clear of D-25's square, caption, shop lines and the name block), Overview Sheet (inside the small outline,
  scaled down; smaller than 1/2" accepted), and the full-sized rail page ("Beside the rail": same page, clear of it).
- **KEO-R4** — inside the outline and clear of the stringer, station marks, labels and every other printed mark;
  placement maths pure and tested in `lib/geometry/` (CLAUDE.md Rule 1); no raw inch factor, units-isolation green
  (Rule 2); paper and type sizes in the existing layout files, built with `inchesToMm`.
- **KEO-R5** — lands on `premium-branding` before Phase 20's go-live (20-05) and ships in the same push; the founder sees
  real rendered pages, free and premium, of every sheet before the merge; the last task is a blocking human-verify.

Purpose: every template a shaper prints carries the app with it — on the foam, after the waste paper is cut away.
Output: the QR matrix module, one pure composition-and-placement module, one jsPDF drawing helper and one
page-description helper, the five sheets wired for free and premium, tests, about twenty pictures and the saved PDFs.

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
m1–m8, qr.mjs, qrpdf.mjs) on the real builders' own furniture, marks and outlines, with a prototype of the placement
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

**The block (one composition everywhere): the QR at the left, the wordmark (or logo) to its right, the line under the
wordmark.** In block millimetres from its top-left: the QR's quiet-zone box 0..33 x 0..33, its dark squares 4..29; the
logo slot x 33 → 175.26, y 4 → 20.48 (the wordmark fills it; its top lines up with the QR's top row of squares); the line's
baseline at y 29 (the QR's bottom row), x 33. Block: **175.26 x 33.00 mm (6.90" x 1.30")**. Inside the outline it needs a
half-width of 4 + 175.26 + 4 = **183.26 mm (7.21")** — the board at least 14.43" wide — over its 33 mm. A stacked
version (wordmark over QR + line, 146.26 x 49.48) also fits every full-size sheet, but on the 12'0" Overview's narrow
outline it reaches only 0.27 of full size where this one reaches 0.37, so one composition everywhere is this one.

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
Sheet every time (0 misses; 5.8 s for the whole sweep).

**Overview Sheet.** Its outline is drawn small (the 6'2" is 57.9 x 228.4 mm, a half of 28.9 mm), so the block is turned a
quarter turn to run along the board and scaled down as one piece. Largest scale that fits one half, 2 mm clear of the
stringer, the curve and the dashed stations (Letter):

| Board | Scale | Letters | QR (square) | Line | Read the other way (across) |
|-------|-------|---------|-------------|------|------------------------------|
| Fish 5'6" | 0.39 | 5.0 mm | 9.7 mm (0.39) | 4.7 pt | 0.175 |
| Shortboard 6'2" | 0.415 | 5.3 mm | 10.4 mm (0.41) | 5.0 pt | 0.14 |
| Longboard 12'0" | 0.37 | 4.7 mm | 9.2 mm (0.37) | 4.4 pt | 0.075 |

Across the 496-case sweep (both papers) the median scale is 0.405 and 32 cases fall under 0.25, all stubby or extreme
boards (4'0"–5'0" at 20.5"–25" wide; 11'6"–12'0" at 16"); the smallest is 0.157 (4'0" x 25" on A4: QR 3.9 mm, squares
0.16 mm — the size Vision could not read). That is the founder's question 3.

**Full-sized rail page.** The rail drawing is centred and nearly page-wide: the room BESIDE it is 4–51 mm on every
board measured (a 175 mm block cannot sit there). The room UNDER the key is 61–104 mm on every normal board (the 12'0"
centre section, 3" thick, is the least at 61 mm) — and by rail thickness: 2.5" 74 mm, 3" 61, 3.5" 49, 4" 36, 4.5" 23,
5" 11 (the FOIL slider allows 5"). The 33 mm block plus 4.23 mm of air fits under the key up to about 4" thick. Founder's
questions 1 and 2.
</measurements>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Tracer — the mark printed inside the Full Sized Template's outline, free and premium, end to end</name>
  <files>lib/site/shaper-qr.ts, lib/site/shaper-qr.test.ts, lib/geometry/template.ts, lib/geometry/print-mark.ts, lib/geometry/print-mark.test.ts, components/print-sheets/drawings/wordmark.ts, components/print-sheets/drawings/mark-block.test.ts, components/template/draw-mark-block.ts, components/template/build-template-pdf.ts, components/template/build-template-pdf.test.ts, components/template/build-long-sheet-pdf.ts, components/template/export-preview-dialog.tsx</files>
  <behavior>
    - shaper-qr: SHAPER_QR_ROWS is 25 strings of 25, 334 dark squares, the three finder patterns in place; an independent version-2 reader written in the test (format information, unmasking, the zigzag codeword read, a Reed-Solomon check with every syndrome zero, the byte-mode parse) decodes it to SITE_URL exactly; shaperQrDarkRuns() covers every dark square once and nothing else.
    - wordmark helpers: the h's ascender-to-baseline, measured from parsePath's own commands at markLogoSlotMm()'s scale, is inchesToMm(0.5) within 0.01 mm; the slot is 142.26 x 16.48 mm (to 0.01).
    - markBlockLayout(slot) gives a 175.26 x 33 block, the QR box 33 x 33 at the block's left with its dark squares 4 mm in, the slot at (33, 4), the line's baseline at (33, 29); logoInSlot fits a wide, a square and a very wide logo inside the slot, left-aligned, at the slot's height unless the logo is wider than 142.26 / 16.48.
    - markBlockPlacement: on synthetic windows and keep-outs, the first fit from the nose; never inside a keep-out band or within clearance of a keep-out rect; always inside its window shrunk by clearance; the outline clears the block's outboard edge by clearance over its whole height; insideOutline false only on the last-resort fallback.
    - Tiled sheet, the sweep (every preset outline at every 6" from 4'0" to 12'0", widths 16, 20.5, 25 and 31 from 7'0", Letter and A4, plus phase16WingBoards): the block is insideOutline, wholly inside its page's box 4 mm off every box line, clear of every page-0 furniture rect, every mark band and the tail closure band; the three named boards land on the page and station in the measurements table (within 1 mm).
    - Tiled PDF: free prints the credit line once and no image; premium (logo-wide.png) prints exactly one image and the credit line; a logo whose bytes will not decode leaves the image off and still prints the line; every existing furniture placement is identical with and without a logo.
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
`MARK_CLEARANCE_MM = NAME_BOX_CLEARANCE_MM` (the 4 mm daylight rule), `OVERVIEW_MARK_CLEARANCE_MM = 2` (the small
drawing's daylight, in paper millimetres). Export the existing fine sampler `minMaxHalfWidthOverStationSpanFine` and
`NAME_BLOCK_SEARCH_STEP_MM` unchanged (one word each) so the new module scans exactly as `longSheetSquareBlockPlacement`
does. Change nothing else in template.ts: its characterisation snapshots must not move.

**3. The wordmark at 1/2" letters.** In `components/print-sheets/drawings/wordmark.ts` add `WORDMARK_ASCENDER_TOP` (the
h's top, about 2.44 units — take the exact value from the h's own outline points: the second subpath of
`parsePath(WORDMARK_PATH)`, the smallest y among its points), `wordmarkScaleForLetterHeight(letterMm)` = letterMm /
(WORDMARK_BASELINE − WORDMARK_ASCENDER_TOP), and `markLogoSlotMm()` → `{ widthMm, heightMm }` = WORDMARK_WIDTH and
WORDMARK_HEIGHT at that scale for `MARK_LETTER_HEIGHT_MM` (142.26 x 16.48). Test in
`components/print-sheets/drawings/mark-block.test.ts`: the constant equals the smallest y of every subpath taller than
50 units except the i's dot, and the drawn h measures inchesToMm(0.5).

**4. The pure composition and placement module (KEO-R4, Rule 1)** — create `lib/geometry/print-mark.ts`, pure (no
jsPDF, React, browser or components import), each export with a plain-English doc comment:
- `markBlockLayout(slot, moduleMm = MARK_QR_MODULE_MM, size = 25, quiet = 4)` → `MarkBlockLayout { widthMm, heightMm,
  qr: { x, y, boxMm, moduleMm, quiet }, logoSlot: { x, y, w, h }, line: { x, baselineY } }` exactly as in the
  measurements (QR box at the left; slot to its right with its top on the QR's top row of squares; the line's baseline
  on the QR's bottom row of squares, starting at the slot's left). The footprint never depends on the logo, so a free
  and a premium sheet place the block in the same spot (discretion, recorded in the SUMMARY).
- `logoInSlot(slot, { width, height })` → the contained rect: as tall as the slot (the wordmark's height — "a matching
  height", KEO-R2) unless that makes it wider than the slot, then as wide as the slot; left-aligned; centred in the
  slot's height.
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
- Tests in `lib/geometry/print-mark.test.ts`: the composition numbers, logoInSlot, the scan's rules on synthetic
  windows and keep-outs, and the three named boards' tiled windows (Letter and A4) landing inside the outline.

**5. Drawing it with jsPDF** — create `components/template/draw-mark-block.ts` with
`drawMarkBlock(doc, origin: { x, y }, block: MarkBlockLayout, options: { brandLogo: BrandLogo | null; scale: number;
quarterTurn: boolean })` returning `"wordmark" | "logo" | "logo-left-off"`. All ink pure black (the template sheets'
ink). It maps a block point (u along its width, v down its height) to the page as x = origin.x + u·scale, y = origin.y +
v·scale upright; turned a quarter turn (used by the Overview in Task 2) it reads tail to nose: x = origin.x + v·scale,
y = origin.y + W·scale − u·scale (W = block width), text drawn with jsPDF's `angle: 90`. The QR: every run from
`shaperQrDarkRuns()` as one closed rectangle in ONE `doc.path(...)` filled once with the nonzero rule, so no hairline
seams appear between squares. The wordmark: `parsePath(WORDMARK_PATH, ...)` at the slot's scale, converted to jsPDF
path ops locally (M→m, L→l, C→c, Z→h; do not import sheet-pdf.ts into the template builders), `fillEvenOdd()` so the
letters' holes stay open; turned, map every point through the rotation instead of the scale-and-offset. A premium logo:
`logoInSlot`, then `doc.addImage(logo.src, "PNG", x, y, w, h, ...)` inside try/catch — if jsPDF cannot read it the logo
is left off and the line and QR still print (mirrors Phase 19's IN-05). The line: Helvetica normal at
`MARK_LINE_FONT_SIZE_PT · scale`. Import sizes from template.ts and print-mark.ts; no units import, so the
units-isolation ledger needs no new entry (if its "every print-surface file that imports units is named" test names this
file anyway, add it to `PRINT_SURFACE_OUT_OF_SCOPE_FILES` with a one-line reason).

**6. The Full Sized Template (tracer sheet).** In `build-template-pdf.ts`: add a REQUIRED `brandLogo: BrandLogo | null`
to `BuildTemplatePdfOptions` (required, never defaulted, like `system`: a caller that forgets it fails to compile). Move
`markKeepOutBands` and its label-reach constant here from `build-long-sheet-pdf.ts` (they describe `drawMarks`, which
lives here) and re-export them from `build-long-sheet-pdf.ts` so its test imports keep working. Resolve the block ONCE
beside the page-0 furniture (extend `resolvePageZeroFurniture`'s result, the same once-only rule as quick 260903-h7t):
block = `markBlockLayout(markLogoSlotMm())`; windows = `tiledMarkWindows(layout)`; keep-out bands = `markKeepOutBands`
of the placements plus `tailClosureKeepOutBand`; keep-out rects on page 0 = the name block (NAME_BOX_WIDTH_MM x its
content height), the how-to box (its width x height) and the scale square (square x footprint height), each from its
resolved placement, in the board frame. In the page loop draw it on its own page only, at `halfWidthToX` /
`stationToY` of its placement, after everything else. Export `templateMarkBlock(options)` → `{ pageIndex, rect }` (page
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
    - Overview, the sweep (Letter and A4): the block is turned a quarter turn, inside the right half of the drawn outline, 2 mm clear of the stringer, the curve and every dashed station line; its scale is the largest that fits (to 0.005), never above 1; the three named boards give about 0.39, 0.415 and 0.37 on Letter.
    - Rail page, every board in orderFormTestBoards plus thickness 2.5–5": the block is centred at the content box's foot, at least the layout's gap below the key and the plot, inside the content box; scale 1 whenever the room allows (up to about 4" thick), otherwise the largest scale that fits.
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
- `overviewMarkBlockFit(geometry, stationLines, outlineScale, blockWidthMm, blockHeightMm, clearancePageMm =
  OVERVIEW_MARK_CLEARANCE_MM)` → `{ scale, topStation, halfWidthStart, insideOutline }`, in board millimetres: the block
  turned a quarter turn, so it runs blockWidth·scale / outlineScale along the board and blockHeight·scale / outlineScale
  across; clearance is clearancePageMm / outlineScale in the board's frame; one window (the whole length, the right
  half from the stringer); keep-out bands are the dashed stations ± clearance. Binary-search the scale between 0 and 1
  (twelve halvings, then rounded down to 0.005) for the largest at which `markBlockPlacement` finds a spot; the spot is
  that call's first fit from the nose.
- `footMarkRect(content: {x, y, w, h}, occupiedBottomMm, blockWidthMm, blockHeightMm, minGapMm)` → `{ x, y, scale }`:
  scale = min(1, (content bottom − occupiedBottom − minGap) / blockHeight, content width / blockWidth); the block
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

**4. Overview Sheet** (`build-overview-pdf.ts`): REQUIRED `brandLogo` on `BuildOverviewPdfOptions`. Pull the drawing's
frame (content top, drawing top, drawing box, scale, outline left and top, centre x — all of it decided before any spec
line is drawn) into one private function used by both `buildOverviewPdf` and a new exported `overviewMarkBlock(options)`
→ `{ scale, rect (page mm), placement }`, so the drawn block and the tested block cannot disagree. Call
`overviewMarkBlockFit` with the stations from `overviewStationLines(geometry, system)`; draw with `drawMarkBlock`,
`quarterTurn: true`, at the block's page rect: x from the centre line + halfWidthStart·outlineScale, y from the station
mapping of its top. jsPDF's `addImage` rotation pivot is not documented the same in every version: read it in
`node_modules/jspdf` and prove the premium logo lands in its slot with the premium Overview picture in Task 3.

**5. Full-sized rail page.** In `order-form-layout.ts` `railFullSize`, add `mark: { minGapAboveMm: 16 * DOT_MM }` (the air
kept between the key or the plot and the block, about 4.2 mm) with a plain-English note. Create
`components/print-sheets/drawings/mark-block.ts` with `markBlockItems(origin, block, scale, brandLogo, ink)` → `SheetItem[]`
— the same block as page-description items: the QR as one `path` item filled with the ink (one rectangle per dark run),
the wordmark through `wordmarkItem` filling the slot (or the logo as an `image` item at `logoInSlot`), the line as a
`textItem` at 12 pt · scale, weight 400, the ink; parts `mark-qr`, `mark-wordmark` / `mark-logo`, `mark-line`. In
`rail-full-size-sheet.ts`: REQUIRED `brandLogo` on `RailFullSizeInput`; after the key, `footMarkRect(content, max(plot
bottom, key bottom), block width, block height, F.mark.minGapAboveMm)`; push `markBlockItems`; add `mark: Rect & { scale }`
to `RailFullSizeFrame` and fold it into the overrun sums. This reads "Beside the rail" as "on the same page, under the
drawing and its key" because the room beside it is 4–51 mm (founder's question 1), and draws the block smaller on a rail
thicker than about 4" (question 2) — both provisional until his answer at Task 3, and each a one-call change.
`view-full-sized-dialog.tsx`: read `activeBrand` from `useBrand()` and pass `brandLogo: activeBrand?.logo ?? null` into
`printRailFullSize`.

**6. The dialog's other three calls** — `printStripPdf`, `printOverviewPdf` and `buildLongSheetPdf` in
`export-preview-dialog.tsx` each get `brandLogo: activeBrand?.logo ?? null`.

**7. Unit tests** for every behaviour above, in the builders' own test files (the sweeps reuse Task 1's board list; the
Overview sweep binary-searches 496 cases, give it a generous timeout). Update count-of-drawn-things tests deliberately,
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
the measurement square), the Overview Sheet (turned along the small board) and the full-sized rail page (under the
rail), with a premium shaper's logo in the wordmark's place".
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
page's own PDF path, never hand-drawn). Premium uses `lib/brand/__fixtures__/logo-wide.png` (and `logo-square.png` for
one close-up), its width and height read from the PNG header. Save every PDF to
`/private/tmp/claude-501/s/247806814685/scratchpad/keo-pdfs/` (the orchestrator's scratchpad; if it cannot be written,
your own scratchpad, and say which). Render with the page-number copy of `render-pdf.swift` from Task 1 (full pages at
about 3000 px on the long side; the One Long Sheet as its top 700 mm, cut from the page as 20-03 did, so the block is
readable) into the worktree's `.planning/quick/261209-keo-print-the-shaper-assistant-mark-inside-e/pictures/`:

1. `keo-full-letter-shortboard-free.png` and `-premium.png` — the 6'2" Full Sized Template, Letter, page 3 of 16.
2. `keo-full-a4-shortboard-free.png` — the same on A4 (the page box lines show the block clear of the seams).
3. `keo-paper-saver-letter-shortboard-free.png` and `-premium.png` — the block's strip page.
4. `keo-long-sheet-shortboard-free.png` and `-premium.png` — the top 700 mm: name block, square block, then the mark.
5. `keo-overview-letter-shortboard-free.png` and `-premium.png` — the whole page.
6. `keo-rail-center-shortboard-free.png` and `-premium.png` — the centre section.
7. `keo-closeup-free.png` and `keo-closeup-premium-square-logo.png` — the block alone at about 12 px/mm, from the 6'2"
   Full Sized page (the half-inch letters and the QR legible; the square logo shows a square logo's size at the
   wordmark's height).
8. Free, the other two boards: `keo-full-letter-fish.png`, `keo-long-sheet-fish.png`, `keo-overview-letter-fish.png`
   (5'6" x 20.25"); `keo-full-letter-longboard-12ft.png`, `keo-long-sheet-longboard-12ft.png`,
   `keo-overview-letter-longboard-12ft.png`, `keo-rail-center-longboard-12ft.png` (12'0" x 22.5").
9. For the questions: `keo-rail-center-4.5in-thick.png` (a 4.5" rail: the block drawn smaller under the key) and
   `keo-overview-4ft-25in.png` (the smallest Overview block in the sweep).

Then run the Vision reader on a 300 dpi render of every page that carries the block (crop the long sheet; the full
Overview page is fine): `swift /Users/kontoes/Code/shaper/marketing/scripts/check-qr.swift
https://www.shaperassistant.com <png...>`. Expect OK everywhere except, perhaps, the 4'0" x 25" Overview; record every
line in the SUMMARY. Commit the pictures (only the pictures folder): "Pictures of the Shaper Assistant mark on every
printed sheet, for the founder's look".

Then stop and hand the orchestrator this summary, in these words or very close, with the absolute paths of the
pictures and of the PDF folder:

"Every template you print now carries the Shaper Assistant mark inside the board's outline, so it stays on the template
when you cut the waste paper away. It is one block about 6.9" long and 1.3" tall: a QR code about an inch square at the
left that opens www.shaperassistant.com, the shaperassistant.com wordmark beside it with its tall letters exactly half
an inch high, and under the wordmark the line 'Designed and printed with www.ShaperAssistant.com'. It sits on the
stringer side, under everything already printed near the nose, at least 4 mm from the stringer, the curve and every
line or label; on the taped pages it is always whole on one page, never across a join (6'2": page 3 of 16; 5'6" fish:
page 3; 12'0": page 1). On the One Long Sheet it sits under your measurement square. If you are premium and have
uploaded a logo, your logo takes the wordmark's place at the wordmark's height; the line and the QR code stay. The QR
squares are 1 mm, so a phone reads it from about half a metre — standing over a blank — and it survives pencil and dust.
Nothing else on any sheet has moved.

Four things need your eye or your answer:
1. Full-sized rail: there is no room beside the rail drawing (4 to 51 mm on every board), so the mark sits under the
   drawing and its key, at the foot of the same page, full size (picture 6). Is that what you meant by 'beside the rail'?
2. A rail thicker than about 4" leaves less room under the drawing than the mark needs, so there it is drawn smaller to
   fit (picture: 4.5" thick). Keep that, or something else?
3. Overview Sheet: the board is drawn small, so the mark is turned to run along the board inside one half and shrunk to
   fit — about 4/10 of full size on most boards (QR about 1 cm). On short, very wide boards it gets tiny: a 4'0" x 25"
   prints it at about 1/6 (QR 4 mm, which a phone probably cannot read; picture: 4ft 25in). Fine as it is?
4. A premium logo is fitted to the wordmark's height, about 0.65"; a square logo therefore prints as a 0.65" square
   (close-up picture). Is that the size you want?"
  </what-built>
  <how-to-verify>
    1. Open keo-full-letter-shortboard-free.png and -premium.png: the block inside the outline, on the stringer side, clear of the curve and the Nose 12" line; the premium page shows the logo in the wordmark's place.
    2. Open keo-closeup-free.png: the letters read, the QR scans with your phone off the screen.
    3. Open keo-full-a4-shortboard-free.png: the block well inside the page's box lines.
    4. Open the Paper Saver, One Long Sheet, Overview and rail pictures, free and premium: the block inside the outline (beside the rail on the rail page), clear of everything.
    5. Optionally print one PDF from the scratch folder at 100% and scan the QR code off the paper.
    6. Answer the four questions.
  </how-to-verify>
  <resume-signal>Type "approved" (answers to the four questions included, or "as built"), or describe what to change</resume-signal>
  <action>
On "approved" with every question answered "as built": write the SUMMARY and finish; the orchestrator merges into
premium-branding.

On an answer that changes question 1 or 2 (the rail page), question 3 (the Overview) or question 4 (the logo's height):
make only that change — `footMarkRect`'s call or rule, `overviewMarkBlockFit`'s rule or the Overview call, or
`logoInSlot`'s rule — with its tests, re-run Task 2's gate, re-render only the affected pictures, commit in plain
English, and come back to this checkpoint with the new pictures. On anything else: make the change he describes, re-run
the gate and the pictures it touches, and come back here.
  </action>
  <verify>
    <automated>swift /Users/kontoes/Code/shaper/marketing/scripts/check-qr.swift https://www.shaperassistant.com .planning/quick/261209-keo-print-the-shaper-assistant-mark-inside-e/pictures/keo-closeup-free.png</automated>
  </verify>
  <done>The founder has said "approved" with his answers recorded in the SUMMARY.</done>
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
| T-keo-04 | Tampering | placement off the outline (a mark cut through when the template is cut) | medium | mitigate | `insideOutline` asserted true across the 248-board sweep on every sheet, both papers; the fallback is flagged and unreachable |
| T-keo-SC | Tampering | npm installs | low | accept | nothing is installed; jsQR and the Swift scripts in the main checkout's marketing folder are used only in scratch checks, never imported by the app |
</threat_model>

<verification>
- `npx vitest run lib/site/shaper-qr.test.ts lib/geometry/print-mark.test.ts lib/geometry/template.test.ts components/template components/print-sheets/rail-full-size-sheet.test.ts components/print-sheets/drawings/mark-block.test.ts lib/units-isolation.test.ts components/wordmark.test.ts` green (a timeout re-run alone).
- `npx next typegen && npx tsc --noEmit` and `npm run lint` clean.
- `PW_PORT=3105 IS_WEBPACK_TEST=1 npx playwright test e2e/long-sheet.spec.ts e2e/rails-full-size-print.spec.ts` and the two `board-lock-screens` print cases green on all three profiles.
- Vision reads `https://www.shaperassistant.com` off every rendered page carrying the block (the 4'0" x 25" Overview reported either way).
- `git status` shows nothing under `marketing/` staged or committed by this task.
- The orchestrator runs `npm run test:e2e:prod` after the merge.
</verification>

<success_criteria>
- Every printed template — Full Sized (Letter, A4), Paper Saver, One Long Sheet, Overview — carries the QR, the wordmark (or a premium shaper's logo) and the credit line inside the board's outline, clear of everything already printed, never across a page seam; the full-sized rail page carries it on the same page clear of the rail.
- Full-size letters measure exactly 1/2"; the QR is 25 mm of 1 mm squares and decodes to the site in a unit test and off the rendered paper.
- All placement maths is pure and tested in `lib/geometry/print-mark.ts`; sizes in the layout files through `inchesToMm`; units-isolation green; nothing imported from `marketing/`.
- The founder approved the pictures and answered the four questions before the merge.
</success_criteria>

<output>
Create `.planning/quick/261209-keo-print-the-shaper-assistant-mark-inside-e/261209-keo-SUMMARY.md` when done: what each
sheet now prints in plain English, the measured placements for the three named boards (page and distance from the nose
per sheet; Overview scale), the QR square size and its reason, the Vision read-back lines, the founder's four answers,
the discretion calls (one composition everywhere; a fixed footprint so free and premium land in the same spot; the logo
contained in the wordmark's box; the Overview turned to read tail to nose in the right half), and the commits.
</output>

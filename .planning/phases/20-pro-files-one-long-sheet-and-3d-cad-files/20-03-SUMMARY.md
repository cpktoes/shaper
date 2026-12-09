---
phase: 20-pro-files-one-long-sheet-and-3d-cad-files
plan: 03
subsystem: printouts (Full Sized Template)
tags: [long-sheet, jspdf, template, print, rule-1, rule-2]
status: complete
requires: []
provides:
  - "lib/geometry/template.ts: LONG_SHEET_ROLL_WIDTH_MM, LONG_SHEET_WIDTH_MM, LONG_SHEET_MARGIN_MM, PlacementLayout, LongSheetLayout, computeLongSheetLayout, longSheetCaption, LONG_SHEET_LOCKED_CAPTION, longSheetSquareCaption, longSheetShopLines, longSheetPreviewCaption, LONG_SHEET_PREVIEW_NAME"
  - "components/template/build-long-sheet-pdf.ts: BuildLongSheetPdfOptions, longSheetFurniture, buildLongSheetPdf, longSheetFileName (+ SHOP_SLOT_WIDTH_MM, SHOP_SLOT_HEIGHT_MM, SHOP_GAP_MM)"
  - "components/template/build-template-pdf.ts: thirteen in-place exports (stationToY, halfWidthToX, drawOutlineCurve, drawMarks, drawTailClosure, drawScaleSquare, drawNameBlock, ResolvedNameBlock, SCALE_SQUARE_MM, SCALE_SQUARE_FOOTPRINT_HEIGHT_MM, STRINGER_LINE_WEIGHT_MM, STRINGER_DASH_PATTERN, NAME_BOX_PADDING_MM)"
affects:
  - "20-04 (the Print Template popup's fourth card and the download build on these exactly)"
tech-stack:
  added: []
  patterns:
    - "Placement functions take a structural slice (PlacementLayout = Pick<TemplateLayout, 'pages' | 'rows' | 'overlap'>) so a one-page layout is placed by the same rules as the tiled grid"
    - "A second printout drawn with the first one's own exported helpers, the first proved byte-identical by a before/after digest of 68 PDFs"
key-files:
  created:
    - components/template/build-long-sheet-pdf.ts
    - components/template/build-long-sheet-pdf.test.ts
    - .planning/phases/20-pro-files-one-long-sheet-and-3d-cad-files/pictures/20-03-*.png (eight)
    - .planning/phases/20-pro-files-one-long-sheet-and-3d-cad-files/pictures/20-03-pictures-source.tar.gz
  modified:
    - lib/geometry/template.ts
    - lib/geometry/template.test.ts
    - components/template/build-template-pdf.ts
    - lib/units-isolation.test.ts
decisions:
  - "The long sheet is drawn by the tiled Full Sized Template's own helpers, exported in place with unchanged bodies; drawScaleSquare gained a defaulted caption argument, so the tiled bytes do not move."
  - "lib/geometry/template.ts counts as the display boundary for a converted print surface (units-isolation), the precedent order-form-words set: it is itself on the converted list and checked to import measure-display."
metrics:
  duration: "about 20 minutes to the checkpoint (17:32Z to 17:52Z, 2026-12-09)"
  completed: 2026-12-09
actuals:
  tokens: 9700    # chars/4 over the added lines of the six code and test files (38,744 chars)
  tasks: 2        # of 3; Task 3 is the founder's look, pending
  commits: 7      # three task/picture commits, the SUMMARY, the D-25 change, its pictures and this SUMMARY update
---

# Phase 20 Plan 03: The One Long Sheet — layout, words and builder Summary

**The Full Sized Template drawn once, true size, on a single 23"-wide page as long as the board (for a 24" roll), by the tiled template's own drawing code, with a "measure before cutting" square and a two-line print-shop note, in both Imperial and Metric. The tiled Full Sized Template and Paper Saver come out exactly as before, byte for byte.**

## What changes for the shaper

Nothing on screen yet. This plan builds the sheet itself, as code and as pictures; plan 20-04 adds the fourth card to the Print Template popup and the Download PDF button.

What the sheet will be when he gets it: one long page that a print shop or plotter prints at 100% on a 24" roll. Nose at the top (the start of the roll), the dashed stringer down the left edge, the half outline out to the rail, the four station marks with their widths (`Nose 12" — 11 1/4"`), the tail's closing cut (including a swallow's diagonal), any wing step with its distance from the tail, and the name-and-dims block inside the outline near the nose. Inside the outline, directly under the name block on the stringer side (the founder's D-25), is the exact two-inch square, captioned `2" x 2" — measure before cutting`, with two lines under it for the shop: `Print at 100% on a 24" roll — turn off "Fit to page."` and `Check the 2" x 2" square with a ruler.` Metric reads `50.8 mm x 50.8 mm — measure before cutting` (on two lines), `610 mm roll`, and every mark in centimetres. The square and its note stay with the template when the waste paper is cut away; they keep 4 mm off the stringer, the name block and the curve, slide further down the board on a narrow nose, and never sit on a station mark. There is no page border, no page number and no taping instruction, because nothing gets taped. The file is named for the board, e.g. `Fish 5'10-long-sheet.pdf`.

The printouts he already has (Full Sized Template, Paper Saver, Overview Sheet) do not change.

**Page sizes:** 4'0" → 584.2 × 1239.2 mm; the Shortboard (6'2") → 584.2 × 1899.6 mm; **12'0" → 584.2 × 3677.6 mm = 1,656 × 10,424.69 pt**, read back from the file. PDF readers allow 14,400 pt per side. Each sheet is about 20 KB and builds in 2–17 ms in Node.

## Tasks

| # | Task | Commit | Files |
|---|------|--------|-------|
| 1 | The one-page layout and the sheet's words, pure and tested; placement functions opened to it | d586bd52 | lib/geometry/template.ts, lib/geometry/template.test.ts |
| 2 | Tiled builder's helpers exported in place; the long sheet drawn with them; ledger entry | aedfac92 | components/template/build-template-pdf.ts, build-long-sheet-pdf.ts, build-long-sheet-pdf.test.ts, lib/units-isolation.test.ts |
| 3 | Eight pictures for the founder's look (checkpoint) | 367ac5a9 | pictures/20-03-*.png, pictures/20-03-pictures-source.tar.gz |
| 3a | D-25: the square, caption and shop lines moved inside the outline under the name block | 71459bbd | lib/geometry/template.ts (`longSheetSquareBlockPlacement`), template.test.ts, build-long-sheet-pdf.ts, build-long-sheet-pdf.test.ts |
| 3b | The eight pictures re-made after D-25 | 4bca9945 | pictures/20-03-*.png, pictures/20-03-pictures-source.tar.gz |

## Verification

- `lib/geometry/template.test.ts`: 608 passed (586 before, plus 22 new "long sheet (Phase 20)" cases). Every frozen digest passed untouched, and `git diff -U0` shows no removed line.
- `components/template/build-long-sheet-pdf.test.ts`: 47 passed across eight boards: the Shortboard in Imperial and Metric, 4'0", 12'0", 12'0" × 31" in Metric, the swallow Fish, a square-winged shortboard, and an 80-letter name. Each was checked for one page, the `%PDF-` header, the MediaBox read back within 0.05 pt of the layout, height under 14,400 pt, the name block, shop slot, square and caption lines inside the printable area with none overlapping another, (first round: the shop slot "outboard" and the square in its "corner"; after D-25: both inside the outline under the name block, see deviation 6), every mark's label inside the page, the contract strings present in the file, no tape-together sentence and no `Page 1`. The tests also cover the file names (`Fish 5'10-long-sheet.pdf`, `Untitled Board-long-sheet.pdf`, the 80-letter stem) and a source check: no `async`, `await`, `loadSheetFonts`, `print-pdf`, `printPdf`, `drawPageBox` or `templateHowToLines`.
- `build-template-pdf.test.ts`, `units-isolation.test.ts`, `print-paths.test.ts`: green. `build-template-pdf.test.ts` and `print-paths.test.ts` are unchanged (`git diff --stat` empty).
- **Byte-identical proof (T-20-05):** a scratch script built 68 tiled PDFs: all four presets, each at 4'0", the 12'0" × 31", and the two- and square-wing boards; Letter and A4; Imperial and Metric; Full Sized Template and Paper Saver. Creation date and file ID were fixed so the output is deterministic. Their sha256 digests were captured before any edit, again after the exports, and again after Task 2. All three runs were identical. The script is in the pictures archive (`tiled-digest.ts`).
- `npx tsc --noEmit` clean; `npm run lint` 0 errors (one warning in `lib/db/import-designs-action.test.ts`, which predates this plan and is out of scope).
- Acceptance greps: placement signatures read `PlacementLayout` (5); the nine long-sheet exports are present (9); exactly two `LONG_SHEET_*WIDTH_MM` constants (2); `computeLongSheetLayout(geometry: OutlineGeometry)` (1); the 13 in-place exports (13); `print-pdf` in the builder (0); forbidden names in code lines (0); ledger names the file (2).
- Full `vitest run`: see Self-Check below.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The units-isolation rule "every converted entry imports the display boundary" failed for the new builder**
- **Found during:** Task 2
- **Issue:** The builder gets every word through `template.ts`'s `longSheetSquareCaption` / `longSheetShopLines` and the tiled helpers, so it imports no formatter from `measure-display` directly, which this rule requires.
- **Fix:** Followed the existing precedent (`order-form-words`). `importsDisplayBoundary` now also accepts an import of `@/lib/geometry/template`, which is itself on the converted list and checked to import `measure-display`. Before the change, the new builder was the only converted file this check failed on, so the change hides nothing else.
- **Files modified:** lib/units-isolation.test.ts
- **Commit:** aedfac92

**2. [Rule 2 - Critical] The builder added to the "no call silently imperial" builder list**
- **Found during:** Task 2
- **Issue:** The plan named the ledger entry only. The builder also calls `markPlacements` / `markLineSegments`, whose `system` defaults to Imperial.
- **Fix:** Added `components/template/build-long-sheet-pdf.ts` to `BUILDER_FILES`, so every such call must name `system` on its own line. It already does.
- **Commit:** aedfac92

**3. [Picture method] The nose-corner picture is cut from the PDF, not cropped from the 3000 px render**
- The plan said `sips -c` on the 3000 px render. At that size the 9 pt words would be about 5 px tall and unreadable. Instead the Shortboard's own PDF bytes are copied with the page's MediaBox cut to the top 400 mm (padded to the same byte length so the file's offsets hold), then rendered by `qlmanage -t -s 3000`. The result is the same corner at about 5.1 px/mm, and the square, caption, shop lines and name block can be read. pypdf is not installed on this machine.

**4. [Picture naming] The Fish picture is named "Fish 5'8""**
- The Fish preset is 5'8" long. The picture uses its real length so it doesn't mislead. The `Fish 5'10"` name, drawn whole and saved as `Fish 5'10-long-sheet.pdf`, is still proven in the unit tests.

**5. [Environment] The worktree had no `node_modules`.** It is now a symlink to the main checkout's packages, ignored by `/node_modules` in `.gitignore` and not committed.

**6. [Founder's ruling D-25] The square, its caption and the shop lines moved inside the outline**
- **Asked:** "Let's move the measurement square to inside the template" (after the first eight pictures).
- **Done:** a new pure placement in `lib/geometry/template.ts`, `longSheetSquareBlockPlacement`, places the square, its caption band and the two shop lines as one 80 × 68.8 mm block. It goes under the name block, 4 mm below it and 4 mm off the stringer, then scans toward the tail 1 mm at a time until the curve clears the block by 4 mm over its whole height. That is the same rule and the same fine half-width sampler that keep the tiled template's how-to box and square off the curve. The name block placement, the stringer, the marks and the tail closure are unchanged. No existing placement function's body changed, and the tiled printouts are still byte-identical (68 PDFs). The units ledger is unchanged.
- **Found while doing it:** a sweep of 898 boards (every preset at every inch from 4'0" to 12'0", plus the 31"-wide boards from 7'0", both systems) put the block inside the outline every time. In 75 cases, though, all a shortboard outline stretched past about 8'10", the first clear spot lay across the Nose 12" line and its label. The placement therefore takes `keepOut` station bands, and the builder passes each mark's line plus the label above it (`markKeepOutBands`, 4 mm of daylight either side). After that, all 898 cases land inside the outline, none on a mark, and the block's bottom is at most 378 mm (about 15") from the nose tip. The sweep script is in the pictures archive (`sweep-d25.ts`).
- **Tests:** `template.test.ts` +7 (five boards 4'0" to 12'0" × 31" inside the outline and under the name block; stepping over a keep-out band; the fallback flag). `build-long-sheet-pdf.test.ts` now has 79 cases over nine boards, adding a shortboard outline at 9'6" that has to step over the Nose 12" line. Per board, the suite asserts the block is inside the outline at every millimetre of its height, under the name block, never crossed by a mark's line or label, and that both shop lines fit the 80 mm slot.

Otherwise the plan was executed as written. The placement functions' bodies were unchanged and read only `pages`, `rows` and `overlap`, as the plan said.

## Pictures (Task 3 — the founder's look)

All in `.planning/phases/20-pro-files-one-long-sheet-and-3d-cad-files/pictures/`, rendered from the real builder's PDFs with `qlmanage -t -s 3000`:

| Picture | Board | What to look at |
|---------|-------|-----------------|
| `20-03-long-sheet-shortboard-imperial.png` | Shortboard 6'2", Imperial | One tall page, nose at the top, dashed stringer the whole length, marks labelled on the stringer side, no border or page label |
| `20-03-long-sheet-shortboard-nose-corner.png` | the same sheet's top-left 260 × 330 mm | The square inside the outline directly under the name block, `2" x 2" — measure before cutting` in bold, the two shop lines with `"Fit to page."` whole, the curve clear, the Nose 12" line below |
| `20-03-long-sheet-shortboard-metric.png` | Shortboard, Metric | Caption on two lines, `610 mm roll`, `Check the 50.8 mm square with a ruler.`, marks in cm |
| `20-03-long-sheet-4ft.png` | Shortboard at 4'0" | The tight one: the name block, then the square and its lines under it, all inside the nose's outline |
| `20-03-long-sheet-12ft-31in.png` | Longboard 12'0" × 31" | The longest and widest: the 15.5" half fits the 23" page with room; the square under the name block near the nose; labels on the stringer side |
| `20-03-long-sheet-fish-swallow.png` | Fish 5'8" (swallow) | The swallow's diagonal closing cut at the bottom |
| `20-03-long-sheet-winged.png` | Shortboard with a square wing | The wing's step and `Wing 1 — 11" from tail`; the wing line in the name block |
| `20-03-long-sheet-longest-name.png` | Shortboard, 80-letter name | The name cut with an ellipsis in the block, exactly as the tiled template does it |

The scripts that made them, and the 68-PDF digest proof, are in `pictures/20-03-pictures-source.tar.gz`.

## Founder's look: Approved

2026-12-09 — first look: "Let's move the measurement square to inside the template." (ruled D-25); the square, its caption and the two shop lines moved inside the outline under the name block and all eight boards were re-drawn. Second look, the same day: "approved newest version of long sheet". Merged into premium-branding as 12cec2e3.

- First look (2026-12-09): "Let's move the measurement square to inside the template" — ruling **D-25**. Done (71459bbd); the eight pictures are re-made. Awaiting his look at them.

Awaiting the founder's answer on the eight pictures: "approved", or what should move.

## Known Stubs

None. The builder is complete. It is not yet called from the screen; plan 20-04 wires it in, as planned.

## Threat Flags

None. No new endpoint, auth path, file access or schema. The board's name reaches only the drawn text and `boardFileStem` (T-20-01, mitigated as planned).

## Self-Check: PASSED

- After D-25: `template.test.ts`, `build-long-sheet-pdf.test.ts`, `build-template-pdf.test.ts`, `units-isolation.test.ts`, `print-paths.test.ts` — 5 files, 937 passed, 1 skipped; `tsc --noEmit` clean; lint 0 errors (the same old warning); 68 tiled PDFs byte-identical; nothing removed from `template.test.ts`; `units-isolation.test.ts` and `build-template-pdf.ts` untouched this round.

- FOUND: components/template/build-long-sheet-pdf.ts, components/template/build-long-sheet-pdf.test.ts, the eight `pictures/20-03-*.png`, `pictures/20-03-pictures-source.tar.gz`.
- FOUND commits: d586bd52, aedfac92, 367ac5a9.
- Full `vitest run` in the worktree under heavy machine load: 274 of 275 files and 15,484 tests passed, 2 skipped. The one failure was `lib/geometry/brd-fit.test.ts` › "finishes the Longboard well inside a second", a wall-clock speed limit in a file this plan does not touch. Run alone with `--testTimeout=180000` it passed (165/165). It was the machine's load, not a defect.
- `git status --porcelain .planning | grep -E '\.(ts|js|cjs|mjs|pdf)$'` prints nothing. STATE.md, ROADMAP.md and REQUIREMENTS.md were not touched (the orchestrator's).

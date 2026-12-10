---
phase: quick
plan: 261209-keo
subsystem: printing
tags: [print, template, overview, rails, brand, qr]
status: complete
requires: [Phase 19 brand (useBrand().activeBrand.logo), Phase 20 One Long Sheet]
provides: [the Shaper Assistant mark on every printed template and the full-sized rail page]
affects: [Full Sized Template, Paper Saver, One Long Sheet, Overview Sheet, RAILS View Full Sized print]
tech-stack:
  added: []
  patterns: [pure placement in lib/geometry/print-mark.ts, one block drawn by jsPDF (draw-mark-block.ts) and as page-description items (mark-block.ts)]
key-files:
  created:
    - lib/site/shaper-qr.ts
    - lib/site/shaper-qr.test.ts
    - lib/geometry/print-mark.ts
    - lib/geometry/print-mark.test.ts
    - lib/geometry/__fixtures__/mark-sweep-boards.ts
    - components/template/draw-mark-block.ts
    - components/print-sheets/drawings/mark-block.ts
    - components/print-sheets/drawings/mark-block.test.ts
  modified:
    - lib/geometry/template.ts
    - components/print-sheets/drawings/wordmark.ts
    - components/template/build-template-pdf.ts
    - components/template/build-strip-pdf.ts
    - components/template/build-long-sheet-pdf.ts
    - components/template/build-overview-pdf.ts
    - components/template/export-preview-dialog.tsx
    - components/print-sheets/order-form-layout.ts
    - components/print-sheets/rail-full-size-sheet.ts
    - components/rails/view-full-sized-dialog.tsx
    - e2e/long-sheet.spec.ts
    - e2e/rails-full-size-print.spec.ts
decisions:
  - "The mark is one block — QR, the wordmark (or a premium logo), the credit line — placed inside the outline on every cut-out sheet, whole on one page"
  - "Founder's second look (2026-12-09): every sheet prints the mark at the Overview corner's size, sized in one place (markPrintScale = the corner's rule on the design-size column block): 0.534 free, 0.495 with an inch-tall logo"
  - "The Overview's mark is a fixed 76 x 30 mm corner box on the bottom-left margins, one column at about half size; the spec list's floor stops 2 mm above it"
  - "The full-sized rail page carries the block centred at its foot; on a rail too thick for it the block and its air shrink together"
metrics:
  duration: about 3 h (on a heavily loaded machine)
  completed: 2026-12-09
actuals:
  tokens: 46000
  tasks: 2 of 3 (Task 3 waits on the founder's second look)
  commits: 6
---

# Quick 261209-keo: The Shaper Assistant mark on every printed sheet — Summary

Every cut-out template (Full Sized Template on Letter and A4, Paper Saver, One Long Sheet) now prints the Shaper Assistant
mark inside the board's outline: a QR code that opens https://www.shaperassistant.com, the shaperassistant.com wordmark
with its tall letters exactly 1/2" high (a premium shaper's logo up to 1" tall in its place), and the line
"Designed and printed with www.ShaperAssistant.com". The Overview Sheet carries it in its bottom-left corner as a column,
and the full-sized rail page under the rail and its key.

## Founder's look: Approved

**Second look (2026-12-09), his word:** "approved" — every sheet at the Overview corner's size, as re-taken in 5b2d8d1e.

**First look (2026-12-09), his words:** "Oh, the logo came out bigger than I expected. how about all of them get only as big
as the Overview sheet."

**The new rule:** every sheet prints the mark at the Overview corner's own size. Free is 0.534 of the design size (letters
about 6.8 mm, QR about 13.4 mm with 0.53 mm squares, the line about 6.4 pt); an inch-tall premium logo 0.495, and a logo up
to about 20.9 mm tall (at the design size) prints at the free size. This replaces the half-inch-letters ruling on the Full
Sized Template, the Paper Saver, the One Long Sheet and the rail page. Each sheet keeps its arrangement (side by side on
those four, stacked on the Overview); only the size changes. The size comes from one place, `markPrintScale` in
`components/print-sheets/drawings/wordmark.ts`: the Overview corner's rule (`overviewMarkScale`) applied to the
design-size column block, which `markBlockFor` uses to shrink every sheet's block as one piece. So the Overview and the
other sheets cannot drift apart, and the Overview prints exactly as before (its pictures re-rendered byte-identical).

**The block now, on the templates and the rail page:** free 3.69" x 0.69" (93.6 x 17.6 mm); with a 4:1 premium logo
3.41" x 0.69" (86.7 x 17.6 mm), the logo 1.98" x 0.49" (50.3 x 12.6 mm); a square logo 12.6 x 12.6 mm; a very wide one
76.0 x 8.8 mm. (It was 6.9" x 1.3", 175.3 x 33 mm.)

The re-taken pictures are in `pictures/` beside this file (29), the PDFs in
`/private/tmp/claude-501/s/247806814685/scratchpad/keo-pdfs/`. Task 3 waits for "approved" or the change he describes.

## Tasks

| Task | What | Commit |
| ---- | ---- | ------ |
| 1 | Tracer: QR in the app's code (decoded back to SITE_URL in a test), the pure placement, the jsPDF drawing, the Full Sized Template wired, the dialog passing the logo; 276-board sweep free and premium, Letter and A4; Vision read the 6'2" page 3 | 8f9a493d |
| 2 | Paper Saver, One Long Sheet, Overview (corner box, 18,656-case sweep, spec-list floor), rail page (foot of page, shrink to fit), the dialogs, unit tests, two browser specs | 1679d44e |
| 3 | Pictures, PDFs and Vision reads for the founder's look (checkpoint) | this commit |

## Where it lands (measured at the new size, after the first look)

- 6'2" Shortboard Full Sized Template: page 1 of 16, 188 mm from the nose free, 172 mm premium (the narrower premium block fits
  higher); A4 188 mm. 5'6" Fish: page 1 of 14 at 92 mm (A4 142 mm), free and premium alike. 12'0" Longboard: page 1 of 30
  (Letter) / 28 (A4), 105 mm. Every measured board's mark moved up to page 1, clear of the name block, how-to box and square.
- Paper Saver 6'2": strip page 2 of 11 (was 3).
- One Long Sheet: still under the measurement square, now 244 mm from the nose on the 6'2" (fish 164, 12'0" 127).
- Overview: unchanged.
- Rail page: the air above the block now shrinks with it too (otherwise a 5" premium rail fell to 0.240 mm squares, under the
  floor). At the new size up to 4 1/2" thick, smaller from 4 3/4"; at 5" the squares are 0.285 mm free and 0.266 mm premium.

## Where it landed at the first look (half-inch letters, superseded)

- 6'2" Shortboard Full Sized Template: page 3 of 16, 456 mm from the nose (A4: 457 mm), free and premium alike.
- 5'6" Fish: page 3 of 14 at 257 mm free; 309 mm with an inch-tall premium logo (the one measured sheet where it moves).
- 12'0" Longboard: page 1 of 30 (Letter), 182 mm.
- Paper Saver 6'2": strip page 3 of 11. On a page slid off the stringer (12'0" x 31", Letter) it starts 4 mm in from that page's edge, 18 mm off the stringer.
- One Long Sheet: under the measurement square (6'2": 456 mm from the nose).
- Overview: the column at 0.534 of full size free (QR squares 0.53 mm), 0.495 with an inch-tall logo, on every board.
- Rail page: full size up to 3 3/4" thick, smaller from 4" (4.5": 0.626; 5" premium: 0.266 — the smallest mark anywhere).
- Premium logos: 4:1 prints 101.6 x 25.4 mm (4" x 1"); square 25.4 x 25.4 mm; very wide 142.3 x 16.5 mm (the wordmark's length).

## Vision QR reads after the first look (the new size)

33 reads, 30 OK. Every Full Sized Template page, Paper Saver page, Overview page, rail page (the 5" premium at 0.266 mm
squares included) and all four close-ups read OK. On the One Long Sheet, the premium top-700 mm render reads, but the three
free ones (shortboard, fish, 12'0") do not when the reader is handed the whole 700 mm at 300 dpi (6900 x 8268 px, a 13 mm QR
in it); a letter-sized area round the mark at the same 300 dpi reads OK on all four long sheets, free and premium.

## Vision QR reads at the first look (half-inch letters, superseded)

All 29 OK, each `https://www.shaperassistant.com`:

- Full Sized Template: letter shortboard free and premium (page 3, 300 dpi), A4 shortboard free, letter fish free and premium, letter longboard 12'0" — OK.
- Close-ups at 12 px/mm: free, premium wide, square and very wide logos — OK.
- Paper Saver letter shortboard free and premium — OK.
- One Long Sheet (top 700 mm, 300 dpi): shortboard free and premium, fish, longboard 12'0" — OK.
- Overview: letter shortboard free and premium, both corner close-ups, letter fish, letter longboard 12'0", A4 fish 7'6" x 24", letter fullest list premium — OK.
- Rail page centre section: shortboard free and premium, longboard 12'0", 4.5" thick, 5" thick premium (0.266 mm squares) — OK.

## Gate

- Unit: `lib/geometry/print-mark.test.ts components/template components/print-sheets lib/site/shaper-qr.test.ts lib/units-isolation.test.ts lib/geometry/template.test.ts components/wordmark.test.ts` — 32 files, 2160 passed.
- `npx next typegen && npx tsc --noEmit` clean; `npm run lint` 0 errors (one warning in a file this task never touched).
- `PW_PORT=3105 IS_WEBPACK_TEST=1 npx playwright test e2e/long-sheet.spec.ts e2e/rails-full-size-print.spec.ts`: 28 passed, 2 failed under load (iPhone rail dialog clicked before the page was live; Android hydration over 30 s), both passed re-run alone (4 passed).
- `e2e/board-lock-screens.spec.ts -g "x-template|x-rails"`: 6 passed.

## Deviations from Plan

0. **[Founder's first look] The mark prints at the Overview corner's size on every sheet** (see above). Done by giving the
   block a line size and shrinking the design-size block as one piece (`scaleMarkBlock`), with `markPrintScale` as the one
   source; the rail page's air above the block shrinks with it so a 5" rail stays over the 0.25 mm floor. Every sweep still
   passes (276 boards x Letter/A4 x free/premium on the templates and the Paper Saver, the long sheet, 18,656 Overview cases);
   every test that pinned the old figures was re-measured (named-board landings, logo size in the PDF, block sizes, the rail
   thresholds). Unit gate 32 files / 2162 passed (one order-form test timed out under load and passed alone); browser specs
   30 passed.

1. **[Rule 1 - measured figures] The rail page's thick-rail numbers are a touch tighter than the plan's.** Full size holds
   to 3 3/4" (plan: about 3.95" free, 3.85" premium) and at 5" the QR squares are 0.285 mm free and 0.266 mm premium
   (plan: 0.295 and 0.276), the same on every section, board width and switch. Still above the 0.25 mm floor, and Vision
   reads the 5" premium page. The test pins the measured figures. The founder message below uses them.
2. **[Structure] The template's mark is resolved in its own `resolveTemplateMark`, called once per build**, beside
   `resolvePageZeroFurniture` rather than inside it, so the existing furniture tests don't pay for the scan.
3. **[Rule 2] `markBlockFor` and the drawers treat a missing logo like `null`** (defensive; every caller passes the
   required field).
4. The Overview's corner sweep ran all 18,656 cases in about 9 s; no thinning was needed and the box did not shrink.

## Known Stubs

None.

## Self-Check: PASSED

- Created files exist: lib/site/shaper-qr.ts, lib/geometry/print-mark.ts, components/template/draw-mark-block.ts, components/print-sheets/drawings/mark-block.ts, 29 pictures.
- Commits exist: 8f9a493d, 1679d44e, 3a552c6f, 86d08e5c (the new size), 5b2d8d1e (re-taken pictures).

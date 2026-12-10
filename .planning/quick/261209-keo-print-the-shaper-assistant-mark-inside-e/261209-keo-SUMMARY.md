---
phase: quick
plan: 261209-keo
subsystem: printing
tags: [print, template, overview, rails, brand, qr]
status: checkpoint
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
  - "The mark is one block — QR (1 mm squares), the wordmark with half-inch letters (or a premium logo up to an inch tall), the credit line — placed inside the outline on every cut-out sheet, whole on one page"
  - "The Overview's mark is a fixed 76 x 30 mm corner box on the bottom-left margins, one column at about half size; the spec list's floor stops 2 mm above it"
  - "The full-sized rail page carries the block centred at its foot; on a rail too thick for it the block and its air shrink together"
metrics:
  duration: about 3 h (on a heavily loaded machine)
  completed: 2026-12-09
actuals:
  tokens: 41700
  tasks: 2 of 3 (Task 3 waits on the founder's look)
  commits: 3
---

# Quick 261209-keo: The Shaper Assistant mark on every printed sheet — Summary

Every cut-out template (Full Sized Template on Letter and A4, Paper Saver, One Long Sheet) now prints the Shaper Assistant
mark inside the board's outline: a QR code that opens https://www.shaperassistant.com, the shaperassistant.com wordmark
with its tall letters exactly 1/2" high (a premium shaper's logo up to 1" tall in its place), and the line
"Designed and printed with www.ShaperAssistant.com". The Overview Sheet carries it in its bottom-left corner as a column,
and the full-sized rail page under the rail and its key.

## Founder's look: Pending

The pictures are in `pictures/` beside this file (29 of them), the PDFs in
`/private/tmp/claude-501/s/247806814685/scratchpad/keo-pdfs/`. Task 3 waits for "approved" or the change he describes.

## Tasks

| Task | What | Commit |
| ---- | ---- | ------ |
| 1 | Tracer: QR in the app's code (decoded back to SITE_URL in a test), the pure placement, the jsPDF drawing, the Full Sized Template wired, the dialog passing the logo; 276-board sweep free and premium, Letter and A4; Vision read the 6'2" page 3 | 8f9a493d |
| 2 | Paper Saver, One Long Sheet, Overview (corner box, 18,656-case sweep, spec-list floor), rail page (foot of page, shrink to fit), the dialogs, unit tests, two browser specs | 1679d44e |
| 3 | Pictures, PDFs and Vision reads for the founder's look (checkpoint) | this commit |

## Where it lands (measured)

- 6'2" Shortboard Full Sized Template: page 3 of 16, 456 mm from the nose (A4: 457 mm), free and premium alike.
- 5'6" Fish: page 3 of 14 at 257 mm free; 309 mm with an inch-tall premium logo (the one measured sheet where it moves).
- 12'0" Longboard: page 1 of 30 (Letter), 182 mm.
- Paper Saver 6'2": strip page 3 of 11. On a page slid off the stringer (12'0" x 31", Letter) it starts 4 mm in from that page's edge, 18 mm off the stringer.
- One Long Sheet: under the measurement square (6'2": 456 mm from the nose).
- Overview: the column at 0.534 of full size free (QR squares 0.53 mm), 0.495 with an inch-tall logo, on every board.
- Rail page: full size up to 3 3/4" thick, smaller from 4" (4.5": 0.626; 5" premium: 0.266 — the smallest mark anywhere).
- Premium logos: 4:1 prints 101.6 x 25.4 mm (4" x 1"); square 25.4 x 25.4 mm; very wide 142.3 x 16.5 mm (the wordmark's length).

## Vision QR reads (marketing/scripts/check-qr.swift, the Mac's own reader)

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
- Commits exist: 8f9a493d, 1679d44e.

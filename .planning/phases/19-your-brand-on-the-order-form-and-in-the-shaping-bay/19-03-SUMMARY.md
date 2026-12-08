---
phase: 19-your-brand-on-the-order-form-and-in-the-shaping-bay
plan: 03
subsystem: order-form, brand
status: complete
tags: [premium, brand, order-form, pdf, fitting]
requires:
  - "19-01: order-form-brand.ts (logoBoxRect, brandBlockItems), OrderFormSheetInput.brand, the free-sheet golden, the fixture logos and the brand stand-in"
provides:
  - "components/print-sheets/order-form-brand.ts: fitBrandBlock, BrandBlockInput, BrandBlockFit, stripBrandSlot, BRAND_FLOOR_PT, BRAND_FLOOR_FACTOR, BRAND_PLACEHOLDER_WORDS"
  - "components/print-sheets/order-form-words.ts: PAGE_MARK_CREDIT"
  - "components/print-sheets/order-form-page-2.ts: PAGE2_MARK_LOOK exported; pageMarkItems(title, page, of, look, credit)"
  - "sheet parts: strip-brand-logo, page-mark-credit, brand-placeholder, brand-placeholder-label"
affects: [19-06, 19-08]
tech-stack:
  added: []
  patterns:
    - "one shrink factor for the whole block, the cut only below the floor (compare the raw factor, never the clamped one)"
    - "a rest-unchanged proof: drop the brand's own parts and the free sheet's wordmark parts, then deep-equal page by page"
key-files:
  created:
    - components/print-sheets/order-form-branded-sheet.test.ts
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-03-page1-left-shrunk-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-03-page1-cut-line-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-03-page2-strip-wide-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-03-page2-strip-tall-iphone.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-03-page-mark-credit-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-03-pdf-page2.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-03-pictures-source.tar.gz
  modified:
    - components/print-sheets/order-form-brand.ts
    - components/print-sheets/order-form-brand.test.ts
    - components/print-sheets/order-form-page-1.ts
    - components/print-sheets/order-form-page-2.ts
    - components/print-sheets/order-form-bottom-pages.ts
    - components/print-sheets/order-form-rail-instructions.ts
    - components/print-sheets/order-form-words.ts
    - components/print-sheets/sheet-pdf.test.ts
    - e2e/brand-summary.spec.ts
decisions:
  - "Characters the typeface lacks are removed before measuring; runs of spaces left behind close to one and the line is trimmed (applied to every line, as the plan's action says)."
  - "With no logo and no placeholder flag, the block still keeps the logo's room (4:1 on top, square at left), so the lines stand exactly where they will once a logo arrives."
  - "The placeholder's dash is the sheet's existing reference-line dash (page1.railPlot.refDashDots × DOT_MM), not a new layout figure."
  - "The credit item is drawn between the title and the address, so the page mark's items read left to right."
metrics:
  completed: 2026-12-07
actuals:
  tokens: 21000
  tasks: 2
  commits: 5
---

# Phase 19 Plan 03: Long lines that fit, the strip's logo, and the page mark's credit Summary

A premium shaper's order form is now branded on every page. Their lines always fit page 1's logo box: the whole block
shrinks together, and only a line still too long at 5 pt ends in "…". Their logo stands where the Shaper Assistant
wordmark stood in the strip across page 2 and every Bottom Contours sheet. Each page's foot reads
"Made with www.ShaperAssistant.com · Page N of M". A free shaper's sheet is unchanged, and on a branded sheet no number
moves.

## What changes for the founder

- **A long name or address never runs out of the logo box.** If one of a shaper's lines is too wide for the box, all five
  lines are drawn a little smaller together, so the name stays in step with the others and nothing looks ragged. A
  typical long set, the Kontoes test lines beside a square logo, prints at about three quarters of full size with the
  address whole. Lines never go below 5 pt. Only a line still too wide at 5 pt is cut short with "…". The test case is a
  59-character shop name.
- **In Logo on Top, a smaller block gives the logo more height.** The room the shrunk lines free goes to the logo.
- **Characters the printed typeface can't draw are left off.** A ☎, an emoji or a Japanese character is dropped from the
  paper, and the gap closes up. The shaper's saved text keeps what they typed. The fitting code also reports which
  characters were dropped, so the settings preview (plan 19-06) can tell the shaper.
- **The shaper's logo heads every loose page.** On page 2 and each Bottom Contours sheet, the logo takes the wordmark's
  place in the strip at the top. It is the wordmark's height, never wider, and stands on the board name's line. A
  narrow logo leaves the board's name more room to the left. Nothing else in the strip moves. The Rail Band Reference
  page still has no strip.
- **Each page's foot credits the app.** On a branded sheet the foot reads "Made with www.ShaperAssistant.com · Page 1 of
  2", in the same small grey type. The address is still the page's one link, and the credit sits well clear of the title.
- **Nothing changes for anyone else.** A free shaper's or signed-out visitor's order form is identical, page by page, to
  the record taken before Phase 19. On a branded sheet, removing the brand's own pieces leaves every page identical to
  the free sheet, on a board that prints every kind of page, in both systems, with every test logo in both layouts.
- **The printed PDF stores the logo once,** though page 1, page 2 and the Bottom Contours sheets all draw it.

## Measured factors and sizes (from the code, beside the research's)

The code's figures come from `fitBrandBlock` and `stripBrandSlot` (scratch `measure.ts`, archived in
`pictures/19-03-pictures-source.tar.gz`); the research's are 19-RESEARCH.md Pattern 5 and UI-SPEC § 10–11.

| Case | Code | Research |
|------|------|----------|
| Salt Line set, Logo on Top, wide logo | factor 1, 8 / 7 pt, block 15.606 mm, logo 36.19 × 9.05 mm | factor 1, block 15.606 |
| Salt Line set, Logo at Left, square | factor 1, logo 22 × 22 mm | factor 1 |
| Kontoes set, Logo on Top | factor 1, 8 / 7 pt | factor 1 |
| Kontoes set, Logo at Left, square (Pitfall 1) | factor **0.74984** (room ÷ address 49.41 mm), name 5.999 pt, lines 5.249 pt, block 11.702 mm, **no cut** | 0.7499, 6.0 / 5.249 pt, 11.703, "must be no" |
| 60 × W name + 60 × M contact, Top | factor 0.7143 (floor), 5.714 / 5 pt, both cut with "…", block 4.797 mm; the logo grows to 61.17 × 15.29 mm | 0.7143, both "…", 4.797 |
| `too-long` stand-in (59-character name), Left | factor 0.7143, only the name cut: "Pacific Coast Custom Surfboards,…" | (no figure) |
| `Salt Line ☎ Surfboards 📞` + `東京 555` | factor 1; missing `☎ 📞 東 京`; prints `Salt Line Surfboards`, `555` | ☎ 📞 stripped, 東 京 reported |
| Tall 1:2 logo, Left | 13.12 × 26.24 mm, lines beside it at factor 1 | 13.12 × 26.24, 45.93 mm of line room |
| Tall 1:2 logo, Top, five lines | height-bound, 4.52 × 9.05 mm | height-bound, 9.05 left |
| Wordmark-shaped logo (8.63:1), Top, five lines | width-bound, 61.17 × 7.08 mm | 61.168 × 7.08 |
| Floor factor | 5 ÷ 7 = 0.7143 | 0.714 |
| Strip, wide (4:1) | 21.899 × 5.475 mm; the name starts 24.016 mm in (free: 49.389) | 21.9 × 5.475 |
| Strip, square | 5.475 × 5.475 mm; the name starts 7.592 mm in | 5.475 × 5.475, 41.8 mm more room |
| Strip, tall 1:2 | 2.737 × 5.475 mm; the name starts 4.854 mm in | 2.74 × 5.475 |
| Strip, a wordmark-shaped logo | 47.272 × 5.475 mm (the full slot) | at most 47.272 |
| Strip slot top below the content box, page 2 | 0.207 mm | 0.207 |
| Page mark, page 1 (9 pt) | title ends 56.41 mm in; the credit starts 113.95 mm in (57.54 mm clear); 132.76 of 190.29 mm used | about 135 of 190.29 |
| Page mark, page 2 (9.626 pt) | title ends 42.21 mm; 66.43 mm clear; 123.86 of 190.29 mm used | about 124 |

The fixture called `veryWide` prints 47.111 mm in the strip: its pixel proportions are a hair narrower than the
wordmark's, so it is height-bound by 0.16 mm. The width-bound case is proven with the wordmark's own proportions.

## Pictures for the founder's look (Task 3)

Under `.planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/`, all checked before commit:

1. `19-03-page1-left-shrunk-desktop.png`: the Kontoes set beside a square logo, drawn smaller, every line whole, inside
   the box.
2. `19-03-page1-cut-line-desktop.png`: the 59-character name at 5.714 pt ends "…"; the other four lines are whole at
   5 pt.
3. `19-03-page2-strip-wide-desktop.png`: the wide test logo where the wordmark stood, the board's name beside it, the
   figures and rule unchanged.
4. `19-03-page2-strip-tall-iphone.png`: the tall test logo on an iPhone. It is a slim upright logo, and the name moves
   almost to the left edge.
5. `19-03-page-mark-credit-desktop.png`: page 1's foot, "Made with www.ShaperAssistant.com · Page 1 of 2", small, grey
   and well clear of the title.
6. `19-03-pdf-page2.png`: the printed PDF's page 2 rendered on white paper with macOS Quick Look. The logo's rounded
   corners show white paper, with no grey or black box, and the foot carries the credit.

## Founder's look: Approved (2026-12-07)

The founder saw the six pictures (the Logo at Left box with the long Kontoes lines shrunk whole, a 59-character shop
name cut at the 5 pt floor, page 2's strip with a wide logo on a computer and a tall one on an iPhone, the
"Made with www.ShaperAssistant.com · Page 1 of 2" credit, and the PDF's page 2) and answered **"Approved"**.
Merged to `premium-branding` as cfcfcf85.

## Tasks and commits

| Task | What | Commit |
|------|------|--------|
| 1 (RED) | Tests for the fitting rule, written first | 8114949f |
| 1 (GREEN) | `fitBrandBlock`: one shrink factor, the floor, glyph stripping, the placeholder | 399d3d03 |
| 2 (1)–(2) | The strip's logo slot, the page mark's credit, the four callers | be84c4df |
| 2 (3)–(5) | The branded-sheet proof, the PDF's one picture, the browser spec | 2b8aeb8c |
| 3 | Checkpoint: pictures and this SUMMARY | (this commit) |

## Verification

- `npx tsc --noEmit` clean. `npm run lint`: 0 errors, 1 warning that was already there (`lib/db/import-designs-action.test.ts`).
- `npx vitest run components/print-sheets/order-form-brand.test.ts components/print-sheets/phase19-free-sheet-golden.test.ts components/brand/brand-source.test.ts lib/units-isolation.test.ts`:
  4 files, 89 tests passed.
- `npx vitest run components/print-sheets/ lib/units-isolation.test.ts components/brand/brand-source.test.ts`: 711 tests;
  one bottom-pages test timed out under load (the machine's load average was 130–195) and passed when its file was run
  alone (25/25). `order-form-branded-sheet.test.ts` 114 passed; `sheet-pdf.test.ts` 20 passed.
- `npm test` (the whole unit suite): 267 files, 15,138 passed, 2 skipped, and 59 failed in 16 files. The machine's load
  average was 450–495 during the 31-minute run. Every failure was a timeout (`Test timed out in 5000 / 60000 / 120000 /
  180000 ms`) or one of two speed checks in `brd-fit.test.ts` ("finishes … well inside a second": 1,201 ms). None was a
  wrong figure. The three failed files that build printed pages
  (`components/print-sheets/order-form-bottom-pages.test.ts`, `components/summary/bottom-sheet-fit.test.ts`,
  `components/template/build-brd-overview-pdf.test.ts`) were re-run alone and passed: 520 of 520. The other 13 are
  geometry, export and rack suites that import none of this plan's files. **The orchestrator should re-run the whole
  unit suite on a quieter machine at the merge.**
- `PW_PORT=3103 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-summary.spec.ts e2e/summary-logo.spec.ts e2e/summary-print-pdf.spec.ts`:
  39 passed and 27 skipped (device-specific skips) on iphone, android and desktop. Six tests timed out in `page.goto`
  under load; all six passed when re-run with `--last-failed --workers=1`. The suite's own server start timed out twice
  under the load, so the run reused this worktree's own webpack dev server on 3103, started with the config's
  non-secret test environment and stopped afterwards.
- `git diff --numstat 09a9ccb9 HEAD --` the free tests (`e2e/summary-logo.spec.ts`, `order-form-page-1.test.ts`,
  `order-form-sheets.test.ts`, `order-form-bottom-pages.test.ts`, the free-sheet golden test and its JSON) prints nothing.
- The acceptance greps all match: `export function fitBrandBlock` 1, `export function stripBrandSlot` 1,
  `PAGE_MARK_CREDIT = "Made with"` 1, and `input.brand !== null` in all four page builders.
- No scratch `.ts` is left under `e2e/` or `.planning/`. STATE.md, ROADMAP.md, `marketing/`, `lib/db/schema.ts`,
  `drizzle/`, `lib/geometry/shaping-bay.ts` and the 3D files are untouched.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Test accuracy] The PDF's mask count is measured against the free sheet's**
- **Found during:** Task 2 step (4)
- **Issue:** The plan asked for "exactly one `/SMask`" in a branded every-page PDF. But the every-page board also prints
  the Rail Band Reference, and its plan-view picture (`/rail-bands-plan-bg.png`, a PNG with transparency) carries its
  own mask. An absolute count of one would be false.
- **Fix:** The test counts the branded PDF's masks and image objects against the same board's free PDF: exactly one more
  mask and two more image objects (the logo and its mask), however many pages draw the logo. 19-01's test already pins
  exactly one `/SMask` on a two-page sheet.
- **Commit:** 2b8aeb8c

**2. [Tooling] Quick Look renders page 2 after pypdf cuts it out**
- Quick Look renders only a PDF's first page, so page 2 was first written as its own one-page PDF with pypdf (a script
  in the archive). The `sips` route in the plan leaves the paper see-through, which shows black, as 19-01 found.

No file outside `files_modified` was changed.

## Known Stubs

None. The `brand-placeholder` parts are drawn only when the settings preview (19-06) passes `placeholder: true`; no
order-form builder passes it.

## Threat Flags

None beyond the plan's register. T-19-14: brand lines are drawn only as text items, with missing glyphs stripped.
T-19-15 and T-19-16: the rest-unchanged proof and the free-sheet golden. T-19-17: one image object across pages, counted
by `sheet-pdf.test.ts`.

## Self-Check: PASSED

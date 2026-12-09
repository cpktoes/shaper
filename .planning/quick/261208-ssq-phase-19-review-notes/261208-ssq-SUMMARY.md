---
phase: quick-261208-ssq
plan: 01
subsystem: brand (order form, YOUR BRAND, 3D bay)
tags: [phase-19, code-review, IN-03, IN-04, IN-05, IN-07, IN-08, IN-09]
requires: [phase-19]
provides: [the six Phase 19 code-review Info notes, all fixed with tests]
affects: [components/print-sheets, components/brand, components/3d, lib/brand, lib/brand-preference.ts]
key-files:
  created: [components/app-settings-styles.ts]
  modified:
    - components/print-sheets/order-form-brand.ts
    - components/brand/brand-preview.ts
    - components/print-sheets/sheet-pdf.ts
    - components/app-settings-dialog.tsx
    - components/brand/your-brand.tsx
    - lib/brand/logo-size.ts
    - components/brand/logo-picture.ts
    - lib/brand-preference.ts
    - components/brand-provider.tsx
    - components/3d/board-scene.ts
    - e2e/brand-bay.spec.ts
decisions:
  - "IN-05: a stored logo whose picture will not decode is left off the printout and the brand lines still print (the screen already shows exactly that)"
status: complete
actuals:
  tokens: 45000
  tasks: 3
  commits: 3
---

# Phase quick-261208-ssq Plan 01: the Phase 19 code review's six notes, fixed Summary

All six Info notes from the Phase 19 code review are fixed, each with a test that failed first. The free shaper's order form is unchanged (the free-sheet golden test passes untouched).

## What changes for a shaper

1. **IN-03 (the settings pop-up and YOUR BRAND leaned on each other).** Nothing changes on screen. The one heading style they share now lives in its own small file (`components/app-settings-styles.ts`), so the two no longer import each other. Test: `brand-source.test.ts` "YOUR BRAND and the settings dialog never import each other". Red first: `your-brand.tsx` still imported the dialog.
2. **IN-04 (a pasted tab named in the "can't be printed" note).** A tab, a no-break space or a run of spaces pasted into a brand line now prints as one ordinary space, and the "These characters can't be printed and are left off:" note never appears for, or lists, a character you cannot see. The note's words are unchanged. Tests: `order-form-brand.test.ts` "a pasted tab or run of whitespace prints as one word-space and is never named as missing" and `brand-preview.test.ts` "never names a character you can't see". Red first: `missing` held `"\t"`, and the note read "...left off: " followed by a tab.
3. **IN-05 (a stored logo that will not open stopped every print).** If your stored logo's picture ever can't be opened, the order form still prints, with your name and address in their usual place and an empty space where the logo goes, the same as SUMMARY shows on screen, instead of refusing with "The order form's pictures could not be loaded". A picture file the printout itself needs (the Rail Band Instructions plan view) still stops the print as before. Tests in `sheet-pdf.test.ts`: the replaced "a logo the PDF cannot read is left off and the page still prints" and the new describe "a stored logo whose picture will not decode" (a PNG with a real header and a garbage body; every page prints, one link per page, no picture; with the instructions and Bottom Contours pages only the logo is missing; a bad plan-view file still throws). Red first: the print threw "The order form's pictures could not be loaded. Check your connection and try again."
4. **IN-07 (an SVG with a viewBox but no width or height).** The SVG you pick is drawn from a copy of its own text with its width and height written on its root, so every browser draws it at its own proportions, and a drawn picture that comes out completely invisible is turned away with the usual "couldn't be opened" line instead of being stored as a logo nobody can see. No Firefox project added. Tests in `lib/brand/logo-size.test.ts`: `svgWithSize` (six cases) and `isFullyTransparent`. Red first: neither function existed.
5. **IN-08 (the screen kept a typed line untrimmed).** A line you type in YOUR BRAND is now kept trimmed and cut to its cap exactly as your account stores it (one shared rule, `keptBrandLine` in `lib/brand-preference.ts`), so the screen and the saved copy always agree. Tests: `lib/brand-preference.test.ts` "keptBrandLine" (three, including agreement with `parseBrandPatch` for every line) and `brand-source.test.ts` "the provider keeps a typed line through keptBrandLine". Red first: `keptBrandLine is not a function`; the provider still sliced the raw value.
6. **IN-09 (the logo's picture opened twice per hanging).** The 3D bay opens your logo's picture once and hangs it on all four walls from that one copy; the founder's two pictures still load one each. Nothing looks different, and a failed picture still falls back by the unchanged rule. Test: `bay-logo-fallback.test.ts` "the scene loads each picture once". Red first: `brand.src` appeared twice.

The "can't be printed" note's words did not change: "These characters can't be printed and are left off: ".

IN-05's call: the printout keeps the brand lines and leaves the picture off, because SUMMARY's screen already draws exactly that and the shaper's name and address still have value on paper.

## Commits

- `70feb88c` Task 1 (IN-04, IN-05)
- `c024e130` Task 2 (IN-03, IN-07, IN-08)
- `49726de6` Task 3 (IN-09)

## Gate (all in the worktree, every exit 0)

- `npx tsc --noEmit`: clean.
- `npm run lint`: 0 errors; one pre-existing warning in `lib/db/import-designs-action.test.ts` (unused `_calls`, not touched here).
- `npx vitest run components/print-sheets components/brand lib/brand lib/brand-preference.test.ts components/3d --testTimeout=120000`: 32 files, 1001 tests passed. `phase19-free-sheet-golden.test.ts` passes untouched.
- `PW_PORT=3112 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-settings.spec.ts e2e/brand-upload.spec.ts e2e/brand-summary.spec.ts e2e/brand-bay.spec.ts e2e/brand-wall-logo.spec.ts e2e/three-d-bay.spec.ts --project=desktop`: 110 passed, 6 skipped (skips are the specs' own), exit 0.
- `PW_PORT=3112 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-upload.spec.ts --project=iphone` (WebKit): 21 passed, 1 skipped.
- `git diff --name-only bf4d1fd8 -- . ':!.planning'` names exactly the nineteen files in the plan.

Load flakes: one vitest timeout (5 s) in `order-form-bottom-pages.test.ts` and in my own new three-render test during the first parallel run; both passed alone with `--testTimeout=120000`, and my test now renders once per doc with a 60 s limit. No browser flake. `AGENTS.md` did not move.

## Deviations from Plan

None. (The `e2e/brand-bay.spec.ts` edit is words only, as planned.) `npm run build` and `npm run test:e2e:prod` are left to the orchestrator after the merge, as instructed.

## Known Stubs

None.

## Orchestrator's gate on the merged branch (2026-12-08, premium-branding 3aaaf283, fast-forward)

- `npm run build`: exit 0.
- `npm run lint`: exit 0.
- `npx tsc --noEmit`: exit 0.
- `npx vitest run` (the whole suite): 274 files, 15,416 tests passed, 2 skipped, no load flakes.
- `npm run test:e2e:prod`: 30 passed.
- The executor's own run of the six touched browser specs on the desktop (110 passed) and the upload spec on the iPhone (21 passed) stands; nothing visible changed, so no pictures and no founder's look.

The to-do `.planning/todos/pending/2026-12-08-phase-19-code-review-notes.md` moved to `done/`. With it, and the founder's
ruling that a lapsed premium account degrades to free (19-UAT item 7, 19-VERIFICATION), Phase 19 has nothing open.

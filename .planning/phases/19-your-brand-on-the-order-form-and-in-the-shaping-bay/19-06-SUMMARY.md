---
phase: 19-your-brand-on-the-order-form-and-in-the-shaping-bay
plan: 06
subsystem: App Default Settings, brand
status: complete
tags: [premium, brand, settings, preview, next-dynamic]
requires:
  - "19-01: BrandProvider, useBrand(), the brand stand-in and its fixture logos, e2e/helpers/brand.ts"
  - "19-03: fitBrandBlock, logoBoxRect, BrandBlockInput/BrandBlockFit, the brand-placeholder parts"
  - "19-04: useBrand().stored, setBrandLine, setBrandLayout"
provides:
  - "components/brand/your-brand-copy.ts: YOUR_BRAND_COPY (every string of the section, incl. 19-07's logo, remove and status lines)"
  - "components/brand/brand-preview.ts: BRAND_PREVIEW_PAGE_INDEX, BRAND_TILE_PAGE_INDEX, brandDraftInput, brandPreviewPage, BrandPreviewNote, brandPreviewNotes"
  - "components/brand/your-brand.tsx: YourBrand (always mounted, light)"
  - "components/brand/your-brand-section.tsx: YourBrandSection (premium, loaded through next/dynamic)"
  - "components/app-settings-dialog.tsx: GROUP_LABEL_CLASS exported (value unchanged); YOUR BRAND after the fit groups"
  - "DOM hooks: data-app-settings-brand, data-brand-locked, data-brand-logo-box, data-brand-field, data-brand-layout, data-brand-preview, data-brand-note"
affects: [19-07, 19-08]
tech-stack:
  added: []
  patterns:
    - "a settings preview drawn by the sheet's own builder and renderer on a little page of its own"
    - "next/dynamic for the heavy premium part of an always-mounted dialog, preloaded once the server says premium"
    - "field drafts in state + ref, committed on blur / Enter / unmount, only on a real (trimmed) change"
key-files:
  created:
    - components/brand/your-brand-copy.ts
    - components/brand/brand-preview.ts
    - components/brand/brand-preview.test.ts
    - components/brand/your-brand.tsx
    - components/brand/your-brand-section.tsx
    - e2e/brand-settings.spec.ts
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-06-settings-locked-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-06-settings-locked-iphone.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-06-settings-premium-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-06-settings-premium-iphone.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-06-settings-no-logo-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-06-settings-notes-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-06-settings-unreadable-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-06-menu-row-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-06-pictures-source.tar.gz
  modified:
    - components/app-settings-dialog.tsx
    - components/brand/brand-source.test.ts
    - e2e/prod/brand-stand-in.spec.ts
    - components/settings-menu.tsx
    - components/design/phone-menu.tsx
    - e2e/app-settings.spec.ts
    - e2e/fit-defaults.spec.ts
    - e2e/phone-sideways-top-bar.spec.ts
    - components/ui/input.css.test.ts
decisions:
  - "A field commits its trimmed value (setBrandLine(key, draft.trim())), so after a save the field shows exactly what is stored; the comparison is trimmed against the stored line trimmed."
  - "A logo picture that fails to show (UI E03 backstop) counts as no logo everywhere, the preselected layout included: brandDraftInput's preselection reads the logo after logoBroken, so the pressed tile and the preview always agree."
  - "GROUP_LABEL_CLASS is exported from app-settings-dialog.tsx and imported by your-brand.tsx (a render-time-only import cycle, harmless); no new shared module, to stay inside files_modified."
  - "The tiles' and preview's pictures are measured on the picture itself (the tile's aria-hidden span and the preview wrapper, borders included)."
metrics:
  completed: 2026-12-08
actuals:
  tokens: 13100
  tasks: 3
  commits: 6
---

# Phase 19 Plan 06: YOUR BRAND in App Default Settings Summary

YOUR BRAND is the last section of App Default Settings. A free, signed-out or lapsed shaper sees it locked with one line.
A premium shaper sees their logo on paper and on the bay's wall colour, their five lines, two layout tiles that each draw
the shaper's own box, and the order-form box exactly as it prints. Under the box, notes say when the lines had to be drawn
smaller, cut short, or left a character off, or when there is no logo yet. The settings menu's row now reads
"Units, theme, makers, fit, tips, brand".

## What changes for the founder

- **A new section at the bottom of App Default Settings: YOUR BRAND.** It sits after NEW BOARDS START WITH, behind a
  hairline, in the gear menu on a computer and the ☰ menu on a phone.
- **A free shaper sees it locked.** Signed out, free or lapsed, the section shows the heading and one line: "Put your own
  logo and contact details on the order form and on the 3D bay's walls. Branding is a premium feature." There is nothing to
  press. The line is the same for all three, so a lapsed shaper's kept brand is never shown. Whether a shaper is premium
  comes only from the server.
- **A premium shaper sees their brand and can change it.** In order:
  - **Logo:** the logo they already have, shown twice, on white paper and on the 3D bay's wall colour, so a white or dark
    logo's see-through edges show. With no logo there is a dashed "No logo" box. Upload, replace and remove come in the
    next plan, 19-07.
  - **The five lines:** Company or Shaper Name, Phone, Address Line 1, Address Line 2, Email or Website. All are optional
    and nothing checks a phone's digits or an email's "@". On a phone the Phone box brings up the number pad and the email
    box the email keyboard.
  - **Layout:** two tiles, Logo on Top and Logo at Left, each drawing the shaper's own box in that layout. The pressed
    tile is the shaper's pick. Until they pick, a logo at least twice as wide as it is tall shows Logo on Top pressed, and
    anything squarer shows Logo at Left. With no logo, Logo on Top is pressed.
  - **On the Order Form:** the logo box exactly as it will print, drawn by the same code that prints the order form,
    with the same letters. It redraws at every keystroke and every tile tap.
  - **The notes under it**, only when they apply: the lines were drawn smaller so the longest fits; a line was cut short
    with "…"; characters the printed typeface can't draw are named and left off (a ☎, an emoji); and, with no logo yet,
    "Upload a logo to put your brand on the order form and in the 3D bay."
- **No Save button, like the rest of the dialog.** A line saves when the shaper leaves the box, presses Enter (the cursor
  stays put) or closes the dialog, and only if it really changed. A tile saves the moment it is tapped, unless it was
  already the one shown pressed.
- **If the account's brand can't be read**, a premium shaper sees "Your brand couldn't be loaded. Reload the page to try
  again." and nothing else.
- **Every other page stays as light as before.** The part that draws the order form's box, with its fonts, loads only for
  a premium shaper, fetched in the background as soon as the page knows they are premium.
- **The menu row** now reads "Units, theme, makers, fit, tips, brand", on one line in both menus.

## Measured sizes (Chromium and WebKit, the brand-settings spec and the picture script)

| What | Computer (1280 wide, 352px of dialog content) | 360 phone (296px of content) | Contract |
|------|-----------------------------------------------|-------------------------------|----------|
| Preview, with its 1px border | 352.0 × 175.1 px | 296.0 × 147.4 px | 352 × 174 / 296 × 146 |
| Preview drawing inside the border | 350.0 × 173.1 px | 294.0 × 145.4 px | |
| Each tile's picture, with its border | 173.0 × 86.6 px | 145.0 × 72.7 px | 173 × 86 / 145 × 72 |
| Each tile button (picture, gap and label) | 173.0 × 104.3 px | 145.0 × 90.5 px (at least 44) | |
| A field | 352.0 × 32.0 px | 296.0 × 44.0 px (touch) | 44 on a finger |
| The whole premium section, wide logo | 352.0 × 889.4 px | 296.0 × 923.9 px | |

The browser spec checks the preview and tiles within 2px of the contract on iPhone, Android (both at 360 × 640) and the
computer. The two tiles share one row, nothing scrolls sideways, and every field and tile is at least 44px tall on a
touch screen.

## The dialog's bundle note

- **Always mounted (every page):** `components/app-settings-dialog.tsx` gains one import,
  `components/brand/your-brand.tsx`. That file imports only `next/dynamic`, React's `useEffect`, the dialog's
  `GROUP_LABEL_CLASS`, `useBrand` from the brand provider (already on every page since 19-01) and `your-brand-copy.ts`
  (fixed strings, about 4 KB of source). It imports no print-sheets module, no `brand-preview`, no `sheet-page-svg` and no
  fonts.
- **On demand (premium only):** `your-brand-section.tsx` is reached only through
  `dynamic(() => import("./your-brand-section").then((mod) => mod.YourBrandSection))`, preloaded by a second `import()` in
  an effect once the handoff is premium. It brings `brand-preview.ts`, `order-form-brand.ts` (the light brand block on
  `sheet-text`, `sheet-page` and the layout file), `sheet-page-svg.tsx` and `sheet-fonts.css`. It never brings page 1's
  or page 2's builder or `order-form-sheets`. Research Pattern 5 measured this at about 39 KB minified, against about
  370 KB for the page-1 builder.
- **Pinned by source tests** in `components/brand/brand-source.test.ts` (three new cases, ten in the file). No production
  build runs in a worktree, so the chunk's real size is for the orchestrator's build at the merge.

## Pictures for the founder's look (Task 4)

Under `.planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/`. Each was looked at before
commit. For the settings pictures the window was made taller than the device's own, so the whole section fits in one
picture. Width, pointer and device are the project's own.

1. `19-06-settings-locked-desktop.png`: a free visitor on a computer. YOUR BRAND at the foot with its one line, nothing to
   press.
2. `19-06-settings-locked-iphone.png`: the same on an iPhone.
3. `19-06-settings-premium-desktop.png`: the wide test logo on paper and on the wall colour, the five Salt Line lines,
   Logo on Top pressed, and the preview.
4. `19-06-settings-premium-iphone.png`: the same on an iPhone. The two tiles sit side by side and nothing runs past the
   right edge. The round "N" badge at the bottom left is the development server's own, not the app's.
5. `19-06-settings-no-logo-desktop.png`: a premium shaper with lines but no logo. The dashed "No logo" box, the dashed
   "Your logo" place in both tiles and the preview, and the upload note.
6. `19-06-settings-notes-desktop.png`: the 59-character shop name beside the square test logo, with ☎ typed into Phone.
   All three notes show: drawn smaller, cut with "…", and ☎ left off.
7. `19-06-settings-unreadable-desktop.png`: a premium account whose brand couldn't be read. One line, no controls.
8. `19-06-menu-row-desktop.png`: the gear menu with the row reading "Units, theme, makers, fit, tips, brand".

`19-06-pictures-source.tar.gz` holds the picture script (it ran once from `e2e/` and was removed).

## Founder's look: Approved (2026-12-08)

The founder saw the eight pictures (YOUR BRAND locked on a computer and an iPhone, the premium section with the logo on
paper and on the wall, the five lines, the tiles and the live preview on both, the no-logo placeholder, the three notes
for a long name and a ☎, the failed-to-load line, and the gear menu's row) and answered **"Approved"**. Merged to
`premium-branding` as e564c04c.

## Tasks and commits

| Task | What | Commit |
|------|------|--------|
| 1 (RED) | Tests for the preview, the drafts and the notes, failing first | 4c944377 |
| 1 (GREEN) | `YOUR_BRAND_COPY` and `brand-preview.ts` | 8e6bb67e |
| 2 (1)–(3) | `YourBrand`, `YourBrandSection`, the dialog's new section | 9cbeb740 |
| 2 (4)–(6) | Source tests, the browser spec, the production-build case | e16447e9 |
| 3 | The menu row's subtitle | 7b4fbf8a |
| 4 | Checkpoint: pictures and this SUMMARY | (this commit) |

## Verification

- `npx next typegen && npx tsc --noEmit`: clean. `npm run lint`: 0 errors and 1 warning, the old one in
  `lib/db/import-designs-action.test.ts`.
- `npx vitest run components/brand/ components/print-sheets/order-form-brand.test.ts`: 51 passed, with the twelve new
  preview tests named. `brand-source.test.ts` has 10 tests.
- `npx vitest run components/brand components/print-sheets lib/brand lib/units-isolation.test.ts lib/brand-preference.test.ts`:
  27 files, 906 passed.
- `npm test` (the whole suite, under load from the e2e run beside it): 269 files, 15,269 passed, 2 skipped, 9 failed.
  - One was real: `components/ui/input.css.test.ts` counts the shared text box's users, and YOUR BRAND is a deliberate
    seventh. Fixed; see Deviations.
  - The other eight were load. Seven were timeouts and one was `brd-fit`'s "well inside a second" speed check, at
    1,657 ms. All eight files were re-run alone with `--testTimeout=120000` and passed: input.css, order-form-bottom-pages,
    build-brd-overview-pdf, design-snapshot, rack-stand-in and guide-rails (355/355), then board-surface and brd-fit
    (1,422/1,422).
- `npx playwright test --config playwright.prod.config.ts --list e2e/prod/brand-stand-in.spec.ts` lists the new case,
  "App Default Settings' YOUR BRAND stays locked", on all three projects. The orchestrator runs it against a production
  build at the merge.
- `PW_PORT=3106 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-settings.spec.ts`: 41 passed, 1 skipped (the touch case
  on the computer).
- `PW_PORT=3106 IS_WEBPACK_TEST=1 npx playwright test e2e/app-settings.spec.ts e2e/fit-defaults.spec.ts`, run with Task 2's
  code and those two files unchanged: 43 passed, 4 skipped, 4 failed. All four failures were 30-second `page.goto` /
  `page.reload` timeouts while the full unit suite ran beside them. Re-run with `--last-failed` and then alone, all four
  passed.
- `PW_PORT=3106 IS_WEBPACK_TEST=1 npx playwright test e2e/app-settings.spec.ts e2e/fit-defaults.spec.ts e2e/phone-sideways-top-bar.spec.ts`
  after Task 3: 61 passed, 29 skipped, exit 0.
- Acceptance greps:
  - `export function brandPreviewPage|brandPreviewNotes|brandDraftInput`: 3.
  - `brand-preview.ts` imports only the five allowed modules.
  - `<YourBrand` is in the dialog; `dynamic(`, `data-brand-layout` and `maxLength` are in place.
  - The new subtitle appears once in each of `settings-menu.tsx`, `e2e/app-settings.spec.ts` (as a constant) and
    `e2e/fit-defaults.spec.ts`.
  - The old subtitle appears nowhere under `components` or `e2e`.
- `git status --porcelain e2e .planning | grep -E '\.(ts|js|cjs|mjs)$'` prints nothing.
- Untouched: STATE.md, ROADMAP.md, `marketing/`, `lib/db/schema.ts`, `drizzle/`, `components/print-sheets/`,
  `components/3d/`, `lib/geometry/`, `app/actions/` and `lib/brand/`. No file was deleted.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The shared text box's list of users names YOUR BRAND**
- **Found during:** `npm test` after Task 2
- **Issue:** `components/ui/input.css.test.ts` pins exactly six files that use the shared `Input`, and says a seventh
  should be a deliberate decision. UI-SPEC § 4 and the plan name `Input` for the five lines, so YOUR BRAND is that
  deliberate seventh.
- **Fix:** added `components/brand/your-brand-section.tsx` to the list with a comment saying why, and renamed the case to
  "seven … an eighth". This file is outside the plan's `files_modified`; it is a one-entry test change forced by the plan's
  own instruction.
- **Commit:** e16447e9

**2. [Rule 1 - Consistency] A broken logo picture is "no logo" for the preselected tile too**
- The plan's interface said the layout falls back to `preselectedLayout(stored.logo)`. With a stored logo whose picture
  fails to show, that would press Logo at Left for a square logo while the preview drew the placeholder as Logo on Top
  would. `brandDraftInput` reads the logo after `logoBroken` instead, so the pressed tile and the preview agree. UI E03 says
  the section behaves as "no logo"; the unit test pins it.
- **Commit:** 8e6bb67e

**3. [Small call] A line saves trimmed**
- `setBrandLine(key, draft.trim())` rather than the untrimmed draft, so after a save the field shows exactly what the
  account keeps (the server trims anyway).

### Picture tooling

The first desktop picture run hit a dev-server chunk that failed to load mid-compile ("Unterminated string constant").
The re-run took the five desktop settings pictures, but the gear's readiness check then timed out after resizing the
window. The menu picture was split into its own test in the same script and taken cleanly.

## Known Stubs

None. The logo block shows the stored logo with no upload, replace or remove buttons yet. That is this plan's stated scope:
plan 19-07 adds them, and its plan names this file.

## Threat Flags

None beyond the plan's register.
- T-19-27: the section reads only `handoff.kind`, and every write still goes through 19-04's server gate.
- T-19-28: typed lines reach the screen only as React-escaped SVG text, with missing glyphs stripped by `fitBrandBlock`.
- T-19-29: the locked line is the same for every non-premium shaper.
- T-19-30: `next/dynamic` plus the source tests.

## Self-Check: PASSED

- FOUND: components/brand/your-brand-copy.ts, components/brand/brand-preview.ts, components/brand/brand-preview.test.ts,
  components/brand/your-brand.tsx, components/brand/your-brand-section.tsx, e2e/brand-settings.spec.ts, the eight
  19-06 pictures and 19-06-pictures-source.tar.gz
- FOUND commits: 4c944377, 8e6bb67e, 9cbeb740, e16447e9, 7b4fbf8a

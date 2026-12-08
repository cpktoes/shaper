---
phase: 19-your-brand-on-the-order-form-and-in-the-shaping-bay
plan: 07
subsystem: App Default Settings, brand, the logo picker
status: complete
tags: [premium, brand, settings, upload, canvas, svg, exif, base-ui-dialog]
requires:
  - "19-02: BRAND_LOGO_PREFIX, BRAND_LOGO_MAX_CHARS, BRAND_LOGO_MAX_PX, BrandLogo, parseStoredLogo on the server"
  - "19-04: useBrand().setBrandLogo, logoSaveFailed, clearLogoSaveFailed; the shaper-brand-stand-in-save=fail switch"
  - "19-05: the bay re-hangs when the stored logo changes (data-bay-logos, data-bay-logo-source)"
  - "19-06: YourBrandSection, YourBrand, YOUR_BRAND_COPY (logo, remove and status lines)"
provides:
  - "lib/brand/logo-size.ts: LOGO_LONG_SIDES, LOGO_MAX_CHARS, LOGO_MAX_FILE_BYTES, LOGO_SOFT_BELOW_PX, LOGO_ACCEPT, logoFileProblem, logoDrawSize, logoRungSizes, pickStoredRung, svgIntrinsicSize, logoIsSmall"
  - "components/brand/logo-picture.ts: prepareLogo, LogoProblem, PreparedLogo"
  - "YourBrandSection / YourBrand: onConfirmingChange prop"
  - "AppSettingsDialog: the Esc wrapper (handleOpenChange) and the brandConfirmClose ref"
  - "e2e/helpers/brand-pictures.ts: logoPng, noisePng, damagedPng, svgText, exifRotatedJpeg, bigFile, textFile, pickLogo, FilePayload"
  - "DOM hooks: data-brand-logo-input, data-brand-logo-status, data-brand-remove-confirm"
affects: [19-08]
tech-stack:
  added: []
  patterns:
    - "every size decision pure in lib/, only the canvas work in a browser file"
    - "a size ladder that measures each distinct rung in order and keeps the first under the cap (not monotonic)"
    - "Base UI dialog: cancel an Esc close through onOpenChange(next, details) with details.cancel()"
    - "an always-rendered role=status line that gives back its row gap when empty (empty:-mt-3)"
key-files:
  created:
    - lib/brand/logo-size.ts
    - lib/brand/logo-size.test.ts
    - components/brand/logo-picture.ts
    - e2e/brand-upload.spec.ts
    - e2e/helpers/brand-pictures.ts
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-07-upload-before-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-07-upload-after-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-07-upload-after-iphone.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-07-refused-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-07-small-logo-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-07-remove-confirm-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-07-remove-confirm-iphone.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-07-save-failed-desktop.png
    - .planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/19-07-pictures-source.tar.gz
  modified:
    - components/brand/your-brand-section.tsx
    - components/brand/your-brand.tsx
    - components/app-settings-dialog.tsx
decisions:
  - "The ladder stops at the first rung within the cap, drawing one rung at a time, rather than drawing all three and then choosing: the same answer (pickStoredRung over the rungs measured so far) at less work."
  - "A failed save wins the status line until a new pick or a removal clears it (both call clearLogoSaveFailed / setBrandLogo, which turn it off at once)."
  - "The remove question sits beside the swatches when there is room (basis-48, 192px) and drops under them on a phone; on a computer its two buttons wrap to two lines inside the 204px left beside the swatches."
  - "The empty status line takes back the row's 12px gap (empty:-mt-3), so a section with nothing to say is the same height as 19-06 drew it."
  - "LOGO_LONG_SIDES[0] is BRAND_LOGO_MAX_PX itself, so the ladder and the server's cap can never disagree."
metrics:
  completed: 2026-12-08
estimate:
  tokens: 140000
  tasks: 4
actuals:
  tokens: 17000
  tasks: 3
  commits: 6
---

# Phase 19 Plan 07: Upload, Replace and Remove Logo Summary

A premium shaper picks a PNG, JPG or SVG in YOUR BRAND. The browser turns it into a PNG at most 1024 pixels across, or
refuses it with a reason. It then shows at once on the swatches, the tiles, the preview, the order form and the 3D bay.
Remove Logo… asks first, in place. One line under the buttons says what is happening, and Esc on the remove question
keeps the settings open.

## What changes for the founder

- **Upload Logo…** now sits beside the dashed "No logo" box in YOUR BRAND. Tapping it opens the computer's file picker,
  or on a phone the Photo Library / Take Photo / Choose File sheet. The camera is offered, never forced.
- **While the picture is being prepared** the line under the buttons reads "Getting your logo ready…" in grey. The old
  logo, or the "No logo" box, stays on screen until the new one is ready, then everything swaps at once: the two swatches
  (paper and wall), the two layout tiles, the order-form preview, SUMMARY's pages and the 3D bay's four walls.
- **With a logo stored** the button reads **Replace Logo…**, and a small red **Remove Logo…** sits under it.
- **What a picture becomes:** a PNG no wider or taller than 1024 pixels, with its proportions kept. A see-through
  background stays see-through. A small picture is never blown up. A phone photo taken upright comes out upright. An SVG
  is drawn sharp at 1024 pixels on its long side. If a picture is too big to store at 1024, it is tried at 768 and then
  at 512, and the first size that fits is kept. Location and camera details in a photo are dropped.
- **What is refused, each with its own red line, and the old logo kept:**
  - a file that isn't a PNG, JPG or SVG: "That file isn't a PNG, JPG or SVG picture."
  - a file over 20 MB: "That picture is too big to use (over 20 MB). Pick a smaller file."
  - a damaged picture, or an SVG that doesn't say how big it is: "That picture couldn't be opened. It may be damaged —
    try saving it again as a PNG."
  - a picture with too much detail even at 512 pixels, such as a busy photo: "That picture has too much detail to keep
    as a logo. Try a simpler version of it." (You ruled out a fourth, smaller size on 2026-12-07.)
- **A small logo** (under 512 pixels on its long side) is kept, with a grey note: "This logo is small, so it may print a
  little soft. A picture at least 1024 pixels across prints sharper."
- **Remove Logo…** asks "Remove your logo?" with one line saying the order forms and the bay go back to Shaper
  Assistant's own logo and the lines are kept. **Keep Logo** comes first and has the focus, so an accidental Enter keeps
  the logo. **Remove Logo** clears it at once, shows "No logo", and puts the focus on Upload Logo…. The five lines and the
  layout stay.
- **Esc** while the question shows closes the question and keeps the settings open. A second Esc closes the settings as
  before.
- **If the logo can't be saved** after the usual retries (about 20 seconds), the line reads "Your logo couldn't be saved.
  Check your connection and try again." The same line shows if a removal can't be saved. A new pick clears it.
- **The 3D bay follows while it is open.** Change or remove the logo from settings over 3D and the walls re-hang: the new
  logo, or your own two logos after a removal.

## Stored sizes the browser suite saw

The same generated pictures, picked in `e2e/brand-upload.spec.ts`, printed by the spec's `[stored]` lines. The computer
and the Android phone are Chromium; the iPhone is WebKit. The tests check each size against the ladder and the cap
(ruling 5), never against these exact character counts.

| Picture picked | Stored size (all three) | Chromium, computer | Chromium, Android | WebKit, iPhone |
|----------------|------------------------|--------------------|-------------------|----------------|
| `logoPng(1024, 256)` (teal shape, see-through) | 1024 × 256 | not captured (see note) | 11,230 chars | 9,522 chars |
| `logoPng(900, 300)` (replacing the wide fixture) | 900 × 300 (not enlarged) | 11,886 | 11,886 | 9,966 |
| `svgText("viewbox-only")` (`viewBox="0 0 400 100"`) | 1024 × 256 | 26,774 | 26,774 | 21,246 |
| `svgText("sized")` (`width="120" height="60"`) | 1024 × 512 | 39,194 | 39,194 | 34,662 |
| `logoPng(200, 100)` (small note) | 200 × 100 | 1,922 | 1,922 | 1,718 |
| `exifRotatedJpeg` (400 × 200, EXIF orientation 6) | 200 × 400 (turned upright) | 10,158 | 10,158 | 6,758 |
| `noisePng()` (512 × 512 colour noise) | refused: too much detail | refused | refused | refused |

Note: the desktop run's line for `logoPng(1024, 256)` was cut off when its log was trimmed for reading. Its test passed
(1024 × 256, within the cap). Every other Chromium figure matched the Android run exactly, so the computer's is most
likely 11,230 as well.

Every stored picture starts `data:image/png;base64,` and is far under the 500,000-character cap. WebKit's encoder wrote
12–34% fewer characters than Chromium's, which fits the research's measurements.

## Pictures for the founder's look (Task 4)

Under `.planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/pictures/`. Each was opened and looked at
before commit. As in 19-06, the window was made taller than the device's own so the whole section shows in one picture.

1. `19-07-upload-before-desktop.png`: a premium shaper with lines but no logo. The dashed "No logo" box and Upload Logo….
2. `19-07-upload-after-desktop.png`: after picking the generated wide logo. The paper and wall swatches, Replace Logo…,
   Remove Logo…, Logo on Top pressed, and the logo in the preview.
3. `19-07-upload-after-iphone.png`: the same on an iPhone. The red "3 Issues" badge at the bottom left is the
   development server's own overlay, not the app.
4. `19-07-refused-desktop.png`: a too-detailed picture refused. The red too-much-detail line on its own line under the
   buttons, and the wide logo kept everywhere.
5. `19-07-small-logo-desktop.png`: a 200 × 100 logo stored, with the grey small-logo note under the buttons.
6. `19-07-remove-confirm-desktop.png`: the remove question beside the swatches. Keep Logo first; on the computer the two
   buttons wrap neatly to two lines.
7. `19-07-remove-confirm-iphone.png`: the same on an iPhone. The question drops under the swatches, with Keep Logo and
   Remove Logo side by side.
8. `19-07-save-failed-desktop.png`: a logo whose save failed after its retries. The red save-failed line.

`19-07-pictures-source.tar.gz` holds the picture script. It ran once from `e2e/` and was then removed.

## Founder's look: Approved as built (2026-12-08)

The founder saw the eight pictures (before and after an upload on a computer and an iPhone, a picture refused for too
much detail with the old logo kept, the small-logo note, the remove question with Keep Logo first on both, and the
save-failed line) and answered **"Approved as built"**, with two requests he ruled are separate work, both folded into a
new plan 19-09 before go-live: a second, optional **wall logo** (a white one, for the bay's dark walls) uploaded beside
the paper logo, and a **note under the five fields** that the lines are optional, worded to what the fit rule actually
does (lines that fit print at full size; in Logo on Top fewer lines leave more room for the logo) — he chose the note
over changing the rule. The optional round trip on his own account (Clerk's Development instance, item 4) is his to do
and is not recorded here. Merged to `premium-branding` as 021cc495.

## Tasks and commits

| Task | What | Commit |
|------|------|--------|
| 1 (RED) | Tests for a logo's size rules, failing first | 0d5b3279 |
| 1 (GREEN) | `lib/brand/logo-size.ts` | 7f5b1a89 |
| 2 (1) | `components/brand/logo-picture.ts`: resize to a PNG in the browser or refuse | c0cdd70e |
| 2 (2)–(4) | Upload, Replace and Remove Logo, the status line, the confirmation, the dialog's Esc wrapper | 83d94b53 |
| 3 | `e2e/brand-upload.spec.ts`, `e2e/helpers/brand-pictures.ts` | dfc3f99e |
| 4 | Checkpoint: pictures, picture source and this SUMMARY | (this commit) |

## Verification

- `npx vitest run lib/brand/logo-size.test.ts`: failed first (RED, no module), then 28/28 passing.
- `npx next typegen && npx tsc --noEmit`: clean. `npm run lint`: 0 errors, 1 warning. The warning is the old one in
  `lib/db/import-designs-action.test.ts`.
- `npx vitest run components/brand lib/brand`: 6 files, 112 passed. `components/brand/brand-source.test.ts`: passed, so
  there is no web storage or cookie in the new browser file and the dialog still imports no sheet builder.
- `npm test` (the whole suite as `vitest run --maxWorkers=3`, at a load average near 60 with Playwright beside it):
  270 files, 15,299 passed, 2 skipped, 7 failed. All seven failures were 5-second timeouts (5.4–11.5 s) in heavy suites
  this plan can't reach: build-brd-overview-pdf, design-snapshot, surface-report, blank-fit, guide-rails, rail-bands and
  rail-dome-reach. Re-run alone with `--testTimeout=120000`: 7 files, 705/705 passed.
- `PW_PORT=3107 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-settings.spec.ts e2e/app-settings.spec.ts` (Task 2's
  code): 68 passed, 4 skipped, on the iPhone, Android and the computer.
- `e2e/brand-upload.spec.ts`: desktop 18 passed, 2 skipped (the phone-only tests); iPhone and Android 37 passed, 3
  skipped (the computer-only save-failed test on both phones, and the 3D test on Android). Everything passed on the first
  run.
- `e2e/brand-bay.spec.ts` and `e2e/brand-summary.spec.ts` on all three: 42 passed, 6 skipped.
- Acceptance greps:
  - `logo-size.ts` exports the four functions named.
  - No `384` appears outside comments.
  - In the section: `prepareLogo(` 1, `role="status"` 1, `data-brand-logo-input` 1.
  - In `logo-picture.ts`: `createImageBitmap` 3, `imageOrientation` 2.
  - In the dialog: `escape-key` 1, `details.cancel()` 1.
  - No `.jpg`, `.jpeg` or `.heic` file was added.
  - `git status --porcelain e2e .planning | grep -E '\.(ts|js|cjs|mjs)$'` prints nothing.
- Untouched: STATE.md, ROADMAP.md, `marketing/`, `lib/db/schema.ts`, `drizzle/`, `components/print-sheets/`,
  `components/3d/`, `lib/geometry/`, `app/actions/`, `lib/brand-preference.ts` and `components/brand-provider.tsx`. No
  file was deleted, and the privacy page was not touched.

## Deviations from Plan

### Environment

- **Port 3107, not 3109.** The orchestrator's ruling B gave this worktree port 3107, so every Playwright run used
  `PW_PORT=3107`, as that ruling says.

### Small calls

**1. [Rule 3 - Blocking] `FilePayload` is a local type in the picture helper.** Playwright 1.63 doesn't export
`FilePayload` from `@playwright/test`, so `e2e/helpers/brand-pictures.ts` declares the same three-field shape itself.

**2. The refusal tests start from a stored logo (`wide`).** The plan names `wide` for the too-much-detail case. I used it
for all five refusals so each can prove the old logo, the tiles and the preview are unchanged. The plan's "keeps the
previous logo or No logo" is covered by the `lines-only` tests that pick good pictures.

**3. Two extra browser tests.** One proves the old logo stays in the swatch the whole time a replacement is read. The
other proves a new pick clears the last refusal's line at once. Both are inside `e2e/brand-upload.spec.ts`.

### Picture tooling

The first desktop picture run timed out opening the gear menu on its sixth page load under load (a load average near
60). The save-failed picture was split into its own test in the picture script and taken cleanly. No app code changed.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register:

- T-19-31: an SVG is only drawn through an `<img>` from a blob URL, never `createImageBitmap`. Its text is read only for
  its size, and it is stored as a PNG.
- T-19-32: the 20 MB check runs before any reading, there is one canvas per rung at most 1024 px a side, and the ladder
  stops at the first rung that fits.
- T-19-33: the server still re-validates every upload (19-04).
- T-19-34: re-encoding drops all metadata, and the file name is read only for its ending.
- T-19-35: `onGiveUp` shows the save-failed line for a removal too, proven on the computer.

## Self-Check: PASSED

- FOUND: lib/brand/logo-size.ts, lib/brand/logo-size.test.ts, components/brand/logo-picture.ts, e2e/brand-upload.spec.ts,
  e2e/helpers/brand-pictures.ts, the eight 19-07 pictures and 19-07-pictures-source.tar.gz
- FOUND commits: 0d5b3279, 7f5b1a89, c0cdd70e, 83d94b53, dfc3f99e

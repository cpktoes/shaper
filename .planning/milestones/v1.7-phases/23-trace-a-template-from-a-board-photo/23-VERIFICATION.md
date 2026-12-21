---
phase: 23-trace-a-template-from-a-board-photo
verified: 2026-12-19T20:00:00Z
status: passed
score: 9/9 must-haves verified
behavior_unverified: 0
overrides_applied: 0
re_verification: false
gaps: []
deferred: []
---

# Phase 23: Trace a Template from a Board Photo Verification Report

**Phase Goal:** A shaper can trace a new template over a photo of a real board: upload a photo taken from above, mark its nose and tail tips, and see it straightened and scaled so those tips sit on the design's tips, see-through behind the TEMPLATE outline, on a computer and on a phone, without the photo ever leaving their device.
**Verified:** 2026-12-19 (branch `photo-trace`, worktree `photo-trace-int`, HEAD `2706406d`)
**Status:** passed
**Re-verification:** No, initial verification

Method: every claim below was checked against the source files, not the SUMMARYs. I ran `npx vitest run lib/geometry/photo-guide components/outline lib/photo-isolation.test.ts lib/legal/photo-paragraph.test.ts` (8 files, 247 tests, all passed) and `npx tsc --noEmit` (clean). I did not run the browser suite; the browser results below are read from `23-06-GATE.md`, which records the six photo specs green on all three projects at the post-review HEAD and again after the crop change (one load timeout, passed alone). Every commit after the crop change (`4b27343b`) touches only `.planning/` files, so the gated code is the code at HEAD.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1: A Camera button at the left end of TEMPLATE's toolbar opens the Photo Guide menu (Upload / Replace, Pick the Tips Again, Show Photo, Crop to This Board, See-through at 35%, Remove Photo, length note, privacy line), on a computer and a phone, with nothing moved | VERIFIED | `components/outline/photo-guide-button.tsx` builds the menu in D-02 order. With a photo: Replace Photo…, Pick the Tips Again, Show Photo switch, Crop to This Board switch, See-through slider (10 to 90 in steps of 5, Faint / Solid ends), Remove Photo, then `PhotoNotes` (length note and privacy line). With none: Upload Photo…, the shooting line, the two notes. Words come from `photo-guide-copy.ts`. The button is appended last in `outline-editor.tsx` (line 340) so the right-to-left row puts it leftmost, with no pointer or width gate; a dot (`PhotoDot`) shows when a photo is in. Default opacity is `PHOTO_OPACITY_DEFAULT = 0.35` in `photo-guide-store.ts`. The length note is `photoLengthNote()` using `formatLength`, so it follows the chosen unit system. Only one desktop baseline picture changed across the phase (TEMPLATE's); the other five are byte-identical. Browser proof: `photo-menu.spec.ts` (order, 44-dot rows, fits the window upright and sideways) and `photo-trace.spec.ts` (Camera leftmost, touch box), green in the gate. |
| 2 | SC2: Choosing a photo opens a full-screen Pick the Tips view with zoom (pinch, wheel, buttons), pan, 1 Nose and 2 Tail each with a long level line and a ×6 loupe, one wording for every tail shape | VERIFIED | `pick-tips-dialog.tsx` has a Cancel / PICK THE TIPS / Done bar, the 1 NOSE and 2 TAIL chips, and the − / ×N / + row, drawn on computer and phone. `pick-tips-stage.tsx` uses `useViewerZoom` (wheel and pinch), places by tap or click, slides placed markers, and draws a `LevelLine` across the whole visible frame through each tip (thin ink on a halo), a dashed stringer, and the numbered crosshair markers. `pick-tips-layout.ts` holds `loupeFactor`/`loupeTotal` (×6 up to 3x, twice the zoom above it), `loupePlace` (above, below, or beside the finger, inside the stage), and the stringer maths, with unit tests. The words (`tapNose`, `tapTail`, `slideNose`, `slideTail`, hints, foot notes) are the one `INSTRUCTION` table and do not depend on the tail shape; `photo-pick.spec.ts` has a swallow case reading the same words. Cancel on a first pick discards the upload; Pick the Tips Again opens on the stored picks (D-09); Done is disabled until two usable picks exist. |
| 3 | SC3: After Done the photo sits behind the whole outline, turned and scaled so the picked tips land on the design's tips, and stays lined up through zoom, Wide View, the turn to horizontal and a change of length; the maths is pure in `lib/geometry/` with unit tests | VERIFIED | `lib/geometry/photo-guide.ts` is pure (no imports). `tipsMatrix` is a true similarity (`d = a`, `c = -b`, so the determinant is the scale squared and nothing mirrors) built from the complex ratio of the tip vectors, and returns null for picks under 8 px apart. `photo-guide.test.ts` (298 lines) covers it, with the inverse and the crop band. `PhotoLayer` is drawn inside the viewer's own content group, before the board (`outline-viewer.tsx` line 1245), with tips `{centerlineX, tipPy}` / `{centerlineX, tailPy}` recomputed every draw, so a length change re-fits and zoom, Wide View and Rotate carry it. The transform is an SVG attribute at full precision (`matrixAttribute`). Browser proof `photo-trace.spec.ts` "lined up through every view change": within a dot at 1x, 4x, wheel, pan, Wide View, Rotate, mixes, and after a length change, on desktop and both phones; green in the gate. |
| 4 | SC4: The photo lasts across design pages on the same board; is gone after a reload, on opening or starting another board, and on Remove; is never sent to the server and never reaches a saved board, board file, Shop, export or printout; a test fails if it enters the board's saved data | VERIFIED | Store: `photo-guide-store.ts` is a module-level store outside the design state, so it survives page moves and is empty after a reload; it has no storage or network API. Drops: `design-store.tsx` calls `dropTemplatePhoto()` in `applyPreset` (1036), `applyModel` (1063) and `applyBoardFile` (1105), the only three actions that open or start a board; Remove calls it too, and every drop revokes the object URL (unit-tested: commit then drop revokes once; a replacing commit revokes the old one). Cancel on a first pick, a late load, and leaving the page mid-pick also revoke. Never-goes: grep shows the photo store, loader and layer are imported only by `components/outline/*`, `design-store.tsx` (the one drop) and tests; no `fetch`, `XMLHttpRequest`, `sendBeacon`, `localStorage`, `indexedDB` or `toDataURL` in any photo file (the only `toBlob` is the redraw to an in-memory JPEG). `lib/photo-isolation.test.ts` (passes) walks the code: importer rule, design-store-only-drops rule, caller rule (only the editor and the WINGS panel hand a drawing a photo), pure-module rule, no storage/network names in photo modules, and three saved-data cases (snapshot, open-board copy, board file) that fail on a photo key or an object / data URL. Browser proof: `photo-lifetime.spec.ts` (7 cases: pages, reload, other preset, same preset, other saved board, storages, board file) and `photo-nowhere-else.spec.ts` (whole session, request recorder that sees Blob / form / beacon / raw bytes), green in the gate. The browser Print path is covered below (truth 8). |
| 5 | SC5: Slate shows the photo as it is; a small chip hides or removes it; /privacy carries one sentence that a template photo never leaves the device | VERIFIED | `photo-layer.tsx` draws one `<image>` with only `opacity`: no filter, blend mode, invert or theme class (D-13); `photo-menu.spec.ts` "the picture as it is, in every theme" checks the colours in Daylight and Slate. `photo-chip.tsx` reads `Photo · 35% · [eye] · [×]` (trimmed on a phone), shows only while a photo is in, hides/shows with the eye and removes with the ×, and is `print:hidden`. `content/legal/privacy.md` line 20 has the paragraph "Photos you trace. A photo you add on the Template page to trace a board stays on your device while you work: it is never uploaded, saved with a board, exported or printed, and it is gone when you reload or open another board." `lib/legal/photo-paragraph.test.ts` pins that exactly one paragraph opens with it. The founder answered "OK" to the sentence as drafted (23-06-SUMMARY ruling 6). |
| 6 | Ruling 9 as built: Crop to This Board is a hard band max(0.4 × length, 1.25 × widest width) at full See-through inside, with a soft edge wholly outside | VERIFIED | `cropBand` in `lib/geometry/photo-guide.ts`: `width = max(CROP_BAND_FRACTION (0.4) × length, CROP_RAIL_CLEARANCE (1.25) × 2 × widestHalfWidth)`, `soft = CROP_SOFT_EDGE_FRACTION (0.03) × length`, outer extent = band plus a soft edge each side, and gradient stops `[0, edge, 1 − edge, 1]` where `edge = soft / outerWidth`, so the two middle stops are exactly the band's edges: whole across the band, ramping only outside it. `photo-layer.tsx` renders that as a linear-gradient luminance mask on the outer group in the drawing's own units (black, white, white, black), with no mask at all when Crop is off. `widestHalfWidth` is passed from the viewer (`mmToInches(halfWidePointWidth) × scale`) and the WINGS close-up (`max(cwIn, widest) × unitsPerInch`). Hand check: 6'2" × 18 3/4" gives a 29.6" band against rails at ±9.4" (inside ±14.8"); 7'0" × 31" gives 38.75" against rails at ±15.5". Unit tests cover six boards (4'0" × 20", 5'6" Fish, 6'2", 9'0", 7'0" × 31", 5'0" × 22"): half-width beyond the widepoint, soft edge at or beyond the band edge, mask whole across the band. `photo-menu.spec.ts` "Crop to This Board" reads the picked board right at its rail and expects exactly the See-through value (tolerance 6), and the decoy board outside the band as ground; green in the gate. The retaken review picture `desktop-daylight-viewer.png` shows the picked board at full strength to its rails and the second view cut away. |
| 7 | Rule 1: the photo maths is pure and tested in `lib/geometry/`, and no formula or raw conversion sits in a component | VERIFIED | The fit, inverse, bounds, crop band, clamping, length note and See-through helpers live in `lib/geometry/photo-guide.ts` and `photo-guide-text.ts` (no React or browser imports; `lib/photo-isolation.test.ts` enforces this); the view's own screen layout (loupe, stringer, nudge, fit-to-stage) is in the pure, unit-tested `pick-tips-layout.ts`. No `25.4` or length conversion appears in any photo file; the length note goes through `formatLength`, and the viewer's inch-to-drawing step reuses the existing `mmToInches` from `units.ts`. |
| 8 | The photo never reaches paper, including a browser Print of the TEMPLATE screen | VERIFIED | `app/globals.css` lines 1117-1119, inside the `@media print` block (opens line 1047): `[data-photo-layer] { display: none; }` beside the ghost's rule; the chip is `print:hidden`. The printouts (Full Sized Template, Paper Saver, Overview Sheet, order form, one long sheet) are built from the board's numbers and import no photo module (isolation test). `photo-nowhere-else.spec.ts` has a print-media case on the VIEWER and WINGS, green in the gate. The code review's one critical finding (CR-01) was this path and is fixed (`9d3dc1ce`). |
| 9 | No real photograph is committed and nothing is sent: tests use a drawn board | VERIFIED | The review confirmed, and the gate's check 2 shows, the only binary this phase adds besides review screenshots is the TEMPLATE baseline; the 40 sketch pictures predate the phase and are drawings. The 30 pictures under `pictures/` are renders of a made-up board. The photo path contains no network call (truth 4). |

**Score:** 9/9 truths verified, 0 present but behavior-unverified.

Behavior-dependent truths (lifetime drops, lined up through view changes, nothing sent, crop strength) each have a behavioral test, not just symbol presence: unit tests for the store's revoke and drop, the isolation walk and the crop band, and the browser specs named above, recorded green in the gate at HEAD's code.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `lib/geometry/photo-guide.ts` and `.test.ts` | Pure fit, inverse, crop band | VERIFIED | No imports; 298 test lines; passes |
| `lib/geometry/photo-guide-text.ts` and `.test.ts` | Length note, opacity helpers | VERIFIED | Goes through `formatLength` |
| `lib/photo/photo-size.ts` | 3072 cap, refusal rules | VERIFIED | Used by `photo-load.ts` |
| `components/outline/photo-guide-store.ts` | Module store outside design state | VERIFIED | Revokes URLs on every drop |
| `components/outline/photo-guide-button.tsx`, `photo-guide-host.tsx`, `photo-guide-copy.ts` | Camera, menu, file input, host | VERIFIED | Wired in `outline-editor.tsx` |
| `components/outline/pick-tips-dialog.tsx`, `-stage.tsx`, `-loupe.tsx`, `-layout.ts` | Pick view | VERIFIED | Wired through `PhotoGuideHost` |
| `components/outline/photo-layer.tsx` | Photo and crop mask | VERIFIED | Used by the viewer and the WINGS close-up |
| `components/outline/photo-chip.tsx` | Chip | VERIFIED | On VIEWER and WINGS |
| `lib/photo-isolation.test.ts` | Leak walk | VERIFIED | Passes |
| `content/legal/privacy.md` and `lib/legal/photo-paragraph.test.ts` | One sentence | VERIFIED | Passes |
| `e2e/photo-*.spec.ts` (six) and `e2e/prod/photo-trace.spec.ts` | Browser proof | VERIFIED, prod spec not yet run on a production build (open item) | Listed and ran once against the dev server in 23-05 |
| `app/globals.css` print rule | Photo hidden in print | VERIFIED | Inside `@media print` |

### Key Link Verification

| From | To | Via | Status |
|------|----|----|--------|
| `outline-editor.tsx` | `PhotoGuideButton` / `PhotoGuideHost` / `PhotoChip` | `usePhotoGuideHost()` | WIRED |
| `outline-editor.tsx` | `OutlineViewer` (VIEWER and WINGS) | `photo={photoGuide.photo}` (lines 369, 449) | WIRED |
| `wings-panel.tsx` | `WingCloseUp` and the chip | `photo` prop | WIRED |
| `OutlineViewer` / `WingCloseUp` | `PhotoLayer` | tips from the drawing's own frame, recomputed each draw | WIRED |
| `PhotoLayer` | `tipsMatrix`, `cropBand` | `lib/geometry/photo-guide.ts` | WIRED |
| `design-store.tsx` | `dropTemplatePhoto` | `applyPreset`, `applyModel`, `applyBoardFile` | WIRED |
| Pick view Done | store | `finishPick` → `commitTemplatePhoto` / `setPhotoPicks` | WIRED |
| Length change | photo | tips recomputed from the live outline | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| `PhotoLayer` image | `photo.url`, picks, opacity, crop | store, set by `commitTemplatePhoto` from the shaper's file via `loadPhoto` (decode, redraw as JPEG, object URL) | Yes | FLOWING |
| `PhotoLayer` fit | drawing tips | the drawing's live geometry | Yes | FLOWING |
| Length note | board length | `useDesign().outline.length`, `useUnits().system` | Yes | FLOWING |
| Chip and slider | store state | `usePhotoGuide()` | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Fit, crop band, loupe, store, isolation walk, privacy paragraph | `npx vitest run lib/geometry/photo-guide components/outline lib/photo-isolation.test.ts lib/legal/photo-paragraph.test.ts` | 8 files, 247 tests passed | PASS |
| Types | `npx tsc --noEmit` | clean | PASS |
| Browser behavior | `23-06-GATE.md` (not rerun here, by instruction) | photo specs green on all three projects at the post-review HEAD, and again after the crop change (one load timeout, passed alone) | PASS (recorded) |

### Probe Execution

Step 7c: SKIPPED. No probe is declared or implied by this phase (no `scripts/*/tests/probe-*.sh`).

### Requirements Coverage

No requirement IDs are filed for this phase (the ROADMAP says "none filed", and `.planning/REQUIREMENTS.md` does not exist in this working copy). The founder's rulings are carried as D-01 to D-22 in `23-CONTEXT.md`; they are covered by the truths above. No orphaned requirements.

### Anti-Patterns Found

A scan of the phase's source files for `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, placeholder text and empty implementations found no debt markers and no stubs. The review's findings are resolved as follows.

| Item | Status |
|------|--------|
| CR-01 print path | Fixed, tested |
| WR-01 upload proof blind to file bodies | Fixed with an in-page wrapper and a self-test (the header check suggested was not done; the wrapper covers the same ground) |
| WR-02 crop faded the rails | Resolved by the founder's ruling 9, built and tested (truth 6) |
| WR-03 loupe off a short stage | Fixed (`loupePlace` falls back beside the finger) |
| WR-04 huge photos | Decode is bounded to the stored size; a `too-big` refusal was not added; the "try a JPEG or PNG" advice no longer shows for a readable-type file (own line instead) |
| WR-05, WR-06, WR-07 | Fixed with tests |
| IN-01 to IN-08 | Not applied (out of scope for the fixer); all minor and listed below |

### Human Verification Required

None outstanding. The founder tried the feature on 2026-12-19 and approved all four steps and all thirteen rulings (verdict in `23-06-SUMMARY.md`), so the visual, phone and feel checks (photo landing under the outline, upright and sideways phone photos, See-through, Crop, hide/show, zoom, Wide View, Rotate, a wing, the photo's lifetime) are counted as passed.

### Notes that do not count as gaps

- **Crop change after his look.** The founder gave his ruling 9 and refinement, and the change was built after his answers. His approval is of the feature; the executor looked at the retaken pictures and an automated pixel check pins the rail at exactly the See-through value. If he wants to see the final crop with his own eyes he can at the next browser review; nothing here blocks on it.
- **`npm run test:e2e:prod`** cannot build in this working copy (no database setting) and runs from the main checkout after the merge. The production-build spec `e2e/prod/photo-trace.spec.ts` exists and has run once against the dev server only.
- **The full browser suite** runs once before the push.
- **Review items left as minor:** IN-05 (no busy mark while a chosen photo loads; two quick choices can race and the later one opens the view), WR-04's `too-big` line, WR-01's content-type check, IN-04's softer isolation fence (the three saved-data cases can only fail if a builder invents a photo key; the importer rule is the real guard), IN-02/IN-03/IN-06/IN-07/IN-08 (unused exports, a few words and opacity helpers outside the one copy file, a shadowed variable, the SVG type match, the shared dialog frame constants). None breaks a success criterion.
- **Wings in the VIEWER:** the VIEWER's crop width is sized from the spec's widepoint half-width; a wing wider than 1.25 times it is outside the band (WINGS' own close-up sizes from the wider of the two). Not in any success criterion; worth a glance at the next walk-through.
- **Closing the to-do** `.planning/todos/pending/2026-12-18-trace-a-template-from-a-board-photo.md` is the orchestrator's step.

### Gaps Summary

No gaps. Every success criterion, the founder's ruling 9 as built, Rule 1, the print path and the never-goes fence are present in the code, wired, fed by real data, and backed by tests that passed here (unit and types) or in the gate record (browser).

---

_Verified: 2026-12-19_
_Verifier: Claude (gsd-verifier)_

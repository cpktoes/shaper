---
phase: 23-trace-a-template-from-a-board-photo
plan: 01
subsystem: template-photo-guide
status: complete
tags: [template, photo, tracer, toolbar, svg, playwright]
requires: []
provides:
  - the Camera button at the left end of TEMPLATE's toolbar and its Photo Guide menu (upload, pick again, problem line, length note, privacy line)
  - the pick view (PICK THE TIPS) with nose and tail markers, Cancel and Done
  - the picture drawn under TEMPLATE's outline, its two picked tips on the board's tips, through one similarity fit
  - the fit maths for the later plans (inverse, clamp, the picture's box, the crop band)
  - e2e helpers that draw a made-up board picture in the page and trace it
affects: [23-02, 23-03, 23-04, 23-05, 23-06]
tech-stack:
  added: []
  patterns:
    - a module store outside the design state, read with useSyncExternalStore (null on the server)
    - an SVG transform attribute (not a CSS transform) for the picture, at full precision
    - the file input always mounted outside the popup, clicked inside the tap
key-files:
  created:
    - lib/geometry/photo-guide.ts
    - lib/geometry/photo-guide.test.ts
    - lib/geometry/photo-guide-text.ts
    - lib/geometry/photo-guide-text.test.ts
    - lib/photo/photo-size.ts
    - lib/photo/photo-size.test.ts
    - components/outline/photo-guide-store.ts
    - components/outline/photo-guide-store.test.ts
    - components/outline/photo-load.ts
    - components/outline/photo-guide-copy.ts
    - components/outline/photo-guide-host.tsx
    - components/outline/photo-guide-button.tsx
    - components/outline/pick-tips-dialog.tsx
    - components/outline/photo-layer.tsx
    - components/ui/popover.tsx
    - e2e/helpers/photo.ts
    - e2e/photo-trace.spec.ts
  modified:
    - components/outline/outline-viewer.tsx
    - components/outline/outline-editor.tsx
    - components/design/board-lock-scope.test.ts
    - e2e/viewer-toolbar.spec.ts
    - e2e/template-toolbar.spec.ts
    - e2e/outline-ghost.spec.ts
    - e2e/template-sideways-readings.spec.ts
    - e2e/desktop-baseline.spec.ts
    - e2e/desktop-baseline.spec.ts-snapshots/outline-desktop-desktop-darwin.png
decisions:
  - "The picture's fit is a similarity (turn, even scale, move) from the two picked tips onto the board's tips, never mirrored; written as an SVG transform attribute at full precision"
  - "The Camera's 44-dot touch box on a touch screen grows 10 dots down and 5 to each side, never up, so the GUIDE tab above it keeps its own touch area"
  - "On a phone held sideways the Nose @ 12\" read-out of a 6'0\" board now bends its leader too; the test's one expectation about it was changed, every clearance rule kept"
metrics:
  started: 2026-12-19T02:23:00Z
  completed: 2026-12-19T03:20:00Z
  duration: 57 min
  tasks: 3
  files: 26
actuals:
  tokens: 30500
  tasks: 3
  commits: 4
---

# Phase 23 Plan 01: Trace a Photo Under TEMPLATE's Outline (the tracer) Summary

A shaper presses the new Camera button at the left end of TEMPLATE's toolbar and chooses a picture. They tap the board's nose and tail in it, and the picture then sits under the outline with those two points exactly on the board's tips, turned and scaled to fit. The picture never leaves the browser and is never saved with the board.

## What was built

- **Task 1 (tracer, commit 10c2091e).** This commit lays the whole path end to end:
  - the Camera button and its menu;
  - a hidden file chooser;
  - loading the picture upright, whatever way the phone held it;
  - the full-screen PICK THE TIPS view with a nose and a tail marker;
  - the picture drawn under the outline, inside the drawing's own frame, so it turns and zooms with the board;
  - while the picture shows, the board's own fill is off so it does not veil the photo.
- **Task 2 (commits 81404ce9, then 5e646190).** The rest of the maths the later plans use:
  - undoing the fit;
  - keeping a pick on the picture;
  - the box the fitted picture covers;
  - the 0.4-of-the-length band that Crop to This Board will use.

  It also adds the length note, written in the shaper's own units ("Set this board's length to the board in the photo first (it is 6'0" now)..."). The note shows under the menu and in the pick view, beside the privacy line.
- **Task 3 (commit 592834bb).**
  - Every toolbar test now knows the Camera is there, and a new test pins that no earlier button moved.
  - The one desktop picture is re-recorded.
  - The Camera's touch area is moved off the GUIDE tab (see Deviations).

## Measurements

**Registration**, in dots: how far each picked tip lands from the outline's tip, as nose / tail. Every case is far inside the 1-dot rule.

| Case | Nose | Tail |
|---|---|---|
| Upright (desktop) | 4e-5 | 8e-5 |
| After Rotate (desktop) | 5e-5 | 9e-5 |
| Picture turned 37° (desktop) | 2e-5 | 2e-5 |
| Picture upside down (desktop) | 7e-5 | 4e-5 |
| After a length change, 6'0" to 6'2" (desktop) | 3.5e-5 | 7.2e-5 |
| iPhone (WebKit) | 8e-6 | 1.6e-5 |
| Pixel 7 (Chromium) | 1.1e-5 | 1.8e-5 |

The block drawn on one side of the made-up board stays on the same side in every turn, so the picture is never mirrored.

**Sending nothing.** The run recorded 0 request bodies and 0 bytes sent while a 17,960-byte picture was traced.

**A JPEG stored sideways with an EXIF "turn me" tag** came out upright on both engines by both routes. Each result is a 200×400 picture with centre colour [11,84,91] and a white corner [255,255,255].

| Engine | Decoder | Stored size |
|---|---|---|
| Chromium (desktop) | createImageBitmap | 3573 bytes |
| Chromium (desktop) | image-element fallback | 3573 bytes |
| WebKit (iPhone) | createImageBitmap | 6204 bytes |
| WebKit (iPhone) | image-element fallback | 6204 bytes |

The fallback case was forced by refusing `createImageBitmap` with options.

**Sideways read-outs (for the founder's look).** On a phone held sideways the toolbar is now one button (40 dots) wider. On the default 6'0" board, the Tail and Center read-outs now push the **Nose @ 12"** read-out over too, and its leader bends. The test's one expectation about the Nose read-out's leader was changed from "straight" to "bent". The rule that no read-out lies under the toolbar and none runs into the next is unchanged, and it passes.

Boxes are in page dots, as left–right × top–bottom.

iPhone 844×390:

| | Without the Camera | With the Camera |
|---|---|---|
| Toolbar | 685–839 × 92–126 | 645–839 × 92–126 |
| Nose @ 12" | 436.1–508.0, straight | 398.9–470.8, **bent** |
| Center | 532.4–574.5, bent | 492.4–534.5, bent |
| Tail @ 12" | 600.2–664.0, bent | 560.2–624.0, bent |

All three read-outs sit at 117.6–146.5 top to bottom.

Pixel 7 863×360:

| | Without the Camera | With the Camera |
|---|---|---|
| Toolbar | 704–858 × 92–126 | 664–858 × 92–126 |
| Nose @ 12" | 447.4–520.2, straight | 417.6–490.4, **bent** |
| Center | 551.0–594.0, bent | 511.0–554.1, bent |
| Tail @ 12" | 619.1–683.0, bent | 579.1–643.1, bent |

All three read-outs sit at 100.3–130.0 top to bottom.

In the computer's 1280-wide window nothing bends ("a computer's window: nothing moves" passed unedited), so there is no blocker.

**Desktop baseline.** Only `outline-desktop-desktop-darwin.png` was re-recorded, once, with `--update-snapshots`.
- The diff picture was checked first: 360 pixels changed, all inside x 1008–1041, y 148–181. That is the Camera's own box at the toolbar's left end.
- SHA-256 (first 8 characters): 02c822b9 before, ab004dd4 after.
- The other five pictures are byte for byte what they were: fins cef6d358, rails f617f6d3, rocker e7507b04, three-d 7ee23114, volume c3629ebb.
- All six passed again without the flag, and `git status` named only the one png.
- A paragraph on this was added to the head comment of `e2e/desktop-baseline.spec.ts`.

**Wording waiting on the founder.** `PHOTO_GUIDE_COPY.unreadable` is the planner's wording, not his: "That file couldn't be opened as a picture. Try a JPEG or a PNG." It is shown when a chosen file is not a picture.

## Exported symbols and test hooks (for wave 2)

**Maths and text**
- `lib/geometry/photo-guide.ts`:
  - types PhotoPoint, PhotoPicks, BoardTips and PhotoMatrix;
  - constants `MIN_PICK_DISTANCE_PX` (8), `CROP_BAND_FRACTION` (0.4) and `CROP_FADE_STOPS` ([0, 0.3, 0.7, 1]);
  - functions `picksAreUsable`, `tipsMatrix`, `applyMatrix`, `composeMatrix`, `invertMatrix`, `matrixScale`, `matrixTurnDegrees`, `matrixAttribute`, `clampToPhoto`, `photoBounds` and `cropBand`.
- `lib/geometry/photo-guide-text.ts`: `PhotoLengthNote` and `photoLengthNote(length, system)`.
- `lib/photo/photo-size.ts`: `PHOTO_LONG_EDGE_MAX_PX` (3072), `PHOTO_JPEG_QUALITY` (0.9), `photoStoredSize`, `PhotoFileProblem` and `photoFileProblem`.

**Store and loading**
- `components/outline/photo-guide-store.ts`:
  - `LoadedPhoto`, `PhotoGuideState` and `PHOTO_OPACITY_DEFAULT` (0.35);
  - `subscribePhotoGuide`, `getPhotoGuide` and `usePhotoGuide`;
  - `commitTemplatePhoto`, `setPhotoPicks`, `setPhotoShown`, `setPhotoOpacity`, `setPhotoCrop` and `dropTemplatePhoto`.
- `components/outline/photo-load.ts`: `loadPhoto` and `discardLoadedPhoto`.
- `components/outline/photo-guide-copy.ts`: `PHOTO_GUIDE_COPY`.

**Components**
- `components/outline/photo-guide-host.tsx`:
  - `PendingPick` and `PhotoGuideHostState`;
  - `PhotoGuideHostState` has photo, lengthNote, menuOpen, setMenuOpen, problem, chooseFile, pickAgain, removePhoto, pending, finishPick, cancelPick, bindInput and onInputChange;
  - `usePhotoGuideHost` and `PhotoGuideHost({ host })`.
- `components/outline/photo-guide-button.tsx`: `PhotoGuideButton({ host })` and `PhotoNotes({ lengthNote, className })`.
- `components/outline/pick-tips-dialog.tsx`: `PickTipsDialog({ open, photo, initialPicks, lengthNote, onCancel, onDone })` and `PickTipsDialogProps`.
- `components/outline/photo-layer.tsx`: `PhotoLayer({ photo, tips })`.
- `components/outline/outline-viewer.tsx`: the optional prop `photo?: PhotoGuideState | null`.
- `components/ui/popover.tsx`: `Popover`, `PopoverTrigger`, `PopoverContent` and `PopoverTitle`.

**Test hooks**
- Menu and input: `data-photo-input`, `data-photo-guide-button`, `data-photo-menu`, `data-photo-row="upload|again"`, `data-photo-problem`, `data-photo-length-note` and `data-photo-privacy-note`.
- The picture under the outline: `data-photo-layer`, `data-photo-image`, `data-photo-nose` and `data-photo-tail`.
- The pick view: `data-pick-tips`, `data-pick-stage`, `data-pick-image` and `data-pick-marker="nose|tail"`.

**e2e helpers** (`e2e/helpers/photo.ts`):
- types `PicturePoint`, `MadeUpBoardOptions` (width, height, turnDegrees, decoy, tail plain|swallow, type png|jpeg), `MadeUpBoardPhoto` and `PhotoRegistration`;
- `madeUpBoardPhoto`, `openPhotoMenu`, `choosePhoto`, `pickViewSettled`, `pickPoint`, `tracePhoto` and `photoRegistration`.

**Names beyond the Artifacts list.** Every listed name exists exactly as listed. These were added on top, and none renames a listed one:
- **`PhotoNotes`**: the length note and privacy line, shared by the menu and the pick view.
- **Host fields `lengthNote`, `finishPick`, `cancelPick`, `bindInput` and `onInputChange`**: the dialog and the input need them. `bindInput` holds the input element in state rather than a ref, because React Compiler's lint refuses a ref read through the host object.
- **`subscribePhotoGuide`**: exported so a test can listen to the store.
- **`openPhotoMenu` and `pickViewSettled`**: they wait out the menu's closing and the pick view's opening, so tests do not race them.
- **`PendingPick`**: the plan's pending-pick shape, given a name.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The Camera's touch area took taps aimed under the GUIDE tab on an upright iPhone**
- **Found during:** Task 3, `e2e/phone-chrome.spec.ts` on iphone ("TEMPLATE ... iphone upright (390x844)"), which failed, then failed again when run alone.
- **Issue:** On a 390-wide iPhone the Camera sits at x 231–265, right under GUIDE (x 195–259). Its 44-dot touch area reached 5 dots up, so a finger 10 dots under GUIDE opened the Photo Guide instead of the tab.
- **Fix:** On a touch screen the Camera's touch area now grows 10 dots down and 5 to each side, never up. It is still 44 dots tall, now 34 + 10. Phones draw nothing under the toolbar row (measured upright and sideways on both phones: no zoom row on a touch screen), so nothing else is covered. A computer's mouse sees no change, and the desktop picture is unaffected.
- **Note:** the plan asked for "the same coarse-pointer touch box the toolbar's other buttons use". The toolbar's other buttons in fact draw no touch area beyond their 34 dots on a phone, and the Camera's comes from `COARSE_TOUCH_BOX` in zoom-viewport.tsx. The Camera now has its own `CAMERA_TOUCH_BOX`.
- **Files modified:** components/outline/photo-guide-button.tsx
- **Commit:** 592834bb
- **Proof:** phone-chrome, photo-trace and touch-sizing all green on every project (103 passed, 143 skipped). phone-chrome was not edited.

**2. [Scope] Task 2 landed as two commits, not one.** The tests for the new maths went in first (81404ce9, failing) and the maths second (5e646190), following the TDD flow. The plan said "one commit".

No file outside `files_modified` was changed.

## TDD Gate Compliance

Task 2 has a `test(23-01)` commit (81404ce9) before its `feat(23-01)` commit (5e646190), so the RED → GREEN order is in the log. Task 1 is the tracer, and its tests went in with it in 10c2091e.

## Commands run and results

- `npx tsc --noEmit -p tsconfig.json`: exit 0. Run before the touch-area fix and again after it.
- `npm run lint`: exit 0, with 0 errors and 3 warnings. The warnings are older ones in `lib/db/import-designs-action.test.ts` and `lib/shop/public-board-needs-name.test.ts`. Run before and after the touch-area fix.
- `npx vitest run` (full): 339 of 340 files passed, 16,765 tests passed, 2 skipped, and 1 failed.
  - The failure was a timing test in `lib/geometry/brd-fit.test.ts` ("...in far less time"). The machine's load was 63 at the time.
  - Rerun alone, `npx vitest run lib/geometry/brd-fit.test.ts` passed 165 of 165. This is load, not this plan.
  - After the touch-area fix, `npx vitest run components/design/board-lock-scope.test.ts lib/units-isolation.test.ts` passed 82 of 82.
- `PW_PORT=3121 npx playwright test e2e/viewer-toolbar.spec.ts e2e/template-toolbar.spec.ts e2e/outline-ghost.spec.ts e2e/template-sideways-readings.spec.ts`:
  - before the edits: 40 passed, 11 failed, 57 skipped;
  - after the edits: 54 passed, 0 failed, 57 skipped (134 s).
- `PW_PORT=3121 npx playwright test e2e/touch-sizing.spec.ts e2e/board-lock-screens.spec.ts e2e/viewer-zoom.spec.ts e2e/wings.spec.ts`: 173 passed, 2 failed, 212 skipped (1,116 s, load up to 63).
  - Both failures were board-lock-screens "x-3d" on desktop and android: a 90 s timeout with "session closed", on the 3D screen, which this plan does not touch. That is load.
  - Rerun alone, `-g "x-3d"` on desktop and android passed 2 of 2.
- `PW_PORT=3121 npx playwright test e2e/phone-chrome.spec.ts e2e/phone-layout.spec.ts e2e/desktop-regression.spec.ts`: 84 passed, 1 failed, 137 skipped. The failure was the real touch-area problem in Deviation 1.
- `PW_PORT=3121 npx playwright test e2e/phone-chrome.spec.ts e2e/photo-trace.spec.ts e2e/touch-sizing.spec.ts` after the fix: 103 passed, 0 failed, 143 skipped.
- `PW_PORT=3121 npx playwright test e2e/desktop-baseline.spec.ts --project=desktop`: 5 passed, 1 failed (TEMPLATE, the Camera's box).
- `PW_PORT=3121 npx playwright test e2e/desktop-baseline.spec.ts --project=desktop -g "TEMPLATE" --update-snapshots`: 1 passed. Then the whole spec without the flag: 6 of 6 passed.
- Final run of the five edited specs (viewer-toolbar, template-toolbar, outline-ghost, template-sideways-readings, desktop-baseline) on every project: 60 passed, 0 failed, 69 skipped (137 s).
- Earlier tasks:
  - photo-trace on all 3 projects passed 10 (Task 1); desktop passed 8 and skipped 1 (Task 2).
  - The GUIDE tests (`npx vitest run components/guide lib/geometry/guide-pages.test.ts`) passed 131.

Load averages ran from about 4 to 8 for most of the run, with one spike to 63 during the full unit suite and the long browser run (18:55–18:58 local).

## Known Stubs

None. The menu's Remove, See-Through, Show Photo and Crop rows belong to 23-04, and the store already holds their fields. The picture itself shows, fits and follows the board in this plan.

## Threat Flags

None. The picture stays in the browser, held as an object URL. Nothing is sent: 0 request bodies were recorded. Nothing new touches the database or the network.

## Self-Check: PASSED

- Every file in key-files exists on disk.
- Commits 10c2091e, 81404ce9, 5e646190 and 592834bb are on branch photo-trace.
- `git status` shows only the founder's own uncommitted work (marketing/README.md, brand/inter/dtf-shirt/, marketing/email/), all untouched.

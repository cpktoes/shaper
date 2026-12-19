---
phase: 23-trace-a-template-from-a-board-photo
plan: 03
subsystem: template-photo-guide
status: complete
tags: [template, photo, pick-view, zoom, loupe, svg, playwright]
requires:
  - 23-01 (PickTipsDialog's props, PHOTO_GUIDE_COPY, clampToPhoto, picksAreUsable, the e2e photo helpers)
provides:
  - the full Pick the Tips view of sketch 028 (zoom and pan, tap-then-slide markers, level lines, stringer, loupe, chips, one wording, Pick Again from the last marks, short screens)
  - components/outline/pick-tips-layout.ts, the view's pure layout maths with tests
  - useViewerZoomSteps(), one new export of components/viewer/zoom-viewport.tsx
affects: [23-04, 23-05, 23-06]
tech-stack:
  added: []
  patterns:
    - a stage svg whose base viewBox is the picture padded to the stage's own proportions, zoomed by the viewers' own useViewerZoom
    - markers and lines held at their screen size by scaling dots through pixelsPerDot, in the SVG transform attribute
    - the loupe as a separate overlay svg in dots, with the picture placed by a matrix transform attribute
key-files:
  created:
    - components/outline/pick-tips-layout.ts
    - components/outline/pick-tips-layout.test.ts
    - components/outline/pick-tips-stage.tsx
    - components/outline/pick-tips-loupe.tsx
    - e2e/photo-pick.spec.ts
  modified:
    - components/outline/pick-tips-dialog.tsx
    - components/viewer/zoom-viewport.tsx
decisions:
  - "The loupe never shows a tip at less than ×6 of the photo as fitted to the screen: its own factor is max(2, 6 / zoom), so ×6 at 1x, 2x and 3x, and ×8 at 4x"
  - "A marker taken a few dots off its centre keeps that offset while it slides, rather than jumping to the pointer"
  - "The view's − and + get their own 6-dot touch reach: the viewers' COARSE_TOUCH_BOX makes 42 dots on a 34-dot bordered button, not 44"
  - "A double-click in the pick view does not reset the zoom (the viewers' convention), so clicking a marker twice at 4x never throws the zoom away"
metrics:
  started: 2026-12-19T03:20:00Z
  completed: 2026-12-19T04:02:00Z
  duration: 42 min
  tasks: 3
  files: 7
actuals:
  tokens: 20300
  tasks: 3
  commits: 3
---

# Phase 23 Plan 03: The Pick the Tips View Summary

Pick the Tips is now the view the founder chose in sketch 028. The picture zooms by the scroll wheel, a pinch, or −, the
level and + in its bottom-right corner, on a computer and on a phone alike. A mouse drag moves the picture once it is
zoomed in. A tap places the next tip and keeps sliding it until the finger or button is let go, and a press on a placed
marker slides it. A tip can never leave the picture.

Each placed tip has a level line right across the view, and once both are in, a dashed stringer joins them. While a
tip is held, a round loupe rides straight above the finger and shows the tip at ×6 or more. The words are the founder's,
the same for every tail. Pick the Tips Again starts from the last marks, to the pixel.

## What was built

- **Task 1 (commit 03980f58): zoom, pan, and tap-then-slide markers.**
  - `pick-tips-layout.ts` holds the picture's fit in the stage, the dots-to-pixels rule, the marker hit test and the
    next tip to place. Its tests were written first and failed before the module existed.
  - `pick-tips-stage.tsx` is the stage. It sits inside its own `ViewerZoomProvider`, so the view starts at 1x every time
    it opens and never touches the drawing's zoom.
  - Every pick goes from the pointer to picture pixels through the stage's own screen matrix, then through
    `clampToPhoto`.
  - A second finger landing takes back the tip that same press placed, and ends any slide.
  - The dialog draws −, the level and + at the stage's corner.
- **Task 2 (commit d5e846ee): the level lines, the stringer and the loupe.**
  - Each level line is 1.1 dots of ink on a 3.4-dot halo of the ground colour, across the whole visible view.
  - The stringer is the drafting grammar's long-short-short dash (`16 4 4 4`), running 30 dots past each marker.
  - `pick-tips-loupe.tsx` is a drawing only: no control, and it takes no pointer events. It carries the level line and
    the stringer through its centre, and a small crosshair.
- **Task 3 (commit edf638e7): the words, the chips, the second visit and the short screen.**
  - The instruction follows the pick's five moments. The hint is the mouse's or the finger's, chosen by the pointer.
  - The chips `1 NOSE` and `2 TAIL` show `next`, `placed` or `waiting`.
  - On a screen under 500 dots tall, the bar, the chips' row and the foot are tightened.

## Was `useViewerZoomSteps` needed?

Yes. The dialog's buttons sit outside the stage's svg, and `useViewerZoom` answers only to the svg it wires. So
`zoom-viewport.tsx` gains one new export, `useViewerZoomSteps(): { zoom, maxZoom, stepBy(direction), reset() }`. It is
appended at the end of the file. `git diff` against the plan's base shows 31 added lines and none removed. Nothing about
how the existing viewers zoom changed, and `e2e/viewer-zoom.spec.ts` passed unedited.

## Final sizes

| Item | Size |
|---|---|
| Marker ring | radius 11 dots, 2.2-dot accent ink, on a 3-dot ground halo |
| Marker ticks | from 4 to 17 dots out from the centre, so the tip itself stays in sight |
| Marker label | a 22-dot pill reading `1 NOSE` or `2 TAIL`, up and to the right |
| Marker reach | 20 dots with a mouse, 28 on a coarse pointer |
| Loupe radius | 68 dots with a mouse, 58 on a coarse pointer |
| Loupe lift | 44 dots clear of the pointer; drops below when it would cross the stage's top edge |
| Loupe edge | kept 6 dots inside the stage at either side |
| Loupe magnification | its own factor max(2, 6 / zoom); total ×6 at 1x, 2x and 3x, ×7 at 3.5x, ×8 at 4x, ×20 at 10x |
| Stage padding at 1x | 20 dots round the picture |
| Zoom buttons | 34 dots drawn, 44 × 44 touch box on a coarse pointer (measured: the `::after` is 44 by 44) |
| Cancel and Done | 44 dots tall on a coarse pointer |

The browser test measured the loupe's picture against the stage's as the ratio of the two images' own screen scales:
6 at 1x, and 2 at 3x and at 4x, each within 0.05. Its label read `×6`, `×6` and `×8`. The markers kept their drawn size
within 1 dot from 1x to 2.5x.

## The stage on both sideways phones

| Size | iPhone (WebKit) | Pixel 7 (Chromium) |
|---|---|---|
| 844 × 390 | 226.8 dots (58%) | 226.8 dots (58%) |
| 863 × 360 | 196.8 dots (55%) | 196.8 dots (55%) |

Both are above half the window. The length note and the privacy line are both drawn at the foot, inside the window.

## Touch: what the android test drives, and what is left to the founder's iPhone

The `android` project drives real touch input through CDP's `Input.dispatchTouchEvent`, the way
`e2e/viewer-zoom.spec.ts` does:
- a one-finger tap places the nose within 1 picture pixel;
- two fingers land together 40 dots apart and spread to 160. The zoom rises above 1x, no tail is placed (the first
  finger's tip is taken back), the nose is unchanged, and the page itself never zooms (`visualViewport.scale` stays 1);
- a one-finger drag that starts on a marker slides it by 30 dots' worth of picture pixels;
- a one-finger slide shows the loupe at the coarse radius (58), straight above the finger, reading `×6`;
- − and + are drawn, each with a 44 × 44 touch box. Cancel and Done are at least 44 dots tall, and the hint is the
  finger's.

WebKit cannot be driven by touch from a test. So on the iPhone the tests cover the words, the sideways stage heights
and a turn from upright to sideways mid-pick, which keeps both marks, all through mouse events. **The real pinch, the
thumb slide and the loupe above the thumb on an iPhone are the founder's to try.**

## For the founder's look at 23-06

1. **The loupe holds ×6 until the view passes 3x, then shows twice the zoom (×8 at 4x).** Is that what he meant by a ×6
   loupe? (The orchestrator's ruling of 2026-12-18 on D-07.)
2. **The fine-tune line**, "Drag either point to fine-tune, then press Done.", is the sketch's own line. It is not one
   of his D-08 lines, so it waits on his word.
3. The plan's human check: on a real iPhone, with one of his own product shots, pinch into the nose, tap it, slide the
   marker with the loupe above the thumb, do the same for the tail, and press Done. Does the pinch, the slide and the
   loupe feel right?

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The viewers' touch box made 42 dots, not 44, on the view's zoom buttons**
- **Found during:** Task 1, the android test.
- **Issue:** `COARSE_TOUCH_BOX` reaches 5 dots out from a button's padding box. Inside the 1-dot border of a 34-dot
  button, that measures 42 × 42 (read from the `::after`'s computed size on a Pixel 7).
- **Fix:** the pick view's − and + use their own `PICK_ZOOM_TOUCH_BOX`, which reaches 6 dots and measures 44 × 44. The
  viewers' own constant is unchanged.
- **Files modified:** components/outline/pick-tips-dialog.tsx
- **Commit:** 03980f58

### Other differences from the plan

- **The level readout is not a button.** The plan's android line asks that "the three zoom buttons" each have a 44-dot
  touch box. The level between − and + only reads; it is not pressed. So the test checks the touch boxes of the two
  buttons and that the level is drawn.
- **Names added beyond the plan's list**, to keep every formula out of the components:
  - `PICK_STAGE_PAD_DOTS` (20);
  - `LOUPE_EDGE_DOTS` (6);
  - `stringerDirection` (the loupe's stringer line);
  - `loupeMatrix` (the picture's matrix inside the loupe);
  - the types `DotPoint`, `Size`, `Rect`, `PartialTips` and `Tip`;
  - `StagePicks` and `PickTipsStageProps` in the stage.

  Each function has a test. None renames a listed name.
- **One commit per task.** Each task's tests were written first and run red before the code (Task 1: the module was
  missing; Task 2: 15 of 31 failed). They were committed together with the code, because the plan asks for one commit
  per task.
- **A double-click does not reset the zoom in this view.** The stage does not pass on the viewers' `onDoubleClick`, so
  two clicks on a marker at 4x never throw the zoom away. The viewers' built-in double-*tap* back to 1x (in the shared
  hook's touch listeners) still applies on a phone, because this plan may not change how the hook behaves.
- **One finger on empty picture does not pan on a touch screen; two fingers do.** That is what the touch hint says. The
  shared hook pans one finger only in its `"pan"` mode, and that mode hands one finger to the browser at 1x, which
  would break tapping a tip in. A mouse drag pans once zoomed in, as the plan says.
- **A held marker keeps its grab offset.** Sketch 028 jumped a marker to the pointer. Here a marker taken a few dots off
  its centre slides by exactly the pointer's travel, with no jump. The 40-dot slide test measures 40 dots of travel to
  within 0.05.
- **The loupe sits above the pointer.** The pointer and the marker differ only by that grab offset (under 28 dots).
- **The notch.** The bar's ends and the foot are held clear of a notch by the full-screen frame's own
  `env(safe-area-inset-*)` padding (`FULL_SCREEN_CLASS`, used by 23-01). No second inset was added inside it.
- **Where it ran.** Per the orchestrator, the plan ran in its own worktree rather than the main checkout, with its own
  dev server on port 3123.

No file outside `files_modified` was changed or committed. A throwaway screenshot spec was written under `e2e/` to look
at the view, run, and deleted before any commit. Its pictures stayed in the session's scratch folder.

## Commands run and results

- `npx vitest run components/outline/pick-tips-layout.test.ts components/design/board-lock-scope.test.ts lib/units-isolation.test.ts`:
  3 files, 115 tests passed. The layout file alone has 33 tests.
- `npx eslint` on the plan's seven files: exit 0.
- `npx tsc --noEmit -p tsconfig.json`: exit 0, after `npx next typegen`. Run after each task.
- Task 1, with `PW_PORT=3123 IS_WEBPACK_TEST=1` and `--project=desktop --project=android`:
  - `npx playwright test e2e/viewer-zoom.spec.ts e2e/photo-trace.spec.ts e2e/photo-pick.spec.ts`: 47 passed, 49 skipped,
    exit 0 (7.3 min);
  - `e2e/viewer-zoom.spec.ts` was not edited.
- Task 2: `npx playwright test e2e/photo-pick.spec.ts --project=desktop --project=android`: 5 passed, 5 skipped, exit 0.
- Task 3: `npx playwright test e2e/photo-pick.spec.ts` on all three projects: 14 passed, 22 skipped, exit 0 (1.9 min).
- `npx playwright test e2e/photo-trace.spec.ts --project=desktop`: 8 passed, 1 skipped, exit 0.
- **One rerun for load.** In a JSON-reporter run of the sideways tests alone, the iPhone at 844 × 390 failed its first
  step: a 5-second wait for TEMPLATE's Camera button at page load, before the pick view exists. The machine's load
  average was 66 at the time. Rerun alone, it passed (226.8 of 390). The same test had passed in the run before.
- **Browser messages seen at page load (not this plan).** The iPhone's console showed these as TEMPLATE loaded, while
  the pick view was still closed and unmounted:
  - "Hydration failed…";
  - "Encountered a script tag…";
  - "Can't perform a React state update on a component that hasn't mounted yet";
  - Clerk's expected 400s.

  None names a file of this plan. A second capture, of a page load alone, caught the dev server mid-recompile and
  showed a chunk-load error instead, so it neither confirms nor clears them. Worth a look on the merged branch.

## Known Stubs

None. The view reads the picture from its props and answers two points through `onDone`.

## Threat Flags

None. The view imports no store, no storage and no network call. It reads the picture from its props and reports two
points (T-23-03). Every pick passes `clampToPhoto`, and Done stays off until `picksAreUsable` (T-23-08). The view is a
modal over the whole window, and the stage sets `touch-action: none` (T-23-09).

## Self-Check: PASSED

- Files exist: components/outline/pick-tips-layout.ts, pick-tips-layout.test.ts, pick-tips-stage.tsx,
  pick-tips-loupe.tsx, pick-tips-dialog.tsx, components/viewer/zoom-viewport.tsx and e2e/photo-pick.spec.ts.
- Commits 03980f58, d5e846ee and edf638e7 are on branch worktree-agent-ab270fea138391f0f.

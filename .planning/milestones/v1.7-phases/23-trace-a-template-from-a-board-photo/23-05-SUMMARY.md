---
phase: 23-trace-a-template-from-a-board-photo
plan: 05
subsystem: template-photo-guide
status: complete
tags: [template, photo, wings, registration, privacy, playwright, production-build]
requires:
  - 23-01 (PhotoLayer, tipsMatrix, the e2e photo helpers)
  - 23-02 (the photo's lifetime and the source walk)
  - 23-03 (the Pick the Tips view)
  - 23-04 (the menu, the chip, the crop)
provides:
  - the traced photo under the WINGS tail close-up and the WINGS whole-board view, with its chip
  - registration measured through every view change on a computer, upright phones and sideways phones
  - a browser walk proving the photo is held by TEMPLATE's drawings alone and is never sent
  - a production-build spec of the whole path
affects: [23-06]
tech-stack:
  added: []
  patterns:
    - the close-up's tips rebuilt in the browser from hooks it already carries (the ink line's box, data-window-hi-in, data-units-per-inch, data-wing-stringer)
    - a scan of every attribute of every element for the photo's address, with where each holder sits
key-files:
  created:
    - e2e/photo-wings.spec.ts
    - e2e/photo-nowhere-else.spec.ts
    - e2e/prod/photo-trace.spec.ts
  modified:
    - components/outline/wing-close-up.tsx
    - components/outline/wings-panel.tsx
    - components/outline/outline-editor.tsx
    - components/outline/photo-chip.tsx
    - e2e/helpers/photo.ts
    - e2e/photo-trace.spec.ts
    - e2e/photo-menu.spec.ts
decisions:
  - "WINGS draws the photo in both views, fitted to the same two tips through the close-up's own frame; the close-up's board fill turns off only while the photo is drawn"
  - "On WINGS the chip is the trimmed one (Photo 35%, eye, x) at every width, and its words are a plain label"
  - "The chip takes the bottom-left corner at the desktop-shell width on every TEMPLATE drawing, because the Undo and Redo pair owns the bottom-right corner there after any edit and covered the chip's eye and x"
  - "In the WINGS tail close-up the chip takes the bottom-left corner below the 820 line too, because the tail reaches the bottom-right corner on a phone"
  - "On a short screen (a phone held sideways) the chip's words are trimmed as on an upright phone; its height and touch boxes are unchanged"
metrics:
  started: 2026-12-19T04:43:00Z
  completed: 2026-12-19T06:26:00Z
  duration: 103 min
  tasks: 3
  files: 10
actuals:
  tokens: 18600
  tasks: 3
  commits: 4
---

# Phase 23 Plan 05: The Photo on WINGS, Lined Up Everywhere, Shown Nowhere Else Summary

The traced photo now sits under the WINGS tab too, in the tail close-up and in the whole-board view, lined up on the same nose and tail as on the VIEWER, so a shaper can trace a wing straight off it. It is proven to stay on the board's tips through every zoom, pan, Wide View, turn and length change, on a computer and on phones held either way. It is also proven to show on no other page, card or print window, and no request the browser sends ever carries it. A production-build test is written; it could not be run in this worktree (see below).

## What was built

- **Task 1 (commit ebb6332d): the photo and the chip on WINGS.**
  - `outline-editor.tsx` hands `photo={photoGuide.photo}` to `WingsPanel`. (The plan wrote `host.photo`; the editor's host is named `photoGuide`.)
  - `wings-panel.tsx` passes it on to the whole-board `OutlineViewer` and to `WingCloseUp`, and mounts `PhotoChip` with no `onOpenMenu`.
  - `wing-close-up.tsx` draws `PhotoLayer` straight after the grid and before the board. Its tips are `(frame.cx, toY(0))` for the tail's end and `(frame.cx, toY(length))` for the nose. The fill path takes `fill="none"` only while a photo is drawn. The ink line, with its `data-board-silhouette="wings"`, is unchanged in the diff.
  - Under `components/` the `data-board-silhouette` values are still exactly `outline`, `profile` and `wings`.
- **Task 2 (commit 9fbf266b): registration through every view change.** No component changed: nothing was off its tips.
- **Task 3 (commit f687665f): nowhere else, nothing sent, and a production build.**
  - Adds `photoUrlHolders(page, urls)` and `recordUploads(page)` to `e2e/helpers/photo.ts`.
  - Adds `e2e/photo-nowhere-else.spec.ts` and `e2e/prod/photo-trace.spec.ts`.

## The WINGS close-up's two distances

Measured as the plan decides. `closeUpFrame`'s `toY(hi)` is the top edge of the ink line's own `getBBox()`. From there, `toY(0)` is that edge plus `hi` inches, and `toY(length)` is that edge less `length − hi` inches, using the svg's `data-window-hi-in` and `data-units-per-inch`, on the stringer at `[data-wing-stringer]`'s `x1`.

All points are carried to the screen through the ink line's own matrix, and the picks through the picture's own matrix. The length is the stock board's, `mmToInches(DEFAULT_BOARD_SPEC.outline.length)`.

Distances are in screen dots, tail end / nose:

| Screen | Close-up | Whole board |
|---|---|---|
| Computer, 1× | 0.00033 / 0.00032 | 0.000054 / 0.000032 |
| Computer, zoomed in twice (2×) | 0.00065 / 0.00063 | — |
| Computer, wing first then a photo turned 20° | 0.00022 / 0.00038 | 0.000016 / 0.000017 |
| iPhone upright | 0.0024 / 0.0031 | 0.0000086 / 0.0000048 |
| iPhone 844 × 390 | 0.00014 / 0.00016 | 0.0000093 / 0.0000052 |
| Pixel 7 upright | 0.0023 / 0.0017 | 0.000022 / 0.0000072 |
| Pixel 7 863 × 360 | 0.000067 / 0.00016 | 0.000019 / 0.0000062 |

## Largest registration distance per state (Task 2)

Distances are in screen dots, the larger of the two tips, after one trace of a made-up board turned 20° in its picture.

**Computer:**

| State | Largest |
|---|---|
| 1× | 0.000017 |
| 1× after dragging the widepoint over the photo | 0.000017 |
| 4×, by the + button | 0.000067 |
| 4×, panned | 0.000067 |
| 3×, by the wheel over the nose | 0.000051 |
| 2×, by the wheel over the widepoint, after a drag | 0.000034 |
| Wide View | 0.000019 |
| Wide View at 4× | 0.000077 |
| Rotate (on its side) | 0.000019 |
| Rotate, after a drag | 0.000019 |
| Rotate at 4× | 0.000077 |
| Rotate with Wide View | 0.000030 |
| Back upright at 1× | 0.000017 |
| Board Length six steps, 6'0" to 6'6" | 0.000017 |

**Phones:**

| State | iPhone | Pixel 7 |
|---|---|---|
| Upright 1× | 0.000014 | 0.000043 |
| Upright, zoomed | 0.000036 | 0.00017 |
| Upright, back at 1× by a double tap | 0.000014 | 0.000043 |
| Sideways 1× (844 × 390 / 863 × 360) | 0.000016 | 0.000037 |
| Sideways, zoomed | 0.000039 | 0.00015 |

How the phones were zoomed: on the Pixel 7 by a real two-finger pinch through CDP. On the iPhone by a trackpad pinch (a ctrl+wheel event sent to the drawing), because WebKit cannot be touched by a test.

On both sideways phones the drawing column had no room to scroll: `scrollTop` stayed 0 when scrolled to its end, because the VIEWER fits the column.

**The three drag states** were 1×, 2× by the wheel, and Rotate. In each, the widepoint's drag point lies over the photo (checked through the picture's own matrix). The topmost element at its centre is never in the photo layer, and a drag changed the sidebar's Offset. The topmost element is not always the grab area: a widepoint leader line is drawn over it, and the drawing's one press handler picks the point anyway.

## Where the WINGS chip sits

Boxes are in page dots, left–right × top–bottom, on the default 6'0" board with one wing.

| Screen | Close-up | Whole board |
|---|---|---|
| Computer 1280 × 800 | bottom-left, 438–586 × 728–762 | bottom-left, 438–586 × 728–762 |
| iPhone upright | bottom-left, 5–151 × 453–481 | bottom-right, 239–385 × 453–481 |
| Pixel 7 upright | bottom-left, 5–151 × 569–597 | bottom-right, 261–407 × 569–597 |
| iPhone 844 × 390 | bottom-left, 357–525 × 351–385 | bottom-left, 357–525 × 351–385 |
| Pixel 7 863 × 360 | bottom-left, 366–534 × 321–355 | bottom-left, 366–534 × 321–355 |

In every case it reads "Photo 35%". It is measured clear of the board (no point of its box, grown by 3 dots on a 2-dot grid, inside the fill or on the ink line), of every card on the drawing (the wing card, TAIL @ 12", LENGTH, WIDEPOINT, WP OFFSET, TAIL BLOCK), of the tail block's words, and of the Undo and Redo buttons.

## Faults found in earlier plans' files, and the fixes

**1. [Rule 1 - Bug] The Undo and Redo pair covered the chip's eye and × (23-04's `photo-chip.tsx`).**
- **Found by:** `e2e/photo-wings.spec.ts`. A click on the VIEWER chip's eye after adding a wing landed on the Undo button.
- **Issue:** At the desktop-shell width (a computer, or a phone held sideways) the Undo and Redo pair floats 16 dots from the window's bottom-right corner as soon as the board has any edit. It sat over the chip's eye and ×:
  - on a computer, at 1176–1264 × 744–784 against the chip's 1053–1242 × 728–762;
  - on a phone held sideways, over the chip and the WING 1 card together (seen in a screenshot).
- **Fix:** At and above the 820 line the chip now takes the panel's bottom-left corner. This is the width rule alone. Below 820 the pair sits at the window's foot under the controls, so the upright phone keeps 23-04's bottom-right.
- **Commit:** ebb6332d.

**2. [Rule 1 - Bug] On a phone held sideways, the full chip crossed the VIEWER's WP OFFSET card at the bottom-left.**
- **Issue:** At 863 × 360 the chip was 366–575 wide and the card 562–666.
- **Fix:** On a short screen (the height rule) the chip's words are trimmed as on an upright phone, "Photo 35%", which follows the house rule that phone chrome is tightened under both switches. Its 34-dot height and its touch boxes (growing 12 dots up only) are unchanged, as the orchestrator ruled.
- **Test change:** `e2e/photo-menu.spec.ts`'s sideways line, which expected "Photo · 35%", now expects "Photo 35%", with a comment saying why. This changes an expectation to new behaviour; nothing was loosened. All of `photo-menu.spec.ts` passes on the three projects.
- **Commit:** ebb6332d.

**3. [Design] The WINGS chip in the tail close-up.**
- In the panel's bottom-right corner it lay on the default board's tail on an iPhone (135 sample points on the board).
- On WINGS the chip therefore takes the bottom-left corner of the close-up at every width, under the wing cards' gutter.
- It is drawn in its trimmed form everywhere on WINGS: `PhotoChip` gained an optional `compact` prop and a `className`.

`photo-chip.tsx` and `e2e/photo-menu.spec.ts` are outside this plan's `files_modified`. Both are changed for the faults above.

## Deviations from Plan

1. **Files outside `files_modified`:** `components/outline/photo-chip.tsx` and `e2e/photo-menu.spec.ts`, for the faults above.
2. **The stock board's length is read from `lib/geometry/board.ts` (`DEFAULT_BOARD_SPEC`), not `lib/geometry/presets.ts`.** The plan named `presets.ts` as "the lib module the app itself takes that board from". The design store in fact starts a fresh `/design/outline` from `DEFAULT_BOARD_SPEC`, so this follows the plan's intent: it is read from lib code, never typed.
3. **`photoUrlHolders(page, urls)` takes the addresses to look for.** Over a session the photo has more than one address: the first trace, a pending Replace, and the trace after Remove and Upload. The helper scans every attribute of every element, not only `href` and `src`.
4. **The empty ADD WINGS tab draws the photo too.** The plan's edge case says "a board with no wings has no WINGS drawing". In fact ADD WINGS draws the bare tail (quick 261015-hz7), and the photo shows there like on any WINGS drawing. Adding the first wing with a photo already in shows it at once, as tested.
5. **Task 2's topmost-element check** proves the photo is never the topmost element at the drag point. It does not prove that the drag point's own circle is, because a leader line is drawn over it (see above).
6. **No `outline-ghost` run** was part of this plan.

## Commands run and results

All Playwright runs used `PW_PORT=3125 IS_WEBPACK_TEST=1` from the worktree.

**Before any edit**
- `npx tsc --noEmit -p tsconfig.json`: exit 0.
- `npm run lint`: 0 errors, 3 older warnings.

**Task 1**
- `npx vitest run lib/photo-isolation.test.ts components/outline components/viewer`: 17 files, 379 passed. The isolation walk is unedited.
- `npx playwright test e2e/photo-wings.spec.ts e2e/photo-menu.spec.ts`: 23 passed, 0 failed, exit 0.
- `npx playwright test e2e/wings.spec.ts e2e/template-toolbar.spec.ts e2e/photo-menu.spec.ts`: 78 passed, 5 failed, 130 skipped (15.8 min).
  - Two of the five failures were photo-menu's sideways words, before that expectation was updated.
  - Three were waits for a page address on screens this plan does not change: wings :1348 (android), wings :329 (desktop) and template-toolbar :113 (desktop). The load average had peaked above 200.
  - Rerun alone at load 23, all five passed (8 passed).
- `npx playwright test e2e/viewer-zoom.spec.ts -g "WINGS zoom"`: 9 passed, exit 0, unedited.

**Task 2**
- `npx playwright test e2e/photo-trace.spec.ts`: every case passed except "phones: the Camera is drawn…" on the iPhone. That case stopped waiting for the Camera at its first page load, with the load average at 134.
- Rerun alone, it passed. The new cases passed on all three projects.

**Task 3**
- `e2e/photo-nowhere-else.spec.ts`: passed on desktop.
  - On the iPhone the first run stopped at its first page load, which showed the app's "Something went wrong" screen. This matches the dev server's hydration mismatch on the iPhone that 23-03 noted (`SiteNav` in the root layout).
  - Rerun at load 31, it passed. The same first-load iPhone stall also hit `photo-wings` twice, and each case passed alone.
- `npx tsc --noEmit -p tsconfig.json`: exit 0.
- `npm run lint`: exit 0 (0 errors, 3 older warnings).
- `npx vitest run`: 16,825 passed, 3 failed, 2 skipped.
  - The three failures were "Test timed out in 5000ms" in `lib/export/brd.test.ts` and `lib/geometry/rack-art.test.ts`, which this plan does not touch.
  - Rerun alone, both passed 594 of 594.
- `npx playwright test e2e/photo-` (photo-trace, photo-lifetime, photo-pick, photo-menu, photo-wings and photo-nowhere-else on all three projects): **63 passed, 0 failed, 0 flaky, 81 skipped, exit 0** (8.3 min).
- `npx playwright test e2e/desktop-baseline.spec.ts e2e/viewer-toolbar.spec.ts`: 18 passed and 1 failed (ROCKER's corner icon on android, "missing a bounding box", a screen this plan does not reach). Rerun alone, it passed. No picture was re-recorded and no png changed.

**The production run**
- No file named `.env.production*` is in the worktree root (count 0, checked before the build).
- `npm run test:e2e:prod` gave **PROD_EXIT=1** at the build step.
  - Turbopack compiled and type-checked the app in the worktree.
  - Collecting page data for `/api/webhooks/clerk` then failed with "No database connection string was provided to `neon()`", because this worktree carries no local database setting. None was created or named.
  - **The production spec has not run on a production build.** The orchestrator will run `npm run test:e2e:prod` in the main checkout.
- `npx playwright test -c playwright.prod.config.ts --list` lists `photo-trace.spec.ts` (63 tests in 10 files).
- A throwaway copy of the spec, with its import paths adjusted, passed once against the dev server on desktop: registration 0.000017 dots before and after the ROCKER hop, and the old address refused after Remove. The copy was deleted before the commit.

**What the walk recorded (D-15, D-18)**
- At every stop only TEMPLATE's own drawing held the photo's address: VIEWER, the WINGS close-up and the WINGS whole board.
- The Pick the Tips view also held it while open (Replace and Pick the Tips Again).
- Nothing held it in the GUIDE, in the Print Template window (all three pages on A4 and Letter), on ROCKER, BOTTOM, RAILS, VOLUME, FINS, SUMMARY, 3D or Home, with Show Photo off, or after Remove.
- Requests: 69 on desktop and 68 on the iPhone, none with a body and none naming any of the photo's addresses. The pictures were 29,308 bytes on desktop and 47,663 on the iPhone.

## For the founder's look at 23-06

- `<human-check>` With a picture of a winged board of his own: does the picture sit right under the tail close-up, and can he trace a wing off it? On WINGS the chip's words do not open the menu, since the Camera lives on VIEWER. Is that enough, or does he want the Camera on WINGS as well?
- `<human-check>` The chip's corner changed:
  - bottom-left on a computer and on a phone held sideways (the Undo and Redo pair owns the bottom-right there);
  - bottom-left in the WINGS tail close-up on every screen;
  - bottom-right only on an upright phone's VIEWER and WINGS whole board.

  Is that where he wants it?
- `<human-check>` On a phone held sideways, and everywhere on WINGS, the chip reads "Photo 35%" without the camera glyph and the dots. Is the trimmed form right there?
- **Flagged (ruling 4):** on WINGS the chip's words are a plain label, not a button.

## Known Stubs

None.

## Threat Flags

None. No new network, auth, file or schema surface. T-23-03 is covered by the walk and the request record, T-23-12 by the unedited isolation walk (only `outline-editor.tsx` and `wings-panel.tsx` hand a drawing a `photo`), and T-23-13 by the production spec, still to be run on a production build.

## Self-Check: PASSED

- Files exist: `e2e/photo-wings.spec.ts`, `e2e/photo-nowhere-else.spec.ts`, `e2e/prod/photo-trace.spec.ts`; the modified components and helpers carry the changes.
- Commits ebb6332d, 9fbf266b and f687665f are on branch `photo-trace`.
- STATE.md, ROADMAP.md and REQUIREMENTS.md are untouched.

---
phase: 23-trace-a-template-from-a-board-photo
plan: 04
subsystem: template-photo-guide
status: complete
tags: [template, photo, menu, chip, crop, slate, playwright]
requires:
  - 23-01 (the Camera, the photo store, the fit maths, the crop band, the e2e photo helpers)
provides:
  - the whole Photo Guide menu in D-02's order, with Show Photo, Crop to This Board, See-through and Remove Photo
  - the shooting line under Upload Photo… before a picture is in (D-17)
  - the dot on the Camera while a picture is in (D-01)
  - the chip on the drawing, Photo · 35% with an eye and a × (D-03), and its WINGS form (a plain label without onOpenMenu)
  - Crop to This Board as a soft mask on the picture (D-12)
  - the picture drawn exactly as it is in every theme (D-13)
  - a house Switch over Base UI's Switch
affects: [23-05, 23-06]
tech-stack:
  added: []
  patterns:
    - a menu row that IS a switch (the Switch's children are the row's icon and words)
    - a local no-op EditHoldContext so a slider that is not part of the board never reaches Undo or the ghost
    - an SVG mask in the drawing's own units, its gradient across the band's own box (objectBoundingBox), ids from useId()
key-files:
  created:
    - components/ui/switch.tsx
    - components/outline/photo-chip.tsx
    - e2e/photo-menu.spec.ts
  modified:
    - components/outline/photo-guide-button.tsx
    - components/outline/photo-layer.tsx
    - components/outline/outline-editor.tsx
    - components/design/board-lock-scope.test.ts
    - lib/geometry/photo-guide-text.ts
    - lib/geometry/photo-guide-text.test.ts
decisions:
  - "On an upright phone the chip is 28 dots tall and about 145 wide (Photo 35%, eye, ×), so it sits in the empty corner beside the tail; a 36-dot, 171-wide one ran over the tail of the 6'0\" default board on both phones"
  - "The chip's touch areas: on an upright phone the eye's reaches 10 dots back over the end of the words and the ×'s 5 dots each side, 5 dots apart, so they meet and never overlap; at a computer's width on a touch screen they grow 12 dots up only, because the drawing column on a short screen clips anything below the panel"
  - "The crop fade's gradient runs across the band's own rectangle (objectBoundingBox) rather than in user space, so the component works out no number: the box is cropBand's and the stops CROP_FADE_STOPS"
  - "Switch joined the board-lock inventory's list of controls, so a switch added to a lockable file without data-lock-exempt fails the test"
metrics:
  started: 2026-12-19T03:18:00Z
  completed: 2026-12-19T04:15:00Z
  duration: 57 min
  tasks: 3
  files: 10
actuals:
  tokens: 30000
  tasks: 3
  commits: 5
---

# Phase 23 Plan 04: The Photo Guide Menu, the Chip, the Crop and Slate Summary

With a photo traced under TEMPLATE's outline, the Camera's menu now holds every row in the founder's order and words. The shaper can hide the photo, fade it, crop away the other views in a maker's shot, pick the tips again, replace it or remove it. A dot on the Camera and a small chip on the drawing say a photo is in. In Slate the photo is drawn exactly as it is.

## What was built

- **Task 1: the whole menu and the dot (commits 10eb0d89, failing tests first, then 251ba620).**
  - With a photo in, the menu reads in D-02's order:
    1. Replace Photo…
    2. Pick the Tips Again
    3. Show Photo (a switch)
    4. Crop to This Board (a switch, on to begin with)
    5. See-through, a slider from 10% to 90% that starts at 35%, labelled Faint and Solid
    6. Remove Photo
    7. the length note
    8. the privacy line
  - With no photo, it reads Upload Photo…, then the line "Best from straight above and well back — a close or angled shot bends the outline.", then the two notes. That line is gone once a photo is in, and it is never in the pick view.
  - A small dot shows on the Camera whenever a photo is in, shown or hidden. The button's name stays "Photo Guide".
  - Moving See-through changes the photo only. It makes no Undo step and never pins the ghost, because the slider reports its press into a hold of its own that does nothing.
  - On a phone every row is at least 44 dots tall. The menu stays inside the window upright and sideways, and scrolls inside itself on a short screen.
- **Task 2: the chip (commit 331b5a62).**
  - While a photo is in, a pill in the drawing's bottom-right corner reads `Photo · 35%` with the live percent, an eye and a ×.
  - The eye hides or shows the photo, and its name flips between "Hide the photo" and "Show the photo". The × removes the photo. Pressing the words opens the Camera's menu.
  - Hiding the photo keeps both the chip and the dot.
- **Task 3: the crop and Slate (commit 3857a567).**
  - Crop to This Board is a soft mask on the photo's outer group, in the drawing's own units. It turns and zooms with the board.
  - The photo itself carries no filter, blend or theme treatment. A comment names D-13 and the founder's date.

## Where the chip ended up, and why

The chip is in the panel's bottom-right corner on every screen, in the sketch's place. It floats over the drawing; the toolbar, the zoom row and the board do not move. Boxes are in page dots, left–right × top–bottom, on the 6'0" default board.

| Screen | Chip | Board's box | On the board? |
|---|---|---|---|
| Computer, upright | 1053–1242 × 728–762 | 784–929 × 186–737 | no, clear of its whole box |
| Computer, after Rotate | 1053–1242 × 728–762 | 525–1155 × 337–504 | no, clear of its whole box |
| iPhone upright (390 wide) | 239–385 × 453–481 | 159–251 × 116–465 | no |
| Pixel 7 upright (412 wide) | 261–407 × 569–597 | 160–278 × 126–574 | no |
| iPhone sideways 844 × 390 | 630–839 × 351–385 | 409–787 × 168–268 | no, clear of its whole box |
| Pixel 7 sideways 863 × 360 | 649–858 × 321–355 | 420–805 × 152–253 | no, clear of its whole box |

On an upright phone the chip sits inside the board's bounding box, in the empty corner beside the narrow tail. The sketch's phone picture puts it in the same corner. No corner of the bottom edge can clear the whole box on a 390-dot phone, because the TAIL BLOCK read-out holds the left side. So the test asks the board's own outline instead: no point of the chip, grown by 3 dots on a 2-dot grid, lies inside the outline or on its line.

To get there the phone form had to shrink (see Deviations). It is `Photo 35%`, 28 dots tall and about 146 wide.

## What WebKit did with the mask

Nothing wrong; no fix was needed. On the iPhone project (WebKit) the decoy board's pixel read the ground with the crop on, at 1× and at 4×. Screen colours, RGB:

| | Picked board | Decoy board |
|---|---|---|
| Crop on (1×, 4× and on again) | 154,191,216 | 255,255,255 (the ground) |
| Crop off | 154,191,216 | 207,219,211 |

The computer read the same, and also after Rotate.

## The picture as it is (D-13)

On a computer and on an iPhone, the image and every group above it read `filter: none` and `mix-blend-mode: normal`, in Slate and in Daylight. The red block at Solid read:

| Theme | Computer | iPhone |
|---|---|---|
| Slate | 159,8,10 | 159,8,11 |
| Daylight | 254,102,102 | 254,103,103 |

Both are red, partly faded by the crop's edge, which is where the block sits.

## The menu's measured height on a sideways phone

- iPhone 844 × 390: 374 dots, scrolling inside itself.
- Pixel 7 863 × 360: 344 dots, scrolling inside itself.

In both, the popup lies inside the window and its last line can be scrolled into view.

## For the founder's look at 23-06

- **The See-through range.** It runs 10% to 90% in steps of 5, the sketch's range. A photo never goes fully clear or fully solid.
- **The dot.** It shows while the photo is hidden too, so a hidden photo is never forgotten. The plan's rule; the sketch hid it then.
- **The chip's words.** Pressing `Photo · 35%` opens the Camera's menu.
- **The phone chip** is smaller than the sketch's, 28 dots tall rather than 36, so it clears the tail of the default board.
- `<human-check>` On his phone and his computer, with a picture in: is the chip where he wants it, does it clear the tail on every board he tries (a long board, a swallow, a board turned on its side), and is the trimmed phone form right? A wider tail block than the default 4" will reach further right, and could reach the chip on an upright phone.
- `<human-check>` With one of his own maker's shots that has two or three views side by side: does Crop to This Board leave only the picked board, is the fade at the band's edges soft enough, and is 0.4 of the length the right width? In Slate, does the picture read well shown as it is?

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The chip ran over the default board's tail on an upright phone**
- **Found during:** Task 2, the phone chip test.
- **Issue:** The chip was first drawn at the sketch's sizes plus 44-dot buttons, 36 dots tall and 171 wide. It covered the tail's right corner of the 6'0" board on both phones: 94 sample points on the board on an iPhone, 40 on a Pixel 7. A 32-dot, 163-wide version still covered 33 on the iPhone.
- **Fix:** Below the 820 line the chip is now 28 dots tall, in 12-dot words, with 34-dot eye and × buttons and a 5-dot gap.
  - Their 44-dot touch areas reach above and below the pill. The eye's also reaches 10 dots back over the end of the words, and the ×'s 5 dots to each side, so the two meet and never overlap.
  - At a computer's width on a touch screen (a phone held sideways), the touch areas grow 12 dots up only. The test found the drawing column, which scrolls on a short screen, clipping their lower part.
  - The test presses each area's four edges to prove nothing clips them.
- **Files modified:** components/outline/photo-chip.tsx
- **Commit:** 331b5a62

**2. [Test] The board test uses the outline's own shape on a phone**
- The plan asked that the chip's box not cross the silhouette's box. On a computer and on a sideways phone it does not, and the test checks exactly that.
- On an upright phone no place on the bottom edge can clear the box (see "Where the chip ended up"). There the test checks the board's real shape, through the outline path's own `isPointInFill` and `isPointInStroke`.

**3. [Test] The slider is set by keys after focusing it, not after clicking its dot**
- A click on the dot itself moved the value one step (35% to 30%).
- So the keys are pressed after focusing the slider. A separate real press-and-drag of the dot proves the press path, the one that reports a hold, still makes no Undo step and no ghost.
- **Limit:** with no edit made, the page draws neither Undo nor a ghost button whether or not a hold is reported. This test therefore cannot tell the no-op hold from the design store's own. The no-op hold is in the code and named in its comment.

**4. [Scope] Five commits rather than three**
- Task 1 has a failing-test commit (10eb0d89) before its code (251ba620), following the TDD flow.
- The fifth commit is this record.

**5. [Files] Listed files left alone**
- `components/outline/photo-guide-host.tsx` is listed in the plan but was not changed. Its `removePhoto` already shuts the menu, and the chip's × calls `dropTemplatePhoto` directly.
- `components/ui/switch.tsx` is new, as planned. No file outside `files_modified` was changed.

### Seen and not fixed (out of scope)

**`e2e/outline-ghost.spec.ts` "(e) SUMMARY, the home screen's cards and ROCKER…" fails on the iPhone in this worktree.**
- The last step dispatches a click on the home link from ROCKER, and the page stays on ROCKER.
- It failed alone three times, once with a 120 s budget and once after warming the home page. The load average was 40 to 56.
- **It fails the same way with this plan's three TEMPLATE files put back to 23-01's versions** (ff8e1990), so it is not this plan's change. The files were restored afterwards; `git status` was clean.
- It passes on the computer and on the Pixel 7. 23-01's run in the main checkout passed it, so this is the worktree's dev server under load, or something outside TEMPLATE. Left for the orchestrator's merged gate.

## Commands run and results

**Unit tests**
- `npx vitest run lib/geometry/photo-guide.test.ts lib/geometry/photo-guide-text.test.ts components/design/board-lock-scope.test.ts components/viewer/toolbar-button.test.ts lib/units-isolation.test.ts`: 5 files, 126 passed.
- toolbar-button.test.ts is unedited: no button was added to the toolbar.

**Types and lint**
- `npx tsc --noEmit -p tsconfig.json`: exit 0 after each task.
- `npx eslint` on every file the plan lists: exit 0.

**Browser tests (all with `PW_PORT=3124 IS_WEBPACK_TEST=1`)**
- **Final gate:** `npx playwright test e2e/photo-menu.spec.ts e2e/photo-trace.spec.ts e2e/viewer-toolbar.spec.ts e2e/phone-chrome.spec.ts --project=desktop --project=iphone`: 75 passed, 0 failed, 0 flaky, 93 skipped (6.7 min).
- `npx playwright test e2e/photo-menu.spec.ts --project=android`: 2 passed, 11 skipped. The crop and theme tests are proved on the computer and the iPhone.
- **Task 2:** `npx playwright test e2e/photo-menu.spec.ts e2e/template-sideways-readings.spec.ts e2e/outline-ghost.spec.ts` on all three projects: 39 passed, 1 failed, 44 skipped. The one failure is the outline-ghost (e) iPhone case above.
- **Task 3:** `npx playwright test e2e/photo-trace.spec.ts --project=desktop --project=iphone`: 11 passed. The mask moved no tip.
- `npx playwright test e2e/touch-sizing.spec.ts e2e/desktop-baseline.spec.ts`: 44 passed, 1 failed, 36 skipped. The failure was the 3D screen's baseline, whose board stayed "loading" past 30 s. That screen is one this plan cannot reach, so it is load.
- `e2e/desktop-baseline.spec.ts --project=desktop` alone: 6 of 6 passed. No picture was re-recorded, and `git status` named no png.

## Known Stubs

None.

## Threat Flags

None.
- Every new control calls a photo-store setter and nothing else (T-23-03).
- Remove Photo and the chip's × both revoke the picture's address, and the test sees fetching it fail (T-23-05).
- No row or chip button carries a lock, a Pro mark or a sign-in prompt, and every test runs signed out (T-23-11).
- The slider's no-op hold covers T-23-10.

## Self-Check: PASSED

- Every file in key-files exists.
- Commits 10eb0d89, 251ba620, 331b5a62 and 3857a567 are on branch worktree-agent-aa365dd3fde54481a.

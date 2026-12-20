---
phase: quick-261220-k0m
plan: 01
subsystem: photo tracing — Photo Guide menu, Crop to This Board, Pick the Tips view
tags: [photo-trace, crop, loupe, pick-tips, quick]
status: complete
requires: [Phase 23 photo tracing, quick 261220-j91 (arrow keys nudge the last-touched tip)]
provides: [Crop Width slider, 25% bigger loupe, arrow-keys ring on a computer, mouse hint naming the arrows]
affects:
  - lib/geometry/photo-guide.ts
  - lib/geometry/photo-guide-text.ts
  - components/outline/photo-guide-store.ts
  - components/outline/photo-layer.tsx
  - components/outline/photo-guide-host.tsx
  - components/outline/photo-guide-button.tsx
  - components/outline/photo-guide-copy.ts
  - components/outline/pick-tips-layout.ts
  - components/outline/pick-tips-dialog.tsx
tech-stack:
  added: []
  patterns: [view-only slider under the NO_EDIT_HOLD hold (See-through's pattern), a setting kept as a share of the picked length so it holds still on the picture]
key-files:
  created:
    - .planning/quick/261220-k0m-crop-width-slider-and-a-25-bigger-loupe/pictures/ (9 PNGs)
  modified:
    - lib/geometry/photo-guide.ts
    - lib/geometry/photo-guide.test.ts
    - lib/geometry/photo-guide-text.ts
    - lib/geometry/photo-guide-text.test.ts
    - components/outline/photo-guide-store.ts
    - components/outline/photo-guide-store.test.ts
    - components/outline/photo-layer.tsx
    - components/outline/photo-guide-host.tsx
    - components/outline/photo-guide-button.tsx
    - components/outline/photo-guide-copy.ts
    - components/outline/pick-tips-layout.ts
    - components/outline/pick-tips-layout.test.ts
    - components/outline/pick-tips-dialog.tsx
    - e2e/photo-menu.spec.ts
    - e2e/photo-pick.spec.ts
    - e2e/photo-wings.spec.ts
    - e2e/photo-nowhere-else.spec.ts
decisions:
  - "Crop Width is kept as a share of the picked tip-to-tip length (null = automatic), not as a width in mm, so it holds still on the photo when the template's length or width changes"
  - "The label always reads the width drawn now; past either end of the track the dot rests at the end and the drawing is never clamped"
  - "Range 4\" to 60\" in 1/4\" steps; Metric 10.5 to 152.0 cm in 0.5 cm steps; read as a dim through formatDim"
  - "A new picture starts it at automatic; Pick the Tips Again, a cancelled Replace and Crop off/on keep it; Remove Photo, a reload or another board take it away"
  - "Loupe radius 68 -> 85 (mouse) and 58 -> 72.5 (finger), x6 unchanged"
  - "On a fine pointer the arrow-keys chip wears the next chip's pill classes (one class list, so one ring); its number disc is unchanged"
metrics:
  duration: 95min
  completed: 2026-12-20
actuals:
  tokens: 17600
  tasks: 3
  commits: 5
---

# Quick 261220-k0m: Crop Width, a bigger magnifier, and the arrow-keys ring — Summary

A Crop Width slider in the Photo Guide menu now lets a shaper narrow the cut around the board he picked until the next view in a busy product shot is gone, without the cut ever softening that board's own edge. In Pick the Tips the magnifier is a quarter bigger at the same ×6. On a computer, the tip the arrow keys will move is ringed, and the hint says so.

## For the founder — what changes on screen

**Crop Width (Photo Guide menu, TEMPLATE).**
- A new row, **Crop Width — 28 13/16"**, sits straight under See-through. It only shows while Crop to This Board is on. `Narrow` is under the left end of the track and `Wide` under the right.
- Until you touch it, it reads the width the cut already uses, so nothing on screen moves. That is 0.4 of the board's length or 1.25 × its width, whichever is more: 44 13/16" on a 9'4" × 22 1/2", or 113.8 cm in Metric.
- Slide it towards Narrow and the cut closes in equally on both sides of the stringer you picked. Inside the cut the photo is exactly as See-through sets it. The small soft fade lies wholly outside the cut, so it never softens the board you are tracing (your rule of 2026-12-19).
- It reads like any board width: inches to the 1/16" in Imperial, moving in 1/4" steps from 4" to 60". In Metric it reads centimetres to one decimal, moving in 0.5 cm steps from 10.5 cm to 152.0 cm.
- It follows the photo, not the template. Change the template's length and the photo is drawn bigger or smaller, and the cut grows or shrinks with it. So it never slices into the photo's board or uncovers the next view.
- The TEMPLATE viewer and both WINGS drawings (the tail close-up and the whole board) cut the photo in the same place.
- Like the rest of the photo, it is never saved, put in a board file or the Shop, printed, exported or sent anywhere. Moving it makes no Undo step and no ghost.

**Pick the Tips.**
- **Bigger magnifier.** The round window that shows while you place or drag a tip is 25% bigger: 85 dots across its radius with a mouse, 72.5 with a finger. It still magnifies ×6 and still sits straight above the cursor. On a phone held sideways it still fits whole, though it now sits beside your finger at almost every height.
- **The ring on a computer.** Once you click a tip onto the photo, drag one, or press its chip, that tip's `1 NOSE` or `2 TAIL` chip wears the same accent ring as the "next" chip. The ring moves as soon as you touch the other tip. Before you touch any tip, nothing is ringed. Phones draw no ring, because they have no arrow keys.
- **The hint.** The mouse hint now reads exactly as you approved it: *"Scroll or use + to zoom in on a tip; drag the photo to move it. The arrow keys nudge the last tip you touched — hold Shift for bigger steps."* It fits on one line in a wide window and wraps cleanly in a narrow one. The phone's hint is unchanged.

## Decisions for your look (yes or no)

1. **Crop Width follows the photo, not the template.** It is kept as a share of the photo board's tip-to-tip length. After a change of length, the number on the label changes too (for example 26" becomes 26 1/2") because the photo is now drawn bigger. Keep?
2. **The label always tells the truth.** If a length change takes the width past 4" or 60", the label still shows the real width and the slider's dot rests at the end of the track. Keep?
3. **Range 4" to 60", steps of 1/4".** In Metric that is 10.5 to 152.0 cm in 0.5 cm steps. The metric ends are rounded inward so Metric never reaches a width Imperial can't. Keep?
4. **When it resets.** A new picture starts it again at automatic. Pick the Tips Again keeps it, a cancelled Replace keeps it, and turning Crop off and on keeps it. Remove Photo, a reload, or opening another board takes it away with the photo. Keep?
5. **Words.** `Crop Width — {width}`, with `Narrow` and `Wide` under the track, placed straight under See-through. Keep?
6. **No "Automatic" button.** The only way back to automatic is a new picture. If you want a button for it, it would work like the Thinning Starts reset. Keep without?
7. **Magnifier sizes 85 and 72.5 dots.** Exactly 25% bigger, still ×6. Keep?
8. **The ring.** The arrow-keys chip borrows the "next" chip's outline and ink, and its number keeps its own look. In `arrow-ring-and-hint-1600.png`, the nose, just placed, is ringed for the arrows and the tail is ringed as "next". Keep?

## Review pictures

All are in `.planning/quick/261220-k0m-crop-width-slider-and-a-25-bigger-loupe/pictures/`, and every one is a made-up board drawn at test time.

| Picture | What it shows |
|---|---|
| `menu-crop-width-1600-daylight.png` | The Photo Guide menu at 1600 wide, Daylight, with Crop Width under See-through (reads 28 13/16" on the stock 6'0" × 19") |
| `menu-crop-width-1600-slate.png` | The same in Slate |
| `menu-crop-width-iphone.png` | The menu on an upright iPhone. Every row is a finger's height, and the menu scrolls inside itself to reach the notes |
| `crop-narrowed-before.png` | A made-up product shot with a neighbouring view close on each side, at Solid. The automatic cut lets both neighbours' rails show beside the board |
| `crop-narrowed-after.png` | The same with Crop Width at 17": only the picked board shows |
| `loupe-bigger-desktop.png` | The 85-dot magnifier held over the tail with a mouse, ×6 |
| `loupe-bigger-iphone.png` | The 72.5-dot magnifier on an iPhone. No arrow ring on a phone |
| `arrow-ring-and-hint-1600.png` | Pick the Tips on a computer after the nose is placed: the nose is ringed for the arrows, the tail is ringed as next, and the new hint is on one line |
| `hint-narrow-window.png` | The same at 700 × 800: the hint wraps onto two lines with nothing pushed sideways |

## What was built

| Task | Commits | What it does |
|------|---------|--------------|
| 1 (tracer) | `e05f5199` test, `36a8a9cd` feat | **Maths** (`lib/geometry/photo-guide.ts`): `CROP_WIDTH_RANGE_IN`, `CROP_WIDTH_STEP_IN/MM`, `autoCropWidth`, `cropShareOf`, `cropWidthOf`. `cropBand` takes an optional fourth argument, the width share, and reports the `share` it drew. With no share it is byte-for-byte today's band. **Display**: `photoCropWidthSlider` in `photo-guide-text.ts` goes through `measureSlider` and `formatDim`. **Store**: `cropWidthShare` (null = automatic) and `setPhotoCropWidthShare`, which ignores a share that is not a real positive number. **Drawing**: `PhotoLayer` passes the share to `cropBand` and carries `data-photo-crop-share`. **Menu**: `CropWidthRow`, a copy of See-through's build under `NO_EDIT_HOLD`. **Browser tests**: the menu's row order on desktop and phones, the row hidden while Crop is off, Home narrowing the cut about the same centre with no Undo step or ghost, Metric in cm, and the reset rules. |
| 2 | `98005ba8` test, `92134b4a` feat | `loupeRadiusDots` returns 72.5 / 85. Every `loupePlace` test is rewritten from the radius itself, including the sideways 197-dot stage, where the loupe sits beside the finger at heights 3 to 194. `lastTouched` is now state, and the arrow-keys chip gets `data-arrow-keys` and the next chip's ring on a fine pointer. The new `hintFine` text. Browser tests: radius 85 on desktop and 72.5 on Android; the ring before any touch (none), after the nose, after the tail and after a drag of the nose, with the same computed border colour as the next chip; the approved sentence pinned word for word; one line at 1600 and a clean wrap at 700; no ring on a phone. |
| 3 | `e9071822` test + pictures | Pixels: Crop Width at 4" cuts the photo's rail away (it reads the white ground) and keeps the board beside its stringer at full strength. WINGS: after Home and after a step back up on the viewer, the close-up and the whole board carry the viewer's share to 1e-9. Privacy walk: Crop Width moved a step each way, and the photo is still nowhere else. The nine review pictures. |

`lib/photo-isolation.test.ts` needed no edit. Its rules limit which files may import the photo store, so the new field is covered by construction, and the test stays green.

## Gate results

| Gate | Result |
|------|--------|
| `npm run lint` | exit 0: 0 errors, 3 warnings, all in untouched `lib/shop/*.test.ts` files |
| `npx tsc --noEmit` | exit 0 |
| `npm test` | exit 0: 344 files, 16,915 passed, 2 skipped (16,917) |
| `e2e/photo-*.spec.ts` + `outline-ghost` + `template-toolbar`, desktop + iPhone + Android (PW_PORT=3130, webpack) | 119 passed, 150 skipped, 1 failed: `[iphone] outline-ghost.spec.ts:467` ("(e) SUMMARY, the home screen's cards and ROCKER never show a ghost"). That spec and the screens it walks are untouched. See the note below. |
| `outline-ghost.spec.ts:467` on iPhone, alone | Failed on 3 separate solo reruns. Then, run three times in a row on the pre-change app files: 3 passed. Run three times in a row on this change's files straight after: 3 passed. |
| `npm run test:e2e:prod` | exit 0: 58 passed, 5 skipped |

**The one red line.** The test presses the logo on ROCKER and gives the home page 5 seconds to draw a board. A trace showed the press does go home. The dev server compiles the home page on demand, and on a cold start that takes about 5.5 s, both before and after this change. A throwaway timing spec measured 5.4 to 6.0 s on the new files and 5.5 s on the old, and about 2.5 s once warm. So the test sits right on its own time limit when the home page is cold, as it is just after a file change or after a long run. On a warm server it passes with this change (3 of 3). It is a load or timing failure, not a change in behaviour. Nothing about the home page, the logo or ROCKER was touched.

## Deviations from Plan

1. **[Rule 1 — test point] The pixel test's "stringer" point moved just off the stringer.** The plan placed it at `boardFramePoint(photo, 0, 0.3)`. That point lies on TEMPLATE's own drawn centre line, so it read the line's ink, not the photo. The test reads at 0.015 of the length across instead, which is still well inside even a 4" cut.
2. **Review pictures hide the Next.js dev-tools badge.** On the iPhone, the dev server's error badge ("3 Issues": the suite's stand-in Clerk key and a first-load chunk error) covered part of the menu. The throwaway spec hides that badge in the screenshot only. Nothing in the app changed.
3. **`crop-narrowed-before/after.png` use their own made-up product shot**, with a neighbour close on each side (drawn in the throwaway spec). The shared test picture's single neighbour sits just outside the automatic cut, so it would not show the problem. The browser tests themselves use the shared picture.
4. **The Task 2 implementation was written before its test commit.** The failing unit tests were run red first, as planned. The browser test edits were written with the implementation, then committed as `test` ahead of the `feat` commit, so the commit order still reads test then feat.

The throwaway specs (`e2e/k0m-review-pictures.spec.ts`, `e2e/k0m-home-timing.spec.ts`) were deleted and never committed. The pre-change app files were put back in the working tree for the ghost comparison, then restored (`git diff HEAD` is empty).

## Known Stubs

None.

## Threat Flags

None. Crop Width adds no new storage, request or file path. It lives in the photo's module store like See-through, and the privacy walk covers it.

## Self-Check: PASSED

- All nine pictures exist under `pictures/` and are committed in `e9071822`.
- Commits `e05f5199`, `36a8a9cd`, `98005ba8`, `92134b4a` and `e9071822` are on branch `photo-trace`. Nothing was pushed.
- No throwaway spec is left in `e2e/`, and the working tree is clean apart from the orchestrator's PLAN.md and this SUMMARY.

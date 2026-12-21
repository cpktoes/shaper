---
phase: 23-trace-a-template-from-a-board-photo
reviewed: 2026-12-19T06:37:43Z
depth: standard
diff_base: 7c9ecc69
head: 93f3ed41
files_reviewed: 32
files_reviewed_list:
  - components/design/design-store.tsx
  - components/outline/outline-editor.tsx
  - components/outline/outline-viewer.tsx
  - components/outline/photo-chip.tsx
  - components/outline/photo-guide-button.tsx
  - components/outline/photo-guide-host.tsx
  - components/outline/photo-layer.tsx
  - components/outline/pick-tips-dialog.tsx
  - components/outline/pick-tips-loupe.tsx
  - components/outline/pick-tips-stage.tsx
  - components/outline/wing-close-up.tsx
  - components/outline/wings-panel.tsx
  - components/outline/photo-guide-copy.ts
  - components/outline/photo-guide-store.ts
  - components/outline/photo-load.ts
  - components/outline/pick-tips-layout.ts
  - components/ui/popover.tsx
  - components/ui/switch.tsx
  - components/viewer/zoom-viewport.tsx
  - lib/geometry/photo-guide.ts
  - lib/geometry/photo-guide-text.ts
  - lib/photo/photo-size.ts
  - content/legal/privacy.md
  - lib/photo-isolation.test.ts
  - e2e/helpers/photo.ts
  - e2e/photo-lifetime.spec.ts
  - e2e/photo-menu.spec.ts
  - e2e/photo-nowhere-else.spec.ts
  - e2e/photo-pick.spec.ts
  - e2e/photo-trace.spec.ts
  - e2e/photo-wings.spec.ts
  - e2e/prod/photo-trace.spec.ts
findings:
  critical: 1
  warning: 7
  info: 8
  total: 16
status: issues_found
---

# Phase 23: Code Review Report

**Reviewed:** 2026-12-19T06:37:43Z
**Depth:** standard
**Files Reviewed:** 32
**Status:** issues_found

## Summary

Phase 23 lets a shaper put a photo of a real board under TEMPLATE's outline, fitted by two picked tips. I read every
source file in scope in full, and the browser tests for wrong assertions and for any real photo.

What holds up:

- **The fit.** `tipsMatrix` is a true similarity (a turn, one scale, a move). Its determinant is the scale squared, so
  it can never mirror. It is worked out again from the drawing's own tips on every draw, so a length change re-fits it.
  TEMPLATE's drawing and the WINGS close-up both use one scale for length and width, so tips on tips means rails on rails.
- **Where the photo lives.** It is held in a module store outside the design state. Nothing in the saved board, the
  open-board copy (`shaper-open-board`), a board file, the undo history or any export reads it. No code clones or
  serialises the viewer's drawing: the only `toDataURL` is the brand logo's, and the printouts are built from the board's
  numbers.
- **Lifetime.** `applyPreset`, `applyModel` and `applyBoardFile` are the only three actions that open or start a board,
  and each drops the photo. (The one other whole-board replacement is the kept board coming back just after a page
  load, when the photo store is already empty.) Remove, Replace, Cancel on a first pick, a load that finishes after the page has gone, and
  leaving the page mid-pick all revoke the object URL. The decoded bitmap is closed and the canvas emptied after the redraw.
- **Loading.** The EXIF turn is applied on both decode routes. The kept picture is the browser's own JPEG redraw, at most
  3072 pixels on its long edge, so camera details are dropped and an SVG can never reach the page as anything but pixels.
- **No real photo is committed.** The only binary in the diff is the re-recorded desktop baseline of TEMPLATE; every test
  picture is drawn in the page.

What does not hold up: one path puts the photo on paper, the browser tests' "nothing is sent" proof is blind to the most
likely kind of upload, and Crop to This Board fades the very rails a shaper is tracing. Details below.

Two things were measured rather than read:

- A Playwright probe against a local server, for WR-01.
- The app's own `loupePlace` and crop constants, run with `tsx`, for WR-02 and WR-03.

The seven unit files of the phase pass (105 tests). I did not run the browser suite or drive a real phone.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: The photo prints when TEMPLATE is printed straight from the browser

**File:** `components/outline/photo-layer.tsx:64-85`, `app/globals.css:1104-1112`, `content/legal/privacy.md:20`

**Issue:** /privacy now says a traced photo "is never uploaded, saved with a board, exported or printed". The app's own
printouts keep that promise. The browser's own Print does not: Cmd/Ctrl+P on a computer, or Share then Print on a phone,
prints the TEMPLATE screen as drawn, photo included. Save as PDF from that same window writes a file with the photo in it.

The codebase already treats this as a real case. The print block in `app/globals.css` hides the last-edit ghost with
`[data-outline-ghost] { display: none; }`, and its comment names "the belt-and-suspenders case where TEMPLATE itself is
printed straight from the browser (Cmd/Ctrl+P)". The photo's chip is `print:hidden` (`photo-chip.tsx:101`), but the photo
layer has no print rule at all, so the page would print the photo without the chip that says it is there.

Nothing leaves the device unless the shaper prints. But the sentence on the legal page is untrue as shipped, and D-18
says the photo reaches no printout. `e2e/photo-nowhere-else.spec.ts` opens the Print Template window and never checks
the page under print media, so nothing catches it. This is from reading the code; I did not print a page.

**Fix:** One rule beside the ghost's, in the `@media print` block:

```css
  /* The traced photo (Phase 23, D-18) is a screen aid and never reaches paper, even when TEMPLATE is printed straight
     from the browser. */
  [data-photo-layer] {
    display: none;
  }
```

Add a case to `e2e/photo-nowhere-else.spec.ts`: trace a photo, `await page.emulateMedia({ media: "print" })`, and expect
`[data-photo-image]` to be hidden on the VIEWER tab and on WINGS.

## Warnings

### WR-01: The browser tests' "nothing is sent" proof cannot see a photo sent as a file

**File:** `e2e/photo-trace.spec.ts:136-171`, `e2e/photo-nowhere-else.spec.ts:222-238`, `e2e/helpers/photo.ts:350-358`

**Issue:** Both tests add up `request.postDataBuffer()` for every request and require the total to be smaller than the
photo. Playwright does not report a request body that is a file. I measured it with a local server that counted what
actually arrived, sending a 20,000-byte made-up JPEG four ways:

| How it was sent | Server received | Chromium `postDataBuffer()` | WebKit `postDataBuffer()` |
|---|---|---|---|
| `fetch` with the Blob as the body | 20,000 | none | none |
| `fetch` with a form holding the file | 20,180 | none | 180 (the form's wrapper only) |
| `sendBeacon` with the Blob | arrived | none | none |
| `fetch` with raw bytes | 20,000 | 20,000 | 20,000 |

So if a later change uploaded the photo in any of the three usual ways, both tests would still pass and still report
"0 bodies". `request.sizes()` and the `content-length` header read 0 and nothing for the same requests, so they are no
better. The request's method and its `content-type` header were reported correctly every time (`image/jpeg`,
`multipart/form-data`).

The app does not upload the photo today. The gap is in the proof: the unit walk forbids `fetch(` only inside the photo's
own modules, and the browser tests were the backstop for everything else.

**Fix:** In `recordUploads`, keep each request's method and `content-type` as well, and fail on what a file upload looks
like rather than on bytes Playwright cannot see:

```ts
page.context().on("request", (request) => {
  const url = request.url();
  if (!url.startsWith("http")) return;
  requests.push({
    method: request.method(),
    url,
    body: request.postDataBuffer(),
    contentType: (request.headers()["content-type"] ?? "").split(";")[0].trim().toLowerCase(),
  });
});
// in the specs
for (const r of requests) {
  expect(/^(image\/|multipart\/form-data|application\/octet-stream)/.test(r.contentType), `${r.method} ${r.url}`).toBe(false);
}
```

Keep the byte checks for bodies that are visible. If the traced session really sends no write at all (23-01 recorded 0
bodies), the simplest strong rule is that no request other than GET or HEAD goes out between choosing the file and the
end of the test, with any known exception listed by address.

### WR-02: Crop to This Board fades the picked board's own rails

**File:** `lib/geometry/photo-guide.ts:160-178`, `components/outline/photo-layer.tsx:45-61`, `e2e/photo-menu.spec.ts:628-629`

**Issue:** Crop is on by default. The band is 0.4 of the board's length wide, and the photo is whole only across the
middle 40% of that band (`CROP_FADE_STOPS` 0.3 to 0.7). That is 0.08 of the length either side of the stringer. From
there it fades to nothing at 0.2 of the length. A board's rail lies inside that fade, so the outline the shaper is
tracing is the part drawn faintest. The photo's strength at the rail at the wide point, from the app's own constants:

| Board | Strength at the rail |
|---|---|
| Longboard 9'0" × 22 1/2" | 80% |
| Shortboard 6'2" × 18 3/4" | 61% |
| Fish 5'6" × 21" | 34% |
| 5'0" × 22" | 14% |
| 7'0" × 31" | 13% |
| 4'0" × 20" | 0% (the rail is outside the band) |

That is on top of See-through, which starts at 35%. A Fish's rail is drawn at about 12% and a short wide board's at
about 5%.

The code matches sketch 028 line for line (its band also fades over its outer 30% each side), so this is not a slip in
the build. But D-12 reads "fades the photo outside a band about 0.4 × the board's length wide", which says the photo is
whole inside the band. The crop test cannot see the problem: it reads the picked board 0.05 of the length off the
stringer, inside the whole part, and the decoy at 0.31. It never reads the picked board near its own rail, which on the
test's made-up board sits at about 0.13 and is drawn at about 56%.

**Fix:** This needs the founder's ruling, since the sketch drew it this way. Two ways that keep a maker's side-by-side
views hidden:

- Keep the photo whole across the full 0.4 band and fade outside it. In `cropBand`, return a wider box (say 0.56 of the
  length) and move the stops to about `[0, 0.14, 0.86, 1]`, so the whole part is still 0.4 of the length.
- Or size the whole part from the board itself: hand `cropBand` the drawing's widest half-width and keep the photo whole
  to a little past it, with 0.4 of the length as the floor.

Either way add a crop case that reads a pixel just inside the picked board's rail and expects the board's colour, and a
unit case for a board wider than 0.4 of its length.

### WR-03: On a phone held sideways the loupe is cut off, or misses the tip altogether

**File:** `components/outline/pick-tips-layout.ts:164-172`

**Issue:** `loupePlace` puts the loupe above the pointer, or below it when above would cross the stage's top edge. It
never checks the bottom edge. The stage on a phone held sideways is 196.8 to 226.8 dots tall (23-03's own measurements),
and the loupe needs 166 dots above the finger or 160 below it. Running the app's own function with the touch radius of
58:

| Stage height | Finger's height on the stage | What the loupe does |
|---|---|---|
| 196.8 | 40 to 100 | drawn below, its lower part cut off by the stage's edge |
| 196.8 | 100 to 166 | its centre is below the stage: the tip it should show is not on screen |
| 226.8 | 70 to 125 | drawn below, its lower part cut off |
| 226.8 | 125 to 166 | its centre is below the stage |

At 1x an upright board's tips sit near the stage's top and bottom, where the loupe fits. The trouble comes after a
pinch, which the view's own hint asks for: the tip is then anywhere on the stage, and across the middle third the loupe
shows nothing useful. The loupe exists because a thumb covers the tip (D-07). Real Safari leaves a sideways iPhone's
page about 340 dots tall, less than the tests' 390, so a real phone is worse than these figures. No unit or browser test
places the loupe on a stage shorter than 600 dots.

**Fix:** When neither above nor below fits, put the loupe beside the pointer and keep it inside the stage top to bottom:

```ts
const fitsAbove = pointer.y - reach - radius >= LOUPE_EDGE_DOTS;
const fitsBelow = pointer.y + reach + radius <= stage.height - LOUPE_EDGE_DOTS;
if (!fitsAbove && !fitsBelow) {
  const left = pointer.x - reach >= radius + LOUPE_EDGE_DOTS;
  const cy = Math.min(Math.max(pointer.y, radius + LOUPE_EDGE_DOTS), stage.height - radius - LOUPE_EDGE_DOTS);
  return { cx: left ? pointer.x - reach : pointer.x + reach, cy, below: false };
}
```

Add unit cases at 844 × 197 and 844 × 227 that require the whole loupe inside the stage at every finger height, and a
sideways-phone browser case after a zoom.

### WR-04: A very large photo is decoded at full size with no guard, and a failure gives the wrong advice

**File:** `components/outline/photo-load.ts:47-54`, `components/outline/photo-load.ts:74-83`, `lib/photo/photo-size.ts:40-46`, `components/outline/photo-guide-copy.ts:19`

**Issue:** `photoFileProblem` reads a file's type and name and nothing else. `viaBitmap` then asks the browser to decode
the whole picture before anything is scaled down. A 48-megapixel phone photo is about 195 MB once decoded, and a
200-megapixel one (16320 × 12240) about 800 MB, on a phone. The stored picture is capped at 3072 pixels, but the decode
is not. If the decode fails, the fallback decodes it at full size again. If that fails too, the shaper reads "That file
couldn't be opened as a picture. Try a JPEG or a PNG." It is a JPEG, so the advice sends them the wrong way. In the
worst case the tab runs out of memory and reloads, which also drops the photo.

This is from reading the code; I did not try a file that large.

**Fix:**
- Read the picture's size first, cheaply (an image element reports `naturalWidth` and `naturalHeight` once it has loaded,
  before a full decode), and work out `photoStoredSize` from that.
- Pass `resizeWidth`, `resizeHeight` and `resizeQuality: "high"` to `createImageBitmap`, so the browser decodes straight
  to the kept size.
- Add a second reason to `PhotoFileProblem` (`"too-big"`, above a pixel count chosen with the founder) with its own line,
  such as "That photo is too large to open here. Try a smaller copy." The wording is the founder's to set.

### WR-05: With a mouse the photo cannot be dragged until both tips are placed, though the hint says it can

**File:** `components/outline/pick-tips-stage.tsx:97`, `components/outline/pick-tips-stage.tsx:160-166`, `components/outline/photo-guide-copy.ts:36`

**Issue:** The computer's hint reads "Scroll or use + to zoom in on a tip; drag the photo to move it." While a tip is
still missing, every press on empty picture places that tip (`nextTipToPlace`), and `canPanFrom` refuses a drag. So the
natural path goes wrong: zoom in on the nose, tap it, then drag the photo to reach the tail. The press drops marker 2
where the drag began, usually in the middle of the board, and the drag slides it. It can be put right by sliding the
marker or scrolling out, but the hint has just told the shaper to do the thing that misplaces it. D-05 says simply
"The photo pans."

On a touch screen the hint and the behaviour agree (two fingers move the photo).

**Fix:** Give the mouse a way to move the photo while placing. Either treat a press that travels more than a few dots
before any marker is taken as a drag of the photo and place the tip on release, or let the middle button or Space with a
drag pan at any time and say so in `hintFine`. If the behaviour stays, change the hint so it no longer promises a drag
before both tips are in.

### WR-06: A double-tap on a touch screen throws the pick view's zoom back to 1x

**File:** `components/viewer/zoom-viewport.tsx:375-381`, `components/outline/pick-tips-stage.tsx:93-105`

**Issue:** 23-03 left out the double-click reset in the pick view on purpose, "so clicking a marker twice at 4x never
throws the zoom away". That only covers a mouse. The stage uses `useViewerZoom`, whose touch listeners still reset the
zoom on any two quick taps (each under 250 ms, within 300 ms and 30 dots of each other), whatever the touch mode. On a
phone, a shaper who has pinched in on a tip and taps twice (once to place it, once more on the marker) is back at 1x
with the tip off under the thumb. The view has no reset control, so the gesture is not needed there. The android test
drives a tap, a pinch and a slide, and never two taps.

This is from reading the code; a real double-tap was not driven.

**Fix:** Add an option to `ViewerZoomOptions`, for example `doubleTapReset?: boolean` (default true), read through
`optionsRef` in `onTouchEnd`, and pass `false` from `PickTipsStage`. Add an android case: pinch in, tap a marker twice,
expect the zoom level unchanged.

### WR-07: A tip cannot be placed or nudged from the keyboard

**File:** `components/outline/pick-tips-stage.tsx:227-243`, `components/outline/pick-tips-dialog.tsx:149-154`

**Issue:** The stage is an svg with pointer handlers only. It has no focus stop, no name and no key handling, and the
markers are `aria-hidden`. Someone who cannot use a pointer can open the view and reach Cancel, the zoom buttons and
Done, but Done stays off for good because no tip can be placed. Unlike TEMPLATE's own drag points, which have sliders
beside them, the pick view has no other route. Arrow keys would also help everyone: one picture pixel a press is finer
than a thumb.

**Fix:** Make the two tip chips buttons (`1 NOSE`, `2 TAIL`) that take focus. With one focused, the arrow keys move its
marker a pixel (ten with Shift), a first press placing it at the middle of the visible picture, through the same
`clampToPhoto`. Give the stage `role="img"` and a name such as "The photo, with the nose and tail markers".

## Info

### IN-01: The file input's ref is a new function on every draw, so TEMPLATE's editor runs twice for each change

**File:** `components/outline/photo-guide-host.tsx:180`
**Issue:** `ref={(element) => host.bindInput(element)}` is a new function each time. React then detaches the old one
(which stores `null`) and attaches the new one (which stores the input) after every draw of `PhotoGuideHost`. Those two
state writes make `OutlineEditor`'s function run a second time before React sees nothing changed. That happens on every
change to the board, including each step of a drag. No loop and nothing wrong on screen, only wasted work. Read from the
code, not measured.
**Fix:** `ref={host.bindInput}`. The setter from `useState` never changes.

### IN-02: Exports nothing uses

**File:** `lib/geometry/photo-guide.ts:87`, `:99`, `:104`, `:119`; `components/outline/photo-guide-copy.ts:27`; `components/viewer/zoom-viewport.tsx:670-673`
**Issue:** `composeMatrix`, `matrixScale`, `matrixTurnDegrees` and `invertMatrix` are used only by their own tests.
`PHOTO_GUIDE_COPY.chipLabel` is never read (the chip's word comes from `photoChipText`). `useViewerZoomSteps().reset` has
no caller.
**Fix:** Remove them, or leave a line saying which later plan needs each.

### IN-03: Some of the photo guide's words live outside its one copy file

**File:** `lib/geometry/photo-guide-text.ts:20-22`, `:48`, `:53`; `components/outline/pick-tips-dialog.tsx:231`
**Issue:** `photo-guide-copy.ts` says every fixed word is in that one place. The length note's sentence, "See-through — "
and "Photo" are written again in `lib/geometry/photo-guide-text.ts`, and the zoom group's name "Zoom" is typed in the
dialog. That file also holds the see-through slider's range and percent helpers, which are screen wording and control
settings rather than board maths, in the folder Rule 1 keeps for the calculators.
**Fix:** Take the words from `PHOTO_GUIDE_COPY` (the text module can be handed them), and consider moving the opacity
helpers beside `lib/photo/photo-size.ts`.

### IN-04: The isolation test's fence has three soft spots

**File:** `lib/photo-isolation.test.ts:129-137`, `:152-162`, `:300-313`
**Issue:**
- Any file under `components/outline/` may import the photo store, and that includes `outline-editor.tsx`, which also
  opens the Print Template window and writes the board.
- The caller rule only looks for a prop named `photo` on `OutlineViewer` or `WingCloseUp`. Handing `photoGuide.photo` to
  any other component, or under another prop name, passes.
- The three saved-data cases build their own board from a preset and then check it has no photo key. They can only fail
  if a builder invents one, so the importer rule is the real guard.
**Fix:** Narrow the importer rule to the photo's own files plus the two named callers. Make the caller rule flag any JSX
attribute whose value mentions `photoGuide.photo` or `usePhotoGuide` outside those two files.

### IN-05: Nothing shows that a chosen photo is loading

**File:** `components/outline/photo-guide-host.tsx:99-122`
**Issue:** After a file is chosen the menu is shut and nothing changes on screen until the picture has been decoded and
redrawn, which is a second or more for a full-size phone photo. A shaper may press the Camera and choose again. The two
loads then race, and the one that finishes last opens the pick view. The same late load can also replace a Pick the Tips
Again view that was opened in the meantime.
**Fix:** Keep a `loading` flag in the host, show a busy mark on the Camera and turn off Upload Photo… while it is set,
and ignore any load that is not the latest (a counter checked in the `then`).

### IN-06: A variable hides another of the same name

**File:** `components/outline/photo-guide-host.tsx:100`
**Issue:** Inside `onInputChange`, `const input = event.currentTarget` hides the hook's own `input` state (line 73).
**Fix:** Name it `chosen` or `field`.

### IN-07: The SVG refusal matches the type exactly

**File:** `lib/photo/photo-size.ts:42-44`
**Issue:** A file typed `image/svg+xml; charset=utf-8`, or any other `image/svg…` spelling, is not refused, and the name
is read only when the type is empty. It does no harm: an SVG that reached the fallback would be drawn as a picture and
kept only as JPEG pixels, and an image element runs no script. But the refusal is narrower than its comment says.
**Fix:** `if (type.startsWith("image/svg") || /\.svgz?$/i.test(file.name)) return "not-a-picture";`

### IN-08: The pick view borrows its frame from ROCKER's blank picker

**File:** `components/outline/pick-tips-dialog.tsx:23`
**Issue:** `FULL_SCREEN_CLASS` and `LARGE_DIALOG_CLASS` are imported from `components/rocker/blank-picker-dialog.tsx`. A
change to the blank picker's frame now changes the pick view too, and TEMPLATE's page loads ROCKER's picker module to get
two strings.
**Fix:** Move the two constants to a shared file, for example `components/ui/dialog-frames.ts`, and import them from
there in both.

## Fixes applied

Applied 2026-12-18 by the code fixer. WR-02 (the crop band's strength) is left for the founder's ruling at his look, and the
Info items (IN-01 to IN-08) were not in scope.

| Finding | Commit | What changed |
|---|---|---|
| CR-01 | `9d3dc1ce` | `[data-photo-layer]` is hidden in the `@media print` block beside the ghost; a browser test checks it under print media on the VIEWER and both WINGS views |
| WR-01 | `68c8542c` | `recordFileBodies` wraps `fetch`, `XMLHttpRequest.send` and `sendBeacon` and records any Blob, File, form, bytes or stream; both "nothing is sent" tests assert none, and a self-test proves the recorder sees all four kinds |
| WR-03 | `5348a973` | `loupePlace` falls back to beside the finger, inside the stage top to bottom, when neither above nor below fits; unit cases at 844 x 197 and 844 x 227 at every finger height |
| WR-04 | `532fdd59` | the picture's size is read first and a picture over 3072 is decoded straight down to the stored size (a wrong-sized bitmap falls back); a picture the browser cannot open reads its own line, flagged for the founder |
| WR-06 | `054c7ada` | `useViewerZoom` takes `doubleTapReset` (default true); the pick view passes false; an android case taps a marker twice at 4x |
| WR-05 | `adeeea6d` | with a mouse a press on empty picture is a click (places where let go) or a drag past 4 dots (moves the photo, places nothing); touch is unchanged |
| WR-07 | `27160e3e` | the NOSE and TAIL chips are buttons named "Nose tip" and "Tail tip": Enter or Space places at the view's centre, arrows nudge a dot (ten with Shift) |

Changes of behaviour worth a look by the founder: a held mouse press on empty picture no longer shows the loupe or "Slide 1
onto the nose tip" (it places on release; a placed marker still slides with the loupe); new words "That picture couldn't be
opened here. It may be very large or damaged — try a smaller copy of it." (`PHOTO_GUIDE_COPY.unreadable`) and the screen-reader
names "Nose tip" and "Tail tip". Not done from the review: WR-01's content-type check on request headers (the in-page wrapper
covers the same ground), WR-03's sideways-phone browser case after a zoom, WR-04's `too-big` refusal (decode now stays bounded
instead), and a keyboard route for WR-07's "stage role=img" name.

---

_Reviewed: 2026-12-19T06:37:43Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

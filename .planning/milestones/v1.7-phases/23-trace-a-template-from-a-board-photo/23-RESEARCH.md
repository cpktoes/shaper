# Phase 23: Trace a Template from a Board Photo - Research

**Researched:** 2026-12-18
**Domain:** Client-only image registration on an SVG drawing (React 19 / Next 16, Base UI popover and dialog, pure similarity-transform maths in `lib/geometry/`)
**Confidence:** HIGH on the in-repo mechanics (every seam below was read this session), MEDIUM on iOS image-decode limits (bug threads and blog posts, not official docs)

<user_constraints>
## User Constraints (from CONTEXT.md)

Copied from `23-CONTEXT.md`; the planner must honour all of it. Wording in quotation marks is the founder's approved wording.

### Locked Decisions

- **D-01** Camera button: a lucide `Camera` at the LEFT end of the TEMPLATE viewer toolbar. Nothing moves. Drawn on a phone. A small dot shows when a photo is in.
- **D-02** Photo Guide menu, in order: Upload Photo… (Replace Photo… once a photo is in); Pick the Tips Again; Show Photo (toggle); Crop to This Board (toggle, on by default); See-through (slider, 35% default, labelled Faint … Solid); Remove Photo; then the length note "Set this board's length to the board in the photo first (it is 7'2" now). The tips you pick land on this board's tips, and that is what makes the sizes true." (the length is the board's live length, in the shaper's own system); then the privacy line "The photo stays on this device only and is never saved with the board." With no photo, the menu holds only Upload Photo…, the shooting line (D-17) and the two notes.
- **D-03** Chip on the viewer: `Photo · 35% · [eye] · [×]`. Trimmed on a phone so it clears the tail. Shown only while a photo is in.
- **D-04** Full-screen Pick the Tips view. Opens after a file is chosen, and from Pick the Tips Again. Bar: Cancel / PICK THE TIPS / Done. Chips: 1 NOSE and 2 TAIL. Numbered crosshair markers, placed by tap then dragged.
- **D-05** Zoom and pan: pinch, wheel, and −/×N/+ buttons; the photo pans. Computer hint: "Scroll or use + to zoom in on a tip; drag the photo to move it." Touch hint: "Pinch to zoom in on a tip; two fingers move the photo."
- **D-06** A dashed stringer line between the markers. A long horizontal level line through EACH marker, thin ink on a light halo. The level line is the same on every tail (pin, round, squash, swallow).
- **D-07** ×6 loupe straight above the finger or cursor, carrying the level line and the stringer.
- **D-08** One wording for every tail: to place "Tap the nose tip", then "Tap the end of the tail, on the stringer"; while dragging "Slide 1 onto the nose tip" / "Slide 2 onto the end of the tail, on the stringer"; at the foot the length note and the privacy line.
- **D-09** Pick the Tips Again opens with the last two marks where they were left. No dragging the photo or marks on the drawing itself. Cancel keeps the previous picks. Cancel on a first pick discards that upload.
- **D-10** Fitted to the tips, BEHIND the outline. Whole board, both halves, nothing mirrored. Picks are stored in the photo's own pixel coordinates. The fit is recomputed from the board's current length on every draw.
- **D-11** Stays registered through zoom, Wide View and Rotate.
- **D-12** Crop to This Board: fades the photo outside a band about 0.4 × length wide, centred on the stringer. On by default.
- **D-13** Slate shows the photo exactly as it is (no flip, no key-out). The see-through slider stays.
- **D-14** Free for everyone, no lock look. Pro is decided in v1.8.
- **D-15** The photo shows on the VIEWER tab and the WINGS tab (tail close-up and whole-board view). Never on GUIDE cards, the rack, the Shop or any other page.
- **D-16** Lifetime: stays while moving between design pages on the same board. Gone after a reload, when another board is opened or started, and on Remove Photo. Held outside the design state; the object URL is revoked when dropped. Never written to localStorage, IndexedDB or `shaper-open-board`.
- **D-17** One shooting line under Upload Photo…: "Best from straight above and well back — a close or angled shot bends the outline." Shown before a photo is chosen. Not in the pick view.
- **D-18** Never goes to the server or any network; a saved board; a board file (.json/.brd); the Shop; undo/redo; any export (DXF, STL, XYZ, STEP, .brd); or any printout (Full Sized Template, Paper Saver, Overview Sheet, order form, long sheet). A test fails if it ever enters saved data.
- **D-19** The /privacy page gains one drafted sentence, flagged for the founder's words.
- **D-20** Rule 1: the maths lives pure in `lib/geometry/` (e.g. `photo-guide.ts`) with unit tests. This includes the inverse and the crop band width.
- **D-21** The three screen switches (width 820 for layout, pointer for control size with 44-dot touch boxes, height for short screen). Phone chrome rules. `--surf-*` tokens. Title Case buttons.
- **D-22** No GUIDE card unless the GUIDE-words test demands one.

### Claude's Discretion

- Photo memory size and downscaling, provided tips stay well under 1/16" accurate.
- iPhone HEIC arrives as JPEG in Safari; unreadable files get a plain one-line message.
- The pick view may fill the window or be a large dialog.
- Loupe size, line weights and marker drawing, within the sketch's look.
- Which menu/popover and slider primitives to reuse.

### Deferred Ideas (OUT OF SCOPE)

- A photo guiding ROCKER.
- Any Pro lock (v1.8).
</user_constraints>

## Project Constraints (from CLAUDE.md)

- Next.js 16: `AGENTS.md` says read `node_modules/next/dist/docs/` before writing code that touches Next APIs. This phase is a client-only feature inside existing client components; the only Next surfaces are the `/privacy` page (already reads markdown at request time, no change to code) and the e2e dev server. [VERIFIED: /Users/kontoes/Code/shaper/AGENTS.md]
- **Rule 1.** Every formula lives in `lib/geometry/`, pure, no React/browser/DB, every export unit-tested, expected values never hand-transcribed from a guess (here: computed by hand on paper in the test, see Validation).
- **Rule 2.** Every design-value conversion goes through `lib/geometry/units.ts`; no bare 25.4 elsewhere (`lib/units-isolation.test.ts` walks print surfaces). `units.ts` exports `MM_PER_INCH = 25.4`, `mmToInches`, `inchesToMm`, and the branded `Mm`. [VERIFIED: lib/geometry/units.ts:14-32]
- Three switches never conflated: width at 820 picks layout (`max-shell`/`shell`), `coarse` pointer picks control size, `[@media(max-height:500px)]` picks short-screen behaviour. Phone chrome is tightened under width and short-height rules only, never a "phone" variant.
- Explain changes in plain English (commit messages, summaries). Title Case buttons. `--surf-*` tokens, never raw shadcn neutrals.
- Commits end with the `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` line the harness gives. Stage files by name; never stage `marketing/README.md`, `brand/inter/dtf-shirt/`, `marketing/email/`. Never commit a real photo. Never push.
- Never read or name `.env*` files; absolute paths and `git -C`, never `cd` into subfolders.
- Gate: scoped (`npm run lint`, `npx tsc --noEmit`, `npm test`, TEMPLATE e2e specs, the NEW spec, `npm run test:e2e:prod`). Playwright suite port 3100 (`PW_PORT=`), prod 3107.

## Summary

Nothing needs installing. The whole phase is: (1) a pure similarity transform in `lib/geometry/photo-guide.ts`; (2) a small module-level client store that holds one photo (object URL, size, two picks in photo pixels, shown, opacity, crop) outside `DesignState`; (3) an optional `photo` prop on `OutlineViewer` and `WingCloseUp` that draws one `<g>` BEFORE the board path, inside the viewer's existing content group (so zoom, Wide View and Rotate carry it for free); (4) a Base UI Popover + hidden file input for the Photo Guide; (5) a full-screen Dialog for Pick the Tips built on the existing `useViewerZoom`; (6) a drop call beside `clearOpenBoardCopy()` in the three places a board is replaced.

The two non-obvious traps found in the real code are (a) the board's outline fill is an opaque ramp colour, so a photo placed "behind" the outline is invisible until the fill is switched to `none` while the photo shows (the sketch does this; the real viewer and the WINGS close-up both need it), and (b) the TEMPLATE toolbar appends the ghost button LAST in DOM order and several e2e specs pin "the last visible button", so the Camera must be appended after the ghost in DOM yet land at the visual LEFT end (the toolbar is `flex-row-reverse`, so the last DOM child is the leftmost). That is exactly what D-01 wants: nothing existing moves, and the camera never jumps when the ghost appears.

**Primary recommendation:** Build a tracer first (fixture PNG -> `setInputFiles` -> two clicks in a minimal pick dialog -> `tipsMatrix` -> `<g transform=matrix(...)><image/></g>` under the outline with its fill `none`), proving the registration numerically in a unit test AND a browser test before any polish. Hold the photo in a module store (not a provider, not design state), drop it from the three `apply*` functions in `design-store.tsx`, and add a leak test that walks every save/export/print module for any import of the photo store.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Decode, orient, downscale the upload | Browser / Client | — | Canvas and `createImageBitmap` are browser APIs; nothing may reach a server (D-18) |
| Hold the photo for the visit | Browser / Client (module store) | — | Never `DesignState`, never storage (D-16); dies with the page |
| Photo-to-board transform, inverse, crop band | Pure TS in `lib/geometry/` | — | Rule 1 and D-20; no React or browser |
| Draw the photo behind the outline | Browser / Client (SVG in `OutlineViewer`, `WingCloseUp`) | — | The viewer's own coordinate frame |
| Pick the Tips gestures, loupe | Browser / Client | — | Pointer/touch events, `useViewerZoom` |
| Privacy sentence | Frontend Server (reads `content/legal/privacy.md` per request) | — | Existing mechanism; markdown only |
| Keep the photo out of saves, exports, prints, Shop | Architecture rule + tests | API / Backend untouched | Enforced by prop-only plumbing and source-contract tests |

## Standard Stack

### Core (all already installed; nothing to add)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@base-ui/react` | 1.7.0 | Popover (Photo Guide), Dialog (pick view), Switch, Slider | Already the app's primitive layer; `Popover` and `Switch` ship in the package but are unused today [VERIFIED: node_modules/@base-ui/react/package.json `"version": "1.7.0"`] |
| `lucide-react` | 1.32 | `Camera`, `Eye`, `EyeOff`, `X`, `Upload`, `Crosshair`, `Trash2`, `ZoomIn`, `ZoomOut` | Already the icon set [CITED: CLAUDE.md Stack] |
| React / Next | 19.2.8 / 16 | `useSyncExternalStore`, `useId` | Already in use |
| Vitest | 4 (node env, `lib/**/*.test.ts` and `components/**/*.test.ts`, no DOM) | Pure maths + source-contract tests | Already configured [VERIFIED: vitest.config.ts, earlier read] |
| Playwright | 1.63 (projects `iphone`, `android`, `desktop` 1280x800, `workers: 1`) | New browser spec | Already configured [VERIFIED: playwright.config.ts, earlier read] |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Base UI Popover | Base UI Menu (as `settings-menu.tsx`, `rack-card-menu.tsx`) | Menu's roving focus and typeahead swallow slider arrow keys, and a Dialog may not live inside it (see Pitfall 3). Popover holds a slider and toggles cleanly. |
| Module store | Provider in `app/design/layout.tsx` (like `RailLegendProvider`) | A provider also drops on any trip to `/`, including re-opening the same board; D-16 lists only reload, another board, Remove. Module store is the faithful reading. Flag for the founder (Open Question 3). |
| SVG `<image>` | `<foreignObject>` + `<img>`, or a `<canvas>` | `<image>` takes the same `transform` as every other child, and rides zoom, Rotate for free. |

**Installation:** none. `npm install` is not run by this phase.

## Package Legitimacy Audit

This phase installs no external packages, so there is nothing to run `package-legitimacy check` on.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none installed) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
  file chooser (hidden <input type=file accept="image/*">, always mounted beside the Popover)
        |  change
        v
  loadPhoto(file)  [browser only: createImageBitmap(from-image) -> canvas <= 3072 long edge -> toBlob JPEG .9 -> blob: URL]
        |  { url, width, height }  (original upload never kept; no EXIF survives)
        v
  photo-guide-store  (module-level, useSyncExternalStore, server snapshot = null)
        |  { url, w, h, picks:[N,T]|null, shown, opacity .35, crop true }
        +-------------------------------+---------------------------------+
        |                               |                                 |
        v                               v                                 v
  Pick the Tips Dialog           OutlineEditor (TEMPLATE)          WingsPanel
  (own useViewerZoom svg,        passes `photo` prop to            passes the same prop to
  markers, level lines,          OutlineViewer + chip + camera     WingCloseUp and to the
  loupe) -> writes picks         button                            whole-board OutlineViewer
        |                               |                                 |
        |                               v                                 v
        |        lib/geometry/photo-guide.ts  tipsMatrix(N,T,L) -> a b c d e f  (board mm)
        |                               |  x_f = centerlineX + x_mm*k ; y_f = tipPy + y_mm*k ; k = scale/25.4
        |                               v
        |        <g mask={crop band}> <g transform="matrix(...)"> <image href=blob:/> </g></g>
        |        drawn BEFORE the board path, inside <g ref={contentRef} transform={rotate(-90)?}>
        |        board path gets fill="none" while the photo shows
        v
  design-store.tsx  applyPreset / applyModel / applyBoardFile  --calls-->  dropTemplatePhoto()  (revokes the URL)
  (the photo itself never enters DesignState, snapshots, board files, exports or print sheets)
```

### Recommended Project Structure

```
lib/geometry/
├── photo-guide.ts           # pure: tipsMatrix, invertMatrix/applyMatrix, cropBandHalfWidth, minimum pick distance
└── photo-guide.test.ts      # hand-computed expectations
lib/photo-isolation.test.ts  # D-18 leak walk (house idiom: readFileSync + stripComments)
components/outline/
├── photo-guide-store.ts     # module store + dropTemplatePhoto()
├── photo-load.ts            # browser-only decode/orient/downscale (like components/brand/logo-picture.ts)
├── photo-layer.tsx          # the <g> (mask + matrix + <image>) used by OutlineViewer AND WingCloseUp
├── photo-guide-button.tsx   # camera button + Popover + hidden input (own file: keeps the 6-button pin green)
├── photo-chip.tsx           # "Photo · 35% · eye · x"
└── pick-tips-dialog.tsx     # full-screen Dialog, own useViewerZoom svg, loupe, markers, level lines
e2e/photo-trace.spec.ts      # new browser spec;  e2e/fixtures/ tiny generated PNG (made-up board, never a real photo)
e2e/prod/photo-trace.spec.ts # StrictMode-free production pass
```

### Pattern 1: Where the photo goes in the viewer (item 1)

**What:** One `<svg viewBox={shownViewBox} preserveAspectRatio="xMidYMid meet">` holds everything; inside it one `<g ref={contentRef} transform={horizontal ? "rotate(-90)" : undefined}>` holds the grid, the silhouette and every overlay. [VERIFIED: components/outline/outline-viewer.tsx:1164-1201 (svg), :1201 (content group), :1206 (`ZoomGrid`), :1225 (`data-board-silhouette="outline"`), :1232-1253 (ghost trio)] Zoom changes only the viewBox (`useViewerZoom`, :800). A child `<g>` placed between `ZoomGrid` and the silhouette path therefore follows zoom, Wide View and Rotate with no extra code (D-11).

**Frame numbers** [VERIFIED: components/outline/outline-frame.ts, earlier read]: frame is 340 x 620 (`VIEW_W=340`, `VIEW_H=620`, `PAD_Y=24`); `centerlineX = 170`; nose tip `tipPy = 24`; tail tip `tailPy = 596`; `scale = 572 / lengthIn` frame units per inch; `pxX(halfWidthIn) = centerlineX + halfWidthIn*scale`; `lenToY(stationIn) = tailPy - stationIn*scale`. Station 0 is the tail for EVERY tail kind (a swallow's two points sit at station 0 with the notch at `centreCloseStation`), so "the end of the tail, on the stringer" is the same frame point for all tails. [VERIFIED: lib/geometry/outline.ts `OutlineGeometry`, earlier read]

**Mapping:** in board space (mm) put x across (stringer 0), y from the nose (0) to the tail (L). Then viewer frame:
`x_f = centerlineX + x_mm * k`, `y_f = tipPy + y_mm * k`, `k = scale / 25.4` where 25.4 is read through `units.ts` (`mmToInches`), not typed. Compose the photo matrix with this scale/translate into ONE `matrix(a b c d e f)` string and set it with the SVG `transform` attribute.

**Example (the draw, in `photo-layer.tsx`):**
```tsx
// Source: pattern derived from outline-viewer.tsx content group + sketch 028 fillViewer mask
<g mask={crop ? `url(#${maskId})` : undefined} pointerEvents="none" aria-hidden="true">
  <g transform={`matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})`} opacity={opacity}>
    <image href={photo.url} width={photo.width} height={photo.height} />
  </g>
</g>
```
Rules found while checking this:
- **Mask goes on the OUTER `<g>`**, the matrix on the inner one. A mask or clipPath on an element that has a `transform` is evaluated in that element's own transformed space, so the crop band would be sheared with the photo. Mask rect `maskUnits="userSpaceOnUse"`, huge vertically (zoom and letterbox slack) and exactly `0.4 L` wide in x. [ASSUMED: SVG masking semantics; the sketch worked this way, verified by its screenshots]
- **Use the SVG `transform` attribute**, not CSS transform plus `transform-box`; the sketch used CSS but Safari is fragile there (project memory `shaper-safari-css-gotchas`). [ASSUMED]
- **Full precision in the matrix.** The viewer's path strings round with `toFixed(2)`; matrix entries are about 0.27 (a 3072 px photo scaled onto a 340-unit frame), so rounding to 2 places would shear the photo. Emit with `String(number)`.
- Unique mask ids with the repo's `useId().replace(/[^a-zA-Z0-9-]/g,"")` idiom, since two viewers can mount at once.
- `pointerEvents="none"`: the delegated pointer handlers live on the svg root, so the photo must not intercept drag points.
- **Fill.** `--outline-board-fill` is a solid ramp colour, so the photo hides inside the outline. While a photo is shown set the silhouette path (`data-board-silhouette="outline"`), and the ghost trio, to `fill="none"` (the sketch's `drawingSvg` does the same, L477-490). In the WINGS close-up the fill is `<path d={outlineFillPath(geometry)} fill="var(--outline-board-fill)" stroke="none"/>` (wing-close-up.tsx:473) and needs the same switch. [VERIFIED: grep + read of both files, earlier session]

### Pattern 2: The photo is a PROP, never state

Add `photo?: PhotoLayerProps | null` (default absent) to `OutlineViewer`'s props (precedent: `ghostGeometry`, props list at outline-viewer.tsx:174-271) and to `WingCloseUp`. Only `outline-editor.tsx` and `wings-panel.tsx` pass it. Every other consumer (`components/setup/card-thumbnail.tsx`, previews, the rack) never passes it, so D-15 and D-18 hold by construction, and a source-contract test pins "the only importers of the store are these files".

### Pattern 3: Module store with `useSyncExternalStore`

Module-level `let state`, `subscribe`, `getSnapshot`, `getServerSnapshot = () => null`. Precedents for session-only view state: `finPlacementShownThisVisit` (module `let` in `outline-editor.tsx`) and `RailLegendProvider` in `app/design/layout.tsx`. `DesignProvider` is mounted in the ROOT layout, so it persists across `/` and `/design/*`; a module store matches that lifetime exactly. [VERIFIED: app/layout.tsx:9 (earlier read)]

`dropTemplatePhoto()` revokes the blob URL and clears the state. Call it, with no arguments, right beside `clearOpenBoardCopy()` in exactly three places in `components/design/design-store.tsx`: `applyPreset` (~L1016/1031), `applyModel` (~L1040/1056), `applyBoardFile` (~L1088/1096). Callers: `components/setup/setup-screen.tsx` (applyPreset at L81, L125; applyModel at L103, L127; applyBoardFile at L115, L129) and `components/shop/shop-boards.tsx:88` (Open as a Copy). The one-time read-back effect (~L2174) is a reload, not a replacement. Rack Duplicate does not go through the store. [VERIFIED: grep + read, earlier session; exact lines must be re-read when editing]

Source-contract test (house idiom, `design-store.test.ts` already reads the store with `readFileSync` + `stripComments`): each of the three function bodies contains `dropTemplatePhoto(`, and `design-store.tsx` imports nothing from the photo store except that one function.

### Pattern 4: Photo Guide = Popover + always-mounted file input

- Camera button: a `ViewerToolbarButton` in its OWN component file, appended LAST in the `ViewerToolbar` children. `ViewerToolbar` is `absolute top-0 right-0 z-10 flex flex-row-reverse items-start gap-1.5`, so the first JSX child is the rightmost and the last is the leftmost. [VERIFIED: components/viewer/toolbar-button.tsx, earlier read] The TEMPLATE order today is Rotate, Print Template, drag points, Wide View, fin placement, then ghost (conditional, appended last). Appending the camera after the ghost block means the camera is always leftmost and the ghost slot never moves, which is D-01's "nothing moves". Because the camera lives in its own component file, `components/viewer/toolbar-button.test.ts`'s pin of 6 `<ViewerToolbarButton` in `outline-editor.tsx` stays green (`ThreeDShowButtons` and `WingsPanel` already do this).
- Touch box: `TOOLBAR_BUTTON_BASE` has no `coarse:` rule (buttons draw 34 dots); the 44-dot box is `COARSE_TOUCH_BOX`, exported at components/viewer/zoom-viewport.tsx:533-534:
  `"coarse:relative coarse:after:absolute coarse:after:-inset-[5px] coarse:after:content-['']"`. Put it on the camera button (D-21). The dot indicator is a small absolutely-positioned span.
- Popover contents are `PopoverPrimitive` rows styled with `--surf-*`: an Upload row, Pick the Tips Again, a Show Photo row with `Switch`, a Crop row with `Switch`, the See-through `Slider`, Remove Photo, two notes. Sketch picture confirms the look: header "PHOTO GUIDE" with a camera icon, rows with leading icons, switch at the right, slider with "Faint"/"Solid" under it. [VERIFIED: .planning/sketches/028-photo-trace/pictures/desktop-C-step3-menu.png] Note the picture shows no Crop row; D-02 adds it, so build it as a second switch row under Show Photo.
- **File input:** `<input type="file" accept="image/*" hidden>` stays mounted OUTSIDE the popup (beside the Popover root), because a popup unmounts on close and iOS Safari may deliver `change` after the unmount. The Upload row's click handler calls `inputRef.current?.click()`. This is the idiom already shipping: `components/brand/brand-logo-row.tsx` has `onClick={() => inputRef.current?.click()}` at L195 and the `type="file"` input at L208-212. [VERIFIED: grep output this session]
- **No dialog or text input inside the popup.** Memory `shaper-dialog-inside-menu-typing`: a sign-in Dialog inside a `Menu.Popup` lost its keys to Base UI typeahead. The pick-view Dialog must be a SIBLING of the Popover root; the Popover closes first (set `open` false in the file-change handler before opening the Dialog).
- **Slider and undo.** `components/ui/slider.tsx` calls `useEditHold().beginHold()` on pointer-down and `endHold` on commit; on TEMPLATE that talks to the design history. Wrap the See-through slider in `<EditHoldContext.Provider value={NO_HOLD}>` (`NO_HOLD` is exported from `components/design/edit-hold.tsx`) so dragging opacity never freezes the ghost or touches undo. [VERIFIED: components/ui/slider.tsx and edit-hold.tsx, earlier read]
- **Board lock.** `components/design/board-lock-scope.test.ts` scans an explicit `LOCKABLE_FILES` list and fails on any `button|Button|Checkbox|Select|Slider|TwoOptionToggle|ViewerToolbarButton|input|Input|select` that is neither `disabled={…locked…}` nor `data-lock-exempt`. The photo is view-only, so every control in the new files carries `data-lock-exempt`, and the new files are ADDED to `LOCKABLE_FILES` so the test proves it. `e2e/board-lock-screens.spec.ts` also sweeps. [VERIFIED: earlier read of both]

### Pattern 5: Pick the Tips dialog (item 7)

- **Shell.** `Dialog` from `components/ui/dialog.tsx` with `showCloseButton={false}` and `className={cn(LARGE_DIALOG_CLASS, FULL_SCREEN_CLASS)}`, exactly as `components/3d/brd-preview-dialog.tsx:74`, `shop-preview-dialog.tsx:98`, `brd-fit-dialog.tsx:76` and `customize-rocker-dialog.tsx:118` do. Both constants are exported from `components/rocker/blank-picker-dialog.tsx`. [VERIFIED: grep this session] Verbatim:
  `FULL_SCREEN_CLASS` = `max-shell:inset-0 max-shell:max-w-none max-shell:rounded-none max-shell:ring-0` plus `env(safe-area-inset-*)` padding, repeated for `[@media(max-height:500px)]`; `LARGE_DIALOG_CLASS` = `"inset-8 mx-auto flex w-auto max-w-[1180px] translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden border-surf-line-faint bg-surf-panel p-0 text-surf-ink sm:max-w-[1180px]"` (blank-picker-dialog.tsx:110-120). That gives a full-screen view on a phone and a large dialog on a computer, with the safe-area padding and the two switches already correct. The sketch pictures show the pick view full-bleed with the bar across the top, so on a computer either that or the 32-dot-inset dialog satisfies D-04 (discretion). Recommend reusing the exported classes: zero new layout rules.
- **Zoom.** Reuse `ViewerZoomProvider` + `useViewerZoom(svgRef, "0 0 W H", { touch: "viewer", canPanFrom, onPinchStart })` where W,H are the stored bitmap's size. It already gives: a native non-passive wheel listener zooming about the cursor; two-finger pinch and pan by midpoint (Touch Events) while one finger stays with the page's own handler; Safari `gesturestart/change/end` preventDefault; svg `touch-action: none` in "viewer" mode; a mouse drag pans above 1x; a double-tap or double-click returns to 1x; range 1x to `DEFAULT_MAX_ZOOM = 10` in 0.5 steps (`zoom-math.ts`: `stepZoom`, `snapZoom`, `zoomAt`, `panBy`, `pinchState`, `formatZoomLevel`). [VERIFIED: components/viewer/zoom-viewport.tsx, whole file read earlier]
- **Gap to fill:** `ViewerZoomRow` hides − and + on `coarse` (`coarse:hidden`), but D-05 wants −/×N/+ on touch too. Build the pick view's own small row from `ViewerToolbarButton` + `formatZoomLevel` calling the hook's step functions. The sketch picture shows it bottom-right: − | 3x | +. [VERIFIED: pictures/desktop-C-step2.png]
- **Markers and drag.** Marker and hit sizes must be in photo units divided by `fitScale*zoom` (the `handleUnit` idiom in outline-viewer.tsx) so a marker keeps the same screen size at any zoom. Sketch: radius 11, hit radius 28 coarse / 20 fine, crosshair ticks, a numbered chip. Place on tap (first tap = nose, second = tail), then drag. A marker drag must not start a pan: use `canPanFrom` to refuse panning when the pointer is on a marker. Pointer events with `setPointerCapture` for the marker drag; the pinch path is Touch Events and already coexists with a one-finger drag (proven on TEMPLATE: viewer-zoom.spec.ts L824 "a finger still picks and drags a point, on it and from afar; a second finger ends the drag").
- **Lines.** Level line through each marker: full photo width (or far past it), halo 3.4 + ink 1.1 (sketch). Dashed stringer between the markers, extended 30 past each end, dash `16 4 4 4`. Marker colour `--accent-ink`. All in photo units, so they stay registered when zoomed.
- **Loupe.** Sketch: radius 58 phone / 68 computer; centre `r+44` above the finger, flipped below near the top edge; circular `clipPath`; carries the level line and the dashed stringer; a `×N` pill. The picture shows the pill reading `×6` while the stage reads `3x`, so the sketch loupe is 2x over the stage zoom and the label is the product. [VERIFIED: pictures/desktop-C-step2.png shows "×6" and "3x"; sketch index.html `mag=2`, earlier read] D-07 says "×6": recommend keeping the sketch rule (magnification = 2 x stage zoom, label shows the product, so it reads ×6 at the default working zoom 3x) and flag it (Open Question 1).
- **Wording** is fixed by D-08; the bar/chips/footer layout is the picture: `Cancel` left, `PICK THE TIPS` centred, `Done` right (accent, disabled until two picks); chip row `1 NOSE`, `2 TAIL`, instruction line + hint line; footer with the two notes. [VERIFIED: pictures/desktop-C-step2.png] The hint text chooses by `useCoarsePointer()` (exported from `components/design/use-viewer-media.ts`, server snapshot false) so a touch device gets the pinch line.
- **Cancel rules (D-09).** Pick the Tips Again opens with the stored picks pre-placed; Cancel restores them; Cancel on a first pick calls `dropTemplatePhoto()` (the upload is discarded and its blob revoked).

### Anti-Patterns to Avoid

- **Photo in `DesignState`, a snapshot, or `shaper-open-board`.** Breaks D-16/D-18 and the pinned key sets (`DesignSnapshotFields` is exactly eleven fields plus optional `bottom`, lib/models/design-snapshot.ts:718-740).
- **A photo `<image>` outside the content group** (e.g. in a sibling overlay svg): it would not rotate or zoom with the board.
- **CSS `transform` on the photo group** (Safari fragility) or `toFixed(2)` on matrix entries (shears the photo).
- **`<input type=file>` inside `Popover.Popup`/`Menu.Popup`** (unmounts before iOS delivers `change`), or a Dialog inside a menu (typeahead eats keys).
- **Touching `Slider` without the no-op hold context** (freezes the ghost, writes to the history).
- **Passing the photo to `card-thumbnail.tsx`, print sheets or `lib/export`** by adding it to shared types.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Pinch/wheel/pan/double-tap zoom in the pick view | Your own gesture code | `useViewerZoom` + `zoom-math.ts` (zoom-viewport.tsx) | Already handles Safari gestures, non-passive wheel, midpoint pan, one-finger handover |
| Zoom label | String formatting | `formatZoomLevel` | One format everywhere (`3x`) |
| Orientation-correct decode | EXIF parser | `createImageBitmap(file, { imageOrientation: "from-image" })` + canvas, as `components/brand/logo-picture.ts` already does | Engines apply EXIF; re-encoding bakes it and drops metadata |
| Full-screen dialog sizing and safe areas | New CSS | `FULL_SCREEN_CLASS` + `LARGE_DIALOG_CLASS` from `blank-picker-dialog.tsx` | The two switches and the notch are already right |
| Touch box on a 34-dot button | New `coarse:` rules | `COARSE_TOUCH_BOX` (zoom-viewport.tsx:533-534) | The repo's one idiom |
| Unit conversion for the length note, the board length | `/25.4` | `formatLength(value, system)` (lib/geometry/measure-display.ts) and `units.ts` | Rule 2. `formatLength` gives `6'2"` in Imperial and `188.0 cm` in Metric. [VERIFIED: measure-display.ts:282-284] |
| File picker | Custom drop zone | Hidden `<input type=file accept="image/*">` + `.click()` | Idiom in `brand-logo-row.tsx` |
| Mask/gradient for Crop | Canvas pre-processing | SVG `mask` with a `linearGradient` (stops 0 / .3 / .7 / 1 across the 0.4 L band) | Stays live with the slider and the board length |

**Key insight:** every hard piece (zoom, Safari gestures, dialogs, touch boxes, decode) already exists in this repo. The new code is the transform maths, one store, one SVG layer, and the pick-view drawing.

## Maths for `lib/geometry/photo-guide.ts` (item 5)

Pure, no React/browser, `Mm` from `units.ts`. All picks are floats in the stored bitmap's pixel space (D-10).

```ts
// Board space (mm): x across, stringer = 0, y from the nose (0) down to the tail (L).
// A pick pair N (nose) and T (tail), both in photo px; length L in mm.
// tipsMatrix: maps photo px -> board mm so that N -> (0,0) and T -> (0,L).
//   dx = Tx-Nx, dy = Ty-Ny, d = hypot(dx,dy), s = L/d
//   theta = PI/2 - atan2(dy,dx)           // turns the N->T direction onto +y
//   a = d' = s*cos(theta)  ;  b = -c = s*sin(theta)   (matrix(a b c d e f), SVG column form)
//   e = -(a*Nx + c*Ny)  ;  f = -(b*Nx + d*Ny)
```
It is a pure rotation + uniform scale + translation (a similarity), no mirroring: D-10 "nothing mirrored" is guaranteed by `a = d`, `b = -c`.

Exports to build and test (each gets unit tests, Rule 1):
- `tipsMatrix(nose, tail, length: Mm): Matrix | null` - null when the two picks are closer than a minimum (`MIN_PICK_DISTANCE_PX`, e.g. 8 px) so there is never a divide by zero or a wild scale.
- `applyMatrix(m, p)` and `invertMatrix(m)` - the inverse takes board mm back to photo px (D-20). The determinant is `s^2 > 0`, so it always exists for a valid fit.
- `toViewerFrame(m, scalePerInch, centerlineX, tipPy)` OR the viewer composes `matrix(k 0 0 k centerlineX tipPy)` with it - recommend one pure helper `composeMatrix(a, b)` so the component only formats a string.
- `cropBandHalfWidth(length: Mm): Mm = 0.2 * length` (band is 0.4 L wide; D-12) and `cropBandStops` returning the gradient stops (0, .3, .7, 1) so the sketch's look is fixed in tested code, not a component literal.
- Nothing crops along the length (sketch).

**Accuracy (well under 1/16" = 1.5875 mm).** The tips are forced onto the design tips, so the downscale only changes pick precision. If the board fills the photo's long edge, mm per pixel = L / edge:

| Board | Edge 2000 px | Edge 3072 px |
|-------|-------------|-------------|
| 7'2" (2184 mm) | 1.09 mm/px, ±0.5 px = 0.55 mm (0.021") | 0.71 mm/px, ±0.5 px = 0.36 mm (0.014") |
| 12' (3658 mm) | 1.83 mm/px, ±0.5 px = 0.91 mm (0.036") | 1.19 mm/px, ±0.5 px = 0.60 mm (0.023") |

(derived arithmetic; picks are floats and the pick view zooms to 10x, so the real error is the hand, not the pixel.) Recommend a 3072 px long-edge cap. A low-res SOURCE (e.g. a 600 x 800 maker shot, about 3.9 mm/px for a 7'2" board) is limited by the source, never by the cap: never upscale.

**Tests (hand-computed, no transcribed numbers):** N maps to (0,0) and T to (0,L) within 1e-9 for several pairs; a vertical straight photo (N above T) gives a pure uniform scale; a known turn (e.g. 30 degrees) comes back; a photo turned 180 degrees (nose below the tail) works (theta near pi, nothing special-cased); the inverse round-trips both random points and the tips; picks closer than the minimum return null; `a = d` and `b = -c` always (no mirroring); the same picks at a different L scale the result proportionally (the "recomputed on every draw" rule).

## Images in the browser (item 6)

**Recommendation: decode with `createImageBitmap(file, { imageOrientation: "from-image" })`, draw once into a canvas no larger than 3072 on the long edge, `canvas.toBlob("image/jpeg", 0.9)`, `URL.createObjectURL` that blob for the `<image href>`, and never keep the original upload.** This is the same decode path already shipping for logos: components/brand/logo-picture.ts documents "A raster (PNG or JPEG) is decoded with `createImageBitmap`, the photo's EXIF orientation applied (both engines do by default; `imageOrientation: "from-image"` says so), and a file that fails to decode is "couldn't be opened"" and "Re-encoding drops every metadata block, so no EXIF location or camera data is ever kept". [VERIFIED: components/brand/logo-picture.ts:3-17 header, read this session] So the Safari option-object risk I could not confirm from MDN is already carried by the app's own shipping code; still keep a fallback (`<img>` + `decode()`) for a throw.

| Question | Finding | Source |
|----------|---------|--------|
| EXIF orientation in `<img>`/CSS images | `image-orientation` defaults to `from-image` (EXIF applied); widely available since April 2020 | [CITED: developer.mozilla.org/en-US/docs/Web/CSS/image-orientation] |
| EXIF in SVG `<image>` | Not documented anywhere I could find. Do not rely on it. Baking orientation through canvas makes it irrelevant | [ASSUMED] |
| EXIF in canvas `drawImage` | Honoured in Chrome 81+ and Safari 13.1+ (W3C CSS archive, WebKit patch 2020-04-06) | [CITED: web search, W3C csswg and WebKit patch] |
| `createImageBitmap` options | `imageOrientation` values `from-image` (default), `flipY`, `none`; `resizeWidth/Height/Quality`; Baseline since Sept 2021 | [CITED: developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap] |
| iPhone HEIC | iOS hands the page a JPEG for a file input; `accept="image/jpeg"` forces conversion (EXIF may be stripped); adding `image/heic` can make Safari 17+ transcode PNG/JPEG TO HEIC (WebKit bug 303803). So use exactly `accept="image/*"`, never list `image/heic`, and judge the file by its content, not its name | [CITED: WebKit bug threads and forums, MEDIUM-LOW] |
| iOS canvas limits | Canvas area has been capped at 16,777,216 px (4096²) with a total canvas memory budget (reported 384 MB on iOS 15); one report of ~5.2 MP decode on some devices. Never create a canvas over ~4096²; a 3072-long-edge canvas is far inside it | [CITED: blog posts and bug reports, MEDIUM-LOW] |
| Object URLs | `URL.revokeObjectURL` as soon as nothing needs the URL: revoke the original upload's URL right after the canvas draw, the stored one in `dropTemplatePhoto()` | [CITED: developer.mozilla.org/en-US/docs/Web/API/URL/revokeObjectURL] |

Pitfalls specific to this phase:
- **`accept="image/*"` admits SVG.** `logo-picture.ts` records that `createImageBitmap` THROWS on an SVG in both engines. Refuse `image/svg+xml` up front with the plain one-line message; never hand an upload straight to `<image href>`.
- **A 48 MP photo** decodes to about 192 MB of RGBA transiently. `createImageBitmap(file)` may fail or kill the tab on a low-memory phone. Catch it and show the one-line "couldn't be opened" message. [ASSUMED: memory behaviour of specific devices]
- **No CSP is configured**, so `blob:` images load: `next.config.ts` defines `outputFileTracingIncludes` and `experimental` only (no `headers`), and `proxy.ts` is a bare `clerkMiddleware()`. [VERIFIED: both files read this session]
- Close the bitmap (`bitmap.close()`) and zero the canvas size after `toBlob`, as `logo-picture.ts` does.

## Common Pitfalls

### Pitfall 1: The photo is invisible
**What goes wrong:** photo drawn "behind" the outline but nothing shows. **Why:** the board fill is the opaque `--outline-board-fill` ramp colour. **Avoid:** `fill="none"` on the silhouette path and ghost trio (viewer) and on `outlineFillPath` (close-up) while the photo shows. **Warning sign:** the tracer screenshot shows the board as a flat blue shape.

### Pitfall 2: Camera jumps or an existing spec breaks
**What goes wrong:** inserting the camera before the ghost block moves the ghost's slot; appending it as a plain child inside `outline-editor.tsx` breaks the pin of 6 buttons. **Avoid:** its own component file, appended last in JSX (leftmost on screen). The specs that change are listed under Validation.

### Pitfall 3: Typing or file delivery lost inside a popup
**What goes wrong:** keys lost to Base UI typeahead (memory `shaper-dialog-inside-menu-typing`); `change` lost because the popup unmounted. **Avoid:** Popover not Menu; input mounted beside the Popover; the pick Dialog is a sibling that opens after the popover closes.

### Pitfall 4: Registration drifts under Rotate or zoom
**What goes wrong:** photo in a sibling svg, or hit tests use screen coordinates. **Avoid:** the photo `<g>` goes INSIDE `contentRef`'s group; the e2e test compares `getBoundingClientRect` of the photo's nose/tail marker points with the outline's tip points at 1x, 4x, Wide View and Rotate.

### Pitfall 5: Mask sheared with the photo
**What goes wrong:** crop band skewed. **Avoid:** mask on the outer `<g>`, matrix on the inner (Pattern 1).

### Pitfall 6: Unnoticed leak into a save
**What goes wrong:** a future edit puts the URL in a snapshot or a Shop payload. **Avoid:** the isolation tests below; the store imported only by the allowed files.

### Pitfall 7: Undo/history froze by the slider
Use the no-op `EditHoldContext.Provider` (Pattern 4).

### Pitfall 8: Existing baselines and counts
The Camera adds one button to TEMPLATE: the desktop baseline picture of TEMPLATE changes, and button-count specs shift (see Validation). The other five desktop baselines (fins, rails, rocker, three-d, volume) must stay byte-identical.

### Pitfall 9: WINGS toolbar has no room
`WingsPanel` has its own `ViewerToolbar` (4 buttons) and `CLOSE_UP_CORNER_PX` encodes its width (fine 168x74, coarse 154x34). Do NOT add a button there. The Camera is on the VIEWER toolbar only; the chip (hide, ×) appears on both tabs (discretion, flag in Open Questions).

### Pitfall 10: Low-res source or turned photo confuses shapers
The privacy note and length note are already in the wording; the shooting line (D-17) covers perspective. Nothing more to build, but the e2e should include a photo that is turned (tail at the top) to prove the maths copes.

## Runtime State Inventory

Not a rename/refactor/migration phase. Omitted.

## Code Examples

### The store and the drop (pattern)
```ts
// components/outline/photo-guide-store.ts  (pattern; precedent: finPlacementShownThisVisit, RailLegendProvider)
let state: PhotoGuideState | null = null;
const listeners = new Set<() => void>();
export const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l));
export const getSnapshot = () => state;
export const getServerSnapshot = () => null;
export function dropTemplatePhoto() {
  if (state) URL.revokeObjectURL(state.url);
  state = null;
  listeners.forEach((l) => l());
}
```

### Source-contract test idiom (leak walk)
```ts
// lib/photo-isolation.test.ts  - house idiom: readFileSync + stripComments (see lib/units-isolation.test.ts)
// Walk lib/models, lib/export, lib/shop, lib/db, components/print-sheets, components/template,
// components/summary, app/**/actions.ts, app/api: none may import "photo-guide-store" or "photo-guide".
// design-store.tsx may import ONLY dropTemplatePhoto.
// Runtime: put a fake "blob:" URL in the store, then JSON.stringify(buildSnapshot(...)),
// the board-file JSON and the open-board copy JSON must contain no "blob:" and no photo key.
```

### File input beside the popover
```tsx
// pattern from components/brand/brand-logo-row.tsx:195-212
<>
  <Popover.Root open={open} onOpenChange={setOpen}>{/* trigger + popup, no input inside */}</Popover.Root>
  <input ref={inputRef} type="file" accept="image/*" hidden data-lock-exempt onChange={onPick} />
</>
// Upload row: onClick={() => inputRef.current?.click()}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Parse EXIF by hand to turn a photo upright | Engines apply EXIF; `createImageBitmap(... "from-image")` + re-encode | Baseline Sept 2021; canvas EXIF in Chrome 81 / Safari 13.1 (2020) | Bake it once through canvas and forget it |
| `<canvas>` drawing for overlays | SVG `<image>` inside the viewer's existing transform group | n/a | Zoom/Rotate come free |

**Deprecated/outdated:** listing `image/heic` in `accept` (can make Safari transcode TO HEIC).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | SVG mask/clipPath on a transformed element is evaluated in that element's own space, so mask goes on an outer group | Pattern 1 | Crop band sheared; caught by the registration/crop e2e picture |
| A2 | Safari handles the SVG `transform` attribute on `<g>` more reliably than CSS transform + `transform-box` | Pattern 1 | Photo offset on Safari; the WebKit e2e project would show it |
| A3 | SVG `<image>` EXIF handling is undocumented, so bake orientation via canvas | Images | None if canvas path is used |
| A4 | A 48 MP decode can exceed memory on a phone, so a one-line failure message is needed | Images | A silent tab crash; mitigated by try/catch and a size cap |
| A5 | The GUIDE-words test demands no card for a toolbar camera (D-22) | Smaller items | If it does, one card is needed; run `npm test -- guide` in Wave 0 to find out |
| A6 | Nyquist validation is enabled (`.planning/config.json` not opened) | Validation Architecture | The section is simply unwanted |
| A7 | iPhone WebKit via Playwright can't run the CDP touch helper (CDP is Chromium-only) | Validation | Touch tests must run on the `android` project; the iPhone project covers layout and tap only |

## Open Questions (RESOLVED)

All six are settled in the plans (revised after the plan check, 2026-12-18). Each question keeps its first wording; the `RESOLVED:` line under it says what the plans do.

1. **Loupe ×6: fixed or 2x the stage zoom?**
   - Known: sketch is 2x over the stage zoom with the label showing the product; the picture reads ×6 at 3x. D-07 says "×6".
   - Recommendation: keep 2x the stage zoom (label = product). Raise it with the founder only if he wants it fixed at ×6 regardless.
   - RESOLVED: neither as first written. The orchestrator's ruling (2026-12-18) on D-07's "×6 loupe": the loupe never shows a tip at less than ×6 of the photo as fitted to the screen. Its own factor is `max(2, 6 / viewZoom)`, so it reads ×6 at 1×, 2× and 3×, and 2 × the view zoom above that (×8 at 4×); the label shows that total. The rule is a pure function with unit tests in `components/outline/pick-tips-layout.ts` (23-03 Task 2), and it is ruling 1 at 23-06's checkpoint for the founder to confirm.
2. **Camera placement vs the ghost button.**
   - Recommendation: append last in JSX, own component (leftmost; nothing moves). Alternative (before the ghost) moves the ghost slot and breaks "nothing moves".
   - RESOLVED: the Camera is its own component, appended last in the toolbar's JSX, so it is always the leftmost button. When the ghost button appears the Camera steps one place left to stay leftmost and every earlier button keeps its place (23-01 Task 1 builds it; Task 3 adds the test that no earlier button moved). Ruling 2 at 23-06's checkpoint.
3. **Does re-opening the same board from Home keep the photo?**
   - D-16 lists reload, another board, Remove. A module store keeps it on a Home round trip until a `apply*` replaces the board. If the founder expects Home to drop it, move the drop to the Home route; flag for his look.
   - RESOLVED: the photo belongs to the board it was traced on, so it is dropped whenever any board is opened or started, the same board opened again from Home included: `dropTemplatePhoto()` sits beside each `clearOpenBoardCopy()` in `applyPreset`, `applyModel` and `applyBoardFile` (23-02 Task 1, `e2e/photo-lifetime.spec.ts`). Going Home and straight back through the top bar without opening a board keeps it. Ruling 3 at 23-06's checkpoint.
4. **Chip on WINGS and VIEWER both** (recommended) or VIEWER only. D-03 does not say; D-15 says the photo shows on both tabs, so a hide/remove control belongs on both.
   - RESOLVED: both. The chip shows on VIEWER (23-04 Task 2) and on WINGS (23-05 Task 1), with its eye and its ×. On WINGS its words are a plain label, because the Camera lives on VIEWER. Ruling 4 at 23-06's checkpoint.
5. **Downscale cap**: 3072 long edge recommended (above); 2000 is the sketch's value.
   - RESOLVED: 3072 on the long edge, redrawn as a JPEG at 0.9 on a white ground (`PHOTO_LONG_EDGE_MAX_PX` and `PHOTO_JPEG_QUALITY` in `lib/photo/photo-size.ts`, 23-01 Task 1). Ruling 5 at 23-06's checkpoint.
6. **Privacy sentence wording** is a draft for the founder (D-19).
   - RESOLVED: the sentence goes on `/privacy` as written in 23-02 Task 3, with a test holding the page to it, and the founder rules on the words at 23-06's checkpoint (ruling 6); changing them is one line.

## Smaller items (item 9)

- **/privacy.** The page reads `content/legal/privacy.md` per request; nothing is typed in `app/privacy/page.tsx`. [VERIFIED: app/privacy/page.tsx:5-17] Section "2. What we collect" is bold-led one-line paragraphs: `**Your designs.**`, `**Your brand.**`, `**Usage information.**` ... [VERIFIED: content/legal/privacy.md:12-27] Add ONE new one-line paragraph, recommended after `**Your brand.**` and before `**Usage information.**`, e.g. `**Photos you trace.** A photo you add on the Template page to trace a board stays on your device while you work: it is never uploaded, saved with a board, exported or printed, and it is gone when you reload or open another board.` (DRAFT for the founder). Constraints: `lib/legal/shop-paragraphs.test.ts` pins that the line after `**Your designs.**` is blank and the next starts `**Your brand.**`, pins every section heading ("no heading moved"), and `lib/legal/documents.test.ts` pins 11 sections. So do NOT insert between Your designs and Your brand, and add no heading. Add a one-line pin test for the new paragraph in the house idiom (`linesOpening`). [VERIFIED: shop-paragraphs.test.ts read this session]
- **GUIDE-words test.** `components/guide/guide-words.test.ts`, `words/template.ts`, `lib/geometry/guide-pages.test.ts` pin the 85 cards across five pages. A toolbar camera is not a control card, so none is expected (D-22). [ASSUMED A5: run `npm test` over `components/guide` and `lib/geometry/guide-pages.test.ts` at the start of Wave 1 to confirm none fails.]
- **Title Case.** Existing control labels read "Board Length", "Nose Angle", "Tail Block", section headings "Nose Controls". [VERIFIED: components/outline/outline-controls.tsx:148-446] Menu rows: "Upload Photo…", "Replace Photo…", "Pick the Tips Again", "Show Photo", "Crop to This Board", "Remove Photo" (D-02) already follow it; the sketch uses the Unicode ellipsis.
- **Reading length in the shaper's system.** The note's "7'2\"" is `formatLength(lengthMm, system)` via `useUnits()` (Imperial `6'2"`, Metric `188.0 cm`). [VERIFIED: lib/geometry/measure-display.ts:282-284]

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node/npm, Next dev server | everything | ✓ (project runs) | — | — |
| Playwright Chromium + WebKit | e2e | ✓ per CLAUDE.md (`npx playwright install chromium webkit`) | 1.63 | — |
| Network / external services | nothing | n/a | — | the phase is offline by design (D-18) |

**Missing dependencies with no fallback:** none. **With fallback:** none. Nothing probed beyond reading CLAUDE.md and the configs.

## Validation Architecture

(`.planning/config.json` was not opened; treated as enabled per the default, A6.)

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 4 (node env, no DOM) for maths and source-contract tests; Playwright 1.63 for browser |
| Config file | `vitest.config.ts`, `playwright.config.ts`, `playwright.prod.config.ts` |
| Quick run command | `npx vitest run lib/geometry/photo-guide.test.ts lib/photo-isolation.test.ts components/viewer/toolbar-button.test.ts components/design/board-lock-scope.test.ts lib/legal` |
| Full suite command | `npm test` then scoped e2e below |

### Phase Requirements -> Test Map (D-numbers)

| D | Behaviour | Test Type | Automated Command | Exists? |
|---|-----------|-----------|-------------------|---------|
| D-10, D-20 | N->(0,0), T->(0,L); pure scale; known turn; 180°; inverse; null under the minimum; no mirroring; recomputed from L | unit | `npx vitest run lib/geometry/photo-guide.test.ts` | ❌ Wave 0 |
| D-12, D-20 | band half-width 0.2 L, stops 0/.3/.7/1 | unit | same | ❌ Wave 0 |
| D-10 (registration) | the photo's picked nose/tail land on the outline's nose/tail tips (screen rects within 1 px) at 1x, 4x, Wide View, Rotate | e2e | `npx playwright test e2e/photo-trace.spec.ts --project=desktop` | ❌ Wave 4 |
| D-11 | stays registered through zoom, Wide View, Rotate | e2e | same | ❌ |
| D-01 | camera is the leftmost toolbar button; every other button's position unchanged (with and without the ghost) | e2e | `e2e/viewer-toolbar.spec.ts`, `e2e/template-toolbar.spec.ts`, `e2e/outline-ghost.spec.ts` (updated) | ✅ update |
| D-02, D-17 | menu row order and with-no-photo menu; shooting line before a photo; length note shows the live length in Imperial and Metric | e2e | `e2e/photo-trace.spec.ts` | ❌ |
| D-03 | chip text, trimmed on a phone, only while a photo is in | e2e (desktop + iphone) | same | ❌ |
| D-04, D-05, D-06, D-07, D-08 | pick view opens after a file; bar, chips, hints by pointer; markers by tap then drag; level lines and stringer present; loupe visible while dragging; D-08 strings | e2e (desktop, and touch on `android`) | same | ❌ |
| D-09 | Pick Again pre-places picks; Cancel keeps old picks; Cancel on first pick discards | e2e | same | ❌ |
| D-13 | Slate shows the photo unflipped (screenshot compares pixel sample of photo corner colour vs fixture) | e2e | same (theme switch) | ❌ |
| D-15 | photo on VIEWER, WINGS close-up and whole-board; absent on GUIDE tab, `/`, the rack, other pages | e2e | same | ❌ |
| D-16 | survives a hop to ROCKER and back; gone after reload; gone after opening another board; gone after Remove; blob revoked (the url no longer fetches); `localStorage` and `shaper-open-board` hold no `blob:` | e2e + unit | `e2e/photo-trace.spec.ts`; `lib/photo-isolation.test.ts` (each `apply*` calls the drop) | ❌ |
| D-18 | no import of the store from save/export/print/Shop/server code; snapshot, board-file, open-board JSON contain no `blob:`; `DesignSnapshotFields` keys unchanged | unit | `npx vitest run lib/photo-isolation.test.ts lib/models` | ❌ Wave 0 |
| D-18 | no network request carries the photo (Playwright `page.on('request')` shows no non-blob request for it) | e2e | `e2e/photo-trace.spec.ts` | ❌ |
| D-19 | privacy paragraph present; no heading moved | unit | `npx vitest run lib/legal` | ✅ extend |
| D-21 | touch box 44x44 on the camera on a coarse pointer; no layout change at 820 | e2e | `e2e/touch-sizing.spec.ts`, `e2e/phone-chrome.spec.ts`, `e2e/phone-layout.spec.ts`; plus the new spec | ✅ + ❌ |
| D-21 | board lock: new photo controls carry `data-lock-exempt` | unit | `components/design/board-lock-scope.test.ts` (add the new files to `LOCKABLE_FILES`) | ✅ extend |
| D-22 | GUIDE-words unaffected | unit | `npx vitest run components/guide lib/geometry/guide-pages.test.ts` | ✅ |
| (StrictMode) | tracer on a production build | e2e:prod | `npm run test:e2e:prod` (new `e2e/prod/photo-trace.spec.ts`) | ❌ |

### The new e2e spec (item 8)

- **Fixture:** a tiny PNG generated by the test (or committed under `e2e/fixtures/`), a made-up board silhouette with a clearly marked nose and tail and a turned variant; NEVER a real photo.
- **Drive:** `page.setInputFiles('input[type=file]', fixture)` on the always-mounted hidden input; the pick view's two picks by `page.mouse` (desktop) and by CDP touch (`Input.dispatchTouchEvent`, the helpers `pinch` and `swipe` at e2e/viewer-zoom.spec.ts:568-593 are file-local, copy them) on `android` (Chromium). The `iphone` project (WebKit) covers layout, taps and the menu; pinch cannot be driven there (A7).
- **Projects:** `desktop` and `iphone` as the minimum, `android` for pinch. Use `PW_PORT` when `npm run dev` already holds 3000.
- **Checks:** registration within 1 px at 1x/4x/Wide View/Rotate; opacity slider changes the `<g>`'s opacity; Crop toggle toggles the mask; Show/hide; Remove clears the DOM and revokes; no photo in print previews (open Print Template and assert no photo element), the rack, `/`, or after reload; `localStorage` clean.

### Specs that change or must stay green

- `e2e/viewer-toolbar.spec.ts`: upright phone TEMPLATE 3 -> 4 buttons, sideways iPhone 4 -> 5, desktop `expectedCount` 5 -> 6. The camera is last in DOM, so index-0 and corner-flush assertions hold; counts and contiguity checks change. [VERIFIED: earlier read]
- `e2e/template-toolbar.spec.ts`: `visibleToolbarNames` assumes `.at(-1)` is "Show fin placement" at rest (ghost when it shows). Filter the camera name or update.
- `e2e/outline-ghost.spec.ts` (~L216, ~L345): asserts the ghost is the LAST visible button and measures its 6 px gap to the previous button. Update for the camera.
- `e2e/template-sideways-readings.spec.ts`: the toolbar box grows by 40 dots on a sideways phone (feeds `topRightClearPx` and the Tail read-out slide). Re-check.
- `e2e/desktop-baseline.spec.ts`: re-record ONLY `outline-desktop-desktop-darwin.png` (precedent 261018-e6w); the other five baselines stay byte-identical. macOS-rendered, local only. The workflow in project memory: diff.png -> `--update-snapshots` -> re-run -> commit.
- Run unchanged but must stay green: `e2e/touch-sizing.spec.ts`, `e2e/board-lock-screens.spec.ts`, `e2e/phone-chrome.spec.ts`, `e2e/phone-layout.spec.ts`, `e2e/desktop-regression.spec.ts`. `e2e/viewer-zoom.spec.ts` L376-382 is ROCKER (unaffected).
- `components/viewer/toolbar-button.test.ts` (6-count pin) stays green only if the camera is in its own file.

### Sampling Rate

- **Per task commit:** the quick vitest command above plus `npx tsc --noEmit` and `npm run lint`.
- **Pure-maths tasks:** `npx vitest run lib/geometry/photo-guide.test.ts` after every edit.
- **UI tasks:** the new spec on `desktop` only (`PW_PORT=3105 npx playwright test e2e/photo-trace.spec.ts --project=desktop`), plus a screenshot saved under the quick folder's `pictures/` (1600-wide computer and an upright iPhone; Daylight and Slate; pick steps 1-3 and the menu) as the brief requires.
- **Per wave merge:** `npm test` and the touched e2e specs (the list above), both phone projects once.
- **Phase gate:** `npm run lint`, `npx tsc --noEmit`, `npm test`, the TEMPLATE/outline specs, the new spec on all three projects, `npm run test:e2e:prod`; read the full-suite EXIT line in its own call before any push (project memory: push gate on the suite's exit; never push).

### Wave 0 Gaps

- [ ] `lib/geometry/photo-guide.ts` + `photo-guide.test.ts`
- [ ] `lib/photo-isolation.test.ts` (leak walk + each `apply*` calls the drop + key-set pin)
- [ ] `components/outline/photo-guide-store.ts`
- [ ] Run the GUIDE tests once to confirm A5
- [ ] A tiny fixture generator for `e2e/fixtures/`

## Security Domain

Applicable (`security_enforcement` not seen set to false).

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | (not touched; free for everyone, D-14) |
| V3 Session Management | no | — |
| V4 Access Control | no | no lock look; view-only |
| V5 Input Validation | yes | Refuse non-images and `image/svg+xml` before reading; decode failure -> one-line message; cap the canvas at 3072; never trust the filename |
| V6 Cryptography | no | — |
| V12 Files and Resources | yes (client-side only) | Re-encode through canvas: drops EXIF GPS and camera data; never upload; revoke blob URLs |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| EXIF location/camera data leaking with a saved board | Information disclosure | Canvas re-encode drops all metadata (the same stance as the logo path, T-19-34); photo never enters a save; leak tests |
| Malicious SVG upload via `accept="image/*"` | Tampering / XSS | Refuse SVG by type; never use the raw upload in `<image href>`; the stored URL is a re-encoded JPEG blob |
| Photo reaching the server or the Shop | Information disclosure | Prop-only plumbing; import-walk test; network assertion in e2e |
| Object URL leak keeping the photo alive | Information disclosure | `dropTemplatePhoto()` revokes; e2e fetch of the old URL fails |
| Memory exhaustion by a huge image | Denial of service | Try/catch around decode; 3072 cap; never upscale |

## Sources

### Primary (HIGH confidence, read this session)
- `.planning/phases/23-.../23-CONTEXT.md`, `23-BRIEF.md`; `.planning/sketches/028-photo-trace/README.md`, `index.html`, and pictures `desktop-C-step2.png`, `desktop-C-step3.png`, `phone-C-step3.png`, `desktop-C-step3-menu.png`
- `components/outline/outline-viewer.tsx`, `outline-frame.ts`, `outline-editor.tsx`, `wings-panel.tsx`, `wing-close-up.tsx`, `wing-view-layout.ts`, `outline-controls.tsx`
- `components/viewer/toolbar-button.tsx`, `zoom-viewport.tsx`; `components/ui/slider.tsx`, `dialog.tsx`; `components/design/edit-hold.tsx`, `board-lock-scope.tsx` and test, `design-store.tsx`, `use-viewer-media.ts`
- `components/rocker/blank-picker-dialog.tsx` (L110-120), `components/brand/logo-picture.ts`, `brand-logo-row.tsx`
- `lib/geometry/units.ts`, `measure-display.ts`, `outline.ts`; `lib/models/design-snapshot.ts`
- `app/privacy/page.tsx`, `content/legal/privacy.md`, `lib/legal/shop-paragraphs.test.ts`, `documents.test.ts`
- `next.config.ts`, `proxy.ts`, `playwright.config.ts`, `playwright.prod.config.ts`, `vitest.config.ts`
- `e2e/viewer-zoom.spec.ts` (pinch helpers), `viewer-toolbar.spec.ts`, `template-toolbar.spec.ts`, `outline-ghost.spec.ts`, `template-sideways-readings.spec.ts`, `touch-sizing.spec.ts`, `privacy.spec.ts`
- Project memory `shaper-dialog-inside-menu-typing`

### Secondary (MEDIUM confidence)
- MDN: `image-orientation`, `createImageBitmap`, `URL.revokeObjectURL`
- W3C csswg archive and WebKit patch (2020-04-06) for canvas EXIF

### Tertiary (LOW confidence, validate in the browser)
- WebKit bug threads and forum posts on iOS HEIC/JPEG conversion and WebKit bug 303803; blog posts on iOS canvas size limits

## Plan and wave split (suggested)

| Plan | Wave | Content | Proves |
|------|------|---------|--------|
| 23-01 | 1 | `photo-guide.ts` + tests; `photo-guide-store.ts`; `lib/photo-isolation.test.ts` skeleton; privacy paragraph + pin test | D-10, D-12, D-16, D-18, D-19, D-20 |
| 23-02 | 2 | **Tracer:** `photo-load.ts`; `photo` prop on `OutlineViewer` (layer, mask, fill none); Camera button + hidden input + MINIMAL two-click pick dialog; drop calls in the three `apply*` fns; tracer e2e (desktop) | D-01, D-10, D-11, D-16 |
| 23-03 | 3 | Full pick view: zoom row, markers drag, level lines, stringer, loupe, wording, Cancel rules | D-04..D-09 |
| 23-04 | 3 | Popover menu, chip, see-through slider (no-op hold), Crop mask, Show/Remove, lock-exempt, phone chip trim | D-02, D-03, D-12, D-13, D-17, D-21 |
| 23-05 | 4 | WINGS close-up and whole-board, spec updates and desktop baseline re-record, new full spec, prod spec | D-15, D-01 specs |

Plans 03 and 04 touch different files (pick dialog vs popover/chip) and can run together after 02. Opus executors for 02-04 (UI/geometry), sonnet for the spec updates in 05 (per the founder's model policy).

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, nothing new; versions read from `package.json`/node_modules.
- Architecture: HIGH, every seam (content group, toolbar order, chokepoints, hold context, lock test) read in the code.
- Maths: HIGH, a similarity transform; the tests are hand-checkable.
- Image decode and iOS limits: MEDIUM, from bug threads; mitigated by the 3072 cap and a failure message.
- Pitfalls: HIGH for in-repo ones, MEDIUM for Safari ones.

**Research date:** 2026-12-18
**Valid until:** 2027-01-17 (stable; the repo changes faster than the browser APIs, re-read the toolbar and `design-store.tsx` line numbers when editing)

# Phase 23 brief: Trace a template from a board photo (the founder, 2026-12-18)

Build the winner of sketch 028 on the TEMPLATE page.

- **Branch:** `photo-trace`, in the main checkout `/Users/kontoes/Code/shaper`.
- **Do not push.** The founder looks at it first.

## Read first
- `.planning/todos/pending/2026-12-18-trace-a-template-from-a-board-photo.md`. Every ruling is at the foot of the file.
- `.planning/sketches/028-photo-trace/README.md` (winner C and its Decision section) and `index.html` (its working code for the transform, the pick view, the loupe and the level lines).
- The sketch's pictures, in `.planning/sketches/028-photo-trace/pictures/`:
  - `desktop-C-step1.png`, `desktop-C-step2.png`, `desktop-C-step3.png`
  - `phone-C-step1.png`, `phone-C-step2.png`, `phone-C-step3.png`
  - `desktop-C-step2-twin.png`, `phone-C-step2-twin.png`, `desktop-C-step3-menu.png`, `phone-A-step3-menu.png`
  - the `*-slate.png` pictures
- The `.claude/skills/sketch-findings-shaper` skill.
- The real code: `components/outline/outline-viewer.tsx`, `outline-editor.tsx` and `outline-controls.tsx`, the viewer toolbar (Rotate, Print Template, drag points, Wide View, fin placement, zoom row), and `components/design/design-store.tsx`.

## The winner

### 1. The Camera button
A lucide `Camera` button sits at the **left end** of the TEMPLATE viewer's toolbar row; nothing that already exists moves. It is drawn on a phone too, and shows a small dot when a photo is in.

It opens a **Photo Guide** menu:
- Upload Photo… (Replace Photo… once a photo is in)
- Pick the Tips Again
- Show Photo (a toggle)
- Crop to This Board (a toggle)
- See-through (a slider, 35% to start, Faint … Solid)
- Remove Photo
- the length note: "Set this board's length to the board in the photo first (it is 7'2" now). The tips you pick land on this board's tips, and that is what makes the sizes true."
- the privacy line: "The photo stays on this device only and is never saved with the board."

With no photo yet, the menu holds only Upload and the two notes. Upload is a real `<input type=file accept="image/*">`.

### 2. The full-screen Pick the Tips view
It opens after a file is chosen, and again from Pick the Tips Again.
- **Bar:** Cancel / PICK THE TIPS / Done.
- **Markers:** 1 NOSE and 2 TAIL chips, and numbered crosshair markers you place and drag.
- **Zoom:** pinch, the scroll wheel, and −/×N/+ buttons, with panning.
- **Lines:**
  - A dashed stringer line runs between the markers.
  - A long horizontal **level line** runs through EACH marker. It is thin ink on a light halo, so it reads on white and on a dark resin tint, and it is the same on every tail (pin, round, squash, swallow). On a swallow, the shaper lines it up with both tail points and the stringer shows where the tail ends.
- **Loupe:** ×6, straight above the finger or cursor while a marker is being placed or dragged. It carries the level line and the stringer.
- **Wording, one set for every tail:**
  - "Tap the nose tip", then "Tap the end of the tail, on the stringer" to place.
  - "Slide 1 onto the nose tip" / "Slide 2 onto the end of the tail, on the stringer" while dragging.
- **Zoom hint:** "Scroll or use + to zoom in on a tip; drag the photo to move it." On touch: "Pinch to zoom in on a tip; two fingers move the photo."
- **Foot:** the length note and the privacy line.

### 3. Done
The photo sits **behind** the template drawing.
- It is turned straight along the picked stringer, then scaled and moved so the two picked tips land exactly on the design's nose tip and tail tip.
- The viewer draws the WHOLE board, both halves with the stringer down the middle, so the whole photo shows under it. Nothing is mirrored.
- **Crop to This Board** (on by default) fades the photo outside a band about 0.4 × the board's length wide, centred on the stringer. A maker's product shot with the deck, side and bottom views side by side then shows only the picked board.

### 4. The chip
A small chip on the viewer reads `Photo · 35% · eye · ×` (hide/show and remove). On a phone it is trimmed so it clears the tail.

## Rulings
- **Browser only.** The photo is a temporary upload, held in this browser only. It is NEVER:
  - sent to the server or any network;
  - in a saved board, a board file (.json or .brd), the Shop, or the open-board localStorage copy (`shaper-open-board`);
  - in any export (DXF, STL, XYZ, STEP, .brd);
  - in undo/redo history, if that would serialise it.
- **Never printed.** The Full Sized Template, Paper Saver, Overview Sheet and order form must not include it.
- **Slate (dark) shows the photo exactly as it is.** No flip and no key-out.
- **The see-through slider stays.**
- **How long the photo lives: decide it and state it in the plan.** The suggestion is that it stays while the shaper moves between design pages and while the same board is open, and is dropped on reload, on opening or starting another board, and on Remove. It is held as an object URL in a React context or module store outside the design state, and the URL is revoked when dropped. Flag the decision for the founder's look.

## Rule 1, the maths
- **Where it lives:** the maths that turns two picked photo points plus the design's tip positions into rotate + scale + translate (and the inverse, if markers or the loupe need it) lives pure in `lib/geometry/`, e.g. `photo-guide.ts`, with unit tests. No formula goes in a component; the crop band's width comes from there too.
- **Store and re-fit:** store the picked tips in photo-pixel coordinates and recompute the transform from the board's current length on every render, so changing the length re-fits the photo to the tips.
- **Stay registered:** the photo must stay lined up with the outline through the viewer's own zoom, Wide View, and the Rotate turn to horizontal. Ideally the image sits inside the same SVG group or coordinate frame as the outline, so it follows for free.

## The rest
- **Screen switches:** follow CLAUDE.md's three: width picks the layout at 820, the pointer picks control size (44-dot touch boxes on coarse), and height picks short-screen behaviour.
- **Phone chrome:** follow its rules.
- **Look:** use the `--surf-*` tokens and the drafting grammar. Buttons are Title Case, as in `outline-controls`. Use the existing menu/popover primitives (Base UI via shadcn) the toolbar already uses where possible.
- **The pick view's footprint:** on a phone it fills the screen. On a computer it may be full-window too, as in the sketch.
- **The /privacy page:** add one sentence saying a template photo never leaves the device. Draft it and flag it for his words.
- **No GUIDE card**, unless the GUIDE-words test (`18-GUIDE-WORDS` / its test) demands one for a new viewer control. Check it.
- **Write-up:** a plain-English summary for the founder, who is a shaper.

## Gate (scoped)
- `npm run lint`, `npx tsc --noEmit` and `npm test`.
- The TEMPLATE/outline e2e specs.
- A NEW e2e spec that drives upload → pick (zoom) → Done → hide → remove, on desktop and one phone profile. Use a small generated test image under `e2e/fixtures/`, drawn by the test or a committed tiny PNG of a made-up board. NEVER a real photo.
- `npm run test:e2e:prod`, or its relevant specs.
- Review pictures for his look, before anything is merged or pushed:
  - a computer at 1600 wide and an upright iPhone;
  - Daylight and Slate;
  - steps 1 to 3 and the menu.
  - Save them under the quick folder's `pictures/`.

## Hard rules
- **No secrets:** never read or name any `.env*` file.
- **Paths:** never `cd` into subfolders. Use absolute paths and `git -C`.
- **Staging:** stage files by name. Never stage `marketing/README.md`, `brand/inter/dtf-shirt/` or `marketing/email/`.
- **Photos:** never commit a real photo.
- **Commits:** end each message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **The dev server:** the founder may have a dev server running. The suite's own server starts on port 3100 (`PW_PORT=` to change it). If the `next dev` lock collides, use `PW_PORT` and a separate port, and see the memory notes in `CLAUDE.md`.

## Confirmed by the founder (2026-12-18) — locked
- **How long the photo lives:**
  - It stays while the shaper moves between design pages on the same board.
  - It is gone after a reload, and when another board is opened or started.
  - Remove Photo drops it too.
  - He will judge the feel at his look.
- **Where it can never go:**
  - Not the server, saved boards, board files, the Shop, any printout or any export.
  - A test fails if it ever leaks into the board's saved data.
- **Privacy page:** one drafted sentence saying a template photo never leaves the device, for him to reword.

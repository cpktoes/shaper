# Phase 23: Trace a Template from a Board Photo - Context

**Gathered:** 2026-12-18
**Status:** Ready for planning

<domain>
## Phase Boundary

On TEMPLATE, a shaper uploads a photo of a real board taken from above and marks its nose tip and tail tip. The app turns the photo straight along that stringer and scales it so the two marks land exactly on the design's nose and tail tips. The photo then sits see-through under the outline as a guide for tracing a new template. It is on the computer and on the phone, it lives on the shaper's device only for the visit, and it is never saved, shared, exported or printed.

The design was settled in sketch 028: winner C, with A's full-screen pick view. `23-BRIEF.md` holds the full brief and is part of this context.

Out of scope here: the side (rocker) view in a photo guiding ROCKER (an idea, deferred), and any Pro lock (D-14).

</domain>

<decisions>
## Implementation Decisions

### The button and its menu (sketch 028 winner C)
- **D-01:** **The Camera button.** A lucide `Camera` button sits at the LEFT end of the TEMPLATE viewer's toolbar row. Nothing already on the toolbar moves (the founder: "Button looks good"). It is drawn on a phone too, and a small dot shows when a photo is in.
- **D-02:** **The Photo Guide menu, in order:**
  - Upload Photo… (Replace Photo… once a photo is in)
  - Pick the Tips Again
  - Show Photo (a toggle)
  - Crop to This Board (a toggle, on by default)
  - See-through (a slider, 35% by default, labelled Faint … Solid)
  - Remove Photo
  - the length note: "Set this board's length to the board in the photo first (it is 7'2" now). The tips you pick land on this board's tips, and that is what makes the sizes true." The length is the board's live length, in the shaper's own system.
  - the privacy line: "The photo stays on this device only and is never saved with the board."
  
  With no photo yet, the menu holds only Upload Photo…, the shooting line (D-17) and the two notes.
- **D-03:** **The chip.** A small chip on the viewer reads `Photo · 35% · [eye] · [×]`: the eye hides or shows the photo and the × removes it. On a phone it is trimmed so it clears the tail. It shows only while a photo is in.

### The pick view (sketch 028, A's view)
- **D-04:** **What opens it.** After a file is chosen, a full-screen Pick the Tips view opens. Pick the Tips Again opens it too.
  - **Bar:** Cancel / PICK THE TIPS / Done.
  - **Chips:** 1 NOSE and 2 TAIL.
  - **Markers:** numbered crosshair markers that are placed with a tap and then dragged.
- **D-05:** **Zoom and pan.**
  - Zoom by pinch, by the scroll wheel, and by −, a ×N readout and + buttons. The photo pans.
  - Hint on a computer: "Scroll or use + to zoom in on a tip; drag the photo to move it." On a touch screen: "Pinch to zoom in on a tip; two fingers move the photo."
- **D-06:** **The lines.**
  - A dashed stringer line runs between the two markers.
  - A long horizontal level line runs through EACH marker, right across the view. It is thin ink on a light halo, so it reads on white and on a dark resin tint.
  - The level line is the same on every tail: pin, round, squash and swallow. On a swallow, it rests on both tail points and the stringer shows where the tail ends (the founder: "the crosshairs should be the same on all tails").
- **D-07:** **The loupe.** A ×6 loupe sits straight above the finger or cursor while a marker is being placed or dragged. It carries the level line and the stringer line.
- **D-08:** **One wording for every tail shape.**
  - To place: "Tap the nose tip", then "Tap the end of the tail, on the stringer".
  - While dragging: "Slide 1 onto the nose tip" / "Slide 2 onto the end of the tail, on the stringer".
  - At the foot of the view: the length note and the privacy line.
- **D-09:** **Pick the Tips Again opens with the last two marks where they were left**, so the shaper nudges only the one that is off.
  - There is no dragging the photo or its marks on the drawing itself. The template's own drag points never compete with the photo.
  - Cancel keeps the previous picks.
  - Cancel on a first pick after an upload discards that upload.

### The guide on the drawing
- **D-10:** **Fitted to the tips.** After Done, the photo sits BEHIND the outline. It is turned straight along the picked stringer, then scaled and moved so the picked nose and tail land exactly on the design's nose and tail tips.
  - The viewer draws the whole board, both halves with the stringer down the middle, so the whole photo shows. Nothing is mirrored.
  - The picks are stored in the photo's own pixel coordinates. The fit is recomputed from the board's current length on every draw, so changing the length re-fits the photo to the tips.
- **D-11:** **Lined up through every view change.** The photo stays registered with the outline through the viewer's zoom, Wide View and the turn to horizontal (Rotate).
- **D-12:** **Crop to This Board.** It fades the photo outside a band about 0.4 × the board's length wide, centred on the stringer. A maker's product shot with the deck, side and bottom views side by side then shows only the picked board. It is on by default.
- **D-13:** **Slate shows the photo exactly as it is.** No flip and no key-out (the founder, 2026-12-18). The see-through slider stays.
- **D-15:** **The photo shows under the board on the VIEWER tab and on the WINGS tab**, both the tail close-up and the whole-board view, so a wing can be traced off the photo too. It never shows on the GUIDE cards, the rack, the Shop or any other page (the founder, 2026-12-18).

### Where the photo lives, and where it never goes (the founder, 2026-12-18)
- **D-16:** **How long it lives.**
  - It stays while the shaper moves between design pages on the same board.
  - It is gone after a reload, when another board is opened or started, and on Remove Photo. The founder will judge how this feels at his look.
  - It is held outside the design state entirely, and its object URL is revoked when dropped.
  - It is never written to localStorage, IndexedDB or the open-board copy (`shaper-open-board`).
- **D-18:** **Where it never goes.**
  - Not to the server or any network request.
  - Not into a saved board, a board file (.json or .brd), the Shop, the undo/redo history, any export (DXF, STL, XYZ, STEP, .brd) or any printout (Full Sized Template, Paper Saver, Overview Sheet, order form, one long sheet).
  - A test fails if it ever enters the board's saved data. Exact wording in `23-BRIEF.md`.
- **D-19:** **The /privacy page** gains one sentence saying a template photo never leaves the device. Draft it, and flag it for the founder's own words.

### Free or Pro
- **D-14:** **Free for everyone in this phase, signed in or not**, with no lock look. Whether it becomes Pro is decided in the Turn on Pro milestone, v1.8 (the founder: "Decide at v1.8").

### Shooting advice
- **D-17:** **One line in the menu, under Upload Photo…:** "Best from straight above and well back — a close or angled shot bends the outline." It shows before a photo is chosen. It is not in the pick view and there is no other warning (the founder, 2026-12-18).

### Rules carried in
- **D-20:** **Rule 1.** The maths that turns two picked photo points and the design's tip positions into rotate + scale + translate lives pure in `lib/geometry/` (e.g. `photo-guide.ts`), with unit tests. That includes the inverse, if the markers or the loupe need it, and the crop band's width. No formula goes in a component.
- **D-21:** **The screen switches.** Follow CLAUDE.md's three: width picks the layout at 820, the pointer picks control size (44-dot touch boxes on a coarse pointer), and height picks short-screen behaviour.
  - Follow the phone chrome rules.
  - Use the `--surf-*` tokens and the drafting grammar of the sketch-findings-shaper skill.
  - Buttons are in Title Case, as in `outline-controls`.
- **D-22:** **No GUIDE card**, unless the GUIDE-words test demands one for a new viewer control.

### Claude's Discretion
- How large a photo is kept in memory. Downscaling a very large photo on load is fine if the tips stay accurate to well under 1/16" on the board. iPhone HEIC arrives as JPEG through the file input in Safari; anything unreadable gets a plain one-line message.
- On a computer, the pick view may fill the window, as in the sketch, or be a large dialog over the page.
- The exact loupe size, the line weights and the marker drawing, within the sketch's look.
- Which existing menu/popover primitives (Base UI via shadcn) to reuse for the menu and the slider.

### Folded Todos
- **Trace a template from a board photo** (`.planning/todos/pending/2026-12-18-trace-a-template-from-a-board-photo.md`, ui/minor). It is the source of this phase, and every ruling at its foot is carried into the decisions above. Close it when the phase is complete.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### The design
- `.planning/phases/23-trace-a-template-from-a-board-photo/23-BRIEF.md` — the full brief: the winner, the wording, the rulings, the gate and the hard rules.
- `.planning/sketches/028-photo-trace/README.md` — the sketch's question, its variants and the Decision section (the founder's picks of 2026-12-18).
- `.planning/sketches/028-photo-trace/index.html` — working code for the tip-to-tip transform (`tipsMatrix`), the pick view, the loupe, the level lines, the crop band and the chip.
- `.planning/sketches/028-photo-trace/pictures/` — `desktop-C-step{1,2,3}.png`, `phone-C-step{1,2,3}.png`, `desktop-C-step2-twin.png`, `phone-C-step2-twin.png`, `desktop-C-step3-menu.png`, `phone-A-step3-menu.png`, and the `*-slate.png` pictures.
- `.planning/todos/pending/2026-12-18-trace-a-template-from-a-board-photo.md` — the idea, and the founder's rulings at its foot.

### Project rules
- `CLAUDE.md` — Rule 1 (geometry in `lib/geometry/`, pure and tested), Rule 2 (units through `lib/geometry/units.ts`), the three screen switches, phone chrome, and the database and push rules.
- `.claude/skills/sketch-findings-shaper/SKILL.md` and its `references/` — the drafting grammar, board orientation (Rotate), and phone chrome.

</canonical_refs>

<code_context>
## Existing Code Insights

### Integration Points
- `components/outline/outline-viewer.tsx`: the TEMPLATE drawing (about 1,500 lines), its toolbar row (Rotate, Print Template, drag points, Wide View, fin placement) and its zoom row. The photo goes inside the same coordinate frame as the outline, so zoom, Wide View and Rotate carry it for free.
- `components/outline/outline-editor.tsx`: hosts the VIEWER / WINGS / GUIDE tabs. Tab state is view state, never saved; the WINGS whole-board view is kept here in the same way. That is the model for keeping the photo outside the design state.
- `components/outline/wings-panel.tsx` and `wing-close-up.tsx`: the WINGS tab draws the board with `OutlineViewer` too (D-15).
- `components/design/design-store.tsx` and `lib/models/open-board.ts`: the shared board state and the open-board localStorage copy. The photo must never enter either (D-16, D-18).
- `components/print-sheets/` and `lib/export/`: the printouts and the exports. The photo must not reach them (D-18).
- `app/privacy/page.tsx`: the one-sentence addition (D-19).
- `e2e/template-toolbar.spec.ts`, `outline-ghost.spec.ts`, `guide-template.spec.ts`, `template-sideways-readings.spec.ts`: the TEMPLATE specs that stay green. A new spec covers upload → pick (zoom) → Done → hide → remove on a computer and on one phone.

### Established Patterns
- **View state:** state that is never saved lives in the editor or a context beside the design store, as the WINGS whole-board view and TEMPLATE's tab do.
- **Adding toolbar buttons:** a new button moves nothing that exists (sketch 028; the ROCKER top-view button did the same).
- **Privacy:** a /privacy sentence for a new data path is a precedent from Phase 19 (D-18) and the board files quick task.

</code_context>

<specifics>
## Specific Ideas

- **What gets uploaded.** The uploads will mostly be makers' studio product shots (the founder's five examples, 2026-12-18): a white background with two or three views of one board side by side (deck, a thin side view, the bottom with fins), boards upright and nearly straight, tinted resins, stringers and carbon strips, and maker logos. Crop to This Board exists for exactly these.
- **Testing.** The founder will try his own photos on his phone. Use a test image made for the job, never a real photo.

</specifics>

<deferred>
## Deferred Ideas

- **Photo tracing for ROCKER.** The side view in the same photos could later guide ROCKER the same way. It is an idea, not asked for.
- **Free or Pro** — decide in v1.8 (D-14).

### Reviewed Todos (not folded)
- Quad and five-fin setups in a .brd; belly bottoms and symmetrical rails in the .brd import; building the Pro files on the server; the iPhone board-file preview stall. Each matched on shared keywords only. None is about photo tracing.

</deferred>

---

*Phase: 23-trace-a-template-from-a-board-photo*
*Context gathered: 2026-12-18*

---
sketch: 028
name: photo-trace
question: "Where does a photo of a board live on the TEMPLATE page so a shaper can trace a new outline over it — a camera in the viewer's corner toolbar with a menu and a full-frame pick view (A), a Photo Guide row at the top of the sidebar with the tips tapped straight on the viewer (B), or the camera plus a chip on the viewer (C) — and how are the nose and tail tips picked precisely enough on a phone?"
winner: "C, with A's full-screen pick view; Slate keeps the Flipped photo; the camera button stays at the toolbar row's left end"
tags: [template, viewer, photo, trace, upload, toolbar, sidebar, popover, zoom, loupe, level-line, crop, privacy, phone, themes, units]
---

# Sketch 028: Trace a template from a board photo

## The ask (the founder, 2026-12-18)
From the to-do `.planning/todos/pending/2026-12-18-trace-a-template-from-a-board-photo.md`: a shaper often has a board in
hand, or a photo of one, and wants a template that follows it. A new button with a camera uploads a photo taken from above;
the shaper taps the **nose tip** and the **tail tip**; those two points set the stringer line, so the app turns the photo
straight along it and scales it so the two tips land exactly on the design's tips. The photo then sits **see-through
behind the template drawing** as a guide. The same button hides, shows and removes it, and a plain note says the design's
length must be set to the board in the photo, or the sizes won't be true.

### His rulings during the sketch (2026-12-18)
1. The photo is kept **in this browser only**, a temporary upload, never saved with the board or to an account. One line
   says so under the button or menu: *"The photo stays on this device only and is never saved with the board."*
2. **A See-through slider in every variant** (35% to start). B's fixed 35% is gone.
3. **Picking the tips zooms.** Every pick step has pinch and scroll-wheel zoom with panning, and A and C add a loupe.
4. The viewer shows the **full outline** with the stringer down the middle, and the photo shows **the whole board** under
   it. There is no Whole / Fold option and no mirrored half.
5. **The photo never prints.** It is a guide on the screen only. Print Template, the order form, the Full Sized Template
   and the .brd export are unchanged.

He then sent five examples of what shapers will really upload: **makers' product shots**, not snapshots on a shop
floor. They have a white studio background with a soft shadow under each board, and two or three views of the same board
side by side (the deck, sometimes a thin side view, the bottom with its fin boxes). The boards stand nose up and almost
dead straight (under about 2°), each taking 70–90% of the picture's height, in square (2000 × 2000) and portrait
(600 × 800) pictures. They have tinted resin, pin lines, stringers or carbon strips, and maker logos. The sketch was
redrawn to match that, and three things follow from it: Upload really works on his phone, the two tips choose **which**
board in the picture is the guide, and the photo is softly cropped to that board.

## Decision (the founder, 2026-12-18)
*"C with A's pick view. Dark = stay as is. Tails, a swallow tip needs a good horizontal crosshair to line up with the tips
and judge where the stringer would end. Button looks good."*

- **C wins**, picking in A's full-screen pick view (as C already did). It is starred in the bar.
- **Dark stays as is**: on Slate the photo keeps the **Flipped** treatment. White keyed out and As is stay in the bar for
  comparison only.
- **The button looks good**: the camera stays where it is, at the toolbar row's left end.
- **A level line for the tips.** Each placed marker in the pick view now carries a long horizontal line across the whole
  view at its height: 1.1 dots of ink on a 3.4-dot halo of the ground colour, so it reads on a white background and on a
  dark resin tint.
  - On a swallow, the shaper slides 2 until the line touches both tail points. The dashed stringer line shows where the
    tail ends on it.
  - The nose marker gets the same line, which helps line up a round nose too.
  - The ×6 loupe carries the level line edge to edge, and the stringer's own dashed line through its centre (vertical
    until both tips are in).
  - The loupe now sits straight above the finger, so the line stays clear either side of the tip, and a swallow's two
    points stay in view.
- **The tail prompt in the pick view.** For a squash, a swallow or the shaper's own photo it reads *Slide 2 until the
  line touches both tail points, on the stringer*. A round or pin tail reads *Slide 2 onto the tail tip and let go*.
- **New pictures.**
  - `desktop-C-step2-twin.png`: the amber twin's swallow being placed. The line touches both points.
  - `phone-C-step2-twin.png`: the same on an iPhone.
  - `desktop-C-step2-twin-slate.png`: the same on Slate.
  - Every other step-2 picture was re-taken with the loupe in its new place.

## What the live TEMPLATE screen does today (screenshots of www.shaperassistant.com, 2026-12-18)
- **The viewer draws the whole board**: both halves of the outline, the stringer as the middle line (`16 4 4 4`), station
  lines at 12" from each end, the widepoint line, input chips in the left gutter, outputs on the right rail. The drag
  points sit on the left half only (`outline-viewer.tsx`, `CONSTRUCTION_SIDE`). So a whole-board photo sits under the
  whole outline with nothing to mirror.
- **Rotate is the corner button** of the floating toolbar row at the viewer's top right (`ViewerToolbar`,
  `flex-row-reverse`). Reading leftwards from the corner: Rotate · Print Template · drag points · Wide view · fin placement,
  with the zoom row (− · 1x · + · full screen) under it. On a phone, Rotate and Wide view are not drawn, so the row reads
  fin placement · drag points · Print Template.
- The phone stacks the drawing (pinned, 66% of the height) over the Template Builder controls under a 48-dot top bar.

## How to View
open .planning/sketches/028-photo-trace/index.html

The bar picks:
- **Variant**: A, B or C.
- **Theme**: Daylight or Slate.
- **Frame**: Auto (below 820 dots wide you get the phone layout), or Phone (a 390 × 844 frame on a computer).
- **Board length**: *Set to the photo's board* (the founder's rule, the default) or *Left at 6'2"*, to see what a wrong length
  does.
- **Stand-in photo**: one of three made-up product shots.
- **Photo on Slate**: Flipped, White keyed out, or As is (see below).

The second row holds the **Step** strip, `1 Upload · 2 Pick the tips · 3 Trace`. A step button puts the flow into that
step's picture state, using the chosen stand-in.

URL parameters: `?variant=B&step=2&theme=slate&frame=phone&photo=twin&dark=key&len=board&crop=0&menu=1&bare=1`.
`step` is 1, 2 or 3. `photo` is `egg`, `twin` or `short`. `dark` is `flip`, `key` or `plain`. `crop=0` switches off A's
crop. `menu=1` opens the camera menu at step 3 (A and C). `bare=1` hides the bar.

**It really works.** *Upload Photo…* (A and C: in the camera menu; B: in the Photo Guide row) opens the device's own
picture chooser, through a real `<input type="file" accept="image/*">`. The picture is read in the browser and never
sent anywhere. So the founder can open the sketch on his phone and use his own product shots. Once a picture is in:
- **Placing the tips.** In A and C's pick view, a tap or a drag places the next tip and a drag moves a placed one, with
  the loupe under the finger while you drag. In B, you tap on the viewer.
- **Zooming.** Pinch, the scroll wheel, or the − / + buttons zoom in, and a drag pans the photo.
- **Done** (A, C), or the second tap (B), turns and scales the photo with a real rotate + scale + translate worked out
  from the two points.
- **Hide, show and remove** all work, and so does the slider.

The page loads Inter from Google Fonts, but no picture ever leaves the device.

## The stand-in photos (drawn, no real photo)
Each stand-in is drawn on a canvas in the page in the style of his examples: a white studio sweep, a soft drop shadow,
and a floor shadow under each tail. The views stand nose up with tilts of 0.4°–1.6°. The outlines are the app's own
`buildOutline` on its presets. The side view is a simple stand-in curve, not the app's rocker. The maker's mark,
**SALTMARROW**, is made up.

| Stand-in | Board (preset) | Picture | Views | Look |
|---|---|---|---|---|
| Blue mid-length egg (default) | Mid-length, 7'2", round tail | 1600 × 1600 | deck · side · bottom | pale blue resin, darker lap, navy pin line, wood stringer, single box + side bites |
| Amber twin | Fish, 5'8", swallow | 1200 × 1600 (portrait) | deck · bottom | two-tone: amber rail band, pale panel, brown pin line, dark stringer, twin boxes |
| White shortboard | Shortboard, 6'2", squash | 1600 × 1600 | deck · side · bottom | white/clear, carbon strip, grey pin line, thruster boxes |

The design on TEMPLATE is the app's Shortboard. With **Board length → Set to the photo's** it is drawn at the photo board's
length (7'2", 5'8" or 6'2"), as the founder's note asks. The step pictures place the tips on the **deck** view.

## Variants
- **A — Camera in the viewer's corner toolbar.**
  - **Where the camera sits.** lucide `Camera` joins the toolbar row. It is **appended**, so it lands at the row's
    far-left end, not right beside Rotate: that is the app's rule for a new toolbar button (P-3: nothing that exists
    moves). It would sit straight beside Rotate only by moving Print, drag points, Wide view and fin placement one slot
    each. On a phone it is the row's left end too.
  - **The menu** is a popover under the toolbar (under the zoom row on a computer), right-aligned with it. It holds:
    - *Upload Photo…* (it reads *Replace Photo…* once a photo is in);
    - *Pick the Tips Again*;
    - *Show Photo* (a switch);
    - *Crop to This Board* (a switch, A only, for the comparison);
    - *See-through* (a slider, 35%, with *Faint* and *Solid* at its ends);
    - *Remove Photo*;
    - the length note and the privacy line.
  - **With no photo yet**, the menu holds only Upload and the two notes.
  - **While a photo is in**, a small dot on the camera says so, since nothing else on the viewer does.
  - **Picking** happens in a full-frame pick view, *Pick the Tips*: Cancel · Done at the top, then the `1 Nose` / `2 Tail`
    chips and one line of instruction, the photo large, − 1x + at the bottom right, and the length note at the foot.
    - Two numbered crosshair markers, *1 NOSE* and *2 TAIL*.
    - A dashed stringer line drawn through both once they are placed.
    - A **loupe** (×2 over the stage's own zoom) straight above the finger while a tip is being placed or dragged.
    - A **level line**, a long horizontal line across the view at each placed tip, added after the decision.
- **B — A Photo Guide row at the top of the Template Builder sidebar.**
  - **The row** is a camera heading (*PHOTO GUIDE*), then *Upload Photo…* / *Replace Photo…* (with a thumbnail), an eye
    toggle and a bin, a *See-through* slider beneath (ruling 2), the length note and the privacy line.
  - **On a phone** the row is the first thing under the drawing.
  - **Picking happens on the viewer itself.** The raw photo appears under a faint dashed copy of the outline, with a
    one-line prompt and Cancel: *Tap the nose tip*, then the tail prompt. The viewer's own zoom row zooms the photo while
    picking (it shows on a phone only then), with pinch, wheel and pan as well. The second tap **snaps** the photo
    straight and sized in a 0.75 s move, and it settles at 35%.
- **C — Both places.**
  - **The camera and its menu** are as in A, without the crop switch: C always crops.
  - **After picking**, a chip sits on the viewer: `Photo · 35% · [eye] · [×]`.
    - On a computer it sits at the bottom right.
    - On a phone it is trimmed to `Photo 35% · eye · ×` (no glyph, no dots) to fit the bottom-right corner clear of the
      tail. Its eye and × draw 34 wide with a 44-dot touch box.
    - *Photo · 35%* opens the camera menu.
  - **Picking uses A's pick view**, for three reasons:
    1. On a phone the viewer is about 380 × 480 and already carries the toolbar, the chips, the drag points and the
       outline, all of which sit over the very tips you need to see. The pick view gives the photo the whole frame.
    2. A finger covers the point it is placing, and only a loupe shows what is under it. On the viewer, a loupe would
       fight the drawing for room.
    3. A separate view makes Cancel and Done plain, and it lets the shaper fine-tune both points before anything moves.

    B is quicker for a straight product shot, but its first tap is final, and the faint outline over the photo makes
    the tail harder to see.

## The maths (Rule 1: this belongs in `lib/geometry/`, with tests)
Board space is the design's own millimetres: x across (the stringer at 0), and y from the nose tip (0) to the tail tip
(L). The picked nose pixel N goes to (0, 0) and the tail pixel T to (0, L):

- the scale is `s = L / |T − N|`;
- the turn is `θ = 90° − atan2(T − N)`;
- the photo's matrix is `a = d = s·cos θ`, `b = −c = s·sin θ`, `e = −(a·Nx + c·Ny)`, `f = −(b·Nx + d·Ny)`.

It is `tipsMatrix()` in the page, then multiplied by the viewer's own board-to-screen matrix. Because the photo is drawn in
board space, it would turn with the board under Rotate. (Rotate is drawn in the sketch but does nothing.) For these
product shots the turn comes out under 2°, but it is kept: a phone snapshot can be crooked.

**How precise the picking is** (worked out on the phone frame, the 7'2" egg in its 1600 square). At 1x the board is about
295 dots tall, about 3.4 dots to the inch, so a 7-dot thumb slip is about 2". At 3x with the ×2 loupe it is about 20 dots
to the inch, so the same slip is about 0.35".
- A slip along the stringer changes the scale by the slip ÷ the length: 0.5" on 86" is 0.6%, about 1/8" on a 21" width.
- A slip across the stringer turns the photo by the slip ÷ the length: 0.5" on 86" is 0.33°, and the far tip moves 1/2".
- So zooming in matters most at the tail. That is where the tip has no point on a squash or swallow.

**The tail prompt** follows the tail:
- A round or pin tail reads *Tap the tail tip*.
- A squash or swallow reads *Tap the end of the tail on the stringer*.
  - In the pick view (A, C) the second line, and the line shown while 2 is being moved, reads *Slide 2 until the line
    touches both tail points, on the stringer* (the decision above).
  - B, which has no level line, keeps a second line: *A squash has no point: zoom in and tap where the stringer meets the
    tail's end.* / *A swallow has no point here: zoom in and tap the stringer on the line between its two tips.*
- The shaper's own photo (its tail unknown) always gets *Tap the end of the tail on the stringer*.

## Several boards in one picture: the tips choose, then a soft crop
After the snap, the picture's other views (the side view, the bottom) sit beside the guide board and clutter the drawing.
So the guide is softly cropped to the picked board: a band **0.4 × the design's length** wide, centred on the stringer,
fully shown across its middle 40% and fading to nothing over the outer 30% each side. This is an SVG mask in board space,
so it follows the board.
- On the 7'2" egg the band is 34" wide: the board's 21¼" and a faded sliver of the next view.
- B and C always crop. A has *Crop to This Board* so the founder can compare (`desktop-A-step3-crop-off.png`).
- Nothing crops along the length, so a nose or tail that hangs past the design's tips stays visible.

## The white background on Slate
At 35% the white studio background lays a grey band over Slate's dark canvas (`desktop-A-step3-slate-plain.png`). Two
fixes were tried, each made once in the browser when the picture loads:
- **Flipped (chosen).** Lightness is flipped with the hue kept (`L' = 1 − L`; each channel shifts by `255 − max − min`).
  White goes black and vanishes into the dark canvas. A pale blue board becomes a deep blue, amber a deep brown, and a
  white board near-black with its carbon strip light. The rail lap and pin line turn light, so **the photo board's edge
  reads as a bright line**, which is just what a tracer wants. It is the app's own Slate rule for pictures,
  `--surf-raster-filter: invert(1)` in `app/globals.css`, with the hue turned back so colours stay true. It suits every
  board colour.
- **White keyed out.** Near-white becomes see-through (a pixel's lowest channel from 252 down to 218 fades from clear
  to solid). The board keeps its own colour, but its soft drop shadow leaves a grey halo that blurs the edge
  (`desktop-A-step3-slate-key.png`). A white board would key out almost entirely, so it fails the third stand-in.
- Daylight draws the photo as it is: white on white needs nothing.
- The pick view always shows the photo as it is, so the shaper sees the real picture while placing the tips.

## What to Look For
- **Where the control belongs.**
  - **A** keeps the sidebar as it is, but hiding the photo takes two taps (camera, then the switch).
  - **B** puts the photo in the controls where a shaper reads the length note beside Board Length. But on a phone the row
    sits below the drawing, under the fold.
  - **C** adds a one-tap hide and remove on the drawing itself. Is that worth the chip in the corner?
- **Picking.** A/C's pick view with the loupe, against B's tapping on the viewer: precision against speed, and whether
  B's faint outline helps or gets in the way (`desktop-B-step2.png`, `phone-B-step2-twin.png`).
- **The soft crop**: on (`desktop-A-step3.png`) against off (`desktop-A-step3-crop-off.png`).
- **Slate**: Flipped (`desktop-*-step3-slate.png`) against White keyed out and As is.
- **The length rule**: `desktop-A-step3-length-left.png` leaves the design at 6'2" under a 7'2" egg. The photo is still
  sized to 6'2", so every width reads about 14% small. That is why the note sits beside every Upload.
- **35% on a phone** reads faint in daylight. The slider goes to 90%.

## Notes for the build
- **Storage.** The photo lives in memory (or the browser's own storage at most) and is never in the board, the board
  file, the Shop or the account, per ruling 1. A reload may lose it.
- **Printing.** The photo never prints (ruling 5). Nothing in `components/print-sheets` or the .brd export reads it.
- **The maths.** `tipsMatrix` moves to `lib/geometry/` (e.g. `photo-guide.ts`) with tests: tips straight already gives a
  pure scale; a known turn comes back; N and T land on (0, 0) and (0, L).
- **Where the tips were picked** (two points in the photo's pixels) is the only state besides the picture, the shown flag,
  the see-through level and A's crop switch. The photo follows the design's length live, because the matrix is worked out
  from L on every draw.
- **Touch.** Toolbar buttons draw 34 dots, with a 44-dot box on a coarse pointer, as the app's do. The menu rows, the
  chip's eye and ×, B's row buttons and the pick view's buttons are all 44 on touch.
- **Wide View, the WINGS tab, the GUIDE** are not drawn here. The photo belongs to the VIEWER tab.
- **Picture orientation from a phone.** A browser applies a camera picture's turn itself when it draws one (EXIF
  orientation). If a picture still comes in sideways, picking the tips turns it upright anyway.

## Pictures (`pictures/`)
Computer pictures are Chromium at 1600 × 1000. Phone pictures are WebKit (Safari's engine) at 390 × 844, touch, 2× pixels.
All are Daylight unless named.
- **The three steps, per variant.** `desktop-{A,B,C}-step{1,2,3}.png` and `phone-{A,B,C}-step{1,2,3}.png`.
  - Step 1: Upload. A and C's menu is open; B shows its row.
  - Step 2: picking, zoomed 3× on the tail with the nose already placed. A and C show the loupe as tip 2 is dragged; B
    shows its tail prompt.
  - Step 3: the guide in place at 35%.
- **Slate, one per variant.** `desktop-{A,B,C}-step3-slate.png` (Flipped) and `phone-C-step3-slate.png`.
- **The other Slate treatments.** `desktop-A-step3-slate-key.png` and `desktop-A-step3-slate-plain.png` (As is: the grey
  wash).
- **The camera menu with a photo in.** `desktop-A-step3-menu.png`, `desktop-C-step3-menu.png`, `phone-A-step3-menu.png`.
- **A's soft crop off.** `desktop-A-step3-crop-off.png`.
- **The length left at 6'2"** under the 7'2" egg. `desktop-A-step3-length-left.png`.
- **The other stand-ins.**
  - The amber twin (swallow):
    - `desktop-C-step2-twin.png`, `phone-C-step2-twin.png` and `desktop-C-step2-twin-slate.png`: the swallow on the
      level line.
    - `desktop-C-step3-twin.png` and `desktop-C-step3-twin-slate.png`.
    - `phone-B-step2-twin.png`, with B's swallow prompt.
  - The white shortboard (squash): `desktop-C-step2-short.png`, `desktop-C-step3-short.png`,
    `desktop-C-step3-short-slate.png`.
- **The live TEMPLATE screen** for reference. `live-desktop-1600.png` and `live-iphone-390.png`.

## Archive
`sketch-source.tar.gz` holds:
- `outlines.ts`, which writes `outlines.json` from `lib/geometry` (`buildOutline`, `BOARD_PRESETS`, `measure-display`):
  `npx --no-install tsx outlines.ts > outlines.json` from the repo root;
- `index.src.html` and `build.py`, which injects the outlines into `index.html`;
- `gen.js`, the stand-in generator as first written (since merged into the page);
- `shots.cjs`, the pictures;
- `live-shots.cjs`, the live site's screenshots;
- `interact.cjs`, a run through the real flows: Upload with a file, wheel zoom, the loupe, Done, hide, remove, and B's
  two taps and snap.

---
created: 2026-12-18T22:39:22Z
title: Trace a template from a board photo
area: ui
severity: minor
files:
  - components/outline/outline-viewer.tsx
  - components/outline/outline-controls.tsx
  - components/outline/outline-editor.tsx
---

## Problem

The founder, 2026-12-18: a shaper often has a board in hand, or a photo of one, and wants a new template that
follows it. Today the only way is to work the TEMPLATE sliders by eye. He would like to upload a photo of the
board and use it as a guide behind the template drawing.

## Solution

His description of how it works:

1. **The button.** A new button on the TEMPLATE page uploads a photo of a board taken from above. The same
   button, or its menu, also lets the shaper **hide/show** the photo and **remove** it.
2. **Picking the tips.** The shaper taps the **nose tip** and the **tail tip** on the photo. Those two points
   set the stringer line, so the app turns the image until the stringer lies straight. It then scales the
   image so the two tips land exactly on the design's nose and tail tips.
3. **The guide.** The photo sits as a **see-through layer behind the template drawing**, as a guide for shaping
   a new outline over it.
4. **Length is the shaper's job.** The photo's tips are set equal to the design's tips, so the scale comes from
   the design's length. To get true dimensions, the shaper must set the design to the same length as the board
   in the photo. Say so plainly next to the button.

Open questions for planning (a sketch first is likely worth it):

- **Where the photo lives:** kept only in this browser, or saved with the board? This touches privacy, storage
  size, the board file and the Shop (a public board should probably never carry it), and whether it is Pro.
- **See-through amount:** a fixed level, or a transparency slider.
- **Picking tips on a phone:** how precise it is, and whether to zoom in on each tip while picking it.
- **Half or whole board:** the template draws a half outline (mirrored), so how does a whole-board photo sit
  behind it?
- **Distortion warning:** advise shooting square-on from far away; a wide lens or an angled shot bends the
  outline.
- **Printing:** whether it ever prints. Likely not; it is a guide on screen only.
- **Layout:** where the button sits in the TEMPLATE sidebar on a computer, and on the phone's layout. It must
  follow the three screen switches in CLAUDE.md: width picks the layout, the pointer picks control size, and
  height picks short-screen behaviour.
- **The maths:** turning the two tapped points into rotate + scale is a pure transform, so it belongs in
  `lib/geometry/` with unit tests (Rule 1).

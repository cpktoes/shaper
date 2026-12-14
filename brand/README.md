# Brand files

Nothing in this folder is served by the site. It is where the founder's logo sources live, so a
future size or a new file can be made again from the originals.

## 1. The logo since 2026-11-23, in Inter (quick 261123-dn6)

The founder asked for the round and inline logos redrawn in Inter and approved them after two
looks. Inter is the app's own copy (Inter 4.001): "shaper" at weight 700, "assistant" and ".com" at
300, letters spaced -0.02 em, shaped with kerning. Every letter is an outline, so no font is needed
to open them. Each part is its own path (id `shaper`, `assistant`, `com`; the round one adds a
`ring`).

- Round: a 2000 square, the ring 15.5 wide (the original's 15 on its 1930 ring), the words across
  0.85 of the box, "assistant" at 0.80 of "shaper"'s size, ".com" at 0.31 right under "assistant".
- Inline: ".com" at 0.43 of the words' size on their baseline, a 50-unit margin round the letters.

## 2. What is in inter/

- plain/: round and inline, each black on white, white on black and see-through, each as an .svg
  and a .png (round 2000 square, inline 1730 by 289). These are the masters the site's pictures are
  made from.
- canva/: round and inline, see-through, for uploading to Canva. Each part is a near-identical dark
  shade (#111111 shaper, #121212 assistant, #131313 .com, #141414 ring) so Canva offers each as
  its own colour to change.
- sand-and-green/: round and inline on white. The ring is Daylight's line sand (#897c58), "assistant"
  is Daylight's accent green (#8ec1b8), the rest is #111111. The inline one has no ring.
- phosphor-shirt/: everything in Phosphor's ink (#26d026), for a black shirt: see-through .svg files,
  a 3600-pixel see-through .png of each (12 inches at 300 dpi), and on-black mock-ups.

The canva, sand-and-green and phosphor-shirt files are for the founder's own use. The site serves
none of the colour files.

## 3. wordmark.svg

The inline logo's three parts joined into one shape and moved so the letters' own box starts at the
corner: 1629.93 by 188.77, from the top of the dot of the i in "assistant" to the bottom of the p's
tail, with the baseline at 147.95. Nothing is scaled or redrawn; every number is the drawing's own,
moved by whole hundredths. No letter overlaps another, so filled even-odd every hole stays open
(checked: the even-odd and nonzero fills cover exactly the same area).

## 4. What is made from them

- components/wordmark-path.ts is a verbatim copy of the path in wordmark.svg. A unit test fails if
  the two ever differ by a single character, and a second test re-makes the path from
  inter/plain/inline-transparent.svg and expects it equal.
- public/home-screen-icon-192.png and public/home-screen-icon-512.png are the installed app's icon on
  a computer (the pair the manifest marks "any"; Chrome on a Mac shows them exactly as they are). Each
  is the round logo's three word paths from inter/plain/round-black-on-white.svg in Daylight ink
  #1f2a3b, inside a ring 10 wide on the 1024 canvas (the master's own 15.5, scaled, would be 4 and
  vanishes at Launchpad size), the ring's outer edge at 78% of a white rounded square 824 of 1024 wide
  with a superellipse corner and a soft shadow beneath it in a see-through margin. This is sketch 026's
  A, the founder's pick of 2026-12-14.
- public/home-screen-icon-maskable-192.png and public/home-screen-icon-maskable-512.png are the pair
  marked "maskable": the same logo on white, edge to edge, for the system to cut to its own shape.
  Android keeps the middle 80% (its safe circle), and Chrome on a Mac also takes this pair and masks it
  into the Mac's rounded square itself (seen in the install test of 2026-12-14). So the ring is drawn at
  78% of that middle 80%, which is 62.4% of the picture, 9.94 wide on the 1024 canvas, and either way it
  lands at 78% of the shape that is shown, at the same weight as sketch 026's A.
- app/apple-icon.png (180 square) is the iPhone and iPad icon: the same logo on white, edge to edge,
  the ring at 78% of the picture. iOS rounds the corners itself.
- From quick 261123-dn6 until quick 261214-f8t, these icons were downscales of
  inter/plain/round-black-on-white.png.
- app/icon.svg is the browser tab's icon, sketch 027's E1, the founder's pick of 2026-12-14. On a 32
  grid it is a white rounded square filling the grid (corners 7.04, 22% of the width, no outline), the
  ring 2 wide one unit in from the square's sides, and "sa" inside it in Daylight ink, "s" Inter 700 and
  "a" Inter 300. The letters are the app's own Inter 4.001 (marketing/fonts/inter-latin-var.woff2)
  outlined with fontTools at the size and place the sketch measured (Chromium's ink of the pair, the
  farthest ink one unit inside the ring), with a hairline of the same ink a quarter of a unit wide so
  the outlines carry the weight Chrome gives the live font. app/favicon.ico is the same drawing as three
  frames, 16, 32 and 48, each drawn by Chromium at its own size and stored byte for byte. Until quick
  261214-i5g the tab showed a cartoon shortboard drawn by hand.
- public/bay-logo-circle.png is the round logo drawn white on nothing, cut to the ring's outer edge,
  1024 square. It is the logo on the 3D room's side walls.
- public/bay-logo-wordmark.png is wordmark.svg drawn white on nothing, 2048 by 237. It is the logo
  on the 3D room's two end walls.

## 5. How they were made

The drawings were made by the scripts archived at
.planning/quick/261123-dn6-put-the-inter-logos-on-the-site-in-place/logo-scripts.tar.gz (make2.py,
compare.py, HOW-TO-RUN.txt). The joined shape and the site's pictures were made by the scripts in
site-pictures-scripts.tar.gz in the same folder. The app's icons (quick 261214-f8t) were drawn by
make-icons.py in .planning/quick/261214-f8t-app-icon-given-room/icon-scripts.tar.gz: each size is
rendered directly by headless Chrome, never resized, and its pixels are checked; HOW-TO-RUN.txt is in
the same archive. The tab icon (quick 261214-i5g) was drawn by the scripts in
.planning/quick/261214-i5g-tab-icon-ring-sa/tab-icon-scripts.tar.gz (make-tab-icon.py, render.cjs,
compare.py, make-favicon.py), with HOW-TO-RUN.txt in the same archive. They are all kept as archives, not as loose scripts, because the project's type
check and lint would read loose scripts.

## 6. The old Helvetica logo, kept for the record

These are the files the founder sent and the cleaned circle (quick 261010-km7). The site no longer
draws anything made from them.

- wordmark-black-on-white-source.jpg: the old "shaperassistant.com" logo, black on white.
- wordmark-white-on-grey-source.jpg: the same logo in white on grey.
- circle-logo-source.jpg: the old circle logo, as he sent it.
- circle-logo-clean-2000.png: the old circle logo through a levels curve, 2000 pixels square.
- circle-logo-white-on-black-source.jpg: the old circle logo in white on black, as he sent it for
  the shaping room's walls (2026-11-06).

The traced Helvetica wordmark.svg and its tracer are in git history and in
.planning/quick/261010-km7-new-logo-top-bar-order-form-and-home-scr/trace-scripts.tar.gz.

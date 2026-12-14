---
sketch: 027
name: tab-favicon
question: "What should the browser tab's icon be, now the cartoon board looks a little cheesy — the ring of the brand's round logo with just \"sa\" inside (\"s\" Inter 700, \"a\" Inter 300), the letters as large as the ring allows: ink on a white disc (A), white on an ink disc (B), the letters alone at 16 with the ring from 32 up (C), or ink on nothing (D) — and, round two, A on a white rounded square instead of the disc (E, E1 with air round the ring, E2 with tighter corners) — and does it read at 16 dots in light and dark tab bars?"
winner: "E1 — the 2-unit ring and \"sa\" (s Inter 700, a Inter 300) in Daylight ink on a white rounded-corner tile, the ring with one unit of air inside the tile (the founder, 2026-12-14: \"E1\")"
builds_on: sketch 026 (the app icon, A approved), quick 261123-dn6 (the Inter logos)
tags: [icon, favicon, tab, browser, chrome, safari, bookmarks, logo, brand, inter, small-sizes]
---

# Sketch 027: The browser tab's icon

## The ask (the founder, 2026-12-14)
*"should we make a tab favicon that plays on this icon too. The cartoon surfboard is a little cheesy. Maybe just the
standard icons circle but simpler... with just sa, with "s" bold, and a normal but in the logo font. Made as large as
possible to be readible on such a tiny scale."*

Today's tab icon is `app/icon.svg` (the shortboard turned 45°, white fill, ink edge; `app/favicon.ico` is the same
drawing). The app icon he just approved (sketch 026 A) is the ring logo in Daylight ink #1f2a3b on white.

## How to View
open .planning/sketches/027-tab-favicon/index.html

The bar picks the icon (A, B, C, E, E1, E2, D), the ring's width (1.5 or 2 units of 32) and the stage. `?variant=B&ring=2&stage=tabs&bare=1`
opens it that way with the bar hidden. Below 820 dots wide everything stacks.

- **Tab strips** — a light and a dark Chrome-style strip, ours the active tab titled Shaper Assistant between three grey
  placeholder tabs, at the real 16 dots; today's board in its own tab beside each strip, marked Today.
- **Safari + bookmarks** — Safari-style compact tabs, light and dark, and a bookmarks bar, all at 16.
- **Close up** — the drawing at 256 with its geometry labelled, at 128, and the browser's own 16- and 32-pixel drawing
  of it blown up so each pixel shows (a 1× tab and a Retina tab), on a light and a dark tab.
- **Beside the app icon** — the tab icon at 32 next to sketch 026's A Mac icon at 64.

The icons are drawn as SVG at 16 CSS dots and left to the browser to scale, the way a tab does — no smoothing tricks.

## The drawing (all variants)
- A 32 grid. "s" is Inter 700, "a" Inter 300, the pair spaced −0.02 em, ink #1f2a3b.
- **Measured, not guessed:** Chromium drew the pair at 1000 px from the app's own Inter and the script read every
  edge pixel. The letters' ink box (overshoots included) is centred on the disc, and they are scaled until the
  farthest ink point sits **1 unit** inside the ring. Both letters are lower-case with no ascenders, so the pair is a
  short wide block: "letter height" in the labels is the x-height ink box, not a capital.
- **The ring that survived is 2 units** (one whole dot at 16). At 1.5 the ring greys out to a pale circle on a 1×
  screen and loses the edge; at 2 it still reads as a ring at 1× and is crisp on Retina. The page opens at 2; 1.5 is one
  click away.

| | ring | ring's inside | letters tall × wide | tall ÷ inside | at 16 dots, letters about |
|---|---|---|---|---|---|
| A / D, ring 2 | 2 | 28 | 13.3 × 22.7 | 47% | 6.6 × 11.4 dots |
| A / D, ring 1.5 | 1.5 | 29 | 13.8 × 23.6 | 48% | 6.9 × 11.8 dots |
| B, ring 2 (ring inset 1 unit) | 2 | 26 | 12.2 × 21.0 | 47% | 6.1 × 10.5 dots |
| E, E2 (A on a tile) | 2 | 28 | 13.3 × 22.7 | 47% | 6.6 × 11.4 dots |
| E1 (ring 1 unit in) | 2 | 26 | 12.2 × 21.0 | 47% | 6.1 × 10.5 dots |
| C at 16 (no ring) | — | 32 (the disc) | 15.3 × 26.2 | 48% | 7.7 × 13.1 dots |

## Variants
- **A — Ring and sa, ink on a white disc.** The ring at the disc's edge. On a light bar the white disc vanishes and
  the ring is the edge; on a dark bar the white disc carries it.
- **B — Ring and sa, white on an ink disc.** The negative, like sketch 026's B: the white ring is inset one unit so a
  rim of ink shows outside it, which costs the letters about 8%.
- **C — sa alone at 16, the ring from 32 up.** At 16 the ring is dropped and the letters grow into its room on the white
  disc (about 15% bigger than A). At 32 and up it is A. The SVG favicon is one drawing at every size, so this needs
  `favicon.ico` to carry the ringless 16 and the SVG `icon.svg` the ringed 32 — and a browser that prefers the SVG
  (Chrome and Firefox do; Safari only recently, to be checked at build time) would show the ringed drawing at 16 too. C only works if the build drops the
  SVG icon and ships a two-frame `.ico` (16 ringless, 32 ringed) plus PNGs; that is the cost of C.
- **E — A on a white rounded square** (round two, the founder 2026-12-14: *"still keep the circle and SA, but the
  background can be a white rounded corner square"*). A unchanged — the 2-unit ring, the letters at A's size and place —
  with the white disc swapped for a white rounded square filling the 32 grid, corners 7.04 (22% of the width, the Mac
  app icon's family), no line on the square. A's ring always sat flush on its disc's edge, so on the square it touches
  the four sides and leaves white only in the corners.
- **E1 — E with a unit of air round the ring.** The ring drawn 1 unit in from the square's sides, so white shows all
  round on a dark bar, like the Mac icon's margin. The ring and letters shrink to make the room (letters 8% smaller
  than A's, the same as B's).
- **E2 — E with tighter corners,** 4.8 (15% of the width). Same ring and letters as E.
- **D — Ring and sa, ink on nothing.** Shown honestly on the dark bar: ink on dark grey all but disappears. This is why
  A or B carries a disc.

## How each reads at 16 (see `pictures/tab16-zoom.png`)
- **A** — light bar: "sa" reads, the ring reads; at 1× the light "a" goes grey but stays an "a". Dark bar: the white
  disc makes it the brightest icon in the strip; clearly "sa" in a ring.
- **B** — Retina: strong on both bars. At 1× the thin white ring plus the ink rim break up into a speckled grey halo
  and the letters are the smallest of the four; the busiest of the set at 1×.
- **C** — the biggest, clearest letters at 16 on both bars (at 1× too), but on a light bar it is just "sa" floating with
  no circle, so it no longer echoes the app icon at tab size.
- **D** — fine on light, fails on dark (as expected).
- **E** — light bar: identical to A (the white tile vanishes into a white tab). Dark bar, 2×: a white rounded tile with
  the ring inside, the corners clearly rounded and white — it reads as a small version of the Mac app icon. Dark bar,
  1×: still a tile (the white corners show), but the ring meets the tile's sides, so at the side midpoints the ink ring
  is the tile's edge against the dark bar and the outline looks slightly scalloped; the letters read as well as A's.
- **E1** — on the dark bar the cleanest tile of the three at 1× and 2×: an even white margin, then the ring, then "sa";
  most like the Mac icon. It pays with letters 8% smaller (6.1 dots tall at 16 instead of 6.6). On a light bar it is A
  with a smaller ring.
- **E2** — at 1× the tighter corners make the tile look a little squarer and bigger, but the difference from E at 16 is
  about one pixel per corner; not clearly better on the dark bar. E keeps 22%.
- Nowhere did the letters smear into a blob, so no size change was needed after looking. The thin "a" (Inter 300) is the
  weakest stroke at 1×; it is the brand's weight, kept.

## What the build touched (quick 261214-i5g)
- `app/icon.svg` — E1, with the letters as **outline paths** of the app's Inter (fontTools, as quick 261123-dn6 made
  the logos) at exactly the size and place this sketch measured, so no font is needed, and a **hairline of the same
  ink a quarter of a unit wide** round them: Chrome darkens a live font's edges and a drawn outline gets no such help,
  so without it the letters came out lighter (mean difference from this sketch's E1 drawn by Chromium, largest
  channel: 4.42 at 16 and 3.96 at 32 plain, 3.25 and 2.68 with the hairline; the tile and the ring identical pixels).
  The sketch's SVGs in `pictures/` still use the live font, embedded.
- `app/favicon.ico` — 16, 32 and 48 frames, each Chromium's own drawing of `app/icon.svg` at that size, stored byte
  for byte.
- Browsers cache tab icons hard: a reload may still show the board for a while.

## Pictures (`pictures/`)
- `tabs-A-1600.png` … `tabs-D-1600.png` — each variant on the Tab strips stage, 1600 wide, Retina (2×);
  `tabs-*-1600-1x.png` the same on a 1× screen; `tabs-A-ring1.5-1600.png`, `tabs-B-ring1.5-1600.png` with the thinner ring.
- `all-A-1600.png` … `all-D-1600.png` — every stage, 1600 wide; `all-A-390.png` … `all-D-390.png` at 390 (an iPhone).
- `tab16-zoom.png` — the active tab's 16-dot icon cut out of each strip at 1× and 2×, light and dark, beside today's
  board, every pixel blown up.
- `tabs-E-1600.png`, `tabs-E-1600-1x.png`, `all-E-1600.png`, `all-E-390.png` and the same for E1 and E2; E, E1 and E2
  each have a row under A in `tab16-zoom.png`.
- `favicon-E.svg`, `favicon-E1.svg`, `favicon-E2.svg`, `favicon-A-ring2.svg`, `favicon-A-ring1.5.svg`, `favicon-B-ring2.svg`, `favicon-B-ring1.5.svg`, `favicon-C-16.svg`,
  `favicon-D-ring2.svg`, `favicon-D-ring1.5.svg` — each 32-grid drawing, the Inter font embedded (not outlined).

## Archive
`sketch-scripts.tar.gz`: `measure.cjs` (Chromium measures the letters' ink → `measure.json`), `build.py` (works out every
drawing and writes `index.html` from `template.html` and the SVGs), `shots.cjs` and `zoom.cjs` + `zoom.py` (the pictures),
`HOW-TO-RUN.txt`.

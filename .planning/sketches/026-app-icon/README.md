---
sketch: 026
name: app-icon
question: "What should the installed app's icon look like so it sits among a Mac's other apps as a rounded square with room around it — today's ring logo given room in ink on white (A), the ring logo in white on an ink square (B), the sand-and-green logo on white (C), or the browser tab's board as a mark with no words (D, and D2 in one colour) — and how does each read in Launchpad, in the Dock and on a phone's home screen?"
winner: "A — today's ring logo in Daylight ink on white, given room inside the Mac's rounded square (the founder, 2026-12-14: \"A\")"
builds_on: quick 261010-km7 (the Home Screen icons), quick 261123-dn6 (the Inter logos)
tags: [icon, app-icon, pwa, manifest, launchpad, dock, macos, ios, android, maskable, logo, brand]
---

# Sketch 026: The app icon

## The ask (the founder, 2026-12-14)
*"can we fix the icon to look more professional?"* — with a picture of his Mac's Launchpad. He installed
www.shaperassistant.com as a Chrome app; Launchpad shows our icon as a plain white square with the ring logo filling it
edge to edge, no rounded corners and no margin, while every app beside it is a rounded square with room around it.
Chrome on a Mac stores the manifest's `home-screen-icon-512.png` as it is (purpose "any" gets no mask), so the picture
we serve has to carry the Mac's shape itself.

## How to View
open .planning/sketches/026-app-icon/index.html

The bar picks the icon (A, B, C, D, D2), the stage (All, Launchpad, Dock, Phones) and the wallpaper (Light, Dark).
`?variant=B&stage=launchpad&wall=dark&bare=1` opens it that way with the bar hidden. `?export=A` draws only A's Mac icon
at 1024 on a see-through page (how `pictures/mac-*.png` were made). Below 820 dots wide the stages stack and Launchpad
goes three a row.

- **Launchpad** — six grey placeholder apps (no other company's logo) with the candidate in the middle at 110 dots,
  labelled Shaper Assistant, and today's square at the row's end, marked Today.
- **Dock** — the candidate at 64 dots between grey neighbours, today's square after the divider.
- **Phones** — an iPhone row (60 dots; the full-bleed square, iOS rounds it) and an Android row (48 dots under a
  circle), each with today's icon beside it.

The icons are drawn in SVG, so they are sharp at any screen density, Retina included.

## The Mac shape
On a 1024 canvas the rounded square is 824 wide and centred, 100 clear on each side, with a soft shadow inside that
margin (12 down, 24 blur, 22% black). Apple's corner is a continuous curve rather than a circle's arc; the sketch draws
it as a superellipse (|x|⁵ + |y|⁵ = 1), which crosses 45° within one unit of a 185-radius rounded square. It is close,
not Apple's exact template.

## Variants
- **A — Today's logo given room.** The ring logo (ring and the three words) in Daylight ink #1f2a3b on white, the ring
  at 78% of the square.
- **B — Ink square.** The same logo in white on ink #1f2a3b — the logo as it sits on the shaping bay's wall.
- **C — Sand and green.** The sand-and-green logo (ring #897c58, "assistant" #8ec1b8, the rest #111111) on **white**,
  not canvas: the green reads 2.0 : 1 on white and only 1.5 : 1 on canvas #dfdcd3, where "assistant" would all but
  vanish.
- **D — A mark, not words.** The browser tab's board (`app/icon.svg`: the shortboard, its stringer, turned 45° nose-up)
  large on the ink square, filled with the board fill #d9f2ed and edged white, the stringer in ink.
- **D2 — The mark in one colour.** D as a white line drawing on ink: outline and stringer, no fill. Kept because it
  reads sharper than D: D's white edge on a near-white fill disappears (1.2 : 1), so at Dock size D reads as one pale
  leaf, where D2 reads as a drawn board, which is the app's own drafting look.

Two drawing choices, the same in A, B and C:
- The ring is drawn **10 units** wide on the 1024 canvas. The master's own weight, scaled, would be 4 — about half a dot
  at Launchpad size, which greys out to nothing. The words are the master's paths at the master's proportion to the ring.
- On the phones the icon is full bleed: the ring at 78% of the square for iPhone (iOS cuts the corners, which never
  reach the ring) and 72% for Android, so it sits inside a maskable icon's 80% safe circle.

## What to compare
- At 110 (Launchpad) all four read. A and C are the white tiles a Mac is full of; B and D stand out as the one dark
  tile in a light row.
- At 64 (the Dock) the words in A, B and C are small: "shaper" still reads, "assistant" barely, ".com" not at all.
  D and D2 read the same at every size.
- On Android at 48 "shaper" is about 6 dots tall and "assistant" about 4; at 64 in the Dock "shaper" is about 7.
- Today's square beside each: its white corners stand out of every row, and it is drawn larger than its neighbours
  because it has no margin.

## Pictures (`pictures/`)
- `launchpad-A-1600.png` … `launchpad-D2-1600.png` — each icon on the Launchpad stage, 1600 wide.
- `all-A-1600.png` … `all-D2-1600.png` — all three stages for each, 1600 wide; `all-A-1600-dark.png` on the dark wallpaper.
- `phone-A-390.png` … `phone-D2-390.png` — each at 390 (an iPhone), the stages stacked.
- `mac-A.png` … `mac-D2.png` — each Mac icon alone, 1024 square, see-through corners and margin (checked: all four
  corner pixels and (110, 110) are fully transparent).

## What the build touches
- `public/home-screen-icon-192.png`, `public/home-screen-icon-512.png` — redrawn in the Mac shape with its margin and
  shadow (what Chrome on a Mac, and Edge, show as the installed app's icon).
- `app/manifest.ts` — a separate full-bleed icon with `purpose: "maskable"` for Android, so Android cuts its own shape
  instead of shrinking a square onto a white circle; the "any" pair keeps the Mac shape.
- `app/apple-icon.png` (180) — the full-bleed square for iPhone and iPad (iOS rounds it; it must have no transparency).
- `brand/README.md` — how the new pictures are made, from `brand/inter/plain/` (and `app/icon.svg` for D).
- Chrome caches an installed app's icon: the founder may need to remove and reinstall the app to see the change.

## Archive
`sketch-scripts.tar.gz` holds `template.html` and `build.py` (puts the round logo's paths from
`brand/inter/plain/round-black-on-white.svg` and the superellipse into the page) and `shots.cjs` (every picture above,
the project's own Playwright, Chromium headless).

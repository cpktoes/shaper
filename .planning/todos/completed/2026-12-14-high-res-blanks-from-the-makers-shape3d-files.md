---
created: 2026-12-14
title: High-res blank curves from the makers' own Shape3D files (US Blanks, Marko, Arctic; Millennium to come)
area: blanks
severity: major
files:
  - db/seed/blanks/3D_blank_files/ (git-ignored: the founder's vendor files and the original zips)
  - db/seed/blanks/*.csv
  - lib/blanks/catalog.ts
  - lib/blanks/preset-blanks.generated.json
  - lib/geometry/custom-rocker.ts
---

## Problem

The founder, 2026-12-14, before the payment work: "I have a bunch of 3D files to update the blank dims with. I would
like to do an update to the high res blank info first." He put them in `db/seed/blanks/3D_blank_files/` — "USBlanks,
Marko, and Arctic (still missing millenium)" — 208 Shape3D design files (.s3dx / .s3d, plain XML, Shape3D 8 and 9) plus
the three original zips and two Arctic PDFs: US Blanks 82 files (102 blanks in today's catalogue), Marko 31 (29),
Arctic 97 (34; many are one blank with a different plug rocker — NAT, MO6, HG9, R-Fish…). 206 of 208 parse; US Blanks
10'0 BG and Arctic 88 Gun have a stray byte on their comment line; three Marko 10'2 files use another layout.

Each file carries the outline, the stringer's bottom and deck curves as cubic Béziers along the whole length, a few
cross-sections, and Shape3D's own length, width, thickness, tail and nose rocker and volume. Today's catalogue holds one
reading every 6 or 12 inches from each end, so ROCKER's drawing, the blank from above and the fit maths draw straight
runs between stations.

## His rulings (2026-12-14)

- "keep the originals blank files out of git, generated file only" — the folder is git-ignored (.gitignore, this date);
  a script reads it and writes a committed generated file; the originals never leave his machine or the repo's ignore.
- "Ignore the PDFs and any file that says 'OLD' when building the files" — the two Arctic PDFs and the three Arctic
  `*OLDNAT*` guns are skipped.
- "page links to the catalogs are still supposed to go to their PDF/webpages" — the Pick a Blank cards' catalogue
  links (quick 261114-vwo, `catalog_url` in the CSVs) keep pointing at each maker's own PDF or web page; nothing
  changes there.
- "DO NOT share the 3D files at all" — the Shape3D files are never served, never downloadable, never written into
  any export (.brd, STEP, DXF), never shown as a file; the app ships only the generated curve figures the catalogue
  needs, with no maker file bytes, licence strings or shaper (Author) names from the files.
- Order: after the three 2026-12-14 quick tasks are pushed and before v1.7 Turn on Pro.

## Solution (rough shape — a phase, not a quick)

Research: decode Shape3D's Bezier3d (degree 3, control points, symmetry) for Otl / StrBot / StrDeck in both file
versions; decide what to store per blank (sampled stations at a fine step, or the curve's own control points) and how a
file is matched to a catalogue blank (name forms differ: "USB 6'2 A" / "6'2 A Natural.s3dx" / "6'2 A"); what the
catalogue's station numbers become (keep the maker's printed figures as the quoted dims, the curve for the drawing?).
Then the generated file, the readers (ROCKER viewer, top view, custom rocker, the blank picker, the .brd fit's blank
suggestion), and the Millennium files when they arrive.

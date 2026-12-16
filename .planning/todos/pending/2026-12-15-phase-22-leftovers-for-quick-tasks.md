---
created: 2026-12-15
title: Phase 22 leftovers for quick tasks — the GUIDE words page's Shortboard figures, two hair-width custom-rocker rules, the words tests on the printed blank, the picker's maker+name search, the seven new blanks' store links, the no-Natural blanks' printed figures, the review's seven Info items
area: blanks
files:
  - .planning/milestones/v1.6-phases/22-high-res-blanks-from-the-makers-shape3d-files/22-05-SUMMARY.md
  - .planning/milestones/v1.6-phases/22-high-res-blanks-from-the-makers-shape3d-files/22-06-SUMMARY.md
  - .planning/milestones/v1.6-phases/22-high-res-blanks-from-the-makers-shape3d-files/22-REVIEW.md
---

Each is small, each was found during Phase 22 and deliberately left for its own quick task. All details sit in the
SUMMARYs named above ("Found, not changed") and in the review.

1. **The GUIDE words page quotes the old Shortboard.** `18-GUIDE-WORDS.md` (Phase 18's archive) says VOLUME's
   Estimated Volume "29.61 L" and ROCKER's Placement caption "slid 9/16" to the nose" — a fresh Shortboard now
   opens in the US Blanks 6'4"MB (D-25) at 29.44 L, centred. The words tests read the Shortboard on its printed
   blank through `lib/geometry/__fixtures__/printed-preset-blanks.ts` so they still hold; whether to move the page's
   two figures is the founder's call.
2. **Two custom-rocker rules miss by a hair on file-backed blanks** (22-06): on the file's 9'4"B a nose bend moves the
   tail tip by 0.0015 mm where the rule says zero; at a bend's lowest allowed setting the bent blank dips 0.005 mm
   below its low point. Far too small to see or cut; their tests read the printed blanks again. Tighten the maths or
   give the rules a tolerance, by decision.
3. **The 18-GUIDE-WORDS tests and the other tests moved to the printed blank** (round-tip, blank-top-view,
   custom-rocker, design, guide-rocker, words/rocker, words/volume, phase19-free-sheet-golden, order-form-inputs,
   new-board.spec) now read a frozen printed record. Decide which should follow the live presets instead.
4. **Pick a Blank's search finds nothing for a maker and an inch-marked name typed together** (`Arctic Foam 6'2" MF`,
   22-05).
5. **Store links for the seven new blanks** (D-24: US Blanks 7'3"AX, 8'1"EAX, 8'6"EAX; Marko 9'0" Gun, 12'0" Gun,
   Wakesurf Thick; Arctic 7'8" SB) when the founder has them — `catalogUrl` is null on each.
6. **The printed catalogue's figures of a no-Natural blank are not in the app** (22-05): `mergedRecord` lays the
   file's figures over the CSV's, so "bend the printed rocker" needs the printed figures carried through the
   generator, the seed and the maths. The founder chose "bend the first-listed plug" instead (D-22); revisit only if
   he asks for the printed curve.
7. **Customize's drawing on a no-Natural blank** still keys "Natural dashed" and tags its under-foam figures `NAT`
   though the dashed line is the first-listed file (22-05).
8. **The review's seven remaining Info items** (22-REVIEW.md): the Bézier/thinning/rms maths under `lib/blanks/shape3d/`
   rather than `lib/geometry/`; `preset-blanks.generated.json` to the browser grew 12.9 → 48.6 kB; makers' file names
   in the Marko hand table and matcher tests (accepted in 22-02 — confirm); the thinning-oracle fixture holds nine
   blanks' native control polygons; the preview/live shared-database window where old code drops `curves` on a
   re-save; `isOldFileName` is a bare substring match; the seed's `--check` only fails on the exact read-back.

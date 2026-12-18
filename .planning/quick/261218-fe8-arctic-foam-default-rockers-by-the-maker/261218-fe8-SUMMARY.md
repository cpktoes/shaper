---
phase: quick-261218-fe8
plan: 01
subsystem: blank catalogue (Pick a Blank, Customize Rocker, the makers' files generator)
tags: [blanks, arctic-foam, rocker, catalogue]
status: complete
requires: [Phase 22 high-res blanks (the generated catalogue overlay)]
provides: [a maker's-default rocker table, the Natural as a choosable alternate, a Maker's defaults section in the review report]
affects: [Pick a Blank, Customize Rocker, the maker's-curve offer, the blank seed]
tech-stack:
  added: []
  patterns: [a small per-blank table that wins over the old default rule only where the named rocker's file exists]
key-files:
  created:
    - lib/blanks/shape3d/maker-defaults.ts
    - lib/blanks/shape3d/maker-defaults.test.ts
  modified:
    - lib/geometry/blank-rockers.ts
    - lib/geometry/blank-rockers.test.ts
    - scripts/generate-shape3d-blanks.ts
    - lib/blanks/shape3d-generated.test.ts
    - lib/blanks/shape3d/review-report.ts
    - lib/blanks/shape3d/review-report.test.ts
    - db/seed/blanks/shape3d-blanks.generated.json
    - db/seed/blanks/shape3d-review.md
    - components/rocker/blank-picker-dialog.tsx
    - e2e/helpers/blank-picker.ts
    - e2e/blank-rockers.spec.ts
decisions:
  - "Arctic Foam's own default rockers (the founder, 2026-12-18): HG9 on 5'8\" SB, 7'0\" SB and 7'4\" SB; MO6 on 6'0\" SB, 6'1\" SBP, 6'4\" SBM and 6'8\" SBM. They win over D-09/D-18 on those seven blanks only, and only where the rocker's file exists."
  - "A blank's Natural, when a maker's default leads, stands among the other rockers under the name Natural, A to Z, and a pick of it stores exactly the copy a Natural pick always did."
  - "Customize Rocker bends the Natural wherever it stands (D-10); on a blank with no Natural it bends the first-listed rocker (D-22)."
metrics:
  duration: "about 30 minutes (19:15 to 19:45 UTC)"
  completed: 2026-12-18
actuals:
  tokens: 18262    # chars/4 over the diff, less the regenerated catalogue file (that file alone adds 372311)
  tasks: 3
  commits: 2
---

# Quick 261218-fe8: Arctic Foam's own default rockers — Summary

**Four Arctic Foam blanks now open on the rocker Arctic says they ship with (HG9 on the 5'8" SB, MO6 on the
6'0" SB, 6'4" SBM and 6'8" SBM); every old default is still one tap away in the rocker row, and no saved
board moves.**

## What changed on the board and the screen

Arctic Foam told you their Natural rockers are too flat, and that these blanks ship with the rocker their
printed catalogue draws. A blank picked fresh in Pick a Blank now opens on that rocker:

| Arctic Foam blank | Opens on now | Opened on before |
|---|---|---|
| 5'8" SB | **HG9** | Natural |
| 6'0" SB | **MO6** | COLE66 |
| 6'4" SBM | **MO6** | R-64 Rocker |
| 6'8" SBM | **MO6** | R68 Rocker |
| 6'1" SBP | MO6 | MO6 (already) |
| 7'0" SB | HG9 | HG9 (already) |
| 7'4" SB | HG9 | HG9 (already) |

- Every old default is still in the card's rocker row and can be picked: the 5'8" SB's **Natural**, and
  **COLE66**, **R-64 Rocker** and **R68 Rocker**. The rocker row lists the others A to Z after the default,
  so the 5'8" SB reads `HG9 · Lost Driver · MO6 · Natural · TP`.
- Picking the 5'8" SB's Natural gives the board exactly the same blank a Natural pick always gave — same
  length, litres, stations and curves, and no rocker name on it.
- Because the length a card quotes is the default rocker's own file length, those four cards now quote the
  new default's length and litres (the 6'0" SB, for one, now reads the MO6 file's 71 7/16" instead of the
  COLE66 file's 71 3/8"). Nothing about any rocker's own figures changed.
- Every other blank in the catalogue is unchanged, figure for figure. A check script compared the whole
  catalogue file before and after: only these four blanks changed, and only in which rocker leads and the
  order of the rest.
- A small table of the makers' defaults decides this (`lib/blanks/shape3d/maker-defaults.ts`, Arctic's seven
  blanks only). If a rocker named there ever has no file for its blank, the old rule (the Natural, else the
  rocker closest to the print) stands, and the review report says the rocker was asked for and has no file.

## Saved boards do not move

A saved board carries its own copy of its blank, rocker included, so it opens exactly as it was saved — a
board on the 5'8" SB's Natural is still on the Natural, a board on the 6'0" SB's COLE66 is still on COLE66.
Only a blank picked fresh gets the new default. When you open Pick a Blank from such a board, its card opens
with the board's own rocker checked, wherever that rocker now sits in the row.

The unit tests that prove it are in `lib/geometry/blank-rockers.test.ts`:
- "finds a saved Natural board's own rocker on 5'8" SB, and picking it gives back exactly the saved copy" — the
  saved copy and a fresh pick of the Natural match character for character.
- "finds a saved plug board's own rocker on a no-Natural blank, and picking it gives back exactly the saved
  copy" — the same for a board saved on COLE66.
- "gives a new pick the maker's default", "answers -1 for a copy whose rocker the blank no longer lists", and
  "picks the Natural option as exactly the copy a Natural pick always gave, with no rocker name".

## Against Arctic's printed catalogue

How far each rocker sits from the five rocker stations Arctic prints, as a root-mean-square gap (each
station read on that rocker's own file length — a tail station as far from the tail as printed, a nose
station as far in from the nose):

| Blank | Old default | Gap to the print | New default | Gap to the print | New default sits |
|---|---|---|---|---|---|
| 5'8" SB | Natural | 9.7 mm (3/8") | HG9 | 6.6 mm (1/4") | **closer** |
| 6'0" SB | COLE66 | 7.0 mm (1/4") | MO6 | 10.5 mm (7/16") | **further** |
| 6'4" SBM | R-64 Rocker | 2.7 mm (1/8") | MO6 | 3.7 mm (1/8") | **further** |
| 6'8" SBM | R68 Rocker | 4.5 mm (3/16") | MO6 | 8.9 mm (3/8") | **further** |

The rocker at each printed station:

| Blank | Station | Printed | Old default | New default |
|---|---|---|---|---|
| 5'8" SB | T0 | 1 7/8" (47.6 mm) | Natural 1 9/16" (40.3 mm) | HG9 1 15/16" (48.6 mm) |
| 5'8" SB | T12 | 13/16" (20.6 mm) | 9/16" (14.3 mm) | 3/4" (18.6 mm) |
| 5'8" SB | C | 0" | 0" | 0" |
| 5'8" SB | N12 | 1 1/2" (38.1 mm) | 1 9/16" (40.0 mm) | 1 1/2" (38.6 mm) |
| 5'8" SB | N0 | 4 7/8" (123.8 mm) | 5 5/8" (143.2 mm) | 5 7/16" (138.4 mm) |
| 6'0" SB | T0 | 2 1/16" (52.4 mm) | COLE66 2 1/4" (57.2 mm) | MO6 2 1/8" (54.2 mm) |
| 6'0" SB | T12 | 7/8" (22.2 mm) | 13/16" (21.0 mm) | 13/16" (20.0 mm) |
| 6'0" SB | C | 0" | 0" | 0" |
| 6'0" SB | N12 | 1 5/16" (33.3 mm) | 1 1/8" (29.1 mm) | 1 1/4" (31.1 mm) |
| 6'0" SB | N0 | 4 7/16" (112.7 mm) | 5" (127.0 mm) | 5 3/8" (135.9 mm) |
| 6'4" SBM | T0 | 2 11/16" (68.3 mm) | R-64 Rocker 2 1/2" (63.5 mm) | MO6 2 7/16" (62.4 mm) |
| 6'4" SBM | T12 | 1 1/4" (31.8 mm) | 1 1/8" (29.1 mm) | 1 1/8" (28.5 mm) |
| 6'4" SBM | C | 0" | 0" | 0" |
| 6'4" SBM | N12 | 1 9/16" (39.7 mm) | 1 1/2" (38.2 mm) | 1 11/16" (42.3 mm) |
| 6'4" SBM | N0 | 5 1/16" (128.6 mm) | 5 1/8" (130.8 mm) | 5 1/4" (132.6 mm) |
| 6'8" SBM | T0 | 2 5/16" (58.7 mm) | R68 Rocker 2 1/2" (63.5 mm) | MO6 2 3/8" (60.7 mm) |
| 6'8" SBM | T12 | 1 1/8" (28.6 mm) | 1 3/16" (30.7 mm) | 1 1/8" (28.2 mm) |
| 6'8" SBM | C | 0" | 0" | 0" |
| 6'8" SBM | N12 | 1 1/2" (38.1 mm) | 1 1/2" (38.3 mm) | 1 15/16" (48.5 mm) |
| 6'8" SBM | N0 | 4 13/16" (122.2 mm) | 5 1/8" (130.8 mm) | 5 1/2" (139.1 mm) |

Said plainly: on the **5'8" SB**, HG9 sits closer to Arctic's printed rocker than the Natural did (6.6 mm
against 9.7 mm). The tail is where it shows: the Natural was 5/16" flatter than the print at T0, and HG9 is
within 1/16". Both still carry more nose rocker than printed (HG9 about 9/16" more, the Natural about 3/4").
On the **6'0" SB, 6'4" SBM and 6'8" SBM**, MO6 sits **further** from the printed stations than the rocker it
replaces (10.5 against 7.0 mm, 3.7 against 2.7 mm, 8.9 against 4.5 mm). That is no accident: on those three
blanks, which came with no Natural file, the old default was chosen precisely as the file closest to the
print. The biggest gaps are at the nose — MO6 carries about 15/16" more nose rocker than printed on the
6'0" SB (COLE66 about 9/16"), and about 11/16" more on the 6'8" SBM (R68 Rocker about 5/16"). Your table was
carried out as Arctic gave it.

**Worth asking Arctic:** which rocker do the printed rocker numbers for the 6'0" SB, 6'4" SBM and 6'8" SBM
describe? If they were drawn from COLE66, R-64 or R68 rather than MO6, the print and the shipped rocker simply
describe different boards.

The same comparison now sits in the review report, `db/seed/blanks/shape3d-review.md`, in a new section
"Maker's defaults" right after "To ask the makers for" — all seven blanks, with 6'1" SBP, 7'0" SB and 7'4" SB
marked "same rocker".

## For you to confirm (choices this work made)

1. **5'8" SB and Customize Rocker.** Customize Rocker still bends the Natural (D-10: a bend always starts
   from the Natural, never a plug). So a 5'8" SB board on HG9 opens Customize with "Bends the Natural
   rocker. HG9 is set aside." Tell us if you would rather it bend HG9 on this blank.
2. **6'0" SB, 6'4" SBM, 6'8" SBM and Customize Rocker.** These have no Natural, so Customize bends the
   first-listed rocker (D-22), now MO6. A saved board on COLE66, R-64 Rocker or R68 Rocker that opens
   Customize Rocker sees "Bends the MO6. COLE66 is set aside." (or R-64 Rocker / R68 Rocker). Nothing
   changes on the board unless you apply.
3. **Old boards saved before the makers' curves arrived.** The "maker's curve is now available" line offers
   the blank's default rocker — on the 5'8" SB that is now HG9, the curve Arctic's print draws, not the
   Natural.
4. **Where the Natural sits.** Among the other rockers, A to Z: `HG9 · Lost Driver · MO6 · Natural · TP`.

## Production — in this order (nothing to migrate: the table's shape did not change)

1. **Deploy first.** Push premium-branding to main the usual way and let Vercel finish deploying. The site
   live today would read a Natural standing among the other rockers as a rocker called "Natural"; the new
   code reads today's rows and the re-seeded rows both correctly.
2. **Then seed.** Write your production connection file from Neon's console as CLAUDE.md describes, then
   type `SEED_ENV_FILE=<your file> npx --no-install tsx scripts/seed-blanks.ts` and then the same with
   `--check`. The check must read every row back against the shipped catalogue and report the file-backed
   count unchanged: **142 of 230**.
3. **Delete the file** straight away.

Until step 2, the live site's database still opens those four blanks on their old defaults.

## Checks run

| Check | Result |
|---|---|
| `npm run lint` | passed, exit 0 (0 errors; 3 old warnings in two unrelated test files) |
| `npx tsc --noEmit` | passed, exit 0 |
| `npx vitest run lib/blanks lib/geometry/blank-rockers.test.ts lib/geometry/blank-browse.test.ts lib/geometry/custom-rocker.test.ts` | passed, exit 0 — 25 files, 540 tests |
| `npm test` (every unit suite) | passed, exit 0 — 335 files, 16,693 passed, 2 skipped (both skips were already there) |
| `PW_PORT=3141 npx playwright test e2e/blank-picker.spec.ts e2e/blank-rockers.spec.ts e2e/rocker-blanks.spec.ts e2e/rocker-custom.spec.ts --project=desktop --project=iphone` | passed, exit 0 — 84 passed, 42 skipped (each skip is a test written for the other device), no re-runs needed |
| Catalogue comparison (a scratch script: committed file before vs. regenerated after) | OK — only the four blanks changed, only which rocker leads and the order of the rest; every figure identical; every other blank byte for byte the same |
| The two test-reference files the generator also rewrites (`lib/blanks/__fixtures__/`) | unchanged |
| Development catalogue: `npx --no-install tsx scripts/seed-blanks.ts`, then `--check` | both exit 0 — blanks 230, file-backed 142 of 230, matching the shipped catalogue exactly: 230 of 230. You can look on localhost:3000 now. |

No golden reference file moved, so nothing had to be regenerated beyond the catalogue file and the review
report.

## Commits

- `14b48326` — Arctic's own default rockers lead on four blanks; Natural stays a choice (the maker's
  defaults table, the Natural as a choosable rocker, the regenerated catalogue and review report).
- `bf2a5d59` — Boards saved on a blank's old default rocker reopen on it; the review report sets Arctic's
  defaults against their catalogue.

Nothing was pushed. The production steps above are yours.

## Deviations from Plan

None in substance — plan executed as written. Two small notes:

- The "What leads" choice for a blank whose maker's rocker has no file is tested with an invented table row,
  as planned; no real blank is in that state today.
- Two comments in files this plan deliberately left alone (`components/rocker/blank-picker.tsx` and
  `components/rocker/customize-rocker-dialog.tsx`) still describe the bend base as "the catalogue's default
  entry". The behaviour is right (it now comes from the Natural wherever it stands); only those comments
  are slightly out of date. Worth a one-line tidy next time either file is touched.

## Known Stubs

None.

## Self-Check: PASSED

- Files: `lib/blanks/shape3d/maker-defaults.ts`, `lib/blanks/shape3d/maker-defaults.test.ts` and this summary exist.
- Commits `14b48326` and `bf2a5d59` are on premium-branding.
- No maker's file is tracked, named or quoted anywhere in this work; the unrelated uncommitted work
  (marketing/README.md, brand/inter/dtf-shirt/, marketing/email/) was left untouched and unstaged.

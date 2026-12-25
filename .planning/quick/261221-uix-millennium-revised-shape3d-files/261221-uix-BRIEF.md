# Quick 261221-uix — Millennium Foam's revised Shape3D files

The orchestrator's brief for the planner. Every figure below was measured on 2026-12-21 from the files
themselves (headers read by a scratch script; outline widths through `lib/blanks/shape3d/scan.ts` and
`bezier.ts`). The founder's rulings are locked.

## Where things stand

- Quick 261218-rkt (`.planning/quick/261218-rkt-millennium-shape3d-blank-files-import/`, read its PLAN and
  SUMMARY first) added Millennium Foam as the fourth maker read from its own Shape3D files. LIVE since
  2026-12-18; production seeded 230 blanks, 200 file-backed.
- The repo folder `db/seed/blanks/3D_blank_files/Millennium/` (git-ignored, line 72 of `.gitignore`) holds 59
  files named by catalogue code (`103G.s3dx`, `60DE 2026.s3dx`, `52WS (DE).s3dx`).
- Branch `millennium-blanks` in the MAIN checkout, fast-forwarded to origin/main 2c8946e9 today. The
  generator, the name rule and the blank seed files are unchanged on main since 261218-rkt.
- The founder has uncommitted files of his own in this checkout (`marketing/README.md`, `brand/inter/dtf-shirt/`,
  `marketing/email/`). Never stage, commit, move or touch them: stage only named files.

## The new delivery

`/Users/kontoes/Downloads/MILL S3D FILES REV 07.01.26/` — 64 files, Millennium's own naming:
`MILL<mould number>-<catalogue code>[ ending].s3dx|.s3d`, e.g. `MILL52-103G (RV).s3dx`, `MILL6-61B.s3dx`,
`MILL54 113P (RV).s3dx` (a space, not a hyphen), `MILL7-61DG(P).s3d` (no space before `(P)`),
`MILL36-611P PLUG.s3dx`, `MILL23-69F (611F) 2026.s3dx`, `MILL5-52DE WS.s3dx`, `MILL39-810M CLASSIC.s3dx`,
`MILL15-65DE (Rev 1).s3dx`. The files carry no date inside (no date field in the XML); their file dates were
kept by the zip, so "newer" means the file's modification date.

- **32 files are byte-identical to files already in the repo** (md5): every `(Rev 1)` file equals the repo's
  `2026` file of the same code, and `MILL5-52DE WS.s3dx` equals the repo's `52WS (DE).s3dx`. Nothing changes for
  those 32 blanks; the repo copies stay as they are.
- **No file for 11'9"P** — it stays printed-only.

## The founder's rulings (2026-12-21) — locked

- **D-01 Blank by blank, the newer file wins, by file date.** Where the repo's current file is newer, it stays.
- **D-02 The 6'11"P takes `MILL36-611P PLUG.s3dx` (Sep 2022), an exception to D-01.** The repo's `611P.s3dx`
  (Jan 2026) is a near-copy of the 6'11"F (stated 25.14" wide, 3.75" thick, 83.7 L; the 6'11"F file: 25.14",
  3.75", 83.9 L), against the print's 23.75", 3.31", 69.7 L. The PLUG file matches the print: 83.00" flat,
  23.75" wide, 3.33" thick, 69.74 L. "PLUG" here is the blank's own master shape — it is the blank's Natural,
  never a plug-rocker option: rockerName stays null, no chooser, no rocker name anywhere.
- **D-03 The 6'11"F keeps the repo's `611F 2026.s3dx` (April 2026).** The July 2026 `MILL23-69F (611F) 2026.s3dx`
  is a 6'9" board (80.98" flat, 24.00" wide, 3.63" thick, 74.16 L) and is NOT the 6'11"F.
- **D-04 Four new Millennium blanks ship** (Phase 22's D-13 file-only blanks: figures from the file, no catalogue
  page — `catalogSlug` "", `pdfPage` 0, store link null — like US Blanks 7'3"AX). `NEW_BLANK_LINKS` in
  `lib/blanks/shape3d/new-blanks.ts` grows from 7 to 11; its doc comment's "seven" must follow.

  | New blank | File | Date | Flat length | Width | Thickness | Litres |
  |---|---|---|---|---|---|---|
  | 6'0"CB | `MILL4-60CB (RV).s3dx` | 2020-01-21 | 70.47" | 19.89" | 2.66" | 36.03 |
  | 6'9"F | `MILL23-69F (611F) 2026.s3dx` | 2026-07-21 | 80.98" | 24.00" | 3.63" | 74.16 |
  | 8'5"HS | `MILL35-85HS.s3dx` | 2017-04-10 | 98.82" | 24.60" | 3.70" | 87.70 |
  | 8'5"HT | `MILL36-85HT.s3dx` | 2015-08-25 | 98.84" | 24.60" | 4.01" | 93.64 |

  Names follow the catalogue's spelling (feet, inches, series letters straight after the inch mark).
- **D-05 The 9'5"P stays held.** The newer file (`MILL45-95P (RV).s3dx`, May 2025) has the very same fault:
  stated 24.62", outline 22.75" (1.87" narrower). Use the newer file in the folder (D-01); HELD_BLANKS is unchanged
  and the report's ask for a corrected file stays.
- **D-06 (orchestrator's reading, to be stated in the summary) `MILL39-810M CLASSIC.s3dx` (2016) is an older save of
  the 8'10"M**, not a fifth new model: same length, width and thickness (105.87", 24.73", 3.30"; 94.43 vs 94.16 L),
  and the repo's `810M.s3dx` (2021) is byte-identical to the folder's `MILL39-810M.s3dx`. It is not copied.

## The final file set for `db/seed/blanks/3D_blank_files/Millennium/`

Exactly one file per blank: 60 catalogue blanks with a file (all 61 but 11'9"P; the held 9'5"P counts) + 4 new = 64.

**Replace — the folder's file is newer (D-01) or ruled (D-02):**

| Blank | Repo file now (date) | New file (date) | Stated L / W / T, litres: now → new |
|---|---|---|---|
| 10'2"P | `102P (RV).s3dx` (2020-03-02) | `MILL50-102P (RV).s3dx` (2025-05-01) | T 3.85→3.86", 133.3→133.7 L |
| 10'3"G | `103G.s3dx` (2016-09-27) | `MILL52-103G (RV).s3dx` (2021-10-08) | T 4.37→4.65", 119.4→130.3 L |
| 10'7"G | `107G.s3dx` (2016-12-14) | `MILL53-107G (RV).s3dx` (2025-05-01) | W 23.50→23.55", T 4.64→4.98", 134.9→145.4 L |
| 5'3"G | `53G (RV).s3dx` (2017-08-28) | `MILL1-53G (RV1).s3dx` (2025-05-01) | 28.39→28.36 L |
| 6'1"A | `61A (RV).s3dx` (2018-10-18) | `MILL6-61A (RV).s3dx` (2025-05-01) | 43.4→45.9 L |
| 6'1"DG | `61DG.s3d` (2016, Shape3D 8, no volume) | `MILL7-61DG(P).s3d` (2023-06-01, Shape3D 9) | L 72.81→73.00", W 20.75→20.62", now 42.83 L |
| 6'2"DT | `62DT.s3dx` (2016-01-27) | `MILL9-62DT (RV).s3dx` (2022-09-14) | 53.5→53.2 L |
| 6'2"F | `62F.s3dx` (2017-08-22) | `MILL9-62F (RV).s3dx` (2022-08-17) | T 3.17→3.27", 61.3→63.4 L |
| 6'3"DG | `63DG.s3dx` (2016-04-20) | `MILL11-63DG (RV).s3dx` (2022-09-14) | T 3.19→2.84", 49.6→43.7 L (print 2.88", 43.2 L) |
| 6'4"A | `64A.s3dx` (2016-01-27) | `MILL13-64A.s3dx` (2025-05-01) | 52.66→52.61 L |
| 7'10"DG | `710DG.s3d` (2015, Shape3D 8) | `MILL30-710DG.s3dx` (2022-08-25) | same sizes, 69.92→69.94 L |
| 7'5"HS | `75HS.s3d` (2016, Shape3D 8, no volume) | `MILL28-75HS (RV).s3dx` (2021-10-08) | T 3.13→3.24", now 68.53 L |
| 7'9"P | `79P.s3dx` (2020-11-25) | `MILL29-79P (RV).s3dx` (2022-08-17) | T 3.36→3.41", 78.4→78.9 L |
| 7'9"PT | `79PT.s3dx` (2016-05-27) | `MILL29-79PT (RV).s3dx` (2022-08-17) | T 3.63→3.57", 85.2→82.3 L |
| 8'4"CB | `84CB.s3d` (2016, Shape3D 8, no volume) | `MILL33-84CB.s3dx` (2021-11-04) | now 80.77 L |
| 9'3"G | `93G.s3dx` (2016-12-14) | `MILL41-93G (RV).s3dx` (2021-10-08) | W 22.30→22.44", T 3.95→4.23", 95.9→104.2 L |
| 9'5"P (held) | `95P (RV).s3dx` (2017-08-28) | `MILL45-95P (RV).s3dx` (2025-05-01) | same fault (D-05) |
| 9'7"G | `97G.s3dx` (2019-11-11) | `MILL46-97G (RV).s3dx` (2021-10-08) | T 4.33→4.51", 106.7→112.7 L |
| 9'9"Y | `99Y.s3d` (2013, Shape3D 8, no volume) | `MILL48-99Y.s3dx` (2021-11-03) | now 114.18 L |
| 6'11"P (D-02) | `611P.s3dx` (2026-01-14) | `MILL36-611P PLUG.s3dx` (2022-09-19) | W 25.14→23.75", T 3.75→3.33", 83.7→69.7 L |

**Add:** `MILL6-61B.s3dx` (2023-09-28) — the 6'1"B's first file; it matches the print exactly (74.00", 21.69",
3.06", 51.77 L; its outline draws the full stated width). Plus the four D-04 files.

**Keep — the repo's file is newer (D-01) or ruled (D-03):** `58R 2026.s3dx` (vs a 2017 file), `68DG 2026.s3dx`
(vs 2020), `69A 2026.s3dx` (vs 2016), `71DG 2026.s3dx` (vs a 2013 Shape3D 8 file), `85B.s3dx` (2025-06-10, vs
2022), `93P.s3dx` (2020-10-17, vs a 2017 `(RV)` file), `611F 2026.s3dx` (D-03).

**Not copied:** the 32 byte-identical duplicates, the six older files just named, `MILL39-810M CLASSIC.s3dx` (D-06).

**The replaced repo files are moved, never deleted,** to `db/seed/blanks/3D_blank_files/Millennium-superseded/`
(also git-ignored; the generator reads only the four maker folders it names — confirm). The Downloads folder is
read-only: copy from it, never move or change it.

## What the plan must settle

1. **How the new names key.** Recommended: keep Millennium's own file names in the repo folder (the next delivery
   will come in this naming) and teach `millenniumKey` (`lib/blanks/shape3d/match-millennium.ts`) an optional
   mould prefix `MILL<digits>` followed by `-` or a space, plus the endings this delivery uses on the files that
   are copied: `(RV)`, `(RV1)`, none, `(P)` written with no space, `PLUG`, `(611F) 2026`. Today the rule throws on
   an unknown ending (`Rev 1`, `(One Off)` are its own test cases) — decide each new ending's rank and keep the
   loud throw for anything else. `(Rev 1)` and `WS`/`CLASSIC` endings are on files NOT copied; whether the rule
   learns them (so a future whole-folder drop keys) is the planner's call — `MILL5-52DE WS` would key the
   non-existent 5'2"DE, not the catalogue's 5'2"WS, and `810M CLASSIC` must not become a second 8'10"M file.
   Renaming files to the old scheme on copy is the alternative; the plan states which and why.
2. **The rank of a revision across schemes** only matters if two files for one blank sit in the folder; the final
   set has one per blank, so the totals line must show 0 older revisions.
3. **Tests that count the catalogue** move: file-backed 200 → 205 (Millennium 58 → 63); catalogue 230 → 234
   blanks; new blanks 7 → 11; blanks left without a file 30 → 29 (Millennium 3 → 2: 11'9"P, 9'5"P); the 6'1"B is
   no longer printed-only; the thinning oracle's Millennium entries (first, last, longest) may change. Re-derive every
   expected figure by running the generator and reading its output — never hand-type one (CLAUDE.md Rule 1).
4. **The review report** (`db/seed/blanks/shape3d-review.md`, written by the generator): the 6'1"B ask goes; the
   no-volume asks fall from 8 to 4 (6'10"M, 7'3"DG, 9'4"M, 9'5" remain); the 9'5"P corrected-file ask stays; the
   11'9"P ask stays. Add two asks for Millennium (wording in the report's own style, no file names, no designer):
   what the 6'9"F file is (it carries the 6'11"F's mould in its name), and that the January 2026 6'11"P file reads
   as the 6'11"F (the app uses the older file that matches the print). The new blanks appear in the report's new-blank
   section.
5. **Proof nothing else moved:** shasum the generated JSON and both oracle fixtures before and after; with the
   changed Millennium entries taken out, every other maker's entries are byte-identical (the 261218-rkt summary
   shows how that was proved). A second generator run writes the same files byte for byte. The preset generator
   leaves `lib/blanks/preset-blanks.generated.json` unchanged.
6. **The gate:** `npm test`, `npm run lint`, `npx tsc --noEmit`, and the scoped browser specs 261218-rkt ran (its
   plan lists them; `e2e/tip-below-center.spec.ts` iPhone runs near its 30 s limit — a red there alone is the known
   one). Run in the main checkout (the design files are git-ignored, so no worktree). The executor does not push.
7. **Production:** no migration (the 0020 columns exist). After the push, production needs the founder's seed run
   (`SEED_ENV_FILE=<his file> npx --no-install tsx scripts/seed-blanks.ts`, then `--check`), which agents never type.
   Check whether seeding adds the four new rows and updates the changed ones without `--prune`, and say so in the
   summary.

## Plain-English summary for the founder (CLAUDE.md: shapers, not developers)

The summary leads with what a shaper sees on Pick a Blank, ROCKER and DATASHEET: which blanks changed and how
(thicker guns, the 6'3"DG thinner to match its print, the 6'11"P back to its print, litres now from the file on
five older blanks), the 6'1"B drawn from its file, four new Millennium blanks, and what stays printed.

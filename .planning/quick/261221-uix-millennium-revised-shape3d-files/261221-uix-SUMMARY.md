---
phase: quick-261221-uix
plan: 01
status: complete
subsystem: blank catalogue (makers' Shape3D files)
tags: [blanks, shape3d, millennium-foam, generator, review-report]
requires:
  - quick 261218-rkt (Millennium Foam read from its own design files, live 2026-12-18)
  - Phase 22's generator, overlay reader and `blanks` table columns (migration 0020, live)
provides:
  - Millennium's revised delivery in place, one file per blank (64)
  - the name rule reading Millennium's own file names (mould prefix, (P), PLUG, a mould note before a year)
  - four new Millennium blanks (6'0"CB, 6'9"F, 8'5"HS, 8'5"HT)
  - two Millennium questions in the review report
affects:
  - Pick a Blank, ROCKER's blank list, DATASHEET and the order form for 24 Millennium Foam blanks
tech-stack:
  added: []
  patterns:
    - a question for a maker as data beside HELD_BLANKS (MAKER_QUESTIONS), refused if its blank did not ship
key-files:
  created: []
  modified:
    - lib/blanks/shape3d/match-millennium.ts
    - lib/blanks/shape3d/match-millennium.test.ts
    - lib/blanks/shape3d/new-blanks.ts
    - lib/blanks/shape3d/new-blanks.test.ts
    - lib/blanks/shipped-catalog.ts
    - scripts/generate-shape3d-blanks.ts
    - db/seed/blanks/shape3d-blanks.generated.json
    - db/seed/blanks/shape3d-review.md
    - lib/blanks/__fixtures__/shape3d-oracle.json
    - lib/blanks/__fixtures__/shape3d-thinning-oracle.json
    - lib/blanks/shape3d-generated.test.ts
    - lib/blanks/shipped-catalog.test.ts
    - lib/db/blanks.test.ts
    - e2e/desktop-baseline.spec.ts
    - e2e/desktop-baseline.spec.ts-snapshots/rocker-desktop-desktop-darwin.png
decisions:
  - "Blank by blank, the newer Millennium file (by file date) wins; a newer repo file stays (the founder, 2026-12-21, D-01)"
  - "Millennium 6'11\"P is drawn from its September 2022 PLUG file, which matches the print; PLUG is the blank's Natural, never a rocker name (the founder, 2026-12-21, D-02)"
  - "Millennium 6'11\"F keeps its April 2026 file; the July 2026 file carrying its mould is a 6'9\" board and ships as the 6'9\"F (the founder, 2026-12-21, D-03)"
  - "Four Millennium blanks the 2024 catalogue does not list ship as file-only blanks: 6'0\"CB, 6'9\"F, 8'5\"HS, 8'5\"HT (the founder, 2026-12-21, D-04)"
  - "Millennium 9'5\"P stays held; its newer file has the same narrow outline (the founder, 2026-12-21, D-05)"
  - "Millennium's file names are kept as delivered; the name rule learns the mould prefix, (P), PLUG and a mould note before a year; (Rev 1), WS and CLASSIC still stop the run (quick 261221-uix)"
metrics:
  completed: 2026-12-22
  tasks: 3
actuals:
  tokens: 3900     # chars/4 over the hand-written changes; the generated files and the report add ~248,000 more
  tasks: 3
  commits: 4
---

# Quick 261221-uix: Millennium Foam's revised design files — Summary

**Millennium's revised Shape3D delivery now draws 24 Millennium blanks: 19 read their newer file, the 6'11"P reads its
print again, the 6'1"B is drawn from its first file, and four new Millennium blanks are on Pick a Blank. Every other
blank is byte-for-byte unchanged.**

## What a shaper sees

On **Pick a Blank**, ROCKER's blank list and **DATASHEET**, under Millennium Foam:

- **19 blanks read their newer file**: its length, litres and six-inch stations. The ones you will notice:
  - **The guns are thicker**: 10'3"G 4 3/8" → 4 5/8" (119.4 → 130.25 L), 10'7"G 4 5/8" → 5" (134.85 → 145.44 L),
    9'3"G 3 15/16" → 4 1/4" (95.9 → 104.19 L), 9'7"G 4 5/16" → 4 1/2" (106.66 → 112.68 L).
  - **The 6'3"DG is thinner and close to its print**: 3 3/16" → 2 13/16", 49.59 → 43.72 L (the print says 2 7/8", 43.2 L).
  - **Litres from the file at last** on four blanks whose old file had none: 6'1"DG 42.83 L, 7'5"HS 68.53 L,
    8'4"CB 80.77 L, 9'9"Y 114.18 L.
- **The 6'11"P reads its print again**: 23 3/4" wide, 3 5/16" thick, 69.74 L. Before, it read 25 1/8" wide and 83.72 L,
  because its January 2026 file was really a copy of the 6'11"F.
- **The 6'1"B is drawn from its first file** instead of its printed stations: 74" × 21 11/16" × 3 1/16", 51.77 L,
  exactly its print.
- **Four new Millennium blanks**, with their figures from their files and no catalogue page or store link yet (like
  US Blanks 7'3"AX): **6'0"CB**, **6'9"F**, **8'5"HS** and **8'5"HT**.
- **Unchanged:** the 6'11"F (it keeps its April 2026 file) and the other 38 Millennium blanks that had a file.
  **Still printed:** the 11'9"P (no file yet) and the 9'5"P (held: its newer file has the same narrow outline as the
  old one). Both keep "From the printed catalog".

ROCKER's sidebar line on the default 6'0" board now reads **"205 blanks long enough for this board, 203 fit"**
(it read 203 and 201).

Like every Millennium blank, none of these has a rocker name or a rocker chooser. "PLUG" on the 6'11"P's file means
the blank's own master shape, so it is the blank's Natural.

## The founder's rulings (2026-12-21) and where each landed

| Ruling | What it says | What was done |
|---|---|---|
| D-01 | Blank by blank, the newer file (by its date) wins; a newer repo file stays | 19 files replaced, each checked newer by date before the swap; the seven repo files that were newer stayed |
| D-02 | The 6'11"P takes the September 2022 PLUG file | Swapped (its date check runs the other way). A test checks the shipped width and litres against the print |
| D-03 | The 6'11"F keeps its April 2026 file | Not touched. The July file keys as the 6'9"F, never the 6'11"F. The proof shows the 6'11"F identical |
| D-04 | Four new Millennium blanks | Added to the new-blank list (7 → 11), each with no store link |
| D-05 | The 9'5"P stays held | Its newer file is in the folder; the hold and the report's ask are unchanged |
| D-06 (orchestrator's reading) | The CLASSIC file is an older save of the 8'10"M, not a fifth new model | Not copied. A CLASSIC ending still stops the run |

## Before → after, from the files' own stated figures

Length (flat) × width × thickness, litres. "Printed stations" means the blank had no file before.

| Blank | Before | After |
|---|---|---|
| 5'3"G | 63 1/2" × 18 3/16" × 2 1/2", 28.39 L | 63 1/2" × 18 3/16" × 2 1/2", 28.36 L |
| 6'0"CB (new) | not in the catalogue | 70 7/16" × 19 7/8" × 2 11/16", 36.03 L |
| 6'1"A | 73 5/16" × 20 3/4" × 3 1/16", 43.44 L | 73 5/16" × 20 3/4" × 3 1/16", 45.85 L |
| 6'1"B | printed stations | 74" × 21 11/16" × 3 1/16", 51.77 L |
| 6'1"DG | 72 13/16" × 20 3/4" × 3", no litres | 73" × 20 5/8" × 3", 42.83 L |
| 6'2"DT | 72 11/16" × 22 3/4" × 3", 53.46 L | 72 11/16" × 22 3/4" × 3", 53.23 L |
| 6'2"F | 74 1/2" × 23 3/4" × 3 3/16", 61.29 L | 74 1/2" × 23 3/4" × 3 1/4", 63.41 L |
| 6'3"DG | 74 3/4" × 20 5/8" × 3 3/16", 49.59 L | 74 3/4" × 20 5/8" × 2 13/16", 43.72 L |
| 6'4"A | 76" × 21 5/16" × 3 3/16", 52.66 L | 76" × 21 5/16" × 3 3/16", 52.61 L |
| 6'9"F (new) | not in the catalogue | 81" × 24" × 3 5/8", 74.16 L |
| 6'11"P | 83 1/16" × 25 1/8" × 3 3/4", 83.72 L | 83" × 23 3/4" × 3 5/16", 69.74 L |
| 7'5"HS | 88 1/8" × 23 1/2" × 3 1/8", no litres | 88 1/8" × 23 1/2" × 3 1/4", 68.53 L |
| 7'9"P | 93" × 23 11/16" × 3 3/8", 78.44 L | 93" × 23 11/16" × 3 7/16", 78.87 L |
| 7'9"PT | 93" × 23 5/8" × 3 5/8", 85.19 L | 93" × 23 5/8" × 3 9/16", 82.33 L |
| 7'10"DG | 93 1/2" × 22 1/4" × 3 7/16", 69.93 L | 93 1/2" × 22 1/4" × 3 7/16", 69.94 L |
| 8'4"CB | 99 3/16" × 25 1/8" × 3 5/16", no litres | 99 3/16" × 25 1/8" × 3 5/16", 80.77 L |
| 8'5"HS (new) | not in the catalogue | 98 13/16" × 24 5/8" × 3 11/16", 87.7 L |
| 8'5"HT (new) | not in the catalogue | 98 13/16" × 24 5/8" × 4", 93.64 L |
| 9'3"G | 111 13/16" × 22 5/16" × 3 15/16", 95.9 L | 111 13/16" × 22 7/16" × 4 1/4", 104.19 L |
| 9'7"G | 114 3/16" × 22 1/2" × 4 5/16", 106.66 L | 114 3/16" × 22 9/16" × 4 1/2", 112.68 L |
| 9'9"Y | 116 5/8" × 25 5/16" × 3 1/2", no litres | 116 5/8" × 25 5/16" × 3 1/2", 114.18 L |
| 10'2"P | 122 1/4" × 25 3/8" × 3 7/8", 133.34 L | 122 1/4" × 25 3/8" × 3 7/8", 133.67 L |
| 10'3"G | 123 5/8" × 22 5/8" × 4 3/8", 119.4 L | 123 5/8" × 22 5/8" × 4 5/8", 130.25 L |
| 10'7"G | 126 3/8" × 23 1/2" × 4 5/8", 134.85 L | 126 3/8" × 23 9/16" × 5", 145.44 L |

Fractions come from `formatInchesFraction` in lib/geometry/units.ts, read from the old and new oracle fixtures by a
scratch script. A blank whose stated sizes did not change can still have moved: its six-inch stations and outline
come from the newer file's curves.

## How the files are named now

Millennium's own file names are kept as delivered ("MILL", the mould number and a hyphen or space, in front of the
catalogue code), so the next delivery can be checked against them file by file. Three endings still stop the run on purpose,
each until the founder rules on it: "(Rev 1)", which sits only on files that are byte-identical to ones already here;
"WS", which would make the 5'2"WS's file key a 5'2"DE that doesn't exist; and "CLASSIC", the older 8'10"M save.

## The folder

- `db/seed/blanks/3D_blank_files/Millennium/` holds **64 files, one per blank**: 60 catalogue blanks (all 61 but the
  11'9"P; the held 9'5"P counts) and the 4 new ones.
- The **20 replaced files** were moved, not deleted, to `db/seed/blanks/3D_blank_files/Millennium-superseded/`. The
  generator reads only the four makers' folders, so it never reads them.
- Every one of the 25 copies has the same md5 as its source. The Downloads folder still holds its 64 files, untouched
  (copied with dates kept, never moved).
- Not copied: the 32 byte-identical duplicates, the six older files, and the CLASSIC file.
- Nothing under `3D_blank_files` is staged or committed (git-ignored).

## The generator's totals

Before:
```
files 267, matched 193 blanks, new 7, file-backed 200 (US 80 / Arctic 34 / Marko 28 / Millennium 58), 255 variants, held 2 blank + 1 for a name, skipped 3 OLD + 3 protected + 0 older revisions, duplicates 3, printed litres kept 26, length moves 180, disagreements 838, litres moves 21
```
After (every figure the plan derived matched):
```
files 272, matched 194 blanks, new 11, file-backed 205 (US 80 / Arctic 34 / Marko 28 / Millennium 63), 260 variants, held 2 blank + 1 for a name, skipped 3 OLD + 3 protected + 0 older revisions, duplicates 3, printed litres kept 22, length moves 180, disagreements 834, litres moves 24
```

**0 older revisions**: with one file per blank, the newest-revision rule never had to choose.

## Proof that only the intended blanks moved

A scratch script compared the committed "before" (HEAD at the start of Task 1) with the regenerated files, entry by
entry:

- **Every US Blanks, Arctic Foam and Marko Foam entry is identical text, in the same order**: 142 entries in the
  generated file, 197 in the oracle and 9 in the thinning oracle.
- **Millennium**: exactly 19 changed (the replaced blanks, the 9'5"P excluded because it is held), exactly 5 added
  (6'1"B, 6'0"CB, 6'9"F, 8'5"HS, 8'5"HT), none removed, and 39 identical, the 6'11"F among them.
- **Thinning oracle**: still 12 entries. Millennium's are still the 10'2"P, 9'9"Y and 12'2"P; the first two changed
  (new files) and the 12'2"P is identical.
- **Spot checks** against the brief: litres 69.74 / 51.77 / 36.03 / 74.16 / 87.7 / 93.64 for the 6'11"P, 6'1"B and
  the four new blanks; the 6'11"P's width 23.750" (within 0.02" of 23 3/4"); no Millennium entry carries a rocker name.
- Two more generator runs wrote the same bytes. The preset generator left `lib/blanks/preset-blanks.generated.json`
  unchanged, so **the four preset boards are unchanged**.

Shasums, before → after:

| File | Before | After | Why it changed |
|---|---|---|---|
| shape3d-blanks.generated.json | 685fb410 | 2c3b347c | the 19 changed and 5 added Millennium blanks |
| shape3d-review.md | 15d05bc9 | cf151f85 | totals, the 6'1"B ask gone, four new-blank asks, the no-volume asks 8 → 4, two new questions, and the counts in every section |
| shape3d-oracle.json | 2f7eba71 | 47484558 | the same 19 + 5 Millennium entries |
| shape3d-thinning-oracle.json | 75525425 | 3ee1b501 | Millennium 10'2"P and 9'9"Y read from their newer files |
| preset-blanks.generated.json | ab6871ed | ab6871ed | unchanged |

The generated file grew from 960,164 to 977,809 bytes (gzip 255,639 → 261,055).

## The review report

"To ask the makers for" goes from 71 to 73 rows. Millennium now has 12:

- 11'9"P: a design file (unchanged).
- 9'5"P: a corrected file (unchanged).
- Four re-saves, down from eight: 6'10"M, 7'3"DG, 9'4"M and 9'5" (the 6'1"DG, 7'5"HS, 8'4"CB and 9'9"Y files now
  carry their volume).
- Four catalogue-page-and-store-link asks, one for each new blank.
- **Two new questions** (the founder's rulings, kept as `MAKER_QUESTIONS` in the generator; a question for a blank
  that did not ship stops the run):
  - **6'9"F:** "what this blank is — its file's name also carries the 6'11"F's mould, yet it reads as a 6'9" board,
    so the app lists it as a blank of its own and the 6'11"F keeps its April 2026 file"
  - **6'11"P:** "a current file — the January 2026 file received for this blank reads as the 6'11"F (its width,
    thickness and litres), so the app uses the older file that matches the print"

The 6'1"B ask is gone. "New blanks" reads 11. The report names no file and no designer: a search for author, license,
.s3d and MILL followed by a digit finds nothing.

## Pins moved, each with its reason in a comment

- `lib/blanks/shape3d/new-blanks.test.ts`: lists eleven new blanks ("seven" → "eleven").
- `lib/blanks/shape3d-generated.test.ts`:
  - 200 → 205 file-backed blanks (Millennium 58 → 63).
  - "leaves 6'1"B and 11'9"P out" → 11'9"P alone.
  - New: "draws Millennium Foam 6'1"B from its first file".
  - New (D-02): "ships Millennium Foam 6'11"P from the file that agrees with its print". Width within 1/4" of the
    CSV's centre width and litres within 5% of the CSV's, both read from the catalogue, never typed. Checked by hand
    against the old oracle: the January file was 35 mm too wide and 14 L too big, so it would fail both.
  - "ships the seven new blanks" → eleven.
- `lib/blanks/shipped-catalog.test.ts`:
  - 230 → 234 blanks.
  - Blanks without a file 30 → 29, `[24, 0, 3, 2]`.
  - The printed-record check names 11'9"P and 9'5"P (6'1"B dropped).
  - "seven" → "the new blanks" in two places.
- `lib/db/blanks.test.ts`: 230 → 234, its comment names the four Millennium blanks.
- The name rule's own tests: the mould prefix (`MILL7-`, `MILL54-`, `MILL54 `) on every catalogue code, ending and
  extension; `(P)`, ` (P)`, ` PLUG`; the mould note before a year keying the leading code (6'9"F, never 6'11"F); the
  four new codes keying exactly the four names in the new-blank list; WS and CLASSIC throwing without naming the code
  or the file; `(Rev 1)`, `(611F)` alone, `(611F) (RV)`, `(611F) 2100` and `Plug` throwing.

No time limit was raised anywhere.

## The gate

All browser runs used `PW_PORT=3151`, each after checking that nothing else was listening on the port. Nothing in the
turn-on-pro worktree was started, stopped or touched. Nothing wrote into node_modules: every npx call was
`--no-install`.

The machine was very heavily loaded by other sessions throughout (load averages of 60 to 1,000 against a usual
single figure), so the gate needed several reruns. Every red is listed below.

| Command | Result |
|---|---|
| `npx vitest run lib/blanks/shape3d` (Task 1, after GREEN) | 118 passed |
| `npm test` (run 1, load ~300) | 42 failed / 16,952 passed: 96 time limits and one timing check ("finishes the Longboard well inside a second", 1,766 ms). The output was cut by `tail`, so the run was repeated |
| `npx vitest run` (run 2, load 300–1,000) | 193 failed / 16,801 passed in 41 files, all time limits or the same timing check |
| The 12 failing files that read blank data, alone | 33 time limits; **with `--testTimeout=300000`, all 487 tests in 9 of them passed** |
| A/B timing of the 7 still-red files, same load (~60), base code vs this task's code | base: **11 failed**; this task: **1 failed** (blank-fit's deck-skin sweep, also red on base). The reds come from the machine, not from this change |
| blank-fit + the catalogue route, alone at load ~15 | 93 passed |
| `npm test` (run 3, load ~25–70) | **3 failed / 16,991 passed / 2 skipped**: bottom-sheet-fit (60 s limit), bottom-draw (5 s limit), brd-fit's "well inside a second" (1,282 ms). None of these reads blank data |
| Those 3 files, alone | **864 passed** |
| `npx tsc --noEmit` | exit 0 |
| `npm run lint` | exit 0 (3 warnings, all in two files this task never touched) |
| 7 blank specs, `--project=desktop --project=iphone` | **105 passed, 1 failed, 42 skipped**: tip-below-center on the desktop, at its 30 s limit |
| tip-below-center alone (load ~24) | both devices failed at the 30 s limit (the click on Bottom stalled) |
| tip-below-center on the **pre-task blank file** (A/B, same load) | both devices failed the same way, so it is not from this change |
| tip-below-center alone (load ~24, a few minutes later) | **2 passed** (desktop and iPhone) |
| `desktop-baseline.spec.ts --project=desktop`, first run | 4 passed, ROCKER and FINS failed (see below) |
| after ROCKER's re-record | 4 passed; FINS failed again (lettering only), 3D got an empty answer from the dev server |
| `desktop-baseline.spec.ts` again | **6 passed** |
| `DATABASE_URL=…localhost… SHAPER_BLANKS_SOURCE=seed-csv npm run build` | exit 0, compiled cleanly, no database contact |
| `npm run test:e2e:prod` | **Not run: deferred to the go-live gate** (see below) |

**ROCKER's desktop picture** was re-recorded once, for its blank list alone. The diff picture marked only the digits
of Pick a Blank's line, "203 blanks long enough for this board, 201 fit" → "205 … 203 fit". The drawing, the
controls and the top row did not move. The new picture was looked at before committing (a settled page). Dated note
in the spec: "RE-RECORDED 2026-12-21 (quick 261221-uix …)", SHA-256 e7507b04 → 22671dc1.

**FINS' desktop picture** failed in two runs: 903 pixels, every fin figure the same (3/8", 1 3/16", 11", 3 5/16"),
only the lettering drawn in a heavier face, as if the web font had not loaded yet on the loaded machine. It passed
unchanged on the pre-task blank file, then alone and in the next full run on this task's code. It was **not**
re-recorded.

**Production-build browser check deferred.** The orchestrator stopped `npm run test:e2e:prod` for this task: its
config drops the fake environment and reads the shared Neon development database. That database also serves the
turn-on-pro work, and it is currently refusing reads (HTTP 402, over quota), with turn-on-pro's migration on hold
because of it. This task made no contact with any database. In its place, the production build ran with the database
stood in (above, green). `npm run test:e2e:prod` belongs in the go-live gate once the development database answers
again.

## Production steps (the founder's, CLAUDE.md "Database")

1. **No migration.** The 0020 columns already exist.
2. **Push and let Vercel deploy.** Either order is safe: the live app reads the blanks from the database, and no app
   code it runs changed here.
3. Write your production connection file and run
   `SEED_ENV_FILE=<file> npx --no-install tsx scripts/seed-blanks.ts`. A plain run adds the four new rows and updates
   the changed ones. It removes nothing, and `--prune` is not needed because no blank leaves the catalogue.
4. Run the same command with `--check`. Expect:
   - `blanks: 234 (US Blanks 104, Arctic Foam 34, Marko Foam 31, Millennium Foam 65); pickable: 234`
   - `file-backed: 205 of 234 carry curves`
   - `matching the shipped catalogue exactly: 234 of 234`
5. Delete the connection file.

These figures come from `readShippedCatalog()` and `isPickable` run on the committed files.

## Commits

| Commit | What |
|---|---|
| 6deacfa1 | Tests first: Millennium's own file names and four new Millennium blanks (red) |
| 4005842e | The name rule, the eleven new blanks and the regenerated blank file, report and fixtures |
| 64ed11be | The two Millennium questions in the report, and the pins that counted the old catalogue |
| e224fd61 | ROCKER's desktop reference picture re-recorded for the new blank count |

## Deviations from Plan

1. **[Orchestrator] The production-build gate changed.** On the orchestrator's instruction, `npm run test:e2e:prod`
   was not run, on any port, and the build ran with the database stood in instead. Deferred to the go-live gate as
   above. (An earlier instruction to use `PW_PROD_PORT=3157` was replaced before any run.)
2. **[Rule 3] The heavily loaded machine.** The unit suite went red on time limits alone. This was settled with a
   long-limit rerun, an A/B on the base code and a third full run at lower load, as the table shows, and **no time
   limit was raised**. For the A/B, a throwaway detached checkout of the base commit was made in the session
   scratchpad, with node_modules as a symlink so nothing wrote into it; it was removed afterwards with
   `git worktree remove`. For the two browser A/Bs, the pre-task blank file was put on disk for one run and then
   restored from git; its shasum matches the commit (2c3b347c) and git shows it clean.
3. **[Rule 1] A shell slip in Task 1 step 8.** zsh did not split a file-list variable, so the first shasum of the
   repeat-run check never happened. It was redone with the paths written out: runs 2 and 3 wrote identical bytes, and
   their totals line equals run 1's.
4. **[Rule 1] A formatter slip in Task 1 step 1.** Prettier is not this project's formatter, and it reflowed
   untouched test lines. Both test files were restored from git and the edits reapplied before the first commit, so
   nothing reflowed was committed.
5. **ROCKER's re-record note** first carried wrong SHA-256 figures. They were corrected to the measured e7507b04 →
   22671dc1 before the commit.

## Self-Check: PASSED

- The four commits exist on millennium-blanks (6deacfa1, 4005842e, 64ed11be, e224fd61).
- Folder counts re-read at the end: Millennium 64, Millennium-superseded 20, Downloads 64. Nothing under
  `3D_blank_files` shows in git status.
- The report check (author / license / .s3d / MILL followed by a digit) finds 0.
- The founder's own files (marketing/README.md, brand/inter/dtf-shirt/, marketing/email/) were never staged or
  touched.

---
phase: 22-high-res-blanks-from-the-makers-shape3d-files
plan: 02
subsystem: blanks
tags: [shape3d, blank-catalogue, plug-rockers, generated-file, review-report]

requires:
  - phase: 22-01
    provides: the Shape3D scanner, sampler, thinning gate, six-inch stations, string gate, readShippedCatalog, the US Blanks generator
provides:
  - lib/blanks/shape3d/match-arctic.ts — arcticKey and ARCTIC_SERIES (Arctic file names to catalogue blanks)
  - lib/blanks/shape3d/match-marko.ts — MARKO_FILES (28 rows), markoBlankFor, MARKO_PROTECTED_FILES
  - lib/blanks/shape3d/plug-names.ts — PLUG_NAMES allow-list, NATURAL_REMAINDERS, normaliseRemainder, plugNameFor
  - lib/blanks/shape3d/new-blanks.ts — NEW_BLANK_LINKS (seven, all null), isNewBlank, newBlankRecordFields
  - lib/blanks/shape3d/default-entry.ts — chooseDefaultEntry (D-09 / D-18), curvesIdentical, rockerRmsMm
  - lib/blanks/shape3d/review-report.ts — renderReviewReport and the ReviewReport rows
  - db/seed/blanks/shape3d-blanks.generated.json — every maker, 142 file-backed blanks, 197 rocker variants
  - db/seed/blanks/shape3d-review.md — the D-14 report for the founder
  - readShippedCatalog reads 230 blanks (the seven new ones with their page-less fields and a default plug's rockerName)
  - catalogSourceLine in components/rocker/rocker-datasheet.tsx — the page-less catalogue line
affects: [22-03, 22-04, 22-05, 22-06, 22-07]

actuals:
  tokens: 19400    # chars/4 over the hand-written diff (~77,800 chars); the generated JSON, the report and two fixtures add ~939,600 chars (~235,000 more on the same scale)
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "A plug rocker's name only ever comes through a reviewed allow-list keyed by the file NAME's normalised remainder; an unknown remainder stops the generator"
    - "The review report names makers, catalogue blank names, allow-listed plug names and figures only — no file name, no text from inside a file"

key-files:
  created:
    - lib/blanks/shape3d/match-arctic.ts
    - lib/blanks/shape3d/match-marko.ts
    - lib/blanks/shape3d/plug-names.ts
    - lib/blanks/shape3d/new-blanks.ts
    - lib/blanks/shape3d/default-entry.ts
    - lib/blanks/shape3d/review-report.ts
    - db/seed/blanks/shape3d-review.md
    - components/rocker/rocker-datasheet.test.ts
  modified:
    - scripts/generate-shape3d-blanks.ts
    - db/seed/blanks/shape3d-blanks.generated.json
    - lib/blanks/__fixtures__/shape3d-oracle.json
    - lib/blanks/__fixtures__/shape3d-thinning-oracle.json
    - lib/blanks/shape3d-generated.test.ts
    - lib/blanks/shipped-catalog.ts
    - lib/blanks/shipped-catalog.test.ts
    - lib/blanks/shape3d/gate.ts
    - lib/blanks/shape3d/generated-file.ts
    - components/rocker/rocker-datasheet.tsx

key-decisions:
  - "Phase 22 / 22-02: a file named with nothing after its series (or only the word Plug) is the blank's Natural when the blank has no Natural-named file, and is held for a name when it has one and the curves differ — so Arctic 9'3\" LB's one such file (rms 0.04\" from the print) ships as its Natural, and seven Arctic blanks, not eight, take a plug as their default (D-18)"
  - "Phase 22 / 22-02: two files that name the same plug with different curves ship the first A–Z (trimmed file name) and hold the other for a name; two files with identical curves ship once (Natural-named first, else first A–Z)"
  - "Phase 22 / 22-02: the D-14 report names no file — every row is the maker, the catalogue blank name, what the file became (Natural or an allow-listed plug name) and figures, per the orchestrator's 22-02 dispatch"
  - "Phase 22 / 22-02: a printed station is compared on the file where its label puts it — T stations from the tail, N stations from the NOSE, C at mid-length — so a file shorter than its print is never compared at a shifted nose station"
  - "Phase 22 / 22-02: the generator also samples every whole millimetre inside the nose's 15 mm fine zone, so the 0.05 mm gate holds at every millimetre for every blank, whatever its length's fraction"

requirements-completed: [D-04, D-09, D-13, D-14, D-17, D-18, D-20]

duration: 45min
completed: 2026-12-14
status: complete
---

# Phase 22 Plan 02: Every maker's design files, plug rockers and the review report — Summary

**The blank catalogue now reads all three makers' Shape3D files: 142 blanks carry their maker's own curves (US Blanks 80, Arctic Foam 34, Marko Foam 28) with 197 rockers between them, Arctic's plug rockers sit on one card each under the maker's own names, seven new blanks join the catalogue (230 blanks in all), and a review report lists every decision and every station over a quarter inch apart for the founder.**

## What a shaper gets

- **Arctic Foam's plug rockers on one card.** A blank like Arctic Foam 6'4" SBF carries Natural first, then Lost Driver, MO6 and MO7, each the maker's own whole curve (its own bottom, deck and outline). 25 Arctic blanks have more than one rocker.
- **Seven blanks with no Natural file stand their closest plug first**, under its own name (D-18): 6'0" SB (COLE66), 6'1" SBP (MO6), 6'4" SBM (R-64 Rocker), 6'8" SBM (R68 Rocker), 7'0" SB (HG9), 7'4" SB (HG9) and the new 7'8" SB (HG9, its only file). Closest by root-mean-square over the printed rocker: 0.27", 0.07", 0.11", 0.19", 0.27", 0.40" (the 7'8" SB has no print to compare to).
- **Seven new blanks**, each a full blank with no catalogue page: US Blanks 7'3"AX, 8'1"EAX, 8'6"EAX; Arctic Foam 7'8" SB; Marko Foam 9'0" Gun, 12'0" Gun and Wakesurf Thick. **Store links: none yet** — all seven `NEW_BLANK_LINKS` entries are null until the founder gives a page (22-05's look).
- **Marko's five SUP blanks read their files**, so the four MK-SUP-STD blanks that could not be picked (no printed thickness) now can. No SUP card was added.
- **The DATASHEET of a new blank** reads `From the Marko Foam catalog.` — no page number — and every other blank's line is unchanged (`From the US Blanks catalog, page 12.`, the page still the link).

## The generator's totals line (verbatim)

```
files 208, matched 135 blanks, new 7, file-backed 142 (US 80 / Arctic 34 / Marko 28), 197 variants, held 1 blank + 1 for a name, skipped 3 OLD + 3 protected, duplicates 3, printed litres kept 18, length moves 124, disagreements 634
```

Running it twice wrote the same bytes and the same log (checksums of the JSON, the report and both fixtures identical). The report's heading carries the day it ran, so a run on another day changes that one line.

## The review report — db/seed/blanks/shape3d-review.md

| Section | Rows |
|---|---|
| Matches | 202 (one per readable file: what it became, the default marked) |
| New blanks | 7 (all "none yet — founder") |
| Skipped | 6 — three Arctic OLD files (10'6" G, 9'4" G, 9'9" G, each with a current Natural file read instead) and the three protected Marko 10'2" M files (10'2" M and 10'2" M Thick keep their printed stations; the wide Thick has no catalogue blank) |
| Held | 2 — US Blanks 10'6"AX (D-19, the whole blank) and one Arctic 8'0" SB file named with no rocker whose curves differ from the Natural (held for a name) |
| Duplicates | 3 — Arctic 6'0" SB (COLE66 shipped, an HG9 file had the same curves), 6'2" MF (Natural shipped, MO6 the same), 6'4" SBM (MO7 shipped once) |
| Printed litres kept | 18 rockers (16 version-8 files plus two version-9 files that state no Volume: 6'4" SBM R-64 Rocker, 6'8" SBM R68 Rocker) |
| Length moves | 124 of the 135 matched blanks; for a board exactly 2" (Extra Length) shorter than the printed length, 113 are no longer long enough at the file's length |
| Disagreements over 1/4" | 634 — US Blanks 61 rocker / 124 thickness / 272 width; Arctic Foam 17 / 27 / 56; Marko Foam 26 / 12 / 39 |

`grep -c "## "` = 8; `grep -ci "author\|license"` = 0; no `.s3d`/`.s3dx` anywhere in it.

## Payload (the all-makers generated file)

- **744,484 bytes compact / 197,669 bytes gzip** — under the ~250 KB gzip line, so nothing is split (plan-time estimate 774,569 / 191,633; US Blanks alone in 22-01 was 303,889 / 80,152).
- Fixtures: shape3d-oracle.json 51,769 bytes (every shipped variant's headline figures); shape3d-thinning-oracle.json 111,201 bytes (nine control polygons: the first, last and longest Natural of each maker).

## Gates

- `npx vitest run lib/blanks/shape3d` (Task 1) — EXIT=0, 12 files, 69 tests
- `npx tsc --noEmit -p tsconfig.json` — EXIT=0 (after Task 1, and again after Tasks 2 and 3)
- `npx vitest run lib/blanks/shape3d-generated.test.ts lib/blanks/shipped-catalog.test.ts lib/blanks/shape3d lib/geometry/brd-fit.test.ts` — EXIT=0, 15 files, 257 tests
- `npx vitest run lib/blanks lib/geometry lib/units-isolation.test.ts --testTimeout=120000` — EXIT=1: 120 files, 10,636 passed, 1 failed — `lib/geometry/brd-fit.test.ts` "finishes the Longboard well inside a second", a timing case run while another executor's whole suite shared the machine; it passed alone in the line above
- `npx vitest run components/rocker` — EXIT=0, 3 files, 110 tests
- `npm run lint` — EXIT=0 (one pre-existing warning in lib/db/import-designs-action.test.ts, untouched)
- `npx vitest run --testTimeout=120000` (whole suite) — EXIT=1: 331 files, 16,579 passed, 2 skipped, **1 failed** — only the 22-03-owned case: `lib/db/blanks.test.ts` › loadPickableBlanks › "reads the committed CSVs when the browser-test source is switched on", now failing at line 105 (`expected 230 to be 219`: the stand-in reads the overlay, whose 230 blanks are all pickable — the four SUPs and the seven new blanks included — while the test still counts the CSV's 219). Line 106's `toBeLessThan(catalog.length)` will need 22-03's eye too, since every overlay blank is now pickable. 660.6 s, no timeouts.
- `git status --porcelain | grep -c 3D_blank_files` printed 0 before every commit; no commit of this plan names a path under that folder.
- The generator run twice: identical checksums on all four outputs and an identical log.

## Deviations from Plan

1. **[Plan truth] Seven D-18 blanks, not eight.** The plan's list names Arctic 9'3" LB among the blanks with no Natural file. Its one file named only with the word Plug normalises to an empty remainder, which the plan's own `NATURAL_REMAINDERS` (`""` included) reads as Natural — and its rocker sits 0.04" rms from the printed one (research). It ships as 9'3" LB's Natural, with its three plug rockers after it; the test lists seven D-18 blanks and pins 9'3" LB with no `rockerName`. Listed under Needs the founder.
2. **[Plan count] Printed litres kept 18, not 17.** Sixteen version-8 files ship (the seventeenth, a 6'2" MF MO6 file, is a duplicate of that blank's Natural) plus two version-9 files that state no Volume (6'4" SBM R-64 Rocker, 6'8" SBM R68 Rocker).
3. **[Plan count] 634 disagreements, not "~550".** The research's figure counted interior and end stations on the Natural files under its own station mapping; this is every printed station of each blank's DEFAULT entry, with nose stations read from the file's nose (Deviation 6).
4. **[Orchestrator note 1] The report names no file.** The plan's D-14 truth says "file name → blank"; the 22-02 dispatch forbids a source file's name in the report. Each Matches row is the blank, what its file became and whether it is the default — 202 rows, one per readable file. File names stay in code and tests only (the Arctic and Marko name lists as test data, the Marko hand table), as 22-01 did.
5. **[Rule 1 — accuracy] Whole millimetres inside the nose's fine zone.** With all three makers, Marko 12'0" MK-SUP-STD's width at 3683 mm (0.18 mm from the nose tip) was 0.073 mm off — the nose's 0.05 mm grid starts wherever the length's fraction puts it, so a whole millimetre inside it was never sampled. The generator now adds every whole millimetre in that zone; the knots-within-0.05 mm-at-every-millimetre test passes for every maker. (Between the last two fine samples, a few hundredths of a millimetre from a round nose tip, a pchip can still miss the true curve by more — up to about 2 mm in the last 0.05 mm of Arctic 10'2" LB — far below anything a shaper or a drawing can see.)
6. **[Rule 1 — accuracy] Nose stations compared from the nose.** Comparing at the printed `fromTailMm` put every N station of a file shorter than its print (most of them, by ~0.7") that much closer to the file's nose, inflating the width disagreements near the nose. T stations are read from the tail, N stations from the nose, C at mid-length.
7. **[Rule 3] Files outside the plan's list:** `lib/blanks/shape3d/gate.ts` (+ its test) lets a blank-level `rockerName` through under PLUG_NAME_RULE, `lib/blanks/shape3d/generated-file.ts` types it, and `match-marko.ts` gained `MARKO_PROTECTED_FILES` so a skipped protected file is reported by its blank's name and an unknown protected file stops the run. The DATASHEET test stands in for the database client with `vi.mock("@/lib/db/client")` because the component's imports reach it.
8. **[Plan wording] Plug names the plan did not list:** two Arctic files name `Retro` (no year, 8'8" E) and `Noserider` (no year, 10'9" LB); both are allow-listed as spelled (`Retro`, `Noserider`). The three plug names that carry a shaper's surname (two on 9'3" LB, one on 7'2" MF) are listed under the maker's product names as the file names spell them (D-17's exception), in `PLUG_NAMES` and in the report.
9. **[Plan cap] At most 8 entries a blank** (as the plan says), one under the schema's 1 + 8; the most any blank carries is 5 (6'4" SBM, 6'8" SBM).

## Needs the founder

- **Store links for the seven new blanks** (D-13): US Blanks 7'3"AX, 8'1"EAX, 8'6"EAX; Arctic Foam 7'8" SB; Marko Foam 9'0" Gun, 12'0" Gun, Wakesurf Thick — each null in `NEW_BLANK_LINKS` until he gives the maker's page; the generator is then re-run.
- **Arctic Foam 8'0" SB's second file** — named with no rocker, its curves differ from the Natural-named file (the research found the tail rocker 6.20 vs 5.875 cm). Held; it needs a name to ship as a plug, or to be dropped.
- **Arctic Foam 6'0" SB's two HG9 files** — one file's curves equal COLE66's (so COLE66 ships and that file is the duplicate), the other ships as HG9; COLE66 then stands first as the closest to the print (0.27" vs HG9 0.30"). He may prefer HG9's name on the shared curve. COLE66 may also carry a shaper's surname; the plan lists it as a plain product name.
- **Arctic Foam 9'3" LB** ships its Plug-named file as Natural (Deviation 1) — if he wants it under a plug name instead, it needs one.
- **The three plug names carrying a shaper's surname** (two on Arctic 9'3" LB, one on 7'2" MF) ship as listed under D-17's exception; the report shows them for his confirmation at 22-05.
- **Length moves:** 113 file-backed blanks no longer fit a board exactly 2" shorter than their printed length, because the file's plan length is shorter than the print (D-06, his pick) — the report lists each.

## Threat Flags

None beyond the plan's register. Every string in the generated file passes the string gate (now including a blank-level `rockerName`); the report holds maker names, catalogue blank names, allow-listed plug names and figures only.

## Commits

- `1e47039f` feat(22-02): tell which Arctic and Marko blank each maker's file is, and name the plug rockers
- `865955a0` feat(22-02): read every maker's design files into the blank catalogue and write the review report
- `30a516ec` feat(22-02): a new blank's DATASHEET names its maker's catalog with no page number

## Self-Check: PASSED

All six new modules, the report, the generated file and the DATASHEET test found on disk; commits 1e47039f, 865955a0 and 30a516ec found; no commit of this plan touches `lib/blanks/seed-files.ts`, `lib/db/`, `drizzle/`, `scripts/seed-blanks.ts` or `components/design/`.

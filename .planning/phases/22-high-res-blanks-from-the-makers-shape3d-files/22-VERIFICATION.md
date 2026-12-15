---
phase: 22-high-res-blanks-from-the-makers-shape3d-files
verified: 2026-12-15T22:30:00Z
status: passed
score: 5/5 roadmap truths verified; 27/27 D-IDs honoured; 7/7 plans' must-haves hold
behavior_unverified: 0
overrides_applied: 0
re_verification: false
gaps: []
deferred: []
human_verification: []
notes_for_founder:
  - "COLE66 (the default plug on Arctic 6'0\" SB) was flagged in 22-02 as a name that may carry a surname; he ruled on Doyle Rocker, Yater and Marty05 at 22-05's look but COLE66 was not named in that answer"
  - "Bookkeeping only, no code: ROADMAP.md line 205 still says 'next /gsd-execute-phase 22' (the working-tree edit has not touched it); 22-CONTEXT D-27 quotes the Longboard's old litres as 72.32 where 22-06's table says 72.34"
---

# Phase 22: High-Res Blanks from the Makers' Shape3D Files — Verification Report

**Phase Goal:** The blank catalogue's curves come from the makers' own Shape3D design files (US Blanks, Marko, Arctic now; Millennium when its files arrive), so ROCKER's blank, the blank seen from above, Customize Rocker and the fit maths read the true rocker, deck and outline along the whole length instead of straight runs between the printed stations. The files stay on the founder's machine (git-ignored, one script, one generated file, nothing from inside a file leaves it, never served, downloadable or exported). The Pick a Blank cards' catalogue links stay. The two Arctic PDFs and any OLD file are skipped.
**Verified:** 2026-12-15 on branch `premium-branding`, HEAD `22751ad1` (live as main `e7494d95`)
**Status:** passed
**Re-verification:** No, initial verification

## In plain English

The phase did what the founder asked. A blank that has a maker's file now shows that maker's own figures and curves. The card, the BLANK button, the DATASHEET, ROCKER's side view, the top view and the fit maths all read them. That covers 142 of the 230 blanks and 197 rockers, counting Arctic's plug rockers. The other 88 blanks read exactly as printed and say so on their card. The files themselves are not in git, not in the website and not in any export. The committed file holds only numbers, blank names and plug names. The four presets now start in their makers' own blanks, and the litres match the table the founder passed. The code review's two real findings were fixed. What is left is the known, deliberately deferred to-do list.

I did not start a browser or a dev server, and I ran nothing against production. The browser behaviours rest on the recorded full gate (`22-07-GATE.md`) and the founder's own "live" on 2026-12-15, as instructed. Everything below that says "run" was run here.

## Goal Achievement: the roadmap's five truths

| # | Truth | Status | Evidence |
|---|---|---|---|
| 1 | The curves come from US Blanks', Marko's and Arctic's own files | VERIFIED | `db/seed/blanks/shape3d-blanks.generated.json` holds 142 blanks (US Blanks 80, Arctic Foam 34, Marko Foam 28) and 197 rocker variants. Every one carries `curves` (rocker, thickness, width knots). `readShippedCatalog` lays them over the CSVs (230 blanks). Millennium's 61 stay on printed stations, as the goal says ("when its files arrive"). |
| 2 | ROCKER's blank, the top view, Customize Rocker and the fit read the true curve, not straight runs | VERIFIED | `prepareBlank` (`lib/geometry/blank-fit.ts:166-205`) builds rocker, thickness and width as plain pchip through the maker's knots when `curves` exist, with no round-tip wrap. I loaded all 142 blanks and 197 variants through `readShippedCatalog`, `rockerEntries`, `entryRecord` and `prepareBlank`. Over 16,293 width knots the drawn width differs from the maker's knot by 0 mm (and thickness by 0). 191 of 197 variants end in a blunt, non-zero nose, so the outline is the real one rather than a parabola. The top view (`blank-top-view.ts`) samples `onBlank.blankWidthAt`, which is that prepared curve. |
| 3 | The files stay on the founder's machine and never leave | VERIFIED | `.gitignore:72` ignores the folder. `git ls-files` shows 0 paths under it. `git log --all` shows it was never committed. No `.s3d`/`.s3dx` file name appears in the diff since the phase base `da305a1a`. Nothing under `app/`, `public/` or `components/` mentions the folder. `lib/export/*` carries no `curves`, `rockers` or `rockerName`. The generated file's 201 distinct strings and 19 key names hold only blank names, station labels, plug names and one generated-by note. There is no author, licence, file name or comment text. The review report has none of the words author, licence or `.s3d`. The file is only read through `node:fs` behind the Playwright stand-in switch. |
| 4 | The Pick a Blank cards' catalogue links are unchanged | VERIFIED | `git diff da305a1a HEAD` on the four maker CSVs is empty. `mergedRecord` copies `catalogSlug`, `pdfPage` and `catalogUrl` from the CSV row. The seven new blanks have `catalogUrl: null` (D-24). |
| 5 | The two Arctic PDFs and any OLD file are skipped | VERIFIED | The report lists 3 OLD Arctic files skipped (10'6" G, 9'4" G and 9'9" G each read from their current Natural file) and 3 protected Marko 10'2" M files skipped. 10'2" M and 10'2" M Thick are absent from the generated file, so they keep their printed stations. The two PDFs were never ingested (the totals line says 208 files, all Shape3D). |

**Score:** 5/5 roadmap truths verified.

## Every D-ID against the code

| D-ID | Ruling | Status | Evidence |
|---|---|---|---|
| D-01 | Originals out of git, one generated file plus script | VERIFIED | `.gitignore:72`; 0 tracked paths; `scripts/generate-shape3d-blanks.ts` writes `shape3d-blanks.generated.json` and `shape3d-review.md` (plus two oracle fixtures); 22-07 gate ran the three checks at the pushed range. |
| D-02 | Never shared, served, downloadable or exported; figures only | VERIFIED | Same checks as truth 3. The string gate (`lib/blanks/shape3d/gate.ts`) refuses anything outside the allow-lists. Canary-string tests exist in the unit suite, which passed. |
| D-03 | Catalogue links unchanged | VERIFIED | Truth 4. |
| D-04 | Arctic PDFs, OLD files and protected Marko files skipped | VERIFIED | Truth 5. |
| D-05 | The file's figures are what the app quotes everywhere | VERIFIED | `mergedRecord` replaces length, litres, stations and curves. The DATASHEET, card, BLANK button and Customize read the record through `prepareBlank`. |
| D-06 | File length and the file's own litres; version-8 files keep printed litres, flagged | VERIFIED | Lengths and litres come from the generated file. The report lists "printed litres kept 18" and "length moves 124". `decilitresToLitres` lives in `lib/geometry/units.ts`. |
| D-07 | Stations every 6" for every maker, file-backed only | VERIFIED | All 142 blanks have tail stations spaced exactly 152.4 mm (T0, T6, T12 … C … N6, N0). A blank with no file is its CSV record unchanged. |
| D-08 | A one-line offer on ROCKER; the board changes only on the tap | VERIFIED | `curveOfferFor` (`blank-rockers.ts:121`) is non-null only when the board's copy has no `curves` and the catalogue's has. `blank-picker.tsx:213,250` draws `BlankCurveOffer`, and Use It calls `pickBlank(offer, placement, rocker)` once. Browser proof: `e2e/blank-rockers.spec.ts:289` (one Undo step). It passed in the recorded gate. |
| D-09 | Natural plus the maker's plugs on one card, Natural first and default | VERIFIED | 25 blanks carry `rockers` (24 Arctic, 1 US Blanks), at most 4 extras. The catalogue stays 230 cards. No plug is called Natural. `rockerEntries` lists the record's own figures first. |
| D-10 | Customize always bends the Natural, never a plug | VERIFIED | `naturalCopy` is handed to `applyCustomRocker` (`blank-picker.tsx:219`), which swaps and bends in one `setState`. Browser proof: `blank-rockers.spec.ts:326`. |
| D-11 | The chooser lives on the card inside Pick a Blank | VERIFIED | `components/rocker/blank-rocker-chooser.tsx` is wired in `blank-card.tsx` and `blank-picker-dialog.tsx`. The browser test at `blank-rockers.spec.ts:174` passed in the recorded gate. |
| D-12 | The plug's name prints on the order form line, the BLANK button and the DATASHEET; the cards and the Shop keep the plain name | VERIFIED | One helper, `blankDisplayLines`/`blankDisplayName` (`custom-rocker.ts:652-669`), reads note, else `rockerName`, else `Natural`. It is used by the BLANK button, DATASHEET row (`rocker-datasheet.tsx:314`), the phone tile (`screen-tiles.ts:293`) and `blankLineText` for the order form. The card's name stays `record.name`; its rocker line shows the plug as the founder saw in the pictures. The star (`blankStarIdentity`) is untouched. Nothing in the Shop reads `rockerName`. |
| D-13 | Seven new blanks from unmatched files, named from the file, links where known | VERIFIED | All seven are in the generated file and the 230-blank catalogue (US Blanks 7'3"AX, 8'1"EAX, 8'6"EAX; Arctic 7'8" SB; Marko 9'0" Gun, 12'0" Gun, Wakesurf Thick). The five Marko SUPs map onto `MK-SUP-STD`, and the seed reports 230 of 230 pickable. |
| D-14 | A review report; the newest file wins duplicates | VERIFIED | `db/seed/blanks/shape3d-review.md` (matches, new, skipped, held, duplicates, printed litres kept, length moves, 634 disagreements over 1/4", plus an "ask the makers" section). The report names no file. |
| D-15 | A printed-only card says "From the printed catalog"; never sorted by it | VERIFIED | `blank-card.tsx:447` sets `printedOnly = record.curves === undefined` and draws `PRINTED_CATALOG_NOTE` in both card shapes. `blank-browse.ts` never reads `curves`. The wording follows the approved UI spec (American spelling, as in the rest of the app). |
| D-16 | The top view draws the maker's real outline | VERIFIED | Truth 2. Blanks with no file keep the parabola path (`prepareBlank`'s else branch is unchanged). |
| D-17 | No names from the files; the surname-plug exception | VERIFIED | Truth 3 for the string check. The three exception names (Doyle Rocker, Yater, Marty05) are present as the founder ruled at 22-05's look (D-24). See the COLE66 note under the warnings. |
| D-18 | The 8 plug-only Arctic blanks lead with the closest plug, under its own name, no "Natural" entry | VERIFIED (7, not 8) | Seven blanks carry a plug `rockerName` on their default entry: 6'0" SB (COLE66), 6'1" SBP (MO6), 6'4" SBM (R-64 Rocker), 6'8" SBM (R68 Rocker), 7'0" SB, 7'4" SB and 7'8" SB (HG9). This matches the founder's own D-22 list of seven. The ninth-listed 9'3" LB ships its one plug-named file as its Natural, documented in 22-02 Deviation 1. WR-02's fix (`1fa84d2e`) re-ran the choice on the files' own lengths, and no default changed. |
| D-19 | US Blanks 10'6"AX stays on printed stations, listed in the report | VERIFIED | Absent from the generated file; listed under Held in the report. |
| D-20 | A plug is a whole record stored per variant | VERIFIED | Each `rockers` entry has its own `name`, `lengthMm`, `volumeLitres`, `stations` and `curves`. `entryRecord` builds the whole-record copy. A saved board keeps `curves` and `rockerName` and never `rockers` (`blankCopySchema`, plus WR-01's fix `f4cd6c1b`). |
| D-21 | The presets' move is its own plan, after a look | VERIFIED | 22-06. `preset-blanks.generated.json` carries four blanks with curves. |
| D-22 | A no-Natural blank bends its first-listed plug, worded truthfully | VERIFIED | `plugSetAsideNote`, `bendSetAsideNote`, `resetRockerLabel` and `bentRockerUseLabel` are in `custom-rocker-text.ts`. Browser proof: `blank-rockers.spec.ts:353`. |
| D-23 | The screens pass as pictured | VERIFIED | Sixteen-plus pictures are in `pictures/`; the founder answered "Looks right, build on." The card draws a dot at every six-inch station, as he saw. |
| D-24 | Surname plug names shown; no store links for the seven new blanks; 8'0" SB's unnamed file held | VERIFIED | The three names are in the generated file. All seven `NEW_BLANK_LINKS` entries are null. 8'0" SB has no `rockers` and no `rockerName`. |
| D-25 | Shortboard moves to the 6'4"MB | VERIFIED | `presets.ts:187`. |
| D-26 | Longboard sits 1/4" toward the nose on the file's 9'4"B | VERIFIED | `presets.ts:584`, `inchesToMm(0.25)`. The app reports a placement of 6.35 mm. |
| D-27 | The litres pass as tabled; every preset passes ROCKER's spare-length and centre checks, held by a test | VERIFIED | I recomputed with the app's own `summarizeDesign` over `presetDesignFields`: Shortboard 29.44, Fish 34.80, Mid-length 49.82, Longboard 73.63 L, all on file-backed blanks. This matches the passed table. `lib/blanks/preset-blanks.test.ts:115-124` holds every preset to both floors and passed. |

All 27 rulings are honoured. 22-03's decision to add a third column (`rocker_name`) beyond the plan's two follows from D-18 and is recorded.

## Required artifacts and wiring

| Artifact | Status | Evidence |
|---|---|---|
| `lib/blanks/shape3d/*` (scan, bezier, thin, stations, matchers, gate, plug names, default entry, report) | VERIFIED | 12 modules with tests; unit suite green. |
| `db/seed/blanks/shape3d-blanks.generated.json` (about 744 KB) and `shape3d-review.md` | VERIFIED | Figures only (above); counts match the SUMMARYs. |
| `lib/blanks/shipped-catalog.ts` (`readShippedCatalog`) | VERIFIED | Used by the seed, the stand-in, the preset generator and the report script. `readSeedCatalog` is unchanged (empty diff on `seed-files.ts` and `csv.ts`). |
| Migration `drizzle/0020_blank_curves.sql` (3 nullable columns), schema and row mapping in `lib/db/blanks.ts` | VERIFIED | Additive and nullable. Development and production read-backs are recorded in 22-03 and 22-07: 230 of 230 matching, 142 with curves. I did not touch production. |
| `lib/geometry/blank-rockers.ts`, `custom-rocker.ts`, `design-store.tsx` (`applyCustomRocker`, `pickBlank`), `design-snapshot.ts` (`blankCopySchema`) | VERIFIED | Wired as above; store source-contract tests green. |
| `blank-rocker-chooser.tsx`, `blank-curve-offer.tsx`, `blank-card.tsx`, `blank-picker.tsx`, `customize-rocker*.tsx` | VERIFIED | Imported and used. Added to the lock inventory (`board-lock-scope.test.ts`). |
| `scripts/seed-blanks.ts`, `scripts/check-preference-columns.ts` | VERIFIED | The `blanks:` column line and the file-backed count are in place. The production recipe is in CLAUDE.md's Database section. |

## Data-flow trace

Maker figures flow end to end. Generated file → `readShippedCatalog` → seed → `blanks` table → `blankRowToRecord` (rebuilds curves key by key) → `prepareBlank` → cards, ROCKER, top view, Customize and fit. I checked the first and last links directly (above). The middle link is covered by the 230-of-230 read-back from the founder's production seed and the row-mapping tests.

## Behavioral spot-checks (run here)

| Check | Command | Result |
|---|---|---|
| Types | `npx tsc --noEmit -p tsconfig.json` | EXIT 0 |
| Blank, rocker, store, snapshot, units suites | `npx vitest run lib/blanks lib/db/blanks.test.ts lib/geometry/{blank-rockers,blank-card-text,custom-rocker-text,blank-fit,blank-browse}.test.ts components/rocker components/design lib/models lib/units-isolation.test.ts` | 64 files, 1,566 tests passed, EXIT 0 |
| The drawn curve is the maker's knots | one-off `tsx` script over the shipped catalogue (scratchpad, not in the repo) | 142 blanks, 197 variants, 16,293 knots: width and thickness off by 0 mm |
| Preset litres | `tsx` over `presetDesignFields` and `summarizeDesign` | 29.44, 34.80, 49.82, 73.63 L; Longboard placement 6.35 mm |
| Generated-file hygiene | script over every string and key | clean (allow-listed names only) |

The full gate (lint, tsc, 333-file unit suite, build, the 4,323-test browser suite and the production-build specs) is recorded in `22-07-GATE.md`. It was green after one spec-only fix (`f00e4ad2`), with no product code changed. I did not re-run it, as instructed.

## Probe execution

Not applicable. The phase declares no `probe-*.sh` scripts.

## Requirements coverage

This project traces requirements through the CONTEXT decisions, not REQUIREMENTS.md. D-01 to D-21 are named in the seven plans' `requirements:` lists (D-11 and D-15 sit in 22-05's PLAN, D-21 in 22-06's). D-22 to D-27 were added at the two looks and are implemented and recorded in 22-05 and 22-06's SUMMARYs. No orphans. The only bookkeeping slip: 22-05's SUMMARY `requirements-completed` omits D-11, D-15, D-16 and D-17, though the code covers them.

## Anti-patterns

- Debt markers (`TBD`, `FIXME`, `XXX`) in the 98 files this phase touched: none.
- Stubs: none found. The seven code-review Info items that were not fixed (below) are recorded, not stubs.
- Units rule: `lib/units-isolation.test.ts` passes. The only bare `10` in the new maths is a rounding to tenths of a millimetre in the report writer (`review-report.ts:109`), not a unit conversion, so it is not a violation.

## Known deferrals (not gaps)

The two pending to-dos cover these:

- The GUIDE words page's Shortboard figures; two hair-width custom-rocker rules; tests that still read the printed blank.
- Pick a Blank's maker-plus-name search; store links for the seven new blanks; the printed figures of the no-Natural blanks; Customize's "Natural dashed" key on them.
- The review's remaining Info items. These include the maths living under `lib/blanks/shape3d/`, the 48.6 kB presets file, the file names in the Marko hand table and matcher tests, the oracle fixture's control polygons, the preview-versus-live window, `isOldFileName`'s substring match and `--check`'s count.
- The iPhone board-file preview stall, which is webpack-dev-only and predates the phase.

## Warnings and notes (neither blocks the phase)

1. **COLE66.** This is the default plug on Arctic 6'0" SB. 22-02 flagged that it may carry a shaper's surname and put it to the founder at 22-05. His answer named only Doyle Rocker, Yater and Marty05. If he wants COLE66 off or renamed, it is one allow-list entry in `lib/blanks/shape3d/plug-names.ts` plus a generator re-run. A saved board stores the name, so the sooner the better.
2. **D-18's count.** The ruling says 8 blanks and the founder's own D-22 list has 7. The code ships 7 and treats 9'3" LB's single plug-named file as its Natural. It is documented, and the founder saw the list.
3. **Bookkeeping.** ROADMAP.md line 205 still reads "next /gsd-execute-phase 22". `22-CONTEXT` D-27's "72.32 → 73.63" is the older recorded Longboard figure; the app's before-figure in the 22-06 table is 72.34. Neither affects code.

## Human verification

None outstanding. The founder walked the live site (Pick a Blank chooser, printed-catalog note, a new blank, a plug on the BLANK button, an older board's offer, the order form's blank line, the phone) and typed "live" on 2026-12-15. This is recorded in 22-07-SUMMARY.md.

## Gaps summary

No gaps. The phase goal is met in the code, and the code matches production (migration 0020 applied, 230 blanks seeded, 142 with curves, 230 of 230 matching).

---

_Verified: 2026-12-15_
_Verifier: Claude (gsd-verifier)_

---
phase: 22-high-res-blanks-from-the-makers-shape3d-files
reviewed: 2026-12-15T13:29:30Z
depth: standard
files_reviewed: 50
files_reviewed_list:
  - components/design/design-store.tsx
  - components/print-sheets/__fixtures__/order-form-inputs.ts
  - components/rocker/blank-card.tsx
  - components/rocker/blank-curve-offer.tsx
  - components/rocker/blank-picker-dialog.tsx
  - components/rocker/blank-picker.tsx
  - components/rocker/blank-rocker-chooser.tsx
  - components/rocker/custom-rocker-drawing.tsx
  - components/rocker/custom-rocker-rows.tsx
  - components/rocker/customize-rocker-dialog.tsx
  - components/rocker/customize-rocker.tsx
  - components/rocker/rocker-datasheet.tsx
  - components/rocker/rocker-viewer.tsx
  - drizzle/0020_blank_curves.sql
  - lib/blanks/catalog.ts
  - lib/blanks/preset-blanks.ts
  - lib/blanks/shape3d/bezier.ts
  - lib/blanks/shape3d/default-entry.ts
  - lib/blanks/shape3d/gate.ts
  - lib/blanks/shape3d/generated-file.ts
  - lib/blanks/shape3d/match-arctic.ts
  - lib/blanks/shape3d/match-marko.ts
  - lib/blanks/shape3d/match-us-blanks.ts
  - lib/blanks/shape3d/new-blanks.ts
  - lib/blanks/shape3d/plug-names.ts
  - lib/blanks/shape3d/review-report.ts
  - lib/blanks/shape3d/scan.ts
  - lib/blanks/shape3d/stations.ts
  - lib/blanks/shape3d/thin.ts
  - lib/blanks/shipped-catalog.ts
  - lib/db/blanks.ts
  - lib/db/schema.ts
  - lib/geometry/__fixtures__/printed-preset-blanks.ts
  - lib/geometry/blank-browse.ts
  - lib/geometry/blank-card-text.ts
  - lib/geometry/blank-fit.ts
  - lib/geometry/blank-rockers.ts
  - lib/geometry/blank.ts
  - lib/geometry/custom-rocker-text.ts
  - lib/geometry/custom-rocker.ts
  - lib/geometry/guide-rocker.ts
  - lib/geometry/presets.ts
  - lib/geometry/screen-tiles.ts
  - lib/geometry/units.ts
  - lib/models/design-snapshot.ts
  - scripts/check-preference-columns.ts
  - scripts/generate-preset-blanks.ts
  - scripts/generate-shape3d-blanks.ts
  - scripts/report-preset-litres.ts
  - scripts/seed-blanks.ts
findings:
  critical: 0
  warning: 2
  info: 10
  total: 12
status: issues_found
---

# Phase 22: Code Review Report

**Reviewed:** 2026-12-15T13:29:30Z
**Depth:** standard
**Files Reviewed:** 50
**Status:** issues_found

## Summary

**In plain English.** This phase makes the app read each blank's true shape from the maker's own design file instead of the handful of figures printed in the catalogue, lets a card offer the maker's plug rockers as a row of buttons, offers an older board its blank's new curve with one tap, and moves the four preset boards onto those file-read blanks. I went looking for the three things that would hurt a shaper most: a wrong number they might cut foam to, a saved board that will not open, and anything that lets a maker's private file or a designer's name out of the founder's machine. I found none of those three. The numbers the app quotes are the file's own (the tail rocker of every one of the 197 rocker variants, read raw off its first station, agrees with what the file itself states to within 0.05 mm, and the drawing's levelled curve agrees with the stated tail and nose rocker in the committed test); an older saved board still opens, a board saved on a plug rocker opens on that plug, and a board carrying the new curve would still open on the old code; the committed figures file and the review report hold only maker names, catalogue blank names, allow-listed plug names and numbers (0 file extensions, 0 author/licence words in the report; the original files are git-ignored and none is tracked).

What I did find is two real but contained defects and ten smaller quality points:

1. **A board picked from Pick a Blank on a blank's first rocker carries the catalogue's whole record, other plug rockers and all, into the board and into its saved file.** The schema strips them again on load, so nothing breaks and no number changes, but the "a board carries only the one rocker it was picked with" promise is only half kept, and a saved board can carry up to eight extra sets of curves it never uses. One-line fix.
2. **The rule that picks which plug stands first on the seven Arctic blanks with no Natural file compares the file against the printed rocker at the printed nose stations, without the nose-from-the-nose correction the same script applies to its disagreement table.** The files are about 0.7" shorter than the print, so the nose stations land in the wrong place. Two of those blanks were decided by a margin of about 0.03", so the correction could flip a default — which is why it needs the founder's eye, not a silent re-run.

Everything else is bookkeeping: a stale comment, ruling numbers mis-cited in code comments, formulas that sit beside `lib/geometry/` rather than in it, a four-times-larger preset file shipped to the browser, and a few scope notes for the founder on what the repository now holds about the makers' files (their names in a hand table; nine blanks' native curve polygons in a test fixture — both recorded and accepted in 22-02, listed here so the acceptance is a conscious one).

**What I checked and found sound** (the seven things the dispatch asked about):

1. *Schemas.* `blankRecordShapeSchema` names `curves`, `rockerName` and `rockers` as optional (`lib/blanks/catalog.ts:265-267`), so a board saved before this phase parses unchanged. `blankCopySchema` (`lib/models/design-snapshot.ts:399`) drops `rockers` and pipes the rest through the one blank rule, so a plug-picked board reloads as that plug with its curves. On the still-deployed code the old schema (non-strict zod object, `BLANK_STATIONS_MAX` already 32 at `da305a1a`) strips the three new keys and accepts the 25 six-inch stations, so such a board opens there too (drawn by the printed rule, see IN-07).
2. *Database.* Migration 0020 adds three nullable columns with no default. `blankRecordToRow` writes `null` for each where a blank has no file (`lib/db/blanks.ts:56-58`), `blankRowToRecord` sets the fields only when the row holds them (`:111-113`), `isUsableRow` removes nulls before the shape rule (`:148-151`), and the seed's read-back compares JSON text for all 230 (`scripts/seed-blanks.ts:215-231`). `--check` counts per maker from the catalogue, never a typed number.
3. *Units.* Centimetres become millimetres exactly once, in the generator's `trueCurve`/`variantOf` through `centimetresToMm`/`mmToCentimetres` (`scripts/generate-shape3d-blanks.ts:184-194`), decilitres through the new `decilitresToLitres` in `lib/geometry/units.ts:50-62`; nothing under `lib/blanks/shape3d/` holds a 10 or a 25.4. The thinning gate judges the knots with the very sampler the screens draw with (`preparePchip`), on the rounded knots, so rounding cannot carry a curve past 0.05 mm (`lib/blanks/shape3d/thin.ts:53-77`), and the loop cannot spin forever (every index ends up chosen, then it throws).
4. *Customize on a no-Natural blank.* `naturalCopy` is handed in only when the board is on a plug other than the catalogue's default (`components/rocker/blank-picker.tsx:219-223`); `applyCustomRocker` swaps and bends in one `setState` (`components/design/design-store.tsx:1899-1917`); the note, reset link and footer name what is bent (`customize-rocker-dialog.tsx:152-157, 244-249, 279`). `curveOfferFor` only offers when the copy has no curves and the catalogue's default entry does (`lib/geometry/blank-rockers.ts:121-128`).
5. *Presets.* `generate-preset-blanks.ts` reads `readShippedCatalog`; `preset-blanks.test.ts:115-123` holds every preset to both ROCKER floors and the foam fit. The presets' JSON holds no `rockers` key and four `curves`.
6. *Bundles.* `shipped-catalog.ts` (744 kB JSON via `node:fs`) is reached only through a dynamic import behind `SHAPER_BLANKS_SOURCE=seed-csv` (`lib/db/blanks.ts:221-227`), which only Playwright sets; it is never read per request in production and never reaches the browser. See IN-04 for the one file that does.
7. *Report.* Every string in the report comes from a hard-coded sentence, a maker name, a catalogue blank name or `entryLabel` (an allow-listed plug name or "Natural"); the committed report has 0 occurrences of a file extension, a folder name, or the words author/licence.

## Warnings

### WR-01: Picking a blank on its first rocker stores the catalogue's whole record, other plug rockers included, on the board

**File:** `components/rocker/blank-picker-dialog.tsx:345` (and `:358`), `components/design/design-store.tsx:1765`, `:862`, `:2005`, `:2332`
**Issue:** `shownEntry` returns `row.record` itself when the checked rocker is the first one — the full catalogue record, `rockers` and all — and `pick` hands that to `pickBlank`, which stores it as `copy: record` unchanged. `buildSnapshot` then wraps `state.blank` straight into the saved board (`lib/models/design-snapshot.ts:748`), and the same object is what `shaper-open-board` in localStorage and a "Save board as file…" file carry. So any board picked from the popup on a blank's default rocker carries every one of that blank's other plug rockers (up to 8 whole records of stations plus three curves, about 4 kB each) that it never reads. `entryRecord` (`lib/geometry/blank-rockers.ts:70-72`) was written exactly to strip `rockers` ("Never carries `rockers`"), and `blankCopySchema` drops them on parse, so the saved board loads and nothing on screen is wrong — but the promise in 22-04 ("a saved board … never drags the catalogue's other rockers along", threat T-22-14) is kept only for plugs picked at index 1 and up, not for the far more common default pick. `prepareBlank` also deep-copies those `rockers` on every prepare of the board's blank (`lib/geometry/blank-fit.ts:184-190`), work that is never used.
**Fix:** Return the stripped default entry for index 0 and keep the cache keyed on the record, e.g.

```ts
// blank-picker-dialog.tsx, shownEntry
if (chosen === 0 || chosen >= row.entries.length) {
  return { chosen: 0, record: row.saved ? row.record : preparedEntry(row.record, 0).record, verdict: row.verdict };
}
```

(`preparedEntry(record, 0)` already calls `entryRecord(record, 0)`, which drops `rockers`; a saved row's record never carries them.) Add one store-contract test: after `pick` on a catalogue row, `state.blank.copy.rockers` is `undefined`. Alternatively make `pickBlank` itself drop `rockers` from any record it stores, so no future caller can re-introduce them.

### WR-02: The "closest plug stands first" rule compares the file at the printed nose stations without the nose-from-the-nose correction the same script gives its disagreement table

**File:** `lib/blanks/shape3d/default-entry.ts:31-35` (called from `scripts/generate-shape3d-blanks.ts:373-379`); compare `scripts/generate-shape3d-blanks.ts:457-468`
**Issue:** `rockerRmsMm` samples the file's rocker at each printed station's `fromTailMm` as the catalogue prints it. 22-02 Deviation 6 established that a file is usually about 0.7" (18 mm) shorter than its printed length, so a printed `N12`/`N6`/`N0` station read at its printed tail distance lands 18 mm too close to the file's nose — where the rocker climbs fastest — and the generator's own disagreement rows were changed to read T stations from the tail, N stations from the nose and C at mid-length for exactly that reason. The D-18 default pick was not. Two of the seven no-Natural blanks were decided by a hair (22-02: Arctic Foam 6'0" SB, 0.27" vs 0.30"; the others by 0.07"–0.40" with a single candidate on some), so the uncorrected nose stations could be what decides which plug stands first and is the default a shaper gets. Not a wrong figure on any blank — every plug's own curve is right — but the rule as written is not the rule as described ("closest to the printed rocker"), and it is applied inconsistently within one script.
**Fix:** Map the printed stations onto the file's length once and share it:

```ts
// generate-shape3d-blanks.ts — build the printed rocker on the file's length (same rule as the disagreement rows)
const onFile = (station: BlankStation, fileLengthMm: number, printedLengthMm: number) =>
  station.label.startsWith("T") ? station.fromTailMm
  : station.label.startsWith("N") ? fileLengthMm - (printedLengthMm - station.fromTailMm)
  : (station.fromTailMm * fileLengthMm) / printedLengthMm;
```

and pass `{ fromTailMm: onFile(station, variant.lengthMm, record.lengthMm), rockerMm }` to `chooseDefaultEntry` per candidate (the candidates differ in length, so the mapping is per variant — `rockerRmsMm` would take the printed stations and the entry's length). Re-run the generator and compare the seven D-18 defaults against the report's current list before committing; if any default flips, it changes what the founder saw at 22-05's look (D-22 names the current defaults) and must go back to him, because a saved board stores which rocker it carries (D-09's reversibility note).

## Info

### IN-01: The knot-count comment understates the real maximum by more than half

**File:** `lib/geometry/blank.ts:51`
**Issue:** "The makers' files thin to at most about 46" — the committed file's largest curve has 108 knots (22-01 recorded an average of 84.6 width knots and a max of 107 after moving to 400 samples a segment). The cap of 200 is still fine; the sentence beside it is the research's figure, not the shipped one.
**Fix:** "The makers' files thin to at most about 110 knots a curve (width curves most)."

### IN-02: Ruling numbers in code comments do not match the phase's CONTEXT numbering

**File:** `lib/geometry/presets.ts:101`, `:184`, `:580-581`; `lib/blanks/preset-blanks.test.ts:115`; `lib/geometry/__fixtures__/printed-preset-blanks.ts:3`
**Issue:** The Shortboard's move to the 6'4"MB and the Longboard's 1/4" toward the nose are cited as "D-21, D-22" and the floors test as "D-22". In `22-CONTEXT.md` those rulings are D-25 (Shortboard), D-26 (Longboard) and D-27 (the floors check); D-21 is "the presets' move is its own plan" and D-22 is the no-Natural Customize ruling. Someone reading the code against the context will land on the wrong ruling.
**Fix:** Change the five citations to D-25/D-26/D-27 as the CONTEXT numbers them (the wave-4 commit message already uses those numbers).

### IN-03: Three formulas live beside `lib/geometry/`, not in it

**File:** `lib/blanks/shape3d/bezier.ts:35-37, 74-96`; `lib/blanks/shape3d/thin.ts:42-78`; `lib/blanks/shape3d/default-entry.ts:31-35`
**Issue:** CLAUDE.md Rule 1 says every formula belongs in `lib/geometry/`. The cubic Bernstein evaluation, the envelope read of a doubled-back polyline, the greedy pchip thinning gate and the root-mean-square rule are formulas. They are pure, have no React/browser/database import, and every exported function has unit tests, so the spirit of the rule (verifiable in isolation) is kept; only the address differs, and `lib/units-isolation.test.ts`'s sweep for a stray factor does not walk this folder.
**Fix:** Either move `bezier.ts` and `thin.ts` under `lib/geometry/` (e.g. `lib/geometry/bezier.ts`, `lib/geometry/pchip-thin.ts`) with `lib/blanks/shape3d/` keeping the file-format reading, or add the folder to the units-isolation sweep and note the exception in `lib/geometry/blank.ts`'s header. No behaviour change either way.

### IN-04: The presets' blank file shipped to the browser grew from 12.9 kB to 48.6 kB

**File:** `lib/blanks/preset-blanks.ts` (imports `preset-blanks.generated.json`, now 48,571 bytes; 12,917 at `da305a1a`)
**Issue:** This JSON is statically imported by `presetDesignFields`, which the design store and the home page's preset cards use, so it is in the browser bundle for every visitor. Four blanks now carry curves and 25 stations each. About 10 kB gzipped — acceptable, and it is the right trade for a preset that opens in its maker's own curve — but it is the one place this phase added weight to the page, and nothing measures it.
**Fix:** None required. If it matters later, the curves alone could be split into a lazily-imported sibling, since the home cards only need lengths and litres.

### IN-05: The makers' file names are in committed code

**File:** `lib/blanks/shape3d/match-marko.ts:23-52`, `:78-82`; the Arctic and US Blanks matchers' tests
**Issue:** D-01/D-02 keep the files and their contents out of the repository; the Marko hand table (28 rows plus 3 protected) necessarily lists each Marko file's name beside its blank, and the other two makers' matcher tests use real file names as test data. 22-02 Deviation 4 recorded this ("File names stay in code and tests only") and the review report itself names none. A file's name is not its contents, but if the repository is or becomes public, these names say which design files the founder holds. Nothing to fix in code unless the founder wants the Marko table replaced by a table keyed on a hash of the name; listed so the acceptance is explicit.
**Fix:** Founder's call. If wanted: key `MARKO_FILES` on `sha256(fileBaseName).slice(0, 12)` and keep the plain names only on his machine.

### IN-06: The thinning-oracle fixture carries nine blanks' curves in the makers' native form

**File:** `scripts/generate-shape3d-blanks.ts:513-534`; `lib/blanks/__fixtures__/shape3d-thinning-oracle.json` (111 kB)
**Issue:** For the first, last and longest Natural of each maker, the fixture commits the raw Bézier control polygons (anchors and both handles, 27 curves) in centimetres — the maker's design curve exactly as drawn, not thinned. D-02 allows "the curve's figures" and the plan asked for this fixture, and the 0.05 mm knots in the main file already reproduce every curve for practical purposes, so this adds little exposure — but it is the richest form of a maker's work in the repository and the only place the raw control points appear.
**Fix:** Founder's awareness. If he prefers, the gate test can be run against the thinned knots re-sampled densely (the pchip is the app's truth) rather than the control polygon, and the fixture dropped.

### IN-07: In the window where a preview and the live site share production, the old code quietly drops a board's new curve on re-save

**File:** `lib/models/design-snapshot.ts:399` (new), old `blankRecordSchema` at `da305a1a`
**Issue:** CLAUDE.md notes Vercel previews read and write the production database. If a signed-in shaper saves a board from a preview of this branch (copy carries `curves`, maybe `rockerName`) and then opens and re-saves it on the still-deployed live site, the old schema strips the two keys on parse and the re-save writes the board without them: the board silently goes back to the printed-rule drawing and the offer line reappears on the new code; a D-18 plug board reads "Natural" on the old code. Not a failure to load, and the deploy order (migrate, deploy, seed) closes the window quickly — recorded so nobody reads a vanished curve as a bug in the new code.
**Fix:** None in code. Keep the preview-to-production gap short, as the plan already does; the founder should not test saving on a preview with a real board.

### IN-08: `isOldFileName` matches any name containing OLD

**File:** `lib/blanks/shape3d/scan.ts:209-211`
**Issue:** `baseName(name).includes("OLD")` skips a file named GOLD, BOLD, HOLD or OLDSMOBILE as "an OLD file". Today's three OLD files are the only hits and every skip is listed in the report by blank, so a false skip would be visible — but a Millennium run with such a name would lose a blank's curve without an error.
**Fix:** `/\bOLD\b/.test(baseName(name))` (word boundary), or `/(^|[\s_-])OLD/`.

### IN-09: A keydown on the radiogroup itself reads as index 0

**File:** `components/rocker/blank-rocker-chooser.tsx:63-64`
**Issue:** `Number(null)` is `0`, which `Number.isInteger` accepts, so when the event target has no `data-rocker-index` (focus on the group wrapper) the arrows move from pill 0 rather than from the checked pill as the comment intends. Harmless today (the pills carry the tab stop) but the fallback never runs.
**Fix:** `const raw = (event.target as HTMLElement).getAttribute("data-rocker-index"); const at = raw === null ? chosen : Number(raw);`

### IN-10: `--check` prints the file-backed count but does not fail on it

**File:** `scripts/seed-blanks.ts:183` (the `file-backed:` line) against `:186-212` (the count checks)
**Issue:** The total and per-maker counts fail the check when they differ from the catalogue; the new `file-backed: N of total carry curves` line is printed only. The exact read-back comparison below it does fail if any blank's curves are missing, so a half-seeded table is still caught — but 22-07's recipe reads "142 of 230" off this line by eye.
**Fix:** Compare `stored.filter((r) => r.curves).length` with `catalog.filter((r) => r.curves).length` and set `exitCode = 1` with a one-line message when they differ, like the other counts.

---

_Reviewed: 2026-12-15T13:29:30Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Fixes applied (2026-12-15, after the review)

| Finding | Commit | What changed |
|---|---|---|
| WR-01 | f4cd6c1b | A picked blank no longer carries the maker's other plug rockers: the picker hands over the stripped first entry, and the store drops `rockers` from any record it keeps. Source-contract tests on both. |
| WR-02 | 1fa84d2e | The "closest plug stands first" rule places the printed stations on each file's own length, through the one function the disagreement rows already use. The generator re-run changed no default (the seven no-Natural blanks lead as the founder saw them at D-22) and the figures file is byte-identical. |
| Info (three) | ca348f05 | The stale knot count, the ruling numbers (D-25 to D-27), the chooser's keyboard edge. |
| — | ea99f027 | Not a review finding: the board-file preview test follows the app's own closest US Blanks pick (the makers' curves moved it from the 6'3"RP to the 6'5"R), and its open-as-board test waits 30 s for a cold dev-server page. |

The other seven Info items stand as written, for a later pass.

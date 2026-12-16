# Phase 22: High-Res Blanks from the Makers' Shape3D Files - Research

**Researched:** 2026-12-14
**Domain:** reading Shape3D 8/9 design files (cubic Bézier curves) into a committed generated catalogue overlay; blank curve fitting; Pick a Blank / ROCKER UI
**Confidence:** HIGH on decoding, matching and sizes (all proven by running scripts over the real files this session); MEDIUM on UI placement (read from code, not built); two founder-level open questions (litres method, Natural fallback) are flagged, not guessed.

> Provenance: no external library or web source was needed — the whole phase is local files plus this repo. `[VERIFIED: run]` = proven by a node/tsx script run this session over the real files (scripts live in `/private/tmp/claude-501/s/877293803707/scratchpad/`, none in the repo). `[VERIFIED: path:line]` = file opened with Read this session, value quoted. `[ASSUMED]` = needs confirmation. No file bytes, `Author`/`License`/`Comment`/`Name` text or person names are quoted anywhere below; where a decision (D-17) names people, the names are elided on purpose.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**The founder's standing rulings (2026-12-14, before the discussion)**
- **D-01:** The originals stay out of git: only a file the app generates from them is committed, with the script that rebuilds it. — Reversibility: one-way.
- **D-02:** The 3D files are never shared: never served, never downloadable, never written into any export (.brd, STEP, DXF), never shown as a file. The generated file carries only the curve figures the catalogue needs — no file bytes, licence strings or names from inside the files. — Reversibility: one-way.
- **D-03:** The Pick a Blank cards' catalogue links keep going to each maker's own PDF or web page (quick 261114-vwo's `catalog_url`); nothing changes there.
- **D-04:** The two Arctic PDFs and any file whose name says OLD (`94_Gun OLDNAT`, `99_Gun OLDNAT`, `106_Gun OLDNAT`) are skipped. One Marko 10'2 M file is a protected Shape3D file with no readable curves and is skipped too. *(Research finding: it is all three 10'2 M files, see Q4.)*

**What the file's figures replace**
- **D-05:** For a blank with a maker's file, the file's figures are what the app quotes everywhere: the DATASHEET's blank rows, the Pick a Blank card, the BLANK button, Customize Rocker's stations. The October 2026 hand corrections of the printed figures are superseded for those blanks.
- **D-06:** The file's headline wins too: length, widest width, thickest point and the tip rockers come from the file's curves; litres are worked out from the file's own shape by the app's volume maths, so the card's litres agree with the drawing. The catalogue's printed litres are only cross-checked (D-14's report).
- **D-07:** A file-backed blank lists stations every 6 inches for every maker — tail, 6, 12, 18 … to the centre and the same from the nose, as US Blanks print — whatever its maker printed. A blank without a file keeps exactly the stations its maker printed.
- **D-08:** A saved board keeps its blank by value (Phase 11), so nothing moves under it. When a shaper opens a board whose blank now has a file, ROCKER shows one quiet line under the blank card beside Customize Rocker — "This blank's maker's curve is now available" with a Use it button; the board changes only on that tap, and the line is gone once taken or when the blank is swapped. Never in the drawing.

**Plug rockers and variants**
- **D-09:** One catalogue blank carries a rocker chooser: Natural plus the maker's plug rockers (MO6, HG9, R-Fish, TIF, Lost Driver, Retro 2021 …), each the maker's own curve under the maker's own name. Natural is always listed first and is always the default. The catalogue stays the same size: Arctic's 34 blanks stay 34 cards. — Reversibility: costly (a board stores which rocker it carries).
- **D-10:** Customize Rocker always bends the Natural rocker, never a picked plug.
- **D-11:** The chooser lives inside Pick a Blank, on the blank's card, so the plug is picked with the blank; ROCKER's blank card then shows the picked rocker's name.
- **D-12:** A picked plug rocker's name prints with the blank's name on the order form's blank line (`Arctic Foam 6'4" MF R-Fish`), on the BLANK button and on the DATASHEET's blank row. The Pick a Blank cards and the Shop keep the plain blank name. Natural prints nothing extra, as today.

**Unmatched blanks and files**
- **D-13:** A maker's file with no blank in the catalogue becomes a new catalogue blank, named from the file. Its catalogue link points at the maker's store page for the model where one exists, else none.
- **D-14:** The build writes a review report into the repo, like the October audit's, listing every station where the file and the printed catalogue disagree by more than a quarter inch; the file still wins (D-05). Where one blank has two files, the newest by the date inside the file wins and the report says so.
- **D-15:** A blank with no file keeps its printed stations and its card carries a small note, "From the printed catalogue". Nothing is sorted by it.

**What a shaper sees**
- **D-16:** The blank seen from above (ROCKER's TOP VIEW tab and the corner drawing on a computer) draws the maker's real outline from the file, nose and tail included, with the board's outline laid on it. A blank with no file keeps today's parabola-from-the-tip drawing.
- **D-17:** No names from the files: nothing on screen says who designed a blank (the files' Author fields — [three designers' names elided here on purpose; see 22-CONTEXT.md D-17]) or that a file exists. Only the curve's figures leave a file (D-02).

### Claude's Discretion
- How the generated file is shaped and where it lives (beside the CSVs under `db/seed/blanks/`, a sibling of `preset-blanks.generated.json`), how many points per curve it stores, and how the `blanks` table and a board's by-value blank copy carry the curve (a nullable column or a richer `stations` shape — an additive migration, production first per CLAUDE.md).
- Decoding Shape3D 8 and 9; the stray-byte files; the `BoardInfo` files; Shape3D's own `Volume` unit.
- Matching a file to a catalogue blank by name, with the report (D-14) listing every match, every new blank (D-13) and every skip (D-04).
- The sampling of the drawings and the fit maths from the curve, and the metric readings (CLAUDE.md Rule 2).
- The exact words of the offer line (D-08), the printed-only note (D-15) and the chooser's labels (D-09) — drafted by the planner, shown to the founder in pictures before the build.

### Deferred Ideas (OUT OF SCOPE)
- The payment work (v1.7 Turn on Pro follows this phase).
- Any change to the Pick a Blank cards' catalogue links.
- Exporting or showing a maker's file in any form.
- Millennium's files (a later run of the same script, no new decisions).
</user_constraints>

## Project Constraints (from CLAUDE.md)

- Rule 1: every formula in `lib/geometry/`, pure (no React/browser/DB), every export unit-tested; expected values from committed golden fixtures generated by a script, never hand-transcribed. A Bézier evaluator, the decimator's error gate and any blank-litres function are geometry → `lib/geometry/` (or a pure `lib/blanks/` module the generator script imports).
- Rule 2: metric in storage, `Mm`/`Litres` branded types, conversions only via `lib/geometry/units.ts`. Shape3D is centimetres: ONE conversion at the reading boundary through `units.ts` (no bare `10`/`25.4` elsewhere; `lib/units-isolation.test.ts` walks for stray factors — the generator under `scripts/` must still go through `units.ts`).
- Database: additive nullable column → `npm run db:migrate:prod` BEFORE the deploy; the founder types it. Last migration is `0019_display_name_key_no_spaces.sql` [VERIFIED: ls drizzle], so the next is `0020`.
- Users are shapers: copy is plain English; the offer line, note and chooser words are drafted for the founder's approval in pictures first.
- Next.js here is not the Next.js you know (AGENTS.md): read `node_modules/next/dist/docs/` before any route/server change (this phase should need none: the catalogue read already streams).
- Playwright's own dev server runs on 3100; never name `.env*` paths in Bash; `cd` never into subfolders (use `git -C` / absolute paths) [CITED: MEMORY.md].

## Summary

The Shape3D curves decode cleanly and exactly. Each `Bezier3d` is a piecewise cubic whose segment *i* is `P[i], Tangents_2[i], Tangents_1[i+1], P[i+1]`; the three curves are functions of `x` = distance from the **tail** in centimetres (x = 0 tail, x = `Length` nose), `Otl` is a half outline (y = half-width), `StrBot`/`StrDeck` carry height in `z` with the rocker already levelled so its lowest point is 0. Proof: across 202 usable files the header `Thickness` equals the curves' maximum (deck − bottom) to 0.005 cm and the header tip rockers equal the curve tips to 0.006 cm, while the other handle convention is wrong by up to 6.1 cm. Against the printed US Blanks catalogue (77 Natural blanks, 846 interior stations) the files agree within a median 0.034" (rocker), 0.045" (thickness), 0.111" (width); the interior outliers become D-14's report.

`Volume` is in **decilitres** (litres = Volume ÷ 10; 154 file-vs-catalogue comparisons, mean ratio 0.998). 205 of 208 files hold readable curves; the three that do not are *all three* Marko 10'2 M files (Shape3D `Protection` — encrypted body; not to be touched). Matching is rule-based for US Blanks and Arctic and a 28-row hand table for Marko; plug variants of one Arctic blank are *different full curve sets* (bottom, deck and outline all move), so a variant must be a whole record, not a rocker patch.

**Primary recommendation:** write one generator (`scripts/generate-shape3d-blanks.ts`) that reads the ignored folder with a tolerant tag scanner (no XML dependency, never reading the four text tags), evaluates each Bézier densely, thins each of three curves to ~13/16/33 knots with the app's own pchip as the error gate (≤ 0.05 mm), samples the D-07 six-inch stations from the true curve, and commits `db/seed/blanks/shape3d-blanks.generated.json` plus a review report; carry the knots on a new optional `curves` field of `BlankRecord` (additive nullable jsonb column `curves` on `blanks`), have `prepareBlank` build its three curves from `curves` when present, keep `readSeedCatalog` CSV-only (223-blank tests stay green) and add a separate overlay reader used by the seed, the stand-in and the preset generator.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Reading the makers' files, thinning curves, review report | Founder's machine (Node script) | — | Files never leave the machine (D-01/D-02); CI has no files |
| Shipped curve data | Repo file (`db/seed/blanks/*.generated.json`) | Database (`blanks.curves` jsonb) | Same pattern as `preset-blanks.generated.json`; table is the runtime catalogue |
| Merging CSV + generated file | Node server (`lib/blanks/`, pure mapping) | Seed script, stand-in read | One overlay reader so the seed, the browser-test stand-in and the preset generator can never drift |
| Curve fitting (`prepareBlank`) | `lib/geometry` (pure, browser + server) | — | Every reader follows `PreparedBlank` (viewer, top view, fit, custom rocker, .brd suggestion) |
| Blank litres, headline figures | `lib/geometry` (pure) / generator | — | Rule 1; litres computed once in the generator or at prepare time, tested |
| Rocker chooser, offer line, printed-only note | Browser (client components in `components/rocker/`) | Server action none | Pure display + one store move; catalogue already streamed to the client |
| Board's by-value copy of the picked rocker | Browser design store → saved board JSON | DB (saved boards, `user_blanks` copy) | Phase 11 D-01: a board keeps its blank by value |
| Plug name on printouts | `lib/geometry/custom-rocker.ts` naming helpers → order form text | DATASHEET, BLANK button | One helper (`blankDisplayLines`) already feeds all of them |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| (none new) | — | Reader = regex tag scanner over ISO-8859-1 text | Two files carry an unescaped `&` in a text tag — a strict XML parser rejects them (Python's `xml.etree` failed exactly those two [VERIFIED: run]); the scanner also never touches `Name`/`Author`/`License`/`Comment`, which is D-02 by construction |
| `lib/geometry/pchip.ts` `preparePchip` | in repo | The error gate for thinning: knots are accepted only if pchip through them stays ≤ tolerance of the dense curve | Same sampler the app fits with, so the gate proves what the app will draw |
| `zod` (installed) | existing | Bounded shape rule for the new fields (`blankRecordShapeSchema`) | Already the one untrusted-blank rule [VERIFIED: lib/blanks/catalog.ts:200] |
| `tsx` / `vitest` | existing | Script runner / unit tests | Existing pattern (`npx --no-install tsx --tsconfig ./tsconfig.json scripts/…`) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Thinned knots | Bézier control points + an in-app evaluator | Similar size (~1 KB/variant) but needs a new evaluator in the app, parametric tips (outline overshoots x < 0 on 11 files) and a second curve family beside pchip; knots reuse `PreparedPchip` unchanged |
| New `curves` column | A richer `stations` shape | Old deployed code reads `stations` as `BlankStation[]`; a changed shape breaks production the moment the seed runs. A new nullable column is ignored by old code (explicit select lists) |
| `fast-xml-parser`/DOM | tag scanner | Extra dependency + the `&` failure + would parse the text tags D-02 forbids us to carry |

**Installation:** none. **Version verification:** n/a (no packages). Node v24.19.0, tsx and vitest present in `node_modules/.bin` [VERIFIED: run].

## Package Legitimacy Audit

No external package is added by this phase (`slopcheck` not applicable). Packages removed: none. Packages flagged SUS: none.

## Architecture Patterns

### System Architecture Diagram

```
 founder's machine only                                   committed to the repo
 ┌────────────────────────────────────┐   gate: header-vs-curve    ┌─────────────────────────────────────┐
 │ db/seed/blanks/3D_blank_files/*    │──► scripts/generate-       │ db/seed/blanks/                     │
 │ (git-ignored .s3dx/.s3d, 3 makers) │    shape3d-blanks.ts       │   shape3d-blanks.generated.json     │
 └────────────────────────────────────┘    1 scan tags (latin-1)   │   shape3d-review.md  (D-14 report)  │
        never read: Name Author License     2 evaluate Bézier       │ lib/geometry/__fixtures__/          │
        Comment                             3 thin to knots (pchip  │   shape3d-oracle.json (header figs) │
                                              gate ≤0.05 mm)        └──────────────┬──────────────────────┘
                                            4 6" stations from curve               │
                                            5 match name → (vendor,blank)          ▼
                                                                    lib/blanks/shipped-catalog.ts  (overlay)
   db/seed/blanks/*.csv ─► readSeedCatalog (CSV only, UNCHANGED) ──►  CSV record + generated variant(s)
                                                                    │        │            │
                                  scripts/seed-blanks.ts ◄──────────┘        │            │
                                   (+ blanks.curves, blanks.rockers)         │            │
                                          │                                  │            │
                                          ▼                                  ▼            ▼
                               Neon `blanks` table          SHAPER_BLANKS_SOURCE=seed-csv   scripts/generate-preset-blanks.ts
                                          │                 (Playwright, no DB)             (own plan; presets may re-pin)
                                          ▼
                              lib/db/blanks.ts loadPickableBlanks ─► ROCKER page (streamed Promise)
                                          │
                                          ▼
         use-blank-list ► prepareBlank(record)   record.curves ? pchip through knots : sqrt-root through stations (today)
                                          │
        ┌─────────────┬───────────────┬───┴─────────┬───────────────────┬────────────────────┐
        ▼             ▼               ▼             ▼                   ▼                    ▼
  Pick a Blank   BLANK button    ROCKER viewer   top view (D-16)   Customize Rocker    fit / .brd suggest /
  card+chooser   + offer line    + DATASHEET     real outline      (bends Natural)     order form blank line
  (D-09/D-11/15) (D-08/D-12)     (D-12)                            (D-10)              (D-12)
        pick ─► design store pickBlank(variant record) ─► board.blank.copy (by value, Phase 11 D-01)
```

### Recommended Project Structure
```
scripts/generate-shape3d-blanks.ts        # the only thing that reads 3D_blank_files; exits 1 if the folder is absent
lib/blanks/shape3d/                       # pure, unit-tested, NO fs: scan.ts (tags→curves), bezier.ts, thin.ts,
                                          #   match.ts (name rules + Marko table), gate.ts (header-vs-curve)
lib/blanks/shipped-catalog.ts             # Node-only overlay: readSeedCatalog() + generated JSON → records
db/seed/blanks/shape3d-blanks.generated.json   # "never hand-edit" note, like preset-blanks.generated.json
db/seed/blanks/shape3d-review.md          # D-14 report (matches, new blanks, skips, held files, >1/4" stations)
lib/geometry/__fixtures__/shape3d-oracle.json  # header figures per variant, from the script (CI has no files)
drizzle/0020_blank_curves.sql             # ADD COLUMN curves jsonb, ADD COLUMN rockers jsonb (nullable)
```

### Pattern 1: Bézier evaluation (decoder core) [VERIFIED: run]
**What:** a curve has `P[0..n]` anchors, `T1[i]` the *incoming* handle of anchor i, `T2[i]` the *outgoing* handle. Segment i: `B(t)=(1−t)³P[i]+3(1−t)²t·T2[i]+3(1−t)t²·T1[i+1]+t³P[i+1]`. Axes: `Otl`: x length, y half-width (z = 0). `StrBot`/`StrDeck`: x length, z height (y = 0).
```ts
// proven over 202 files: swapped handles give up to 6.1 cm thickness error vs 0.005 cm
const seg = (c, i) => [c.P[i], c.T2[i], c.T1[i + 1], c.P[i + 1]];
const at = (s, t, k) => { const u = 1 - t; return u*u*u*s[0][k] + 3*u*u*t*s[1][k] + 3*u*t*t*s[2][k] + t*t*t*s[3][k]; };
// y or z AT x: sample each segment densely, then for outlines take the MAX |y| among polyline crossings of x
// (handles of 11 outlines overshoot x<0 / x>L at the tips; a bisection on x(t) would be wrong there).
```
**Reader rules:** read the file as latin-1 text; find the first `<Board>` (a `<BoardInfo>` preamble may precede it); take curves from `<Otl>|<Outline>|<OutlineDef>`, `<StrBot>|<Bottom>|<curveDefSide0>`, `<StrDeck>|<Deck>|<curveDefSide3>` (the last triple is only the two Arctic `…R-64 Rocker`/`…R68 Rocker` files); a point is `<Point3d>\s*<x>…</x>\s*<y>…</y>\s*<z>…</z>` — whitespace between x/y/z varies (US `6'8 A`, `7'10 SP`, `7'3 AX`, `8'1 EAX`, `8'2 A`, `8'6 EA/EAX` put each on its own line) [VERIFIED: run]; ignore `<Symmetry_center>` points; `Number_of_slices`/`Couples_N` are not needed.

### Pattern 2: knots, not stations, carry the curve
`BlankRecord` gains `curves?: { rocker: Knot[]; thickness: Knot[]; width: Knot[] }` with `Knot = [fromTailMm, valueMm]` (width = full width, thickness = deck − bottom, rocker = bottom z) — exactly the three attribute curves `prepareBlank` already builds (`attributeCurve` per attribute, own knots, [VERIFIED: lib/geometry/blank-fit.ts:137-181]). `stations` stays the D-07 six-inch list (labels `T0 T6 … C … N6 N0`), so the dots, the DATASHEET, the BLANK button, Customize Rocker's printed stations (`custom-rocker.ts:251,296`) and `blank-card-art.ts:124` keep working untouched. In `prepareBlank`: `curves ? preparePchip(knots) : attributeCurve(stations, …)`; the width curve skips `roundZeroTips` (the knots carry the true tip). `levelCurve` still levels the rocker (already 0 in every file: bottom minimum ≤ 0.002 cm [VERIFIED: run]).

### Pattern 3: a variant is a whole record
Plug rockers change bottom, deck and outline (vs Natural, per variant: bottom median 0.75" max 2.02", deck median 0.75" max 1.74", length up to 0.41" [VERIFIED: run, 58 variants]). Store per catalogue row: the default variant in the row's own columns (`lengthMm`, `stations`, `curves`, `volumeLitres`) and the others in an optional `rockers: [{ name, lengthMm, volumeLitres, stations, curves }]` (jsonb, nullable). Choosing a plug on a card builds `{ ...record, ...variant, rockerName: variant.name, rockers: undefined }`; that record is what `pickBlank(record, placement)` stores in `board.blank.copy`. Natural/default has `rockerName` absent. `blankDisplayLines` (`custom-rocker.ts:637`) then returns `rockerName` instead of `"Natural"` on its second line and every consumer of that helper follows (BLANK button `blank-picker.tsx:134`, card `blank-card.tsx:413`, DATASHEET `rocker-datasheet.tsx:302`, order form `order-form-words.ts:154`, viewer `rocker-viewer.tsx:775`, top view `rocker-top-view.tsx:212`).

### Anti-Patterns to Avoid
- **Changing `readSeedCatalog`'s output.** `lib/blanks/catalog.test.ts:53-59,191-194` pins 101/33/28/61 = 223 blanks, 219 pickable, exactly four SUP left out [VERIFIED: file read]; about 30 more test files read it for goldens. Add a new overlay reader; leave this one CSV-only.
- **Putting the dense curve in `stations`.** Every dot/row/table reader would show 60 stations.
- **Sampling stations from the thinned pchip.** Sample the 6" stations from the true Bézier (error then ≤ 0.05 mm from the knots' curve at that point, never accumulates).
- **A `Date`-based "newest wins" rule.** There is no date tag (see Q2).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| XML parsing | A DOM/XML parser or dependency | 40-line tag scanner (below the surface of the 4 forbidden text tags) | `&` in two files; D-02 |
| Curve thinning verification | A bespoke error metric | `preparePchip(knots).sample(x)` vs dense samples | The gate must be the app's own sampler |
| CSV reading | A second reader | `parseCsv` + `rowsToBlankRecords` (`lib/blanks/csv.ts`, `catalog.ts`) | Strict, one units boundary |
| Integration for litres | New quadrature | `simpsonIntegrate` (`lib/geometry/volume.ts:478`) | Already tested |
| Unit conversion | `/10`, `/25.4` in the script | `units.ts` (`mm`, `litres`, `inchesToMm`) | Rule 2 + `units-isolation.test.ts` |
| Review report format | New format | Mirror `db/seed/blanks/review-decisions/README.md` + `scripts/blank-report-shared.ts` | Founder already reads that shape |

**Key insight:** the app already has the right abstraction (per-attribute knot lists → `PreparedPchip`); feeding it denser, honest knots is a data change plus one branch in `prepareBlank`, not a new curve engine.

## Findings Q1–Q7

### Q1. Decoding — proven by running
| Fact | Evidence |
|------|----------|
| Format | 208 design files: 188 v9, 17 v8 (`.s3d`), 3 headerless-protected; all degree-3, all `Symmetry` 6 (mirror about the stringer) → **no asymmetric blank exists**; `Open` = 0 for outline, 1 for bottom/deck; point counts of P/T1/T2 always equal [VERIFIED: run, 205 files] |
| Units/axes | centimetres; x from tail (0) to nose (`Length`); outline last anchor x = `Length` ± 0.004 cm; first anchor x = 0 exactly [VERIFIED: run] |
| Handle rule | segment = P[i], T2[i], T1[i+1], P[i+1]; header Thickness vs max(deck−bottom): 0.005 cm (this rule) vs 6.085 cm (swapped) over 202 files |
| Header consistency | `Tail_rocker`/`Nose_rocker` = curve tip heights ≤ 0.006 cm; `Width` = 2·max half-width ≤ 0.15 cm on 201 of 202; **one file fails its own header: US `10'6 AX Natural` (outline max 49.5 cm vs header 58.9 cm; the printed catalogue says 58.9 cm)** |
| v8 vs v9 | v8 tags `Outline/OutlineDev/Bottom/Deck`, no `Volume`/`LengthDev`/`VersionNumber`, `Version` text `8.00`; v9 `Otl/StrBot/StrDeck`. `OutlineDev` (developed outline) is not needed. 17 v8 files: all curve-readable |
| Layout variants | 2 v9 Arctic files use `OutlineDef/curveDefSide0/curveDefSide3`; 9+ US files put x,y,z on separate lines; two files have an unescaped `&` in a text tag (US `10'0 BG`, Arctic `88_Gun NAT`) — no stray control byte exists (0 bytes < 0x20 besides tab/CR/LF) |
| Protected | `MARKO 10'2 M`, `…M Thick`, `…M Thick_wide`: `<Protection>2</Protection>` then ciphertext. Two also have a readable `BoardInfo` (headline numbers only). **Do not attempt to decode** — skip, report, keep printed stations |
| Volume unit | `Volume` is in **decilitres** (litres = Volume ÷ 10). E.g. US `6'2 A`: Volume 560.304 → 56.03 L; printed 55.1 L. Catalogue litres ÷ (Volume/10): mean 0.998, 120 of 154 within ±2% [VERIFIED: run] |

**US Blanks, Natural files vs printed stations** (77 blanks; station x = the catalogue's own `station_in_from_tail` used as file x; arc-length mapping changes nothing material) [VERIFIED: run]:

| Stations | n | Rocker \|Δ\| (in) median / mean / p90 / max | Thickness | Width |
|----------|---|--------------------------|-----------|-------|
| Interior (T6…N6) | 846 | 0.034 / 0.056 / 0.121 / 0.553 | 0.045 / 0.055 / — / 0.219 | 0.111 / 0.203 / 0.466 / 3.785 |
| Ends (T0, N0) | 156 | 0.076 / 0.093 / 0.166 / 0.641 | 0.489 / 0.491 / — / 1.752 | 1.916 / 1.840 / 3.00 / 5.746 |

Arctic's Natural plugs match their printed rocker (rms 0.02" for 10'2 LB, 0.06" 6'4 SBF, 0.02" 8'8 G, 0.04" 9'9 LB …). Stations > ¼" off (D-14 report size): US 18 rocker / 0 thickness / 185 width at interior stations (+9/125/138 at ends); Arctic 4/1/21 interior; Marko 20/11/23 interior — roughly 550 rows in total, mostly widths and tip thicknesses.

**Lengths (D-06 consequence):** US Blanks prints the *developed* length — printed `length_in` − file `LengthDev` = mean 0.023" (n = 79) but − `Length` = mean 0.714" (0.24"–1.31"). The curves' x runs 0…`Length`, so a file-backed `lengthMm` = `Length` (plan) makes every US blank ~0.7" shorter than printed. Extra Length defaults to 2" (`extraLength: inchesToMm(2)`, `lib/fit-defaults-preference.ts:86`), so a few blanks flip in/out of "long enough" for a given board — a visible but correct consequence, to be shown in the review. Arctic: printed − `Length` mean 0.677" (range −2.52…+1.85).

### Q2. Name matching
**US Blanks (rule):** regex `^(\d+)'(\d+)\s*([A-Z]+)(.*)$` on the base name → key `{ft}'{in}"{code}`; the tail text carries `Natural`, a year (`2020/2021/2022`) or `_Natural_Stringerless`/`_Wake Surf`. Handles `5'10RP`, `8'9Y`, `7'5  A` (double space). 82 files → 79 match the catalogue (78 blanks: `5'0"W` has two files = two rockers, Natural + Wake Surf), **3 unmatched** (`7'3"AX`, `8'1"EAX`, `8'6"EAX`: the catalogue has no such blank → D-13 new blanks). Catalogue blanks with no file: **23** (22 EPS/SUP-EPS + `6'8"P`) — CONTEXT said 19. No dated-and-undated pair exists in US Blanks (the year names are the only file of their blank).
**Arctic (rule):** strip; `^(\d+)'(\d+)` or a 2–3 digit run (`64`→6'4, `510`→5'10, `102/103/106/109`→10'x, `99`→9'9); then letters = series (`Egg`→`E`, `Gun`→`G`, `mf`→`MF`); remainder = plug name. 95 files → 3 `OLD` skipped, 92 → 34 keys: **33 catalogue blanks (every one has ≥ 1 file) + 1 new** (`7'8" SB`, single file `Plug HG9`). Single-file blanks: 9 (10'2 LB, 10'6 G, 6'1 SBP, 6'8 F, 7'2 F, 7'8 SB, 8'8 G, 9'4 G, 9'9 G) → 25 blanks get a chooser. Suffixes seen: NAT / Nat / `Plug NAT` / `NAT Plug` / `NAT_Plug` / bare `Plug` (9'3 LB) / bare name (`80_SB`), MO6, MO7 (`M07`, `M06` spellings), HG9 (`H09`), R-FISH, TIF, TP, Lost Driver, Speedsteer, Banzaii, R3, ROR-3/4/10, R-64, R68, Retro 2021, Noserider (2021), Planner, Reverse Rocker, Viral 8-2, MINIMAL 84, FBC, T1, COLE66, and three whose file names carry a person's surname (see Open Question 3).
- **No Natural file** for 8 Arctic blanks: 6'0 SB, 6'1 SBP, 6'4 SBM, 6'8 SBM, 7'0 SB, 7'4 SB, 7'8 SB, 9'3 LB. For two the printed rocker equals a file anyway (6'1 SBP `MO6` rms 0.07"; 9'3 LB bare `Plug` rms 0.04"); the rest are 0.16"–0.40" rms from their nearest plug.
- **Duplicates:** `64_SBM_MO7` / `_1` are byte-identical apart from text tags; `60_SB COLE66` = `60_SB HG9` and `62_MF_M06_Plug` = `62_MF_NAT_Plug` have identical curves under two names; `80_SB` vs `80_SB Plug NAT` differ (tail rocker 6.20 vs 5.875 cm).
- **"The date inside a file":** there is no date tag (tags matching date/time/created/modified: none; `Speed_Time` ×9 is unrelated). Dates exist only as free text inside `Comment` in 37 files (dd/mm/yyyy) and years in 59. Recommendation: identical curves → keep one, list the other name in the report; different curves, no readable date → keep both as rockers (`80_SB`) or hold for the founder; the generator may read date *digits* from `Comment` transiently but must not store or print the text.
**Marko (hand table, 28 rows):** file names are irregular (`MARKO 10 6 Gun blank`, `MARKO 96 Gun`, `MARKO 12 0 mk sup`, `… copy`, trailing spaces). 31 files − 3 protected = 28 readable: **25 match catalogue blanks, 3 do not** (`9'0 GUN`, `12'0 GUN`, `5'2.5 Wake Thick` → D-13 new blanks). CONTEXT's "seven Marko new blanks" is wrong: the five SUP files (`8'0`, `9'0`, `10'0`, `11'0`, `12'0`) map onto the five existing `MK-SUP-STD` blanks, four of which are *unpickable today for missing thickness* — the files make them pickable. Catalogue Marko blanks with no file: 3 (`7'5" Machine All`, `10'2" M`, `10'2" M Thick`).
**Totals after D-13:** 223 + 7 new (3 US X-variants, 1 Arctic, 3 Marko) = 230 blanks; file-backed **142** (US 78 matched + 3 new − `10'6"AX` held = 80; Arctic 34; Marko 25 matched + 3 new = 28), printed-only **88** (US 24 incl. the held one, Marko 3, Millennium 61). About 198–201 rocker variants (92 Arctic files less 3 identical duplicates, 81 US files, 28 Marko).

### Q3. The generated file
Shape (one JSON, compact, `note: "GENERATED by scripts/generate-shape3d-blanks.ts … never hand-edit"`):
```json
{ "note": "...", "blanks": [ { "vendor": "US Blanks", "name": "6'2\"A",
    "lengthMm": 1880.4, "volumeLitres": 56.03, "isNew": false, "catalogUrl": null,
    "stations": [ {"label":"T0","fromTailMm":0,"rockerMm":49.0,"thicknessMm":24.7,"widthMm":243.9,"flag":null}, "…D-07 six-inch list…" ],
    "curves": { "rocker": [[0,49.0],"…"], "thickness": [["…"]], "width": [["…"]] },
    "rockers": [ { "name": "MO6", "lengthMm": 0, "volumeLitres": 0, "stations": [], "curves": {} } ] } ] }
```
(figures illustrative of shape only). No file bytes, no source file names (keep those in the report), allow-listed plug-name strings.
- **Size, measured:** thinning every usable file to ≤ 0.05 mm through the app's pchip: knots/blank rocker avg 13.2 (max 19), thickness 15.6 (24), width 33.1 (46) = ~62; with 16.4 stations avg (max 25, under `BLANK_STATIONS_MAX = 32`, `lib/blanks/catalog.ts:176`) the 202 variants serialise to **775 KB compact / 192 KB gzip** (0.1 mm tolerance: 659 KB / 154 KB). Today's whole catalogue streamed to ROCKER is 339 KB / 37 KB gzip [VERIFIED: run]. Add a payload task: send only the default variant to the list and hold non-default rockers back (or accept ~+150–190 KB gzip) — measure at plan time.
- **seed-files.ts / overlay:** new `lib/blanks/shipped-catalog.ts` `readShippedCatalog(dir)` = `readSeedCatalog` + the generated file, matched on exact `vendor`+`name` (`SEED_CSV_FILES` order untouched, `lib/blanks/seed-files.ts:18-23`). Used by `scripts/seed-blanks.ts`, the `seed-csv` branch of `loadPickableBlanks` (`lib/db/blanks.ts:180-185`) and `generate-preset-blanks.ts`. Everything else (`outliers`, `make-catalog-reports`, goldens) stays on `readSeedCatalog`.
- **schema + migration:** `lib/db/schema.ts` `blanks` (line 217) gains `curves: jsonb("curves").$type<BlankCurves>()` and `rockers: jsonb("rockers").$type<BlankRockerOption[]>()`, both nullable → `drizzle/0020_…sql`, `npm run db:generate`; production migrate BEFORE deploy (additive). Old deployed code names columns explicitly in its select (`lib/db/blanks.ts:156-168`) so it ignores them, and reads only `stations`/`lengthMm` (valid six-inch stations) if the seed runs first.
- **Touch list (five places name every column):** `blankRecordToRow`/`blankRowToRecord` (`lib/db/blanks.ts:44-82`), `isUsableRow` (111-127), `readBlankRows` select (157-167), `scripts/seed-blanks.ts` `onConflictDoUpdate.set` (106-115) and its read-back select (143-155). **Pitfall:** the seed's verification compares `JSON.stringify(csvRecord) !== JSON.stringify(stored)` (`seed-blanks.ts:196-199`) — key order must round-trip; compare against the overlay record, in the same key order.
- **Shape rule:** extend `blankRecordShapeSchema` (`catalog.ts:200-218`) — it is also the saved-board copy rule (`design-snapshot.ts:384`) and zod **strips unknown keys on parse**, so a new field not named there silently disappears from every saved board. Add `curves` (≤ 200 knots/curve, finite, |value| ≤ `BLANK_VALUE_MAX_MM`, x strictly increasing — `preparePchip` throws otherwise), `rockerName` (≤ `BLANK_TEXT_MAX`), and `rockers` for catalogue rows only (not for a board copy).
- **Playwright stand-in:** `playwright.config.ts:57` sets `SHAPER_BLANKS_SOURCE: "seed-csv"`; with the overlay read there, the browser suite sees the real curves without any file on the machine.
- **generate-preset-blanks.ts:** reads `readSeedCatalog()` today (`scripts/generate-preset-blanks.ts:62`). All four captured preset blanks (`6'3"RP`, `5'10"RP`, `7'4"SP`, `9'4"B`) have files, so regenerating from the overlay would change every new board's blank, the Board Rack litres and the pinned fixtures (`phase14-preset-*.json`, `phase16-*litres-pin.json`). Treat as its **own plan**: first land everything with presets still on CSV, then switch presets with the founder's look and re-pinned goldens.

### Q4. Where the curve flows
Smallest change: `prepareBlank` (`blank-fit.ts:161-181`) builds rocker/thickness/width from `record.curves` when present, else exactly today's path (an `undefined` `curves` keeps all existing goldens byte-for-byte). `PreparedBlank`'s type is unchanged (`PreparedPchip` either way), so ROCKER viewer, `withCustomRocker` (samples the natural rocker on a 1/16" grid, `custom-rocker.ts:226-260`), `blankOutlineStations`/`buildBlankTopView` (`blank-top-view.ts:129-221`, which already samples `blankWidthAt` at every width-printed station plus tip extras — with the real outline the extras are harmless), the `.brd` suggestion (`brd-blank-suggest.ts:180-191` uses `naturalOf(prepared)`) and `blankTipRockers` (`blank-fit.ts:727-733`, reads printed `T0`/`N0` — present in the six-inch list) follow with no change. D-16's "real outline, tail included" therefore needs **no new drawing code**: a blunt tail simply reads a non-zero half-width at x = 0 (US tail tip median 6.1" full width, max 17.1"; nose 0.04"–13.5") and the drawing closes square (header note, `blank-top-view.ts:23-24`); a 0-wide nose is in the knots.
**Volume path (D-06):** see Open Question 1. The geometry routine, if the app computes it, is a new pure `blank-volume.ts` over `PreparedBlank` using `simpsonIntegrate`.

### Q5. The screens (where each decision attaches)
| Decision | Attach point |
|----------|--------------|
| D-09/D-11 chooser | `BlankCard` (`components/rocker/blank-card.tsx:368-529`): the whole card is covered by an absolute `<button data-pick>` (lines 519-527) with the star and Remove as *sibling* controls above it; the chooser must be a sibling the same way (a control inside the pick button would pick on tap). Per-card chosen variant lives in the popup (like its other view state), the card recomputes `prepareBlank` + `judgeBlank` for the chosen variant, `onPick` passes that record. |
| D-12 plug name | `blankDisplayLines`/`blankDisplayName` (`custom-rocker.ts:637-653`): `BlankIdentity = Pick<BlankRecord,"vendor"\|"name">` gains optional `rockerName`; second line = custom note, else `rockerName`, else `"Natural"`. Callers: BLANK button, card line 413, DATASHEET 302, order form `blankLineText` (`order-form-words.ts:154`), viewer, top view. The Pick a Blank card's *name* (`record.name`) stays plain; its rocker line shows the chosen rocker (D-11). `blankStarIdentity` is unchanged (stars key on vendor+name). |
| D-08 offer line | `BlankPickerHost` (`blank-picker.tsx:196-227`) already holds `result.blanks` (catalogue) and renders `<CustomizeRockerSection />` (line 224); render the one-line offer beside it when the board's `copy` has no `curves` and the catalogue row with the same vendor+name does. "Use it" = `pickBlank(catalogueDefaultVariant, board.blank.placement)` (placement/cut/thinning carry over, `design-store.tsx:1744-1771`); gone when taken, swapped or removed. |
| D-10 Natural only | `withCustomRocker` bends `naturalOf(prepared)`, i.e. the *copy's own* rocker, which on a plug copy is the plug. So applying a custom rocker from a plug-picked board must first swap `copy` to the catalogue's Natural variant (find by vendor+name; needs the catalogue in `CustomizeRockerDialog`'s scope) and clear `rockerName` in the same `setState` (one undo step); picking a plug clears any custom `rocker` exactly as a plain pick does (`blank.ts:129-131`, `design-store.tsx:1744`). |
| D-15 note | `BlankCard` header block (`maker` line, 416-426) or under the figures: condition = `record.curves === undefined`. Not sorted, not filtered. |
| Datasheet | `rocker-datasheet.tsx:295-302` already prints `BLANK — vendor name` + rocker line; with six-inch stations the T12/C/N12 BLANK cells are always numbers (dashes disappear). |
| Print | order-form blank line `blankLineText` only (D-12). |

### Q6. Risks
| Risk | Finding / handling |
|------|--------------------|
| Stray-byte files | actually an unescaped `&`; the scanner is immune; never use an XML parser |
| `BoardInfo` / Protection | 3 Marko files unreadable (all of 10'2 M); never decode the body; skip + report |
| v8 vs v9 | tag-name aliases above; v8 has no `Volume` (17 files) |
| Layout variants | whitespace-tolerant point regex; `OutlineDef`/`curveDef*` alias for 2 files |
| Asymmetric / non-cubic | none exist (205/205 symmetric, 615/615 degree 3) — keep both as hard asserts: refuse the file otherwise |
| Header ≠ curves | `10'6 AX` fails its own header (outline 9.4 cm narrower than header) — gate in the generator; hold the blank on printed stations and list it for the founder to raise with the maker |
| Outline tip overshoot | handles with x < 0 / > L on 11 outlines — evaluate parametrically, take the upper envelope at each x; sample finer (0.05 mm) within 15 mm of each tip so the thinning gate sees round tips |
| `StringerMeasurement` 0/1 | 144 vs 61 files; curves x still spans 0…`Length` in both. Fit to printed stations is looser for 1 (median rms 0.41" vs 0.19", all variants, not only Naturals) and arc-length mapping does not explain it — unexplained, `[ASSUMED]` harmless; the D-14 report will show any real disagreement |
| Fixture rule | goldens come from a script over the files, committed; the files are not. Parser unit tests use **hand-written synthetic XML** with invented numbers (never a slice of a real file); the header-oracle fixture holds only numbers |
| ~30 `readSeedCatalog` test files | stay green only if it stays CSV-only |
| Payload / saved-board size | a file-backed copy grows from ~1.3 KB to ~4 KB; board-file and import batching limits (`BOARD_FILE_MAX_BYTES` 20 MB, `IMPORT_BATCH_MAX_BOARDS` 25) are not threatened |
| `isPickable` | needs a `C` station with thickness and non-null first/last thickness — satisfied by construction; the four SUP files make the four unpickable SUPs pickable |

### Q7. Validation Architecture → see the section below.

## Common Pitfalls

### Pitfall 1: zod drops the new fields
**What goes wrong:** `curves`/`rockerName` vanish from a saved board on reload. **Why:** `blankRecordShapeSchema` is `z.object({...})` and strips unnamed keys (note at `catalog.ts:206-207`). **Avoid:** add the fields to the schema in the same task that adds them to the type; test a round trip through `boardBlankSchema` (`design-snapshot.ts`). **Warning sign:** a picked plug reads Natural after reload.

### Pitfall 2: non-increasing knots crash a render
`preparePchip` throws on a repeated/backward x. Dedupe knots closer than 1e-6 mm in the generator and enforce strictly increasing x in the schema (the stations rule at `catalog.ts:215-217` is the model); otherwise a malformed imported board file takes ROCKER down.

### Pitfall 3: sampling the tip with a coarse step
A round nose is √-shaped at the tip; a 1 mm step cannot see it. Sample 0.05 mm within 15 mm of each end before thinning (gate then holds 0.05 mm at the tips — verified on 202 files).

### Pitfall 4: the preset ripple
Moving presets to file-backed blanks changes every new board and re-pins Phase 14/16 goldens and the macOS desktop baselines (local only). Separate plan, founder's look.

### Pitfall 5: seed read-back equality
`JSON.stringify` equality in `seed-blanks.ts:196-199` is order-sensitive; build the DB row→record mapping so key order equals the overlay's.

### Pitfall 6: "Natural first" without a Natural file
8 Arctic blanks have no NAT file (Open Question 2). A UI that assumes `rockers[0]` is Natural will mislabel `MO6`/`HG9` as Natural.

### Pitfall 7: person's name on screen via a plug name
Three Arctic plug *file names* contain a surname; shipping them as chooser labels would break D-17. The generator's plug-name table is an allow-list reviewed by the founder, not a pass-through of file-name text.

## Code Examples

### Thinning gate (generator) — built on the app's own sampler [VERIFIED: run, 202 files]
```ts
// import { preparePchip } from "@/lib/geometry/pchip";  (scripts use the repo's alias via --tsconfig)
function thin(dense: { x: number; y: number }[], tolMm: number) {
  let idx = [0, dense.length - 1];
  for (;;) {
    const c = preparePchip(idx.map((i) => dense[i]));
    let worst = 0, at = -1;
    dense.forEach((p, i) => { const e = Math.abs(c.sample(p.x) - p.y); if (e > worst) { worst = e; at = i; } });
    if (worst <= tolMm || at < 0) return idx.map((i) => dense[i]);
    idx = [...idx, at].sort((a, b) => a - b);
  }
}
```
### Six-inch stations (D-07) from the true curve
Marks at k·6" from each tail for k·6" ≤ L/2 − 3" (so no mark sits within 3" of `C`), labels `T{in}`/`C`/`N{in}`; `fromTailMm` of `N{k}` = L − k·6". 6'2": T0…T30, C, N30…N0 = 13 stations; 12'6": 27 (≤ 32). Fields exactly as `BlankStation` (`blank.ts:17-30`): `label`, `fromTailMm`, `rockerMm`, `thicknessMm`, `widthMm`, `flag: null`.

## Runtime State Inventory (data migration aspect)

| Category | Items Found | Action Required |
|----------|-------------|-----------------|
| Stored data | Production `blanks` rows (stations/lengths change for ~142 blanks, new nullable columns); saved boards and `user_blanks` hold blank copies **by value** | Migrate prod (additive) → deploy → seed prod; saved boards untouched (D-08 offer line is the only path) |
| Live service config | None — verified: no external service holds blank names | none |
| OS-registered state | None — verified: nothing scheduled references blanks | none |
| Secrets/env vars | None; `SHAPER_BLANKS_SOURCE=seed-csv` (Playwright only) keeps its name | none |
| Build artifacts | `lib/blanks/preset-blanks.generated.json` (only if presets move); `public/__dev/blank-outliers.html` is generated from CSVs | regenerate presets in their own plan; outliers page stays CSV |

## Common data checks not to forget
`db/seed/blanks/3D_blank_files/` is ignored by `.gitignore:72` (`/db/seed/blanks/3D_blank_files/`) and `git check-ignore` confirms it for a file inside [VERIFIED: run]. The generator must exit 1 with a plain message when the folder is absent, and CI/vitest must never need it.

## State of the Art
Not applicable (internal data pipeline). The one relevant change: the app's blank curves move from "square-root rule through 5–15 printed stations" (Phase 14 D-13, `root-curve.ts`) to "pchip through the maker's own curve" for file-backed blanks; the root rule remains for printed-only blanks.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `StringerMeasurement` = 1 needs no special handling | Q6 | Some Arctic/US files' stations misalign; the D-14 report would show large deltas |
| A2 | Natural-fallback for the 8 no-NAT Arctic blanks (nearest-to-printed file listed first) is acceptable | Pitfall 6 | A plug mislabelled as Natural |
| A3 | Marko SUP files are the same blanks as the five `MK-SUP-STD` rows | Q2 | Two SUP cards instead of one |
| A4 | ≤ 0.05 mm thinning tolerance is the right default (0.1 mm would save ~15–20% bytes) | Q3 | Payload vs fidelity trade-off; both are far below what a shaper sees |
| A5 | Dropping `deckLengthMm` handling is harmless (unused by UI, `grep` shows only storage uses) | Q3 | none visible |
| A6 | Order form / viewer title showing the plug name via the shared helper is wanted (D-12 names only order form, BLANK button, DATASHEET) | Q5 | viewer title/top-view caption read "R-Fish" too |

## Open Questions

1. **How are litres "worked out by the app's volume maths" (D-06)?**
   - Known: no blank-litres function exists. A fill-factor model `V = k·∫w·t dx` reproduces Shape3D's own Volume only to sd 3.7% (k mean 0.919, range 0.865–1.108, n = 183); `w·t − c·t²` is no better (sd 4.3%); the file's 2–7 slices are too sparse to integrate (−11.8% mean). Shape3D's own Volume ÷ 10 agrees with the printed litres to mean 0.998 (±2% on 120/154); 17 v8 files have no Volume tag.
   - Recommendation: take litres = file Volume ÷ 10 where present (the file's own shape, exact to Shape3D), printed litres for the 17 v8 files (flagged in the report); implement the pure Simpson estimator only if the founder insists litres be the app's own — and then accept ±4%. Ask before planning the volume task.
2. **What is "Natural" for the 8 Arctic blanks with no NAT file?** Options: (a) the file whose bottom is closest to the printed rocker, labelled by its own name with Natural dropped from the chooser for that blank; (b) keep the printed stations as Natural and offer the plugs beside it. Recommend (a); founder to confirm.
3. **Plug names containing a person's surname** (3 Arctic files: two 9'3" LB, one 7'2" MF) vs D-17. Recommend dropping or renaming those chooser entries via the allow-list; founder decides.
4. **All three Marko 10'2 M files are protected, not one** (two keep a readable header block only). Recommend: skip all three, keep printed stations, report them; the `Thick_wide` one has no catalogue blank to fall back on.
5. **New blanks:** 3 US (`7'3"AX`, `8'1"EAX`, `8'6"EAX`), 1 Arctic (`7'8" SB`), 3 Marko (`9'0" Gun`, `12'0" Gun`, a wake-surf Thick) — names and store links to be approved with the report; the five Marko SUP files are matches, not new blanks.
6. **`10'6"AX` file contradicts its own header** — hold on printed stations (recommended) or accept the 49.5 cm outline.
7. **Presets** — move in a separate plan after a founder look.
8. **Length semantics** — file blanks ≈ 0.7" shorter for US Blanks; confirm the founder accepts the list shifting.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | generator, tests | ✓ | v24.19.0 | — |
| tsx / vitest | scripts / tests | ✓ | in `node_modules/.bin` | — |
| 3D_blank_files (3 zips + 3 folders) | generator only | ✓ on founder's machine | 208 design files + 2 PDFs | none needed in CI (generated JSON committed) |
| Neon dev / prod | migration + seed | not probed (founder runs `db:migrate:prod` and the production seed himself) | — | stand-in via `SHAPER_BLANKS_SOURCE=seed-csv` |
| Playwright browsers | e2e | not probed this session | — | `npx playwright install chromium webkit` |

## Validation Architecture

> `workflow.nyquist_validation` is `true` in `.planning/config.json` [VERIFIED: config read].

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest (node env) `vitest.config.ts` includes `lib/**/*.test.ts`, `components/**/*.test.ts`; Playwright for browser (iphone, android, desktop projects, own server on 3100) |
| Config file | `vitest.config.ts`, `playwright.config.ts` |
| Quick run command | `npx vitest run lib/blanks lib/geometry/blank-fit.test.ts lib/geometry/custom-rocker.test.ts lib/geometry/blank-top-view.test.ts` |
| Full suite command | `npm test` (units); `npm run test:e2e` (browser, once per phase before the push; scoped specs per wave: `PW_PORT=… npx playwright test e2e/blank-picker.spec.ts …`; `npm run test:e2e:prod` for the new interactive chooser) |

### Phase Requirements → Test Map (D-ids)
| ID | Behavior | Test Type | Automated Command | File Exists? |
|----|----------|-----------|-------------------|-------------|
| D-02/D-17 | scanner never emits `Name/Author/License/Comment` text (canary strings in synthetic XML); generated JSON keys/strings pass an allow-list; `.gitignore` still ignores the folder; nothing under `public/`/`app/` references it | unit | `npx vitest run lib/blanks/shape3d` | ❌ Wave 0 |
| D-04/Q6 | protected / OLD / PDF / header-vs-curve-failing files are skipped with a reason | unit | same | ❌ Wave 0 |
| Q1 | Bézier evaluator vs hand-computed cubic; handle order; v8/v9/alias/whitespace variants parse to the same curves | unit | same | ❌ Wave 0 |
| Q1 | header oracle: every generated variant's length/width/thickness/tail+nose rocker/litres equal `shape3d-oracle.json` (from the script) | unit (CI-safe) | `npx vitest run lib/blanks/shape3d-generated.test.ts` | ❌ Wave 0 |
| D-05/Q3 | thinned knots: pchip through them within 0.05 mm of the dense curve (recompute from the stored Bézier control polygon in the fixture subset) | unit | same | ❌ Wave 0 |
| D-07 | every file-backed blank has T/C/N six-inch labels, ≤ 32 stations, strictly increasing, `isPickable`, `isWellFormedBlankRecord`; printed-only blanks byte-equal to the CSV record | unit | `npx vitest run lib/blanks/shipped-catalog.test.ts` | ❌ Wave 0 |
| D-13/D-14 | match table: every usable file maps to a blank or is listed new; 82/92/28 file counts; report lists every match, skip, new blank | unit | `npx vitest run lib/blanks/shape3d/match.test.ts` | ❌ Wave 0 |
| D-09/D-12 | `blankDisplayLines/Name` with `rockerName`; Natural unchanged; `blankStarIdentity` unchanged | unit | `npx vitest run lib/geometry/custom-rocker.test.ts` | extend ✅ |
| D-16 | `prepareBlank` with `curves`: reads station values at stations, blunt tail half-width at x = 0 equals the file's; without `curves` all existing goldens identical | unit | `npx vitest run lib/geometry/blank-fit.test.ts lib/geometry/blank-top-view.test.ts` | extend ✅ |
| D-10 | custom rocker on a plug board swaps to Natural; picking a plug clears custom rocker | unit (store/pure helper) | `npx vitest run components/design` | ❌ Wave 0 |
| Schema | `blankRecordShapeSchema` accepts new fields, rejects non-increasing knots / > 200 knots / NaN; saved-board round trip keeps `curves`/`rockerName` | unit | `npx vitest run lib/models/design-snapshot.test.ts lib/blanks/catalog.test.ts` | extend ✅ |
| Seed | `blankRecordToRow` ↔ `blankRowToRecord` JSON-equal incl. key order | unit | `npx vitest run lib/db/blanks.test.ts` | extend ✅ |
| D-08/D-09/D-11/D-15 | chooser on a card (Natural first, pick plug → BLANK button + datasheet show its name), offer line + Use it, printed-only note, phone + short screen | e2e (desktop + iphone + android) | `npx playwright test e2e/blank-picker.spec.ts e2e/rocker-top-view.spec.ts` + new `e2e/blank-rockers.spec.ts` | ❌ Wave 0 |
| D-12 | order form text carries the plug name (PDF text via existing order-form words test) | unit | `npx vitest run components/print-sheets` | extend ✅ |

### Sampling Rate
- **Per task commit:** the scoped vitest line for the files touched.
- **Per wave merge:** `npm test` + touched Playwright specs + `npm run lint`.
- **Phase gate:** full unit suite green; full browser suite once (phone + desktop) and `test:e2e:prod`; read the suite's EXIT line in its own call before any push [CITED: MEMORY.md push-gate note]; desktop baselines re-recorded only if a diff is the intended look.

### Wave 0 Gaps
- [ ] `lib/blanks/shape3d/*.test.ts` — scanner, Bézier, thinning, match table, gate (synthetic XML only)
- [ ] `lib/blanks/shipped-catalog.test.ts`, `lib/blanks/shape3d-generated.test.ts` + `lib/geometry/__fixtures__/shape3d-oracle.json` (from the script)
- [ ] `e2e/blank-rockers.spec.ts` (+ helper additions in `e2e/helpers/blank-picker.ts`)
- [ ] a one-off payload/timing probe run at plan time: `prepareBlank` + `listBlanks` over 230 blanks with the knot counts above (not measured here)

## Security Domain

`security_enforcement` is true (ASVS level 1, block on high) [VERIFIED: config read].

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|------------------|
| V2 Authentication / V3 Session | no | unchanged (catalogue read is the public owner-less query) |
| V4 Access Control | no | `lib/db/blanks.ts` stays SELECT-only from `blanks` (ownership test); new columns add no new statement |
| V5 Input Validation | **yes** | `blankRecordShapeSchema` (zod) for DB rows, saved boards, board-file imports and `user_blanks` copies: bounded knot counts, finite numbers, increasing x; generated JSON read through the same schema |
| V6 Cryptography | no | the Protected files are never decoded |
| V8 Data Protection / IP | **yes** | D-01/D-02: the folder stays ignored; scanner never reads text tags; allow-listed strings only; no source file names in shipped data; test fails if `3D_blank_files` is referenced from `app/`, `public/`, `components/`, `lib/export/` |
| V12 Files | yes | generator reads only the fixed folder, writes only the two fixed outputs; never serves, copies or moves a source file |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Hostile board file / imported board with a giant or non-monotonic `curves` array | DoS / Tampering | schema bounds + strictly increasing x; `isPickable` refine |
| Maker file bytes or names leaking into a `.brd`, STEP, DXF or board file | Information disclosure | export writers read the board's blank only through figures; the copy carries curve numbers and an allow-listed plug name; canary test on the board-file and export outputs |
| Person's name shown via a plug label | Information disclosure (D-17) | plug-name allow-list table reviewed by the founder |
| Production `blanks` overwritten by a bad seed | Tampering | seed's read-back equality + counts (`seed-blanks.ts`), `--check` before/after, founder runs production steps |

## Sources

### Primary (HIGH — read or run this session)
- 22-CONTEXT.md, the 2026-12-14 todo, `CLAUDE.md`, `.planning/config.json`
- `lib/geometry/blank.ts`, `blank-fit.ts` (prepareBlank, blankTipRockers), `root-curve.ts`, `blank-top-view.ts`, `custom-rocker.ts` (`withCustomRocker`, `blankDisplayLines`), `lib/blanks/{catalog,csv,seed-files}.ts`, `lib/db/{blanks,schema}.ts`, `scripts/{seed-blanks,generate-preset-blanks}.ts`, `components/rocker/{blank-card,blank-picker,customize-rocker}.tsx`, `rocker-datasheet.tsx` (284-304), `order-form-words.ts`, `design-store.tsx` (pickBlank/setBlankRocker), `design-snapshot.ts`, `playwright.config.ts`, `vitest.config.ts`, `.claude/skills/sketch-findings-shaper/references/blank-top-view.md`
- Node/tsx scripts in `/private/tmp/claude-501/s/877293803707/scratchpad/` run over all 208 files and the four CSVs

### Secondary / Tertiary
- none (no web sources used)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no dependencies; reuse of in-repo samplers
- Decoding/matching/sizes: HIGH — measured over the real files
- Architecture (new column + overlay reader): MEDIUM-HIGH — follows existing patterns, not built
- UI attach points: MEDIUM — code read, card chooser interaction untested
- Litres method: LOW until the founder answers Open Question 1

**Research date:** 2026-12-14
**Valid until:** 2027-01-13 (stable; re-run the scripts if the founder adds Millennium files or replaces any file)

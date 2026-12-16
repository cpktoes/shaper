---
phase: 22-high-res-blanks-from-the-makers-shape3d-files
plan: 01
subsystem: blanks
tags: [shape3d, bezier, pchip, blank-catalogue, generated-file, playwright]

requires:
  - phase: 11
    provides: BlankRecord, prepareBlank, blankRecordShapeSchema, readSeedCatalog, the seed-csv stand-in
provides:
  - lib/blanks/shape3d/ — the Shape3D tag scanner, Bézier envelope sampler, 0.05 mm thinning gate, six-inch stations, US Blanks name rule, string gate, generated-file types
  - scripts/generate-shape3d-blanks.ts and the committed db/seed/blanks/shape3d-blanks.generated.json (US Blanks only)
  - lib/blanks/shipped-catalog.ts — readShippedCatalog, the CSV catalogue with the generated file laid over it
  - BlankRecord.curves / rockerName / rockers, named in blankRecordShapeSchema
  - prepareBlank's curve branch (plain pchip through the knots, no round-tip wrap)
  - e2e/blank-rockers.spec.ts — the tracer's browser proof
affects: [22-02, 22-03, 22-04, 22-05, 22-06, 22-07]

actuals:
  tokens: 30000    # chars/4 over the hand-written diff (~119,000 chars); the generated JSON and two fixtures add ~370,800 chars (~92,700 more on the same scale)
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "A maker's file never leaves its folder: one generator reads it on the founder's machine and writes a figures-only overlay; the tests read the overlay and two script-written oracle fixtures"
    - "An overlay reader (readShippedCatalog) beside the untouched CSV reader, so the catalogue pins and goldens stay on the printed figures"

key-files:
  created:
    - lib/blanks/shape3d/scan.ts
    - lib/blanks/shape3d/bezier.ts
    - lib/blanks/shape3d/thin.ts
    - lib/blanks/shape3d/stations.ts
    - lib/blanks/shape3d/match-us-blanks.ts
    - lib/blanks/shape3d/gate.ts
    - lib/blanks/shape3d/generated-file.ts
    - lib/blanks/shipped-catalog.ts
    - lib/blanks/shape3d-generated.test.ts
    - lib/blanks/__fixtures__/shape3d-oracle.json
    - lib/blanks/__fixtures__/shape3d-thinning-oracle.json
    - scripts/generate-shape3d-blanks.ts
    - db/seed/blanks/shape3d-blanks.generated.json
    - e2e/blank-rockers.spec.ts
  modified:
    - lib/geometry/blank.ts
    - lib/geometry/units.ts
    - lib/geometry/blank-fit.ts
    - lib/blanks/catalog.ts
    - lib/db/blanks.ts
    - e2e/helpers/blank-picker.ts

key-decisions:
  - "Phase 22 / 22-01: the dense curve is read at 400 samples per Bézier segment, not 96 — at 96 the 0.05 mm gate spent about a fifth more width knots following the polyline's own corners; from 400 up the count no longer moves (SHAPE3D_SAMPLES_PER_SEGMENT in bezier.ts, shared by the generator and the oracle test)"
  - "Phase 22 / 22-01: the generated file holds 77 US Blanks blanks / 78 rockers, not the plan's 78 / 79 — the plan's count included 10'6\"AX, which D-19 holds on its printed stations"
  - "Phase 22 / 22-01: a protected Shape3D file scans as { protected: true, version, header: null, curves null } (a discriminated union) rather than carrying made-up header numbers"
  - "Phase 22 / 22-01: the plug-name rule lives in lib/blanks/catalog.ts as BLANK_ROCKER_NAME_RULE (gate.ts re-exports it as PLUG_NAME_RULE) to avoid a catalog ↔ gate import cycle"

requirements-completed: [D-01, D-02, D-03, D-05, D-06, D-07, D-16, D-17, D-19, D-20]

coverage:
  - id: D1
    description: "The Shape3D reader, curve sampler, thinning gate, six-inch stations, US Blanks name rule and string gate, proven on hand-written sample text with canary strings in the four text tags"
    requirement: D-02
    verification:
      - kind: unit
        ref: "npx vitest run lib/blanks/shape3d"
        status: pass
    human_judgment: false
  - id: D2
    description: "The committed figures file for US Blanks, proven against the figures each design file states about itself, with no design file present"
    requirement: D-05
    verification:
      - kind: unit
        ref: "lib/blanks/shape3d-generated.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The overlay catalogue and prepareBlank from knots; every blank without a file unchanged"
    requirement: D-16
    verification:
      - kind: unit
        ref: "lib/blanks/shipped-catalog.test.ts, lib/geometry/blank-fit.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "A shaper on the browser-test stand-in picks a file-backed US Blanks blank: the card's length is the file's, the DATASHEET's blank rows have no dash"
    requirement: D-07
    verification:
      - kind: e2e
        ref: "PW_PORT=3131 IS_WEBPACK_TEST=1 npx playwright test e2e/blank-rockers.spec.ts"
        status: pass
    human_judgment: false

duration: 80min
completed: 2026-12-14
status: complete
---

# Phase 22 Plan 01: The Shape3D tracer — US Blanks' own curves, end to end — Summary

**US Blanks' 3D design files now feed the catalogue: a tag scanner reads each file's outline, bottom and deck, a 0.05 mm pchip gate thins them to a few dozen points, the committed figures file carries 77 blanks with a station every six inches, and ROCKER shows the file's length and a figure in every blank cell in all three browsers.**

## Performance

- **Duration:** about 80 min (18:45 to about 20:05, 2026-12-14)
- **Tasks:** 3 of 3
- **Files:** 14 created, 9 modified (plus 2 tests extended)

## What a shaper gets

A US Blanks blank with a design file now shows the maker's own numbers: the length is the file's plan length (about 0.7" shorter than the printed, developed length, as the research found), the litres are the file's own, and the DATASHEET has a rocker, thickness and width at every station instead of dashes where the catalogue printed nothing. A blank with no file reads exactly as printed. Nothing on screen says which kind a blank is.

## The generator's totals line (verbatim)

```
files 82, matched 77 blanks 78 variants, new 3, held 1, skipped 0
```

- **HELD:** `US Blanks 10'6"AX` — the file's outline is 9.4 cm narrower than its own stated width and the print (D-19). Not in the generated file; it keeps its printed stations.
- **NEW (held to 22-02):** `US Blanks 7'3"AX`, `US Blanks 8'1"EAX`, `US Blanks 8'6"EAX`.
- **SKIPPED:** none (no protected or OLD file among US Blanks').
- **PRINTED LITRES KEPT:** none (every US Blanks file is Shape3D 9 and states its Volume).
- The one blank with two rockers: `US Blanks 5'0"W` — Natural in its own fields, `Wake Surf` under `rockers`.

## The browser proof

`e2e/blank-rockers.spec.ts` picked **US Blanks 10'0"BG** (the first blank in the generated file) and read **data-length-mm = 3057.6** off its card, equal to the generated `lengthMm` (3057.6). The DATASHEET's 15 blank cells all held a number; the dash note was absent. Passed on iphone, android and desktop.

## Payload (UI E08)

- Plan-time measurement (research thinning script at the 0.05 mm gate, 202 usable files, every maker): **774,569 bytes compact / 191,633 bytes gzip** — under the ~250 KB gzip line of UI-SPEC discretion 11, so the catalogue is **NOT split**: one payload, default entries and rockers together. E08 "Partial / incomplete" is closed by this measurement.
- Measured now on the real generated file (US Blanks only, 78 variants, the plan's denser gate): **303,889 bytes compact / 80,152 bytes gzip**. Scaled to about 202 variants that is roughly 790 KB compact / 210 KB gzip — still under the line, but 22-02 should measure the real all-makers file (see Deviations 2).

## Gates

- `npx tsc --noEmit -p tsconfig.json` — EXIT=0
- `npm run lint` — EXIT=0 (one pre-existing warning in lib/db/import-designs-action.test.ts, untouched)
- `npx vitest run lib/blanks lib/geometry lib/units-isolation.test.ts` — EXIT=0, 113 files, 10,583 tests
- `npx vitest run --testTimeout=120000` (whole suite) — EXIT=1: 324 files, 16,533 passed, 2 skipped, **1 failed** — only the 22-03-owned case below (602 s, no timeouts)
- `PW_PORT=3131 IS_WEBPACK_TEST=1 npx playwright test e2e/blank-rockers.spec.ts` — EXIT=0, 3 passed (57.7 s)
- `git status --porcelain | grep -c 3D_blank_files` printed 0 before every commit; `git check-ignore -v db/seed/blanks/3D_blank_files/` answers `.gitignore:72`.
- Running the generator twice writes the same bytes (same log, same checksums).

## Left red for 22-03

`lib/db/blanks.test.ts` › loadPickableBlanks › "reads the committed CSVs when the browser-test source is switched on" — fails at `lib/db/blanks.test.ts:108`, `expect(result.blanks).toEqual(pickable);`: the stand-in now reads the overlay, so its US Blanks records carry six-inch stations and the file's lengths, while the test still compares against `readSeedCatalog().filter(isPickable)`. 22-03 moves it to the overlay, as the plan says.

## Needs 22-03 (not a defect in this plan's scope, but important)

`blankRowToRecord` in `lib/db/blanks.ts` names every field it copies and does not copy `curves` or `rockers`, so the stand-in hands the browser each file-backed blank's six-inch stations, length and litres but NOT its knots. On screen today a file-backed blank is drawn through its six-inch stations by the printed-catalogue rule (square-root fall, round tip), not from the maker's knots; the knots reach the screen once 22-03 carries `curves` and `rockers` through the row mapping, `isUsableRow` and the select (the plan kept those three for 22-03). The browser proof's two checks (the file's length, no dash) hold either way; the "maker's real outline on screen" (D-16, UI E07 Populated) is proven in unit tests through `prepareBlank`, and becomes true in the browser with 22-03.

## Deviations from Plan

1. **[Plan count] 77 blanks / 78 variants, not 78 / 79.** The acceptance line `matched 78 blanks 79 variants` and `node -e …` printing `78 1 N` counted `10'6"AX`, which D-19 (and this plan's own truth) holds out of the file. Measured: 82 files − 3 new = 79 matching files = 78 catalogue blanks (5'0"W has two) − 1 held = **77 blanks, 78 variants**; `node -e` prints `77 1 25`. The totals line reports what was written.
2. **[Rule 1 — accuracy] 400 samples per Bézier segment, not 96.** At 96, width curves averaged 97 knots on a sample of files against 80 at 400 and 1,600 — the 0.05 mm gate was chasing the straight pieces between samples, not the maker's curve. The constant is `SHAPE3D_SAMPLES_PER_SEGMENT = 400` in `lib/blanks/shape3d/bezier.ts`, shared by the generator and the oracle test. Knots now average 31.9 rocker / 42.5 thickness / 84.6 width per variant (max 107 in any one curve, under the 200 cap) — about 2.5 times the research's 13 / 16 / 33, because the plan's gate (every 1 mm, 0.05 mm steps within 15 mm of each tip) is denser than the research's (every 10 mm, 0.5 mm steps within 150 mm). The file is still well under the plan's 400 KB line for US Blanks.
3. **[Plan truth] the station limit at the schema's longest length.** `sixInchStations` at `BLANK_LENGTH_MAX_MM` (5,000 mm, about 16'5") would list 33 stations, one over `BLANK_STATIONS_MAX` (32); every length under 186" (15'6") lists at most 31. The function throws past the limit and the test proves both (the catalogue's longest blank is 151.5").
4. **[Ordering] `prepareBlank`'s curve branch was committed with Task 2**, not Task 3, because Task 2's generated-file test fits every variant through `prepareBlank`; Task 3's commit adds its own tests. `catalog.ts`'s three bound constants were exported in Task 1's commit (stations.ts and gate.ts read them).
5. **[Shape] a protected scan** returns `header: null` and `version: null` when its Board carries no Version (all three protected files examined have none), as a typed union, instead of the plan's always-numeric header.

## Threat Flags

None beyond the plan's register. The thinning-oracle fixture commits three US Blanks Natural curves' control polygons (centimetre figures, as the plan specifies) — curve figures only, no text.

## Commits

- `e0060d0d` feat(22-01): read a maker's Shape3D curves, thin them to knots and list stations every six inches
- `02a5d335` feat(22-01): write US Blanks' own curves into the blank catalogue's figures file
- `7fd82634` feat(22-01): ROCKER shows a US Blanks blank at its maker's own length and figures

## Self-Check: PASSED

All 14 created files found on disk; commits e0060d0d, 02a5d335 and 7fd82634 found; `git diff --stat -- lib/blanks/seed-files.ts` empty; no commit of this plan names a path under 3D_blank_files.

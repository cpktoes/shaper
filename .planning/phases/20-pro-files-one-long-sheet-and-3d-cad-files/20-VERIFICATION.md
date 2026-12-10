---
phase: 20-pro-files-one-long-sheet-and-3d-cad-files
verified: 2026-12-10T11:30:00Z
status: passed
score: 4/4 requirements and 12/12 must-have truths verified (3 truths carry accepted founder overrides)
behavior_unverified: 0
overrides_applied: 4
overrides:
  - must_have: "D-15: a free account's page never receives a way to make the file (premium decided on the server, the browser only told the answer)"
    reason: "D-26: reworded to 'a free page never shows, loads or runs the builders'. The lock is on the buttons; billing is not live. Files move to the server before M5 (to-do 2026-12-10-build-pro-files-on-the-server-before-paid-tiers)."
    accepted_by: "the founder"
    accepted_at: "2026-12-10"
  - must_have: "D-02 / D-04: the STEP opens in Fusion 360 as one body whose volume agrees with VOLUME's litres to 0.5%, true to every channel"
    reason: "D-28: Fusion 360 misreads the volume of channelled boards' STEP files (4-33%) while OpenCascade and the app agree; boards without channels agree within 0.2%. Founder: 'Go live now, fix after'. To-do 2026-12-10-channelled-step-reads-wrong-volume-in-fusion."
    accepted_by: "the founder"
    accepted_at: "2026-12-10"
  - must_have: "D-07: Fusion 360's Upload opens the 3D .dxf with its layers and the mesh"
    reason: "Fusion reads the four curve layers and not the 3DFACE mesh (the polyface test copy did no better); another viewer draws the mesh. The STEP is the 3D file for Fusion; nothing on the 3D page names Fusion for the .dxf."
    accepted_by: "the founder"
    accepted_at: "2026-12-09"
  - must_have: "D-27: square-wing STEP knots (0.000025 mm apart, under the file's 0.001 mm tolerance) open in Fusion 360 as one body"
    reason: "Resolved by the founder's check, not a deviation: Fish with square wings read 33.73 L in Fusion, 33.86 L in OpenCascade, 33.75 L in the app (-0.06% / +0.33%). No knot fix needed. The knot-gap test the review suggested was not added; Fusion's pass is the evidence."
    accepted_by: "the founder"
    accepted_at: "2026-12-10"
gaps: []
deferred: []
human_verification: []
---

# Phase 20: Pro Files, One Long Sheet and 3D CAD Files, Verification Report

**Phase Goal:** Premium shapers get three file outputs beside the ones everyone has: the full-size template on one long single sheet for a roll printer or print shop (R1), a 3D `.dxf` a CAD program opens (R2), and a STEP file (R3), all premium only on the mark Phase 19 sets (R4).
**Verified:** 2026-12-10, branch `premium-branding` at ae4cfdb3 (= live main 263eb37f plus records)
**Status:** passed, with the four founder-accepted items above recorded as overrides, not failures
**Re-verification:** No, initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | R1: the half-outline template draws on one page, true size, 23" wide (24" roll), as long as the board plus margins | VERIFIED | `lib/geometry/template.ts:97-103` `LONG_SHEET_ROLL_WIDTH_MM = inchesToMm(24)`, `LONG_SHEET_WIDTH_MM = inchesToMm(23)`; `computeLongSheetLayout` at `:267-295`; `components/template/build-long-sheet-pdf.ts` (259 lines) draws with the tiled builder's own exported helpers. 12'0" page is 10,424.69 pt, under the 14,400 limit (SUMMARY 03, read back from the file). |
| 2 | R1: the sheet carries the two-inch scale square and the shop line, inside the outline (D-25), and downloads as a named PDF without ever calling `print()` | VERIFIED | `longSheetSquareBlockPlacement`, `longSheetShopLines`, `longSheetSquareCaption` imported in the builder; `grep "print("` in `build-long-sheet-pdf.ts` finds nothing; `print-paths.test.ts` (one `.print(` caller) passes; file name through `boardFileStem` (`longSheetFileName`). |
| 3 | R1: the tiled Full Sized Template and Paper Saver do not change by a byte | VERIFIED | Frozen digests in `lib/geometry/template.test.ts` and `build-template-pdf.test.ts` pass in my run (helpers exported in place; `drawScaleSquare` gained a defaulted caption argument only). |
| 4 | R1: the long sheet is the fourth card in the Print Template picker, default stays Full Sized Template, accent button becomes Download PDF for that card | VERIFIED | `components/template/export-preview-dialog.tsx:130-155` `artifactCards(system, proFiles)` with `locked: !proFiles`; `:496` `longSheetPicked = artifact === "long-sheet" && proFiles`; `:476` `if (!proFiles) return;` before saving; `:314` render-phase reset to the full card when premium turns off (WR-03 fix). Founder walked it live: "looks good". |
| 5 | R3: a STEP AP214 file of the board as one closed smooth solid, bare foam only (no fins, boxes or stringer plane) | VERIFIED | `lib/export/step.ts` (571 lines): pchip-fitted bicubic B-spline strips through every ring, `STEP_SCHEMA` AP214, reads only a `BoardSurface`. `step.test.ts` reads it back with `readStep` (one closed manifold solid, mm, through every ring) on eleven-plus fixture boards; passes. OpenCascade proved the file valid (research and SUMMARY 01). |
| 6 | R3: the STEP is true to the board: swallow notch, wings, every BOTTOM cut including channel walls, built from `built.surface` never the `.brd`'s square-tail, no-channels board | VERIFIED | `step.test.ts:182-194`: Fish notch walls carried; Shortboard 4 channels has the wall strips; 8-channel rolled-vee Fish has more faces than the flat Fish; pin tail closes with no cap; squash tail has one cap. `three-d-screen.tsx:536` passes `built.surface`. Prohibition holds. (Fusion's volume reading of channel walls is override 2 below.) |
| 7 | R2: a 3D `.dxf` with Phase 16's four curve layers unchanged plus the surface as 3D faces on a `MESH` layer, true to the same board | VERIFIED | `lib/export/dxf.ts:17-22,90-103` `3DFACE` after the last polyline, wireframe a byte prefix; `cnc-files.ts:42-47,61-71` `CNC_LAYERS.mesh`, shared `wireframePolylines`; `cad-files.ts` `cadDxf` writes every screen triangle. `dxf.test.ts` checks the wireframe against digests recorded before the face existed (`__fixtures__/phase20-wireframe-digests.json`); passes. |
| 8 | R2/R3: both buttons sit under Export .brd File, download from bytes built ahead in a module Worker, tap saves synchronously | VERIFIED | `components/3d/use-cad-files.ts`, `cad-files.worker.ts` (46 lines), `three-d-screen.tsx:536-575` (`download(step.name, step.data, STEP_MIME)` with nothing awaited), `three-d-controls.tsx` CadExportSection. Worker failure ends as the failed state, page-thread fallback only where a Worker cannot be constructed (WR-04 fix, `use-cad-files.ts:93-128`). Founder's real-device check: iPhone Safari, Home Screen app, iPad, Android all work. |
| 9 | R4: premium is decided on the server and the browser told; a free shaper sees the card and both buttons locked and labelled, and nothing builds | VERIFIED (see override 1) | `brand-provider.tsx:231` `proFiles: handoff.kind !== "locked"` from the server handoff built by `lib/brand-server.ts` (which uses `isPremiumClaims`); `three-d-screen.tsx:536` starts no worker and `useCadFiles` loads no writer when `!proFiles`; `pro-files-source.test.ts` forbids a static import of the three builders from any page (passes). The stand-in is dead in a production build (`lib/brand-server.ts:55`, `e2e/prod` specs per SUMMARY 05). The server enforcement of D-15's original wording is deferred by D-26. |
| 10 | Rule 2 / D-17: no unit conversion in the writers; every file number is the board's own millimetres; `units-isolation` walks the new sheet | VERIFIED | `grep 25.4 / mmToInches / inchesToMm` finds nothing in `step.ts`, `dxf.ts`, `cad-files.ts`, `cnc-files.ts`, `build-long-sheet-pdf.ts`; `lib/units-isolation.test.ts` passes with the long sheet in its ledger. |
| 11 | No server, database, Clerk or migration change; no new `/privacy` sentence (D-18) | VERIFIED | `git diff --stat 33583f11..HEAD -- app lib/db drizzle content/legal` prints nothing. |
| 12 | Nothing under the CAD buttons names anything left out; the `.brd` and its preview are untouched | VERIFIED | Prohibition checked through SUMMARY 01/02 e2e and the unchanged `brd.test.ts` (in the lib/export directory, unmodified by this phase); `three-d-copy.ts` carries the CAD lines. Not re-run in a browser by me. |

**Score:** 12/12 truths verified (4 founder-recorded overrides apply to items inside truths 6, 9 and the acceptance checks), 0 present-but-behavior-unverified.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `lib/export/step.ts` | STEP writer + `readStep` | VERIFIED | 571 lines, substantive, imported by `cad-files.ts` only (dynamic from pages) |
| `lib/export/cad-files.ts` | `cadStep`, `cadDxf`, `cadFiles` | VERIFIED | 78 lines, called by the worker and the page fallback |
| `lib/export/dxf.ts`, `cnc-files.ts` | `3DFACE`, `CNC_LAYERS.mesh`, `wireframePolylines` | VERIFIED | wireframe prefix proven by the digests test |
| `components/3d/cad-files.worker.ts`, `use-cad-files.ts` | build-ahead worker + hook | VERIFIED | wired in `three-d-screen.tsx:536` |
| `components/download.ts` | shared `download`, `PDF_MIME`, `STEP_MIME`, `DXF_MIME` | VERIFIED | 30 lines; used by the dialog, the 3D page and the existing `.brd` save |
| `components/template/build-long-sheet-pdf.ts` | long sheet builder | VERIFIED | dynamic `import()` in the dialog, held in a ref so the tap is synchronous |
| `components/template/export-preview-dialog.tsx` | fourth card, locked state, Download PDF | VERIFIED | |
| `components/brand-provider.tsx` | `proFiles` | VERIFIED | `:66`, `:231` |
| `lib/export/pro-files-source.test.ts` | source rules | VERIFIED | passes |
| `e2e/pro-files.spec.ts`, `long-sheet.spec.ts`, `e2e/prod/long-sheet-locked.spec.ts` | browser proofs | PRESENT | not re-run (rules); SUMMARY 05 records them green on the merged branch |

### Key Link Verification

| From | To | Via | Status |
|------|----|-----|--------|
| `three-d-screen.tsx` | `useCadFiles` -> worker -> `cadFiles` | surface from `built.surface`, gated on `proFiles && built.ok` | WIRED |
| CAD button tap | `download()` | cached bytes, synchronous, `cad.state.kind === "ready"` | WIRED |
| Print Template dialog | `build-long-sheet-pdf` | `import()` effect keyed on `proFiles && open` | WIRED |
| `brand-provider` `proFiles` | server handoff (`lib/brand-server.ts`, `isPremiumClaims`) | `handoff.kind !== "locked"` | WIRED |
| long sheet | `template.ts` placements and the tiled builder's helpers | exported in place | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| STEP and DXF bytes | surface rings and triangles | `buildBoardSurface` result `built.surface` (the same surface the 3D page draws and the litres count) | yes | FLOWING |
| Done lines | `sectionCount`, `sliceCount`, `faceCount` | writers' own returns | yes | FLOWING |
| Long sheet | outline geometry, marks, name block | `computeTemplateMarks` and the board's outline | yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Writers, DXF digests, source rules, units isolation, print paths, template and sheet builders | `npx vitest run lib/export/{step,cad-files,dxf,cnc-files,pro-files-source}.test.ts lib/units-isolation.test.ts components/print-sheets/print-paths.test.ts components/template lib/geometry/template.test.ts` | 13 files, 1,418 passed, 2 skipped, 0 failed | PASS |

Browser suites and dev servers were not run, per the rules. Fusion 360 and device checks are the founder's, recorded in SUMMARY 05 (below).

### Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| R1 | 20-03, 20-04 | One long single sheet | SATISFIED | truths 1-4; founder: "all pass" at true size |
| R2 | 20-02 | 3D `.dxf` | SATISFIED (override 3) | truth 7; curves open in Fusion, mesh in another viewer |
| R3 | 20-01 | STEP file | SATISFIED (override 2) | truths 5-6; every Fusion check opens one body; non-channelled volumes agree within 0.2% |
| R4 | 20-01, 20-02, 20-04 | Premium only | SATISFIED (override 1) | truth 9; button/card lock, builders never loaded or run by a free page |

No orphaned requirements.

### Accepted Gaps and Deviations (recorded, not failures)

| Item | Record | Code agrees with the record? |
|------|--------|------------------------------|
| D-26 premium lock is on the buttons only until M5 | `20-CONTEXT.md` D-26, to-do `2026-12-10-build-pro-files-on-the-server-before-paid-tiers.md` | Yes. `proFiles` is a client boolean on context; the chunk URLs are in every bundle, exactly as WR-01 states. Nothing contradicts it. |
| D-28 channelled STEP volume wrong in Fusion | `20-CONTEXT.md` D-28, to-do `2026-12-10-channelled-step-reads-wrong-volume-in-fusion.md` | Yes. The code writes channel walls as their own faces (tests prove it) and the to-do names `step.ts` wall tolerances (4.5e-4 to 5.3e-4 mm). Only hand-marked premium accounts can reach the file. |
| D-07 Fusion reads curves, not mesh | `20-CONTEXT.md` D-07 answered | Yes. The writer emits `3DFACE` records on `MESH`; nothing on the 3D page names Fusion for the .dxf. |
| x-3d locked board's Room switch fails | SUMMARY 05 (fails identically on live main 33583f11 before this phase) | Not in any file this phase touched in a way that explains it. |

### Anti-Patterns Found

| File | Pattern | Severity | Impact |
|------|---------|----------|--------|
| `lib/export/pro-files-source.test.ts:11` | Docblock still says "a free page never receives a way to make a premium file" (D-15's old wording); D-26 reworded it | Info | Comment only. The test's actual checks (no static import of the builders) match D-26. |
| `components/3d/three-d-screen.tsx` (IN-01 in the review) | Done lines under the CAD buttons are not reset when the board changes | Info | Founder left IN-01..IN-06 for later. A stale file name and count can sit under a rebuilding button. |
| `components/download.ts:29-30` (IN-04), `lib/export/step.ts:39,368` (IN-05) | Non-registered MIME types; STEP header stamp fixed at 2026-12-09 and FILE_NAME not the saved name | Info | No effect found by the founder's device or Fusion checks. |
| no `TBD`/`FIXME`/`XXX` markers examined beyond the reviewed set | Debt-marker gate | None found in files read | Not exhaustively grepped across all 136 changed files |

### Notes for the orchestrator (housekeeping, not gaps)

1. **x-3d has no to-do file.** SUMMARY 05 says "it should go on the to-do list as its own fix", and the "Follow-ups" list names it, but `.planning/todos/pending` holds only the two 2026-12-10 files (server build, channelled STEP). A to-do for the Room switch on a locked board's 3D page was not written.
2. **WR-02's suggested knot-gap test was not added.** The founder's Fish-with-square-wings check passed in Fusion (33.73 L against the app's 33.75 L), so the risk the review named did not materialise, but no test pins "no knot gap under the declared tolerance". A future change to the wing hair rings could regress without a unit test noticing. Consider a small test with the channelled-STEP fix.
3. **The D-02 acceptance bar (Fusion volume within 0.5% on every board) is met only for boards without channels.** The founder's acceptance decision (D-28) covers it; the phase's promise "true to every channel" holds in the file (OpenCascade and tests) but Fusion's reading is open work in the to-do.

### Human Verification Required

None outstanding. The Fusion 360 and real-device checks the plan required (D-02, D-07, long sheet at true size, iPhone, Home Screen app, iPad, Android) were done by the founder and recorded in 20-05-SUMMARY.md and 20-CONTEXT.md. The signed-out look was not walked by hand; it rests on the browser suite on three profiles and `e2e/prod`, which I did not re-run.

### Gaps Summary

No gaps. The code delivers R1-R4 as scoped; the four items the founder accepted match the code and each has a to-do or a CONTEXT record. The three housekeeping notes above are optional.

---

_Verified: 2026-12-10_
_Verifier: Claude (gsd-verifier)_

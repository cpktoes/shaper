---
phase: quick-261210-iuj
plan: 01
subsystem: export
tags: [step, cad, fusion-360, opencascade, channels, pcurve, b-spline]
requires:
  - phase: 20-pro-files-one-long-sheet-and-3d-cad-files
    provides: "the hand-written STEP solid (lib/export/step.ts), its reader and step.test.ts's twelve boards"
provides:
  - "writeStep writes variant C: two PCURVEs on every edge, the board cut wherever a strip's width appears or vanishes, straight spans with triple knots next to welded rows, the empty swallow prong-tip span left out"
  - "readStep reads SURFACE_CURVE and PCURVE, keeps two-number points out of the board's box, and reports edgePcurves, edgePoints and surfaceGrids"
  - "three new per-board checks (two pcurves per edge, no stacked edges, no zero-width face) and the D-04 check over the ring vertices the 3D screen draws"
  - "a premium Fish with eight channels on a Rolled Vee tail saved from the 3D page in the browser tests, and every saved STEP proven to carry its pcurves"
affects: [3d-page, cad-files, step-export]
actuals:
  tokens: 16700  # chars/4 over the realized diff (51,577 chars) and this summary (about 15,200)
  tasks: 2
  commits: 2
tech-stack:
  added: []
  patterns:
    - "Part21.reserve/set: an entity numbered when first made and written once everything it names exists"
    - "Byte identity with a proven scratch writer as the proof a port is faithful"
key-files:
  created:
    - .planning/quick/261210-iuj-channelled-step-volume-in-fusion/261210-iuj-SUMMARY.md
  modified:
    - lib/export/step.ts
    - lib/export/step.test.ts
    - e2e/pro-files.spec.ts
key-decisions:
  - "Variant C ported as written: the app's file is byte for byte the reference writeStepWith(..., { pcurves: true, clean: true }) on all 117 fixture boards, and byte for byte the three sample files the founder opened in Fusion 360 on 2026-12-10"
  - "The D-04 vertex check now asks only for the ring vertices the 3D screen draws (surface.indices): on the Fish 8 channels board the cut-through swallow prong tips are drawn by neither the screen nor the solid"
  - "The Fish 8 channels solid starts 0.16 mm in from the tail (ring 1), not the plan's estimated 5.5 mm; measured from the surface and from OpenCascade's box"
requirements-completed: []
duration: 72min (Tasks 1-2; Task 3 waits on the founder)
completed: 2026-12-10
status: complete
---

# Quick 261210-iuj: a channelled board's STEP file reads its true volume - Summary

**The 3D page's STEP writer is now the debugger's proven "variant C": every edge carries its two parameter-space curves, the board is cut wherever a channel or rail band gains or loses width, and spans next to welded rows are straight - byte for byte the files the founder already measured right in Fusion 360. Waiting on his re-check of the app's own files.**

## What changed for a shaper

Nothing on any screen, and no saved board. The STEP file a premium shaper saves from the 3D page now tells the CAD
program exactly where every edge sits on the two faces it joins, and splits the board into more faces wherever a
channel starts or stops. On 2026-12-10 Fusion 360 read the 4-channel Shortboard at 27.93 L against VOLUME's 29.23 L;
the same board written this way read 29.23 L in his Fusion. A board without channels reads the same as before. The
file is 1 to 15% larger (the plain Shortboard +1.3%, the 4-channel Shortboard +9.5%, the 8-channel Fish +14.7%).

## Performance

- **Started:** 2026-12-10T21:49:37Z
- **Tasks:** 2 of 3 done; Task 3 is the founder's Fusion 360 check (blocking)
- **Files modified:** 3 (plus this summary)

## Task Commits

1. **Task 1: today's numbers, the new checks failing on today's file, then variant C in the app** - `520f91a1` (fix)
2. **Task 2: every board, the timings after, the founder's three files and the gates** - this summary's commit (test + docs)

## RED: the new checks against today's writer

Run with today's writer and the new reader (`npx vitest run lib/export/step.test.ts`): 16 failed, 42 passed, exactly
the pattern the plan predicted.

| Check | Failed on | Passed on |
|---|---|---|
| every edge has its two pcurves on its own two faces | all twelve boards (today's file has none) | - |
| no two different edges run on top of each other | Shortboard 4 channels (12 entries, 134 to 315 mm of stacked edge); Fish 8 channels rolled vee (28 entries, 5 to 193 mm) | the other ten |
| no face runs on at zero width | Shortboard 4 channels (4 surfaces); Fish 8 channels rolled vee (14 surfaces) | the other ten |
| every drawn ring vertex on the solid (D-04, amended) | none | all twelve |

After the port: `npx vitest run lib/export/step.test.ts` - 58 of 58 passed on all twelve boards, the relative
face-count cases included (Fish 34 > Shortboard 13; 4 channels 139 > 13; Fish 8 channels 420 > 34).

## Byte identity

- `write-boards.ts` (scratch): the app's text equals the reference `writeStepWith(surface, stem, { pcurves: true, clean: true }).text` on all twelve test boards; faces, edges and bytes match the plan's measurements table to the byte.
- `sweep.ts` (scratch): all **117** fixture boards (`phase16Boards()`, `phase16WingBoards()`, `phase17ChannelBoards()`) - no throw, byte-identical to C, read back as one solid on one shell, every edge used once each way, two pcurves on every edge, no dangling reference. 117 good, 0 bad, 845 s.
- The three re-check files are byte-identical (`cmp`) to the debugger's `variant-c-pcurves-plus-clean_*.step` samples the founder opened in Fusion 360 on 2026-12-10.

## OpenCascade: the twelve test boards

`check2.py` (adaptive volume at 1e-7) and `selfint.py` (`BOPAlgo_ArgumentAnalyzer`), each on the app's own file.
Every board is one valid closed solid, every volume within 0.014% of VOLUME (the limit is 0.1%).

| Board | Faces | Solids | Valid | VOLUME L | OpenCascade L | Diff | Largest tolerance (mm) | Box L × W × H (mm) |
|---|---|---|---|---|---|---|---|---|
| Shortboard (squash tail) | 13 | 1 | true | 29.6116 | 29.6096 | -0.007% | 1.0e-7 | 1879.6 × 476.25 × 118.28 |
| Fish (swallow tail) | 34 | 1 | true | 34.6449 | 34.6436 | -0.004% | 1.1e-5 | 1727.2 × 514.35 × 124.92 |
| Longboard | 13 | 1 | true | 73.5674 | 73.5726 | +0.007% | 1.0e-7 | 2743.2 × 571.5 × 128.65 |
| Midlength | 18 | 1 | true | 49.3978 | 49.4027 | +0.010% | 1.0e-7 | 2184.4 × 539.73 × 114.87 |
| Shortboard diamond tail | 18 | 1 | true | 30.1867 | 30.1863 | -0.001% | 1.0e-7 | 1879.6 × 476.25 × 118.28 |
| Shortboard pin tail | 18 | 1 | true | 28.7864 | 28.7863 | -0.000% | 1.0e-7 | 1879.6 × 476.25 × 118.28 |
| Shortboard 4 channels | 139 | 1 | true | 29.2316 | 29.2275 | -0.014% | 1.0e-7 | 1879.6 × 476.25 × 118.28 |
| Fish 8 channels rolled vee | 420 | 1 | true | 34.0199 | 34.0171 | -0.008% | 1.0e-7 | 1727.04 × 514.35 × 124.92 |
| Shortboard one wing | 13 | 1 | true | 29.5641 | 29.5649 | +0.003% | 1.0e-7 | 1879.6 × 476.25 × 118.28 |
| Shortboard square wing | 13 | 1 | true | 29.5179 | 29.5197 | +0.006% | 1.0e-7 | 1879.6 × 476.25 × 118.28 |
| Longboard 12ft | 13 | 1 | true | 87.4727 | 87.4750 | +0.003% | 1.0e-7 | 3657.6 × 571.5 × 131.7 |
| Shortboard 4ft | 13 | 1 | true | 20.3870 | 20.3859 | -0.005% | 1.0e-7 | 1219.2 × 476.25 × 69.72 |

The debugger's range was -0.003% to -0.014%; five boards here read a hair over VOLUME (up to +0.010%), all far inside
the 0.1% limit.

**Self-crossings** (`selfint.py`): ten boards - nothing found at all. Two boards flagged:
- **Fish 8 channels rolled vee:** 6 SelfIntersect results, all at the two swallow prong tips (faces 12/16, 12/18,
  13/17, 13/19, and edge-against-face on 12 and 13, every one inside x 5.5-7.4 mm). `section.py` measures the four
  crossings at 0.106 to 0.127 mm long, at x 5.54-5.63 mm, y ±126.8 mm, z 63.6 mm - the spot where 0.4 mm of foam is left
  between the deck and a channel. Exactly the debugger's finding; nothing longer than 1 mm anywhere.
- **Fish (swallow tail), no channels:** 0 SelfIntersect; 2 InvalidCurveOnSurface at x ≈ 0 (the swallow tip's
  projected pcurve, the 1.1e-5 mm tolerance the debugger recorded). Not a crossing; volume unaffected.

**The Fish 8 channels board's real start:** OpenCascade's box is 1727.04 mm long against the plain Fish's 1727.2 mm.
From the surface: ring 0 is at x = 0 and ring 1 at x = 0.1597 mm, and the lowest vertex the 3D screen draws is at
x = 0.1597 mm. The solid starts at ring 1, **0.16 mm** in from the tail - not the 5.5 mm the plan estimated (5.5 mm is
where the prong-tip crossings above sit, not where the solid starts).

## OpenCascade: the 49 channelled fixture boards

Every `phase17ChannelBoards()` label, written by the app's writer (all 49 also byte-identical to C), read by a trimmed
`check2.py` without the mesh volume (`check-vol.py`): **49 of 49 one valid closed solid**, every volume within
**0.0183%** of VOLUME (worst: `shortboard|hard|rolled-vee|8` 28.8807 against 28.8860 L, -0.018%, and
`shortboard|soft|rolled-vee|8` -0.018%). Largest tolerance 1e-7 mm on the 40 Shortboard, Longboard and Midlength
boards; 1.1e-5 mm on the 9 Fish boards (the swallow tip, as on the plain Fish). Total time 1,487 s (24.8 min) in the
background, alongside the other checks.

## Timings, before and after

Node (scratch `time-step.ts`, one warm-up then the best of three; three runs each, range shown):

| Board | writeStep before | writeStep after | cadFiles before | cadFiles after |
|---|---|---|---|---|
| Longboard 12ft | 586-614 ms | 761-847 ms | 1,612-1,798 ms | 1,979-2,203 ms |
| Fish 8 channels rolled vee | 375-480 ms | 654-704 ms | 1,079-1,258 ms | 1,378-1,418 ms |

On the page (the browser tests' own `STEP ready` lines; worker = from the last worker the page started, frame = from
the board's first frame; development server, webpack):

| Profile | Board | before: worker / frame | after: worker / frame |
|---|---|---|---|
| iPhone | Longboard 12'0" | 14,178 / 14,718 ms | 5,120 / 4,316 ms |
| iPhone | Fish 8 channels | 5,565 / 4,345 ms | 3,498 / 2,807 ms |
| Android | Longboard 12'0" | 3,844 / 3,852 ms | 1,945 / 1,801 ms |
| Android | Fish 8 channels | 2,845 / 2,849 ms | 1,843 / 1,802 ms |
| Desktop | Longboard 12'0" | 4,350 / 4,355 ms | 1,982 / 1,797 ms |
| Desktop | Fish 8 channels | 5,862 / 9,572 ms | 2,342 / 2,344 ms |

In Node the writer itself costs more - about 1.3× on the 12'0" Longboard and 1.4 to 1.7× on the 8-channel Fish
(the extra faces and the pcurves) - and the whole build the worker runs (STEP and 3D .dxf together) 1.1 to 1.3×. No time
doubled. On the page the "after" times are all lower than the "before" ones, because the "before" run was the
development server's first (each page compiled on first visit, the iPhone's 12'0" most of all) while the gate's run
came after other pages had warmed it; what the page shows is noise around a build of 2 to 5 seconds either way, far
under the spec's 60 s limit. Nothing was optimised (a faster writer would be a different writer).

## The founder's three files

Written by the app's own writer (scratch `write-boards.ts`, the file stem passed as the board name) to
`/private/tmp/claude-501/s/624570773938/scratchpad/plan-iuj/`, with `README.md` beside them:

| File | VOLUME | OpenCascade | Length | A right reading (within 0.5%, D-21) | His 2026-12-10 reading |
|---|---|---|---|---|---|
| Shortboard-4-channels.step | 29.2316 L | 29.2275 L | 1879.6 mm | 29.09 to 29.38 L | 29.23 L |
| Fish-8-channels-rolled-vee.step | 34.0199 L | 34.0171 L | 1727.04 mm | 33.85 to 34.19 L | 34.02 L |
| Shortboard.step | 29.6116 L | 29.6096 L | 1879.6 mm | 29.46 to 29.76 L | 29.61 L |

Each is one valid closed solid in OpenCascade, and each is byte-identical to the sample he opened on 2026-12-10.

## The D-04 check's new wording, and why

`verticesOffTheSolid` in `step.test.ts` now asks only for the ring vertices the 3D screen draws (`new Set(surface.indices)`).
On the Fish with eight channels on a Rolled Vee tail, the channels cut right through the swallow prongs' flat tip edge
(Phase 17 D-40); the 3D screen's own triangles never use those 12 ring vertices (all on ring 0, x = 0, y = ±127 mm), and
the solid leaves that span out the same way. On the other eleven boards the screen draws every ring vertex, so the check
there is exactly what it was.

## Gates

| Gate | Result |
|---|---|
| `npx tsc --noEmit` (after `npx next typegen`) | EXIT 0 |
| `npm run lint` | EXIT 0 (0 errors; 1 warning in `lib/db/import-designs-action.test.ts`, not this task's) |
| `npx vitest run lib/export components/3d` | EXIT 0 - 16 files, 622 tests passed |
| `PW_PORT=3109 IS_WEBPACK_TEST=1 npx playwright test e2e/pro-files.spec.ts e2e/three-d-export.spec.ts` | EXIT 0 - 61 passed, 11 skipped by design (the spec's own one-profile cases), 13.3 min; the STEP button saved on iPhone, Android and desktop, the 8-channel Fish included, every saved file carrying two pcurves on every edge |

Load flakes, named: during Task 1's `npx vitest run lib/export` (all fourteen export test files at once on a busy
machine), two cases timed out at vitest's 5 s default - `brd.test.ts › writes the same bytes twice, named from the board` (not a STEP
test) and `cad-files.test.ts › the STEP file's name never names a folder › ".hidden"`. Both pass alone at the default
timeout (`.hidden` in 0.84 s), and both passed in the gate run above.

## Deviations from Plan

### Port faithfulness

None in the output: every board the app knows writes the reference variant C's exact bytes. In the code, only what the
plan told me to leave out was left out: the `StepOptions` switches and `writeStepWith`, the two diagnostic-only
switches (`noSplit`, `noRuled`), the module-level `faceMeta`/`curMeta` record (and the per-strip `meta` objects that only
fed it), the `!opts.pcurves` plane order in caps, and the unused `tripleOf` helper. The pcurve-on and clean-on branches
are written unconditionally, so `orientedEdge`'s face view (`pc`) is a required argument. The import stays
`../geometry/board-surface`.

### Corrections to the plan's numbers

**1. The Fish 8 channels solid starts 0.16 mm in from the tail, not about 5.5 mm.** Found in Task 2 step 3. The plan's
measurements block and the founder's Fusion step 2 say "about 5.5 mm short"; the surface and OpenCascade's box both
show 0.16 mm (1727.04 against 1727.2 mm). The README tells him 0.16 mm. Nothing in the code depends on it.

### Environment

**2. node_modules linked from the main checkout** (the fresh worktree had none), gitignored, so the tests, the type
check and the browser run could start. Unlink before the worktree is removed.

---

**Total deviations:** none in the writer's output; one corrected plan figure; one environment link.

## Known Stubs

None.

## Founder's look: Approved (2026-12-10)

Task 3 is blocking. Nothing merges until he opens the three files in Fusion 360 and types "approved" with his three
readings (Properties > Volume in cm3, divided by 1,000):

1. `Shortboard-4-channels.step` - expected 29.23 L (29.09 to 29.38 L); he read 29.23 L on 2026-12-10.
2. `Fish-8-channels-rolled-vee.step` - expected 34.02 L (33.85 to 34.19 L); he read 34.02 L. Length 0.16 mm short of 5'8".
3. `Shortboard.step` (no channels) - expected 29.61 L (29.46 to 29.76 L); he read 29.61 L.

His readings: 29.23 L, 34.02 L and 29.61 L in Fusion 360 (2026-12-10). The three files the app's writer makes are byte-identical (`cmp`) to the variant C samples he read, so those readings stand for them. He typed "approved" on 2026-12-10.

## Self-Check: PASSED

- FOUND: lib/export/step.ts, lib/export/step.test.ts, e2e/pro-files.spec.ts
- FOUND: the three re-check files and README.md in `/private/tmp/claude-501/s/624570773938/scratchpad/plan-iuj/`
- FOUND: commit `520f91a1`
- `grep -c '^export' lib/export/step.ts` is 7; `grep -c SURFACE_CURVE lib/export/step.ts` is 6

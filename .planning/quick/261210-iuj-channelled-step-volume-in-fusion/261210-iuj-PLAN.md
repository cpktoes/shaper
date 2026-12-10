---
phase: quick-261210-iuj
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - lib/export/step.ts
  - lib/export/step.test.ts
  - e2e/pro-files.spec.ts
  - .planning/quick/261210-iuj-channelled-step-volume-in-fusion/261210-iuj-SUMMARY.md
autonomous: false
requirements: [IUJ-R1, IUJ-R2, IUJ-R3, IUJ-R4]

estimate:
  tokens: 140000
  raw_tokens: 140000
  tasks: 3
  confidence: low
  # estimate-calibration: factor 1, 0 samples. Task 1 (about 80k): reading step.ts, the reference writer and the
  # test file once each, the baseline timings (a Node script and one filtered browser run), the reader's three new
  # outputs and three new checks run RED on today's writer, the port, the tracer's OpenCascade read. Task 2 (about 50k):
  # the twelve-board and fixture-wide sweeps, OpenCascade on 12 + 49 boards in the background, the timings after, the
  # founder's three files, the gates, the SUMMARY. Task 3 (about 10k): the founder's Fusion check and the write-back.

must_haves:
  truths:
    - "IUJ-R1 (D-28, D-02, D-21): a board with bottom channels saved from the 3D page as a STEP file reads its volume in Fusion 360 within 0.5% of VOLUME's litres — the 4-channel Shortboard about 29.23 L and the 8-channel Rolled Vee Fish about 34.02 L — and a board without channels still reads as before (the plain Shortboard about 29.61 L)"
    - "IUJ-R1 (D-22): every edge in the file carries its two parameter-space curves (PCURVEs), one on each face it joins, so no CAD program has to guess where an edge sits on its faces"
    - "IUJ-R1: the solid is cut across the board wherever a channel floor, a channel wall, the land between channels or a rail band starts or stops having width, so no face runs on at zero width and no two different edges lie on top of each other; next to a welded row the spans are straight with triple knots, so neighbouring surfaces cannot cross; the empty swallow prong-tip span the 3D screen leaves undrawn is left out of the solid too (Phase 17 D-40)"
    - "IUJ-R2 (D-01, D-03, D-04, D-17, D-20): the file is still one MANIFOLD_SOLID_BREP on one CLOSED_SHELL, every edge used once each way, in millimetres, AP214, its control net inside the board's own box, through every ring vertex the 3D screen draws, the bare foam only, every ring fitted; writeStep and readStep keep their signatures and every caller (cad-files.ts, the worker, the 3D page) is unchanged"
    - "IUJ-R2: the app writer's text is byte-for-byte the reference variant C's text (writeStepWith with pcurves and clean) on every fixture board — the very bytes the founder's Fusion test proved on 2026-12-10"
    - "IUJ-R3: readStep accepts a SURFACE_CURVE between an EDGE_CURVE and its B-spline, keeps parameter-space points out of the 3D box, and reports each edge's pcurves, each edge's 3D points and each surface's rows; step.test.ts proves on all twelve boards that every edge has exactly two pcurves on its own two faces, that no two distinct edges run within 0.001 mm of each other for more than 2 mm, and that no face has two zero-width rows in a row — and those last two checks fail on today's writer for both channel boards and pass on the other ten"
    - "IUJ-R4: OpenCascade reads all twelve test boards and all 49 channelled fixture boards, written by the new app writer, as one valid closed solid within 0.1% of VOLUME's litres, with the largest edge tolerance and every board's self-crossing count recorded; the STEP button still saves on the iPhone, Android and desktop profiles, a channelled Fish included, and the background build time of the 12'0\" Longboard and the 8-channel Fish is measured before and after"
  artifacts:
    - path: lib/export/step.ts
      provides: "writeStep writing variant C (PCURVEs on every edge, the clean split, straight spans with triple knots next to welded rows, the empty prong-tip span skipped); readStep reading SURFACE_CURVE, parameter-space points, edgePcurves, edgePoints and surfaceGrids"
      contains: "SURFACE_CURVE"
    - path: lib/export/step.test.ts
      provides: "the three new per-board checks, and the D-04 vertex check over the vertices the 3D screen draws"
      contains: "edgePcurves"
    - path: e2e/pro-files.spec.ts
      provides: "a premium Fish with eight channels on a Rolled Vee tail made in the background and saved as one solid, its timing logged; every saved STEP proven to carry two pcurves per edge"
      contains: "eight channels"
    - path: .planning/quick/261210-iuj-channelled-step-volume-in-fusion/261210-iuj-SUMMARY.md
      provides: "RED evidence, byte identity, the OpenCascade tables, the timings before and after, the three files and their litres, the founder's Fusion readings"
  key_links:
    - from: lib/export/step.ts writeStep
      to: lib/export/cad-files.ts cadStep → components/3d/cad-files.worker.ts → the 3D page's Export STEP File
      via: "the unchanged signature writeStep(surface, name, stamp?) → StepResult"
      pattern: "export function writeStep\\(surface: BoardSurface, name: string, stamp: string = DEFAULT_STAMP\\): StepResult"
    - from: every EDGE_CURVE
      to: its two faces' surfaces
      via: "EDGE_CURVE → SURFACE_CURVE(curve, (PCURVE, PCURVE), .PCURVE_S1.) → each PCURVE names one face's surface"
      pattern: "SURFACE_CURVE\\('',#\\d+,\\(#\\d+,#\\d+\\),\\.PCURVE_S1\\.\\)"
    - from: lib/export/step.ts
      to: lib/geometry/board-surface.ts
      via: "the writer's one import, pinned by lib/export/pro-files-source.test.ts"
      pattern: "from \"../geometry/board-surface\""
---

<objective>
On a board with bottom channels, Fusion 360 reads the wrong volume from the board's STEP file (to-do
2026-12-10-channelled-step-reads-wrong-volume-in-fusion; D-28 "Go live now, fix after"). The debugger found why and
proved a fix, "variant C", in a scratch writer the founder then checked in his own Fusion 360 on 2026-12-10: 29.23 L
on the 4-channel Shortboard (the app says 29.2316), 34.02 L on the 8-channel Rolled Vee Fish (34.0199), the plain
Shortboard unchanged at 29.61 L. This plan builds that same variant C, as written, into the app's writer
`lib/export/step.ts`, proves it on every test board in OpenCascade, and ends with the founder's Fusion check on files
the app itself wrote.

What changes for a shaper: the STEP file a premium shaper saves from the 3D page now tells the CAD program exactly
where every edge sits on the two faces it joins, and splits the board into more faces wherever a channel starts or
stops, so a channelled board measures the same volume in Fusion 360 as in VOLUME. Nothing on any screen changes, no
saved board changes, and the file is 1–15% larger.

Purpose: D-02 made Fusion 360 the acceptance test for the STEP file and D-21 set its tolerance at 0.5% of VOLUME; the
channelled boards fail it by 4–33% today. D-22 named parameter-space curves as the bounded fix; the debugger showed
they are needed together with the clean split (variant A, PCURVEs alone, still read 27.93 L and 28.81 L in Fusion).

Output: the ported writer and its reader, four new or amended checks in step.test.ts, one new browser case, an
OpenCascade proof across 61 boards, before-and-after timings, the founder's three re-check files, and the SUMMARY.

Port faithfully (the orchestrator's rule): the founder's Fusion test proved C as written; do not redesign it. The
proof of faithfulness is byte identity with the reference's own output. Note any deviation in the SUMMARY.
</objective>

<execution_context>
@$HOME/.claude/gsd-core/workflows/execute-plan.md
@$HOME/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@.planning/STATE.md
@.planning/todos/pending/2026-12-10-channelled-step-reads-wrong-volume-in-fusion.md
@.planning/phases/20-pro-files-one-long-sheet-and-3d-cad-files/20-CONTEXT.md (D-01, D-02, D-03, D-04, D-17, D-20, D-21, D-22, D-28 only — read those lines, not the whole file)
@lib/export/step.ts
@lib/export/step.test.ts

The reference archive (untracked in the main checkout until this plan's commit; use the main checkout's absolute path
so a worktree finds it too):
`/Users/kontoes/Code/shaper/.planning/quick/261210-iuj-channelled-step-volume-in-fusion/261210-iuj-reference-variant-c.tar.gz`.
Extract it into a new, empty folder in your scratchpad (`tar -xzf <archive> -C <your scratchpad>/iuj-ref`) and keep every
script you write in a different folder (`<your scratchpad>/iuj-tools`). It holds:
- `step-variants.ts` — the reference. `writeStepWith(surface, name, { pcurves: true, clean: true })` is variant C, the
  code to port. With `{}` it reproduces today's bytes exactly (re-proved at plan time on all twelve test boards).
- `DEBUG.md` — the diagnosis, 17 evidence entries. Read the Resolution and the last five evidence entries; the rest is
  history.
- `make-samples.ts` — how the debugger built a board's surface and its VOLUME litres (`computeCrossSectionVolume`).
- `py/check2.py` (one solid, valid, adaptive volume at 1e-7, a mesh volume, the largest tolerance, the box),
  `py/selfint.py` (self-crossings, `BOPAlgo_ArgumentAnalyzer`), `py/coincident.py` (edges running on top of each other).
  Run any of them as `uv run --quiet --python 3.12 --with cadquery-ocp python -I <script> <file.step>...` with the
  files as arguments. Measure volume only with `BRepGProp.VolumeProperties_s(shape, props, 1e-7)` (check2's
  `volAdaptive`); the default setting drifts at the tips. This Mac has no `timeout` command.

Plan-time scripts you may start from (read them if your sandbox allows; otherwise rebuild from step.test.ts):
`/private/tmp/claude-501/s/624570773938/scratchpad/plan-iuj-tools/probe-c.ts` (the twelve boards exactly as
step.test.ts builds them, their VOLUME litres, today's writer against the reference) and `probe-b-vertices.ts` beside it
(today's reader and the D-04 vertex check run on C's surfaces). Run a scratch script as `npx tsx <script> [args]` from
the checkout's root — the Bash tool's starting folder — so `@/` resolves to that checkout's files.

House rules for this run: never `cd` (use absolute paths and `git -C`); never `git stash`; never stage anything
under `marketing/`; never read or name an environment file. Commit messages and the SUMMARY are in plain English
a shaper can read, and every commit ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Executor
model: opus (geometry, the founder's model policy; Fable is paused until 4 am 2026-12-11). In a fresh worktree, run
`npx next typegen` once before `npx tsc --noEmit`.
</context>

<interfaces>
Unchanged (callers depend on these; `lib/export/cad-files.ts`, `components/3d/cad-files.worker.ts`,
`components/3d/use-cad-files.ts` and the 3D page are not edited):
- `export function writeStep(surface: BoardSurface, name: string, stamp: string = DEFAULT_STAMP): StepResult`
- `export interface StepResult { text: string; sectionCount: number; faceCount: number; edgeCount: number }`
- `export function readStep(text: string): StepRead`, `STEP_SCHEMA`, `type V3`, `pchipControl`
- `step.ts` keeps exactly one import, `from "../geometry/board-surface"` (pinned by `lib/export/pro-files-source.test.ts`,
  which also forbids 25.4, inchesToMm, mmToInches, formatMark and formatDim in the file).
- A throw inside `writeStep` already reaches the page as the STEP button's existing failed line
  (`cad-files.worker.ts` catches, `use-cad-files.ts` finishes `{ kind: "failed" }`) — no page change is needed.

New fields on `StepRead` (Task 1). Existing fields keep their meaning:
- `edgePcurves: { edges: number; onItsTwoFaces: number; otherwise: number }`
- `edgePoints: V3[][]` — one list per EDGE_CURVE, its 3D curve evaluated at 16 evenly spaced parameters in each knot
  span (end points included), with the same `basisAt` the surface rows use.
- `surfaceGrids: V3[][][]` — one entry per B-spline surface: the rows `surfaceRows` already computes, grouped by surface.
  `surfaceRows` stays the flat list the D-04 check reads.
</interfaces>

<measurements>
Measured at plan time on this checkout (main checkout, `premium-branding` at 8df21387), reference archive as given:

| Board (step.test.ts name) | Rings | VOLUME L | Today faces / edges | C faces / edges | Today bytes | C bytes |
|---|---|---|---|---|---|---|
| Shortboard (squash tail) | 210 | 29.6116 | 7 / 13 | 13 / 25 | 12,291,791 | 12,451,406 |
| Fish (swallow tail) | 198 | 34.6449 | 14 / 24 | 34 / 64 | 11,793,854 | 12,201,648 |
| Longboard | 278 | 73.5674 | 7 / 13 | 13 / 25 | 16,444,341 | 16,604,830 |
| Midlength | 239 | 49.3978 | 6 / 8 | 18 / 32 | 14,110,958 | 14,373,500 |
| Shortboard diamond tail | 208 | 30.1867 | 6 / 8 | 18 / 32 | 12,207,970 | 12,465,469 |
| Shortboard pin tail | 210 | 28.7864 | 6 / 8 | 18 / 32 | 12,254,713 | 12,512,258 |
| Shortboard 4 channels | 210 | 29.2316 | 51 / 91 | 139 / 267 | 13,477,342 | 14,756,186 |
| Fish 8 channels rolled vee | 198 | 34.0199 | 168 / 314 | 420 / 818 | 13,675,153 | 15,682,374 |
| Shortboard one wing | 236 | 29.5641 | 7 / 13 | 13 / 25 | 13,845,879 | 14,005,494 |
| Shortboard square wing | 224 | 29.5179 | 7 / 13 | 13 / 25 | 13,129,961 | 13,289,576 |
| Longboard 12ft | 350 | 87.4727 | 7 / 13 | 13 / 25 | 20,798,532 | 20,957,754 |
| Shortboard 4ft | 158 | 20.3870 | 7 / 13 | 13 / 25 | 9,121,333 | 9,279,648 |

- C writes all twelve without a throw. `writeStepWith(..., {})` equals today's `writeStep` text on all twelve.
- Node time, three runs each on the two boards that matter: today 0.54–0.95 s (Fish-8) and 0.60–1.15 s (12'0"); C
  0.62–1.04 s and 0.73–1.24 s. Noise dominates; C costs about the same. Measure properly in Task 1 and Task 2.
- C's surfaces (run as `{ clean: true }`, which writes C's exact surfaces without the 2D points today's reader can't
  read yet) pass today's closure check (every edge once each way), knot order, no dangling references and the D-04
  vertex check on eleven boards. On the Fish 8 channels board, 12 ring vertices are off the solid. All 12 sit on ring 0
  at x = 0, y = ±127 mm, z 50.47–63.17 mm: the swallow prong tips' flat edge, which the channels cut right through
  (Phase 17 D-40). C leaves that span out on purpose. These are exactly the 12 ring vertices the 3D screen's own
  triangles (`surface.indices`) never use, and on every other board the screen draws every ring vertex. So the D-04
  check must read "every ring vertex the 3D screen draws" (Task 1, step 5d), which changes nothing on the other
  eleven boards. A consequence to tell the founder: on that board the solid starts at ring 1, about 5.5 mm in from the
  tail, so Fusion's length there reads about 5.5 mm short, exactly as the 3D page draws it. Measure the real figure
  from OpenCascade's box in Task 2.
- No test pins a STEP face count or STEP bytes today. `step.test.ts` compares face counts only relatively (Fish >
  Shortboard, 4 channels > Shortboard, Fish-8 > Fish: 34 > 13, 139 > 13, 420 > 34 under C, so all still hold), and
  `cad-files.test.ts` compares a file only with itself. If you find a pinned count or sample, re-record it from the
  writer's own output and say so in the SUMMARY.
- `e2e/pro-files.spec.ts` and `e2e/three-d-export.spec.ts` have no screenshot baselines.
</measurements>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Today's numbers, the new checks failing on today's file, then variant C in the app — the 4-channel Shortboard end to end</name>
  <files>lib/export/step.ts, lib/export/step.test.ts, e2e/pro-files.spec.ts</files>
  <read_first>
lib/export/step.ts (once, whole); the reference's step-variants.ts (once, whole); lib/export/step.test.ts (once,
whole); the reference's DEBUG.md (Resolution and the last five evidence entries); e2e/pro-files.spec.ts lines 1–160 and
280–312; e2e/three-d-export.spec.ts lines 60–105 (presetFields / keepBoard / presetBottom, the pattern to copy).
  </read_first>
  <behavior>
- On today's writer: every board fails "every edge has exactly two pcurves on its own two faces" (today's file has none).
  "Shortboard 4 channels" and "Fish 8 channels rolled vee" fail "no two distinct edges run together" and "no face has
  a zero-width stretch". The other ten boards pass both. Every existing check passes, including the D-04 check over
  drawn vertices.
- After the port: "Shortboard 4 channels" passes every check in step.test.ts, and its file reads in OpenCascade as one
  valid closed solid within 0.1% of 29.2316 L.
  </behavior>
  <action>
A — today's numbers, before step.ts changes (they are the "before" the orchestrator asked for):

1. Extract the reference archive as described in the context. Write `iuj-tools/time-step.ts`. It builds "Longboard 12ft"
   and "Fish 8 channels rolled vee" exactly as step.test.ts's `surfaceOf` and `BOARDS` do, and imports `writeStep` from
   `@/lib/export/step` and `cadFiles` from `@/lib/export/cad-files` (`cadFiles` is what the 3D page's worker runs:
   STEP and 3D .dxf together). Run one warm-up, then take the best of three for `writeStep` alone and for `cadFiles`,
   per board. Print JSON. Run it now and keep the output for the SUMMARY.
2. In e2e/pro-files.spec.ts, give `keepBoard` an optional last parameter, `bottom?: BoardBottom`, spread into the
   stored fields the way three-d-export.spec.ts's `presetFields` does. Add a helper beside it that builds a preset's
   bottom with a Rolled Vee tail and eight channels on their starting numbers, using the app's own helpers in the order
   `lib/geometry/__fixtures__/phase17-channel-boards.ts` uses them: `designBottomBoard` with `buildOutline`,
   `designSideProfile(..., LIVE_DESIGN_RULES)` and `designFinPlacement`; then `pickCut(DEFAULT_BOTTOM, "tail", "Rolled Vee", board)`;
   then `startingChannels(8, board, cuts.channels)`. Add one test inside the existing describe, after the 12'0" one:
   `premium, Fish with eight channels on a Rolled Vee tail: the channelled board is made in the background and saved as one solid`.
   Copy the 12'0" test's shape: `test.setTimeout(300_000)`, `brandStandIn(page, "wide")`, `watchWorkers`, `keepBoard`
   (preset "Fish", board name "Fish 8 channels", the bottom above), `/design/3d`, `waitForBoard`, `waitForStep`.
   Log `[pro-files] ${info.project.name} Fish 8 channels: STEP ready ${JSON.stringify(timing)}`, then `saveStep`, and
   check that the done line quotes the file's own section count. Run
   `PW_PORT=3109 IS_WEBPACK_TEST=1 npx playwright test e2e/pro-files.spec.ts -g "Longboard|eight channels"` on all
   three projects and keep the six `STEP ready` lines as today's page times. This test passes before and after the port.

B — RED: the reader learns the new file, and three new checks go in:

3. readStep (D-22's parameter-space curves, read back):
   - A CARTESIAN_POINT or DIRECTION with two coordinates is a parameter-space point. `realsHaveDecimal` still checks
     its numbers, but it never enters `points`, `controlBox` or `vertices`.
   - Parse `EDGE_CURVE('',#v0,#v1,#c,.T.)`. When `#c` is a `SURFACE_CURVE('',#curve,(#p,...),.PCURVE_S1.)`, the 3D curve
     is `#curve` and the pcurves are the listed `PCURVE('',#surface,#rep)` entities. Otherwise `#c` is the 3D
     B-spline itself, as in today's file.
   - Fill the three new fields named in the interfaces block. Count an edge in `onItsTwoFaces` when its SURFACE_CURVE
     lists exactly two PCURVEs and their two surfaces are exactly the surfaces of the two ADVANCED_FACEs whose loops
     use the edge (ADVANCED_FACE → FACE_OUTER_BOUND → EDGE_LOOP → ORIENTED_EDGE → EDGE_CURVE); any other edge counts
     in `otherwise`, an edge with no SURFACE_CURVE included.
   - Keep the reader pure and its existing fields unchanged.
4. step.test.ts, in the per-board `describe.each`. Keep the board name first in every case title, so `-t "Shortboard 4 channels"` picks one board.
   (a) Every edge has its two pcurves: `edgePcurves.otherwise` is 0 and `onItsTwoFaces` equals `edges` and `step.edgeCount`.
   (b) No two distinct edges run together. Write a helper that returns every pair of distinct edges where more than
       2 mm of one edge's `edgePoints` polyline lies within 0.001 mm of the other edge's polyline. Use point-to-segment
       distance with the file's existing `toSegment` helper, and find candidates through a grid, as the reference's
       `py/coincident.py` does. Size the grid cells no smaller than half the longest sampled segment, so a
       neighbouring-cell search cannot miss a segment. Expect `[]`. 2 mm is coincident.py's rule (more than four
       samples at 0.5 mm). Two edges leaving a shared vertex are within 0.001 mm only for a hair, so the rule never
       fires there.
   (c) No face has a zero-width stretch. In `surfaceGrids`, a row has zero width when every point lies within
       0.001 mm of its first point. A surface fails when two consecutive rows both have zero width. Expect none.
   (d) The D-04 vertex check reads only the ring vertices the 3D screen draws: filter `ringVertices(surface)` by
       `new Set(surface.indices)`. Rewrite the helper's doc comment in plain words to give the reason from the
       measurements block: on the Fish 8 channels board the swallow prong tips' flat edge is cut right through
       (Phase 17 D-40), the screen does not draw it, and the solid leaves it out the same way. Every other board
       draws every ring vertex, so the check is unchanged there.
5. Run `npx vitest run lib/export/step.test.ts` against today's writer. Record which boards fail which check. The
   pattern must match the behavior block. If (b) or (c) does not fail on both channel boards, or fails on any of the
   other ten, the check is wrong: fix the check, never the writer, until it matches. Do not commit in this state.

C — GREEN: port variant C into writeStep, as written (D-22, D-28; D-01's one closed solid, D-04 "as the 3D page draws them"):

6. Bring across, with the reference's own names and logic:
   - `hermite` (a span flagged straight takes its own secant at both ends; a triple knot, with the ring's point as a
     control point, wherever a straight span touches the ring) and `evalBs` (de Boor), both module-private.
   - `Part21.reserve` and `Part21.set`.
   - The `PcurveSpec` kinds `line`, `plane` and `poly`, and the one lazily made 2D context entity. Each pcurve is
     geometry, then DEFINITIONAL_REPRESENTATION, then PCURVE.
   - The per-edge record, with its control points, knots, multiplicities and sequence. The EDGE_CURVE id is reserved
     when the edge is first made, and every edge is written at the end as
     `EDGE_CURVE('',#v0,#v1,#sc,.T.)` over `SURFACE_CURVE('',#curve,(#pc1,#pc2),.PCURVE_S1.)`. Keep the reference's
     throw when an edge does not end with exactly two pcurves.
   - In `orientedEdge`: the throw for an along-board edge reused backwards, and the dense-projection `poly` fallback
     for a cross row a second strip reads backwards or with its repeats elsewhere (the nose tip, the swallow tip).
   - In `stripFace`: each column's straight spans, the patch-wide triple-knot flags shared by every face and every
     along-board edge of the patch, and the surface's u multiplicity 3 at a triple ring.
   - `widthCode` in `spanSig`, so a patch is also cut wherever any strip's width appears or vanishes.
   - `flatHalf` and `isPole`, and the skip of a one-span patch whose two rings are both flat halves and one of them a
     pole (the empty swallow prong-tip span, D-40).
   - `colLinear`: a column is straight in every span where any strip it bounds has a welded row at either ring.
   - In caps, the PLANE made before its edges (their pcurves name it), and the `plane` pcurve built from the cap's
     origin and axes.
   - The final pass that writes every edge's SURFACE_CURVE.

   Because the writer is now always C, write its pcurve-on, clean-on branches unconditionally and leave out the
   reference's switches, its two diagnostic-only switches and its module-level per-face diagnostic record. Leave out
   any helper that ends up unused. Keep the import `../geometry/board-surface` exactly; the reference's `@/` alias
   would break the import pin. Keep the signatures, `StepResult`, the header, the units, the product block and the
   name rule (T-20-01) unchanged. Simplifying anything else counts as a deviation, so don't.

   Rewrite the module's doc comment in plain words. Today's comment says no PCURVE is written and a CAD kernel
   computes its own; that is no longer true. Say instead that every edge carries its two pcurves; that the board is
   cut wherever a strip's width appears or vanishes; that spans next to a welded row are straight with triple knots;
   that the empty prong-tip span is skipped; and why: Fusion 360 misread channelled boards (D-28).
7. Run `npx vitest run lib/export/step.test.ts -t "Shortboard 4 channels"` until it is green.

D — the tracer, end to end:

8. Write `iuj-tools/write-boards.ts`. It takes board names (step.test.ts's names) and an output folder, builds each
   surface as step.test.ts does, writes `writeStep(surface, fileStem)` with the APP's writer to `<folder>/<fileStem>.step`,
   and prints JSON: faces, edges, bytes and VOLUME litres (`computeCrossSectionVolume(sections).volumeLitres`, as
   make-samples.ts does). It also loads the reference and reports whether the app's text equals
   `writeStepWith(surface, fileStem, { pcurves: true, clean: true }).text`.
   Run it for "Shortboard 4 channels". It must report byte-identical. Then run check2.py on the file: one solid, valid,
   `volAdaptive` within 0.1% of 29.2316 L, and the largest tolerance about 1e-7 mm.
   If the bytes differ, find the port's mistake. If you deliberately keep a difference, it must be one whose output is
   still byte-identical, or it goes in the SUMMARY as a deviation, with why.
9. Run `npx vitest run lib/export` (step, cad-files, pro-files-source and the rest), then commit step.ts,
   step.test.ts and pro-files.spec.ts. Suggested message: "A board's STEP file now tells a CAD program exactly where
   every edge sits on its two faces, and splits the board wherever a channel starts or stops, so a channelled board
   measures its true volume — proven first on the 4-channel Shortboard".
  </action>
  <verify>
    <automated>npx vitest run lib/export/step.test.ts -t "Shortboard 4 channels" && npx vitest run lib/export/pro-files-source.test.ts lib/export/cad-files.test.ts</automated>
  </verify>
  <acceptance_criteria>
- The RED run is recorded for the SUMMARY with the board-by-check pattern from the behavior block.
- `grep -c '^export' lib/export/step.ts` prints 7: STEP_SCHEMA, V3, pchipControl, StepResult, writeStep, StepRead, readStep.
- `grep -c "SURFACE_CURVE" lib/export/step.ts` is at least 2 (the writer writes it and the reader reads it).
- write-boards.ts reports the 4-channel Shortboard byte-identical to the reference's C. check2.py reports 1 solid,
  `valid: true` and `volAdaptive` within 0.1% of the printed VOLUME litres.
- Today's Node times and today's six page times are saved for the SUMMARY.
  </acceptance_criteria>
  <done>The 4-channel Shortboard's STEP, written by the app, carries its pcurves, has no zero-width face and no stacked edges, reads in OpenCascade as one valid solid at the app's litres, and is the very bytes the founder's Fusion test proved; the work is committed.</done>
</task>

<task type="auto">
  <name>Task 2: Every board — the full test file, byte identity, OpenCascade on 61 boards, the timings after, the founder's three files and the gates</name>
  <files>lib/export/step.test.ts, e2e/pro-files.spec.ts, .planning/quick/261210-iuj-channelled-step-volume-in-fusion/261210-iuj-SUMMARY.md</files>
  <read_first>
Your Task 1 scratch scripts; the reference's py/check2.py and py/selfint.py (paths and arguments only, no need to reread
them in full); e2e/pro-files.spec.ts `saveStep` (lines 117–131).
  </read_first>
  <action>
1. Run `npx vitest run lib/export/step.test.ts`. All twelve boards must pass every check, the new ones and the
   relative face-count cases included.
2. Run the byte-identity and closure sweep across every fixture board (a scratch script from Task 1's pieces): every
   board in `phase16Boards()`, `phase16WingBoards()` and `phase17ChannelBoards()`, built as step.test.ts builds a
   surface. For each, the app's `writeStep` must not throw. Its text must equal the reference's C text, and
   `readStep` must report one solid, every edge used once each way, `edgePcurves.otherwise` 0 and no dangling
   reference. Record the board count and any exception. Run it in the background if it is long.
   A throw or a difference on any board means C as written does not cover that board. Stop and report to the
   orchestrator with the board's label; do not redesign.
3. OpenCascade on the twelve test boards: write them with write-boards.ts to `<your scratchpad>/iuj-files/`, then run
   check2.py and selfint.py on each.
   Record per board: faces, solids, valid, `volAdaptive` against VOLUME as a percentage, the largest tolerance, the
   box (length × width × height in mm), and the count of SelfIntersect results with where they sit.
   What the debugger saw, as a guide:
   - The 4-channel Shortboard has nothing found.
   - The Fish-8 has six crossings, 0.11–0.13 mm long, at the swallow prong tips (x 5.54–5.63 mm), where 0.4 mm of
     foam is left between the deck and the channel. They are inherent to that board and don't affect the volume.
   - Every volume lands between −0.003% and −0.014% of VOLUME.
   - The largest tolerance is 1e-7 mm, and 1.1e-5 mm at the plain Fish's swallow tip.
   Stop and report if any board is not one valid solid, or is off by more than 0.1%, or shows a self-crossing longer
   than 1 mm anywhere other than the Fish-8's prong tips.
   From the Fish-8's box, state the solid's real starting x (about 5.5 mm, see the measurements block).
4. OpenCascade on the 49 channelled fixture boards (every `phase17ChannelBoards()` label), since channels are what
   broke. Write them to `<your scratchpad>/iuj-files-channels/`. Run a trimmed copy of check2.py, kept in iuj-tools,
   that skips the mesh volume: solids, valid, `volAdaptive` and the largest tolerance. Run it in the background and
   record its total time. The same stop rule as step 3 applies.
5. The timings after: run time-step.ts again (Node), and take the six `STEP ready` lines from the gate's browser run in
   step 8. Make one before-and-after table: two boards × (Node `writeStep`, Node `cadFiles`, page `fromWorkerMs` and
   `fromFirstFrameMs` on each profile).
   If either board's page time more than doubles on any profile, or passes the spec's 60 s BUILD_MS, stop and report
   the numbers. Do not optimise, because a faster writer is a different writer. A speed-up is allowed only if write-boards.ts
   still reports byte identity on every board.
6. In e2e/pro-files.spec.ts `saveStep`, add two checks, so every STEP the browser saves on every profile is proven to
   carry its pcurves (D-22): `back.edgePcurves.edges` is greater than 0, and `back.edgePcurves.otherwise` is 0.
7. The founder's re-check files, made by the APP's writer, never the scratch one. Write them with write-boards.ts into
   `/private/tmp/claude-501/s/624570773938/scratchpad/plan-iuj/`; if that folder can't be written, use your own
   scratchpad and say which. Pass the file stem as the board name, as make-samples.ts did:
   - `Shortboard-4-channels.step` ("Shortboard 4 channels")
   - `Fish-8-channels-rolled-vee.step` ("Fish 8 channels rolled vee")
   - `Shortboard.step` ("Shortboard (squash tail)")

   Run check2.py on the three. Write `README.md` in the same folder, in plain English for the founder, modelled on the
   reference's samples/README.md: open each file in Fusion 360, right-click the body, choose Properties, and divide
   the volume in cm³ by 1,000. Then a table of file, VOLUME litres, OpenCascade litres, length in mm and what a right
   reading is (within 0.5% of VOLUME, D-21; on his 2026-12-10 test the same boards read 29.23, 34.02 and 29.61 L).
   Add one line on why the 8-channel Fish starts about 5.5 mm in from the tail.
8. Gates, in order. Read each one's result in its own call before moving on.
   - `npx tsc --noEmit`
   - `npm run lint`
   - `npx vitest run lib/export components/3d`
   - `PW_PORT=3109 IS_WEBPACK_TEST=1 npx playwright test e2e/pro-files.spec.ts e2e/three-d-export.spec.ts` (iPhone,
     Android and desktop). The STEP button must still save on all three profiles, the channelled Fish included.

   If a desktop screenshot baseline changes anywhere (neither spec has one today), stop and report; never update
   snapshots in this plan. A load flake that passes when run alone is recorded as one, not ignored.
9. Write the SUMMARY with its status set to awaiting the founder's Fusion 360 check. In plain English, include:
   - what changed for a shaper;
   - the RED pattern;
   - byte identity and the sweep's count;
   - the twelve-board OpenCascade table and the 49-board result;
   - the largest tolerance and the self-crossing counts;
   - the timing table;
   - the three files with their expected litres;
   - the D-04 check's new wording and why;
   - every deviation from the reference, or "none".

   Commit pro-files.spec.ts and the SUMMARY. Suggested message: "Every test board's STEP file checked in a second CAD
   program, and the 3D page's STEP button proven to save a channelled Fish on a computer and two phones".
  </action>
  <verify>
    <automated>npx vitest run lib/export components/3d && npx tsc --noEmit && npm run lint</automated>
  </verify>
  <acceptance_criteria>
- step.test.ts passes on all twelve boards. The sweep reports every fixture board byte-identical to C, closed, with
  pcurves on every edge, and no throw.
- All 12 + 49 OpenCascade reads are one valid solid within 0.1% of VOLUME. The largest tolerance and the
  self-crossing counts are in the SUMMARY.
- The browser run's EXIT is 0 on three profiles, with the Fish 8 channels case passing on each.
- The three files and README.md exist in the re-check folder, with VOLUME and OpenCascade litres for each.
- The SUMMARY holds the before-and-after timing table. No time more than doubled, or the run stopped and reported.
  </acceptance_criteria>
  <done>Every board the app knows writes the proven variant C bytes; OpenCascade reads 61 of them as valid closed solids at the app's litres; the STEP button saves on every profile; the founder's three files and their expected litres are waiting in the re-check folder; the SUMMARY is committed.</done>
</task>

<task type="checkpoint:human-verify" gate="blocking">
  <name>Task 3: The founder opens the three files in Fusion 360 — nothing merges before his "approved"</name>
  <what-built>
The app's own STEP writer now writes variant C, the version the founder already checked in Fusion 360 on 2026-12-10
from the scratch writer. The app's files are byte-for-byte the same as that version's (proven on every test board).
Three files written by the app are in the re-check folder Task 2 named (normally
`/private/tmp/claude-501/s/624570773938/scratchpad/plan-iuj/`), with a README listing each one's expected litres.
  </what-built>
  <how-to-verify>
Say this to the founder, in plain English, with the folder's full path and the litres from the README:

1. In Fusion 360, open `Shortboard-4-channels.step` (File > Open > Open from my computer). It should open as one
   body with no repair. Right-click the body, choose Properties, and divide the volume in cm³ by 1,000. It should
   read within 0.5% of VOLUME, which means 29.23 L give or take about 0.15 L. On your test yesterday this board read 29.23 L.
2. Do the same with `Fish-8-channels-rolled-vee.step`. It should read about 34.02 L, give or take about 0.17 L.
   Its length reads about 5.5 mm (under a quarter inch) short. That's because the eight channels cut right through
   the last 5.5 mm of foam at the swallow tips, and the 3D page draws that board the same way.
3. Do the same with `Shortboard.step`, the plain board, to show nothing changed for a board without channels. It
   should read about 29.61 L.

Write his three readings into the SUMMARY.
  </how-to-verify>
  <resume-signal>Type "approved" with the three Fusion readings, or describe what Fusion showed (a reading, a repair prompt, more than one body).</resume-signal>
  <action>
On "approved":
- Record his readings and his words in the SUMMARY and set its status to complete.
- Commit the SUMMARY: "The founder's Fusion 360 check: channelled boards now read their true volume".
- Return. Moving the to-do `.planning/todos/pending/2026-12-10-channelled-step-reads-wrong-volume-in-fusion.md` to done,
  the merge, and any push to the live site all belong to the orchestrator, and the push happens only at his word.

On a wrong reading:
- Record it exactly and stop. Do not change the writer.
- The orchestrator decides the next step with him, for example the debugger's sample files side by side with the app's.
  </action>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| board name → STEP file | The shaper's board name goes inside quoted STEP strings (T-20-01). The rule is unchanged by this plan. |
| STEP file → CAD program | A shaper cuts foam from what Fusion measures. A file that reads at the wrong volume misleads them. |
| worker → page | A thrown writer error crosses as the existing "failed" state. |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-IUJ-01 | Tampering (integrity of the output) | lib/export/step.ts writeStep | high | mitigate | Byte identity with the founder-proven variant C on every fixture board. OpenCascade valid, one solid, within 0.1% on 61 boards. The founder's Fusion check before any merge. The three new per-board checks guard against a regression. |
| T-IUJ-02 | Denial of service (the STEP button) | writeStep's invariant throws (an edge without two pcurves, an along-board edge reused backwards) | medium | mitigate | The sweep proves no throw on every fixture board. A throw on a shaper's own board reaches the page's existing failed line (cad-files.worker.ts → use-cad-files.ts) rather than a file Fusion would misread. |
| T-IUJ-03 | Information disclosure (the name in the file) | the name rule | low | accept | Unchanged code path (T-20-01: letters, digits, space, `.-_`, 80 characters). The existing name tests stay green. |
| T-IUJ-04 | Denial of service (build time) | more faces, the dense-projection pcurves | low | mitigate | Before-and-after Node and page timings. The run stops if any time more than doubles or passes 60 s. |
| T-IUJ-SC | Tampering (supply chain) | package installs | low | accept | No app dependency is added. cadquery-ocp runs only through `uv run --with` in scratch, as in Phase 20's research, and never enters package.json or the bundle. |
</threat_model>

<verification>
- `npx vitest run lib/export components/3d`: green, step.test.ts green on all twelve boards with the four new or
  amended checks.
- `npx tsc --noEmit` and `npm run lint`: clean.
- `PW_PORT=3109 IS_WEBPACK_TEST=1 npx playwright test e2e/pro-files.spec.ts e2e/three-d-export.spec.ts`: EXIT 0 on
  iPhone, Android and desktop.
- Scratch proofs recorded in the SUMMARY: the RED pattern; byte identity with C on every fixture board; OpenCascade
  on 12 + 49 boards; the largest tolerance; self-crossing counts; timings before and after.
- The founder's three Fusion 360 readings, each within 0.5% of VOLUME (D-21).
</verification>

<success_criteria>
- A channelled board's STEP file reads its true volume in Fusion 360 (the founder's readings recorded), and a plain board
  still does (IUJ-R1).
- Every existing STEP guarantee still holds and no caller changed (IUJ-R2).
- The reader and the tests prove pcurves, no stacked edges and no zero-width faces on every test board, and the new
  checks are shown to catch today's fault (IUJ-R3).
- OpenCascade, the browser on three profiles and the timings all recorded; nothing merged or pushed by the executor (IUJ-R4).
</success_criteria>

<output>
Create `.planning/quick/261210-iuj-channelled-step-volume-in-fusion/261210-iuj-SUMMARY.md` (Task 2 writes it, Task 3
completes it). Nothing else under `.planning/` is committed by the executor. Scratch scripts, STEP files and
OpenCascade output stay in the scratchpad, apart from the founder's re-check folder.
</output>

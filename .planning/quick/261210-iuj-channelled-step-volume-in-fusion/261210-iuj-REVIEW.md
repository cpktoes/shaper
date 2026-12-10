---
phase: 261210-iuj-channelled-step-volume-in-fusion
reviewed: 2026-12-10T23:21:38Z
depth: standard
files_reviewed: 3
files_reviewed_list:
  - lib/export/step.ts
  - lib/export/step.test.ts
  - e2e/pro-files.spec.ts
findings:
  critical: 0
  warning: 5
  info: 5
  total: 10
status: issues_found
---

# Quick 261210-iuj: Code Review Report

**Reviewed:** 2026-12-10T23:21:38Z
**Depth:** standard
**Files Reviewed:** 3
**Status:** issues_found

## Narrative Findings (AI reviewer)

## Summary

The change is `08178cbe..e18267c7`, excluding `.planning`. It ports "variant C" into the hand-written STEP writer:
- every edge now carries a PCURVE on each of its two faces;
- strips are cut wherever a strip's width appears or vanishes;
- spans next to welded rows are straight, with triple knots;
- the empty span at a swallow prong's tip is skipped.

As the brief asked, this review does not propose any change to the geometry.

I traced the Part 21 output by hand:
- the reserve/set numbering;
- forward references from EDGE_CURVE to SURFACE_CURVE;
- the 2D context;
- knot counts against control-point counts for the degree-1 polyline pcurve, the triple-knot Hermite and the surface u knots;
- the plane pcurve's axes for both the tail cap and the nose cap;
- the LINE pcurves' parameter ranges against the edge curves' knots.

All of these are consistent. The writer still imports only `../geometry/board-surface`, so Rule 1 holds. No blocker was found.

The weaknesses are of two kinds:
1. **New failure modes.** The writer now throws on topology problems, and a throw takes the 3D .dxf down with it. It also re-derives a rule the mesh has already decided.
2. **Tests that cannot see the fix.** Nothing in the repository checks that a pcurve lies where its edge does, which is the property Fusion 360 depended on. Only 2 of the 49 channelled fixture boards run in CI. The OpenCascade and byte-identity checks behind the sign-off live only in a scratch tarball.

## Warnings

### WR-01: A STEP failure now also takes away the 3D .dxf

**Status:** fixed in `b08e512e` (2026-12-10). `cadFiles()` builds each file on its own and returns `{ ok, file }` per file; the worker reply, `use-cad-files.ts` and the 3D page's two buttons carry that per-file state, and only the failed file's button shows the (unchanged) failed line. Tests: a STEP failure still yields the .dxf, and the reverse (`lib/export/cad-files.test.ts`).

**File:** `lib/export/step.ts:334`, `lib/export/step.ts:595` (and `lib/export/cad-files.ts:77`, `components/3d/cad-files.worker.ts:37-43`)

**Issue:** This change adds two new `throw`s to `writeStep`:
- `along-board edge … reused backwards or with repeats`;
- `edge #n has k pcurves`.

Before this change, the writer never threw over topology. It wrote whatever shell came out.

`cadFiles()` builds the STEP file and the 3D .dxf in one call, and the worker wraps that call in one `try`. So any board outside the fixtures that trips either check fails both files: the shaper sees the failed line on both buttons. The .dxf has nothing to do with pcurves and would have been fine.

The thrown message also never reaches the screen; it only goes to the console.

**Fix:** Build the two files independently, so the .dxf survives a STEP failure:
```ts
export function cadFiles(surface: BoardSurface, boardName: string, stamp?: string) {
  let step: CadStepFile | null = null;
  try { step = cadStep(surface, boardName, stamp); } catch (e) { console.error("STEP:", e); }
  return { step, dxf: cadDxf(surface, boardName) };
}
```
Then carry a per-file `ok` through `CadFilesReply` and `use-cad-files.ts`, so only the STEP button shows the failed line.

### WR-02: The writer re-derives the mesh's "nothing drawn here" rule from different numbers

**Status:** fixed in `38af48bf` (2026-12-10). `BoardSurface.undrawnSpans` is the mesh's own decision; the writer reads it. A test checks it against the old writer rule on every fixture board and that the mesh draws nothing across an undrawn span. STEP bytes identical on all 129 boards.

**File:** `lib/export/step.ts:516-528` (mirrors `lib/geometry/board-surface.ts:459-464`)

**Issue:** The skip for a swallow prong's tip span copies the mesh's condition, `flatHalf[i] && flatHalf[i+1] && (pole[i] || pole[i+1])`, but computes it differently:

| | Mesh | Writer |
|---|---|---|
| Points used | The section's local half-section (`halfPolygonArea(half)`) | The placed 3D positions (`at(row[k])` y and z), which include the rocker's z offset |
| Area tolerance | Absolute 1e-9 | Absolute 1e-9 |

A shoelace area is unchanged by a shift on paper. In floating point it is not: shifting z by the rocker scales the rounding error of every `y·z` product.

Neither rule checks that the span is inside a swallow notch (`walls`/`pieces`).

If the two rules ever disagree on a board outside the fixtures, there are two outcomes:
- the solid skips a span the mesh draws, so an edge has one pcurve and the writer throws (WR-01); or
- the solid keeps a span the mesh skips, so the rail and the notch wall lie on each other — the very trimming fault this task fixed.

Today nothing ties the two rules together except that the fixtures pass.

**Fix:** Have `buildBoardSurface` export its decision and read it in the writer, instead of recomputing it. For example, add `undrawnSpans: number[]` (each the index i of a span i→i+1 the loft skipped) to `BoardSurface`, then:
```ts
if (i1 - i0 === 1 && surface.undrawnSpans.includes(i0)) continue;
```
Add a test asserting that the writer and the mesh skip the same spans on every fixture board. This is plumbing only; no geometry changes.

### WR-03: No test checks that a pcurve actually lies on its edge

**Status:** fixed in `b6bc15c0` (2026-12-10). `readStep` now returns `pcurveGap` (and `pcurveGapEdge`), evaluating each LINE / 2D B-spline / plane placement from the file; every one of the 12 named boards is held to 1e-3 mm (worst measured about 1.4e-5 mm), and two deliberately corrupted files are shown to be caught.

**File:** `lib/export/step.ts:825-863` (`readStep`), `lib/export/step.test.ts:258-263`, `e2e/pro-files.spec.ts:156-158`

**Issue:** The fix rests on each pcurve, mapped through its face's surface, landing on the edge's 3D curve. That is what Fusion 360 trims by.

`readStep` checks less than that. It only confirms that an edge's SURFACE_CURVE has two PCURVEs and that those PCURVEs name the same two surfaces the edge's faces use. It never evaluates a `LINE`, a 2D `B_SPLINE_CURVE_WITH_KNOTS` or a cap's plane mapping.

Any of these regressions would leave every unit and e2e test green while Fusion 360 reads the volume wrong again:
- a wrong `origin` (for example `[0, 0]` instead of `[0, m-1]`);
- a swapped `dir`;
- the poly branch's `sense ? 0 : vMax` end values inverted;
- a plane `x`/`y` axis swap.

The checks that did prove this — the OpenCascade run on 61 boards and byte-identity against the reference writer on 117 boards — exist only in the scratch tarball, not in CI.

The `edgePcurves.edges === step.edgeCount` assertion adds little: `writeStep` already throws when an edge has fewer or more than two pcurves.

**Fix:** In `readStep`, resolve each PCURVE to its 2D geometry: a LINE (origin + s·dir), a degree-1 or degree-3 2D B-spline, and the PLANE's AXIS2_PLACEMENT_3D for caps. Sample s over the edge curve's knot range, evaluate the surface at (u(s), v(s)), and report the largest distance from the 3D curve at s as `pcurveGap`. Then assert in the unit tests:
```ts
expect(read.pcurveGap).toBeLessThan(1e-3)
```
1e-3 mm is the file's own declared uncertainty. Run it on every board.

### WR-04: Only 2 of the 49 channelled fixture boards run through the writer in CI

**Status:** fixed in `dbbeff63` (2026-12-10). A closure-only pass (`readStep(text, { closureOnly: true })`) over a sample of 25 of the 49 channelled boards (every setup on two or more presets, plus the Off Stringer board) runs in about 45 s; all 49 passed in a full pass of about 85 s, switched on with `SHAPER_ALL_CHANNELLED=1`.

**File:** `lib/export/step.test.ts:49-62`

**Issue:** `BOARDS` covers only two channelled boards: `shortboard|hard|flat|4` and `fish|hard|rolled-vee|8`.

Every new branch is driven by channel topology that changes with channel count, tail, edge and off-stringer:
- the width-code patch splits;
- the `colLinear` / `patchTriple` triple knots;
- the poly-pcurve projection;
- the along-board throw.

Nothing in CI covers, for example:
- 6 channels;
- a soft edge with channels;
- the `off-stringer-3in` board;
- the Longboard or Midlength with channels.

`phase17ChannelBoards()` is already imported. The SUMMARY measures the writer at about 0.4–1.4 s per board, so a closure-only pass over all 49 would cost roughly a minute.

**Fix:**
```ts
describe.each(phase17ChannelBoards().map((b) => ({ label: b.label })))("channelled $label", ({ label }) => {
  it("writes one closed solid, every edge on its two faces, every number finite", () => {
    const step = writeStep(surfaceOf(fieldsOf(label)), label);
    const read = readStep(step.text);
    expect(read.edgeUse.usedOtherwise).toBe(0);
    expect(read.edgePcurves.otherwise).toBe(0);
    expect(read.realsHaveDecimal && read.knotsNonDecreasing).toBe(true);
    expect(step.text).not.toMatch(/NaN|Infinity/);
  }, 120_000);
});
```

### WR-05: The vertex check now quietly excuses any undrawn vertex on every board

**Status:** fixed in `327c0fbe` (2026-12-10). The exemption is pinned to the Fish 8 channels rolled vee board; every other board must have no undrawn ring vertex.

**File:** `lib/export/step.test.ts:151-154`

**Issue:** `verticesOffTheSolid` now asks only about ring vertices that the mesh's triangles use. The doc comment claims that "every other board draws every ring vertex, so there this asks for all of them, as before", but no assertion holds that claim.

The mesh's `tri()` drops any triangle with a welded corner. So if a future surface change leaves ring vertices undrawn on, say, a winged board, those vertices drop out of the D-04 "solid passes through every ring vertex" check silently. Before this change they would have failed it.

**Fix:** Pin the exemption to the one board it was made for:
```ts
const undrawn = ringVertices(surface).filter((v) => !drawn.has(v));
if (name !== "Fish 8 channels rolled vee") expect(undrawn).toEqual([]);
```
Or return `undrawn.length` from the helper and assert on it per board.

## Info

### IN-01: Nothing stops NaN or Infinity from reaching the file

**Status:** fixed in `5de54db4` (2026-12-10). `real()` throws on a non-finite number.

**File:** `lib/export/step.ts:168-174`

**Issue:** `real(NaN)` returns `"NaN."` and `real(Infinity)` returns `"Infinity."`. Both are malformed Part 21.

Only `readStep` (tests only) would notice; production never reads the file back.

The writer divides by station gaps (`h`) in `pchipSlopes` and `hermite`, including the new linear-span branch. Its stations come from `Number(real(station))`, rounded to 6 decimals, while `board-surface` keeps stations 1e-6 mm apart. No fixture triggers this, but the writer has no guard.

**Fix:** In `real()`, add:
```ts
if (!Number.isFinite(v)) throw new Error(`STEP: a number that is not finite (${v})`);
```
This fails loudly (and with WR-01, fails only the STEP file) instead of shipping a file CAD rejects.

### IN-02: The triple-knot multiplicity rule is written twice and must agree

**File:** `lib/export/step.ts:134` and `lib/export/step.ts:458`

**Issue:** `hermite` computes `mults` as `4 / triple ? 3 : 2`, and `stripFace` re-types the same expression for the surface's u knots. Every along-board edge is meant to equal its face's boundary, and that depends on the two staying identical.

**Fix:** Take the surface's `u` from the `hermite(ts, …, triple)` result, or from one `multsFor(t, triple)` helper shared by both.

### IN-03: `evalBs` copies the reader's B-spline evaluation

**File:** `lib/export/step.ts:138-159` (versus `fullKnots` and `basisAt` at `:680-708`)

**Issue:** The poly-pcurve projection brings in a second de Boor evaluator with its own knot expansion and span search. It also rebuilds the full knot vector on every call: about 2,000 grid points times every sample, per shared tip row.

**Fix:** Have `evalBs` use `fullKnots` and `basisAt`, which are already in the file, and build the knot vector once per curve.

### IN-04: `edgeCount` duplicates `edgeList.length`

**File:** `lib/export/step.ts:268`, `:394`, `:633`

**Issue:** `edgeCount` is incremented exactly where `edgeList.push` happens, so it always equals `edgeList.length`.

**Fix:** Drop the counter and return `edgeCount: edgeList.length`.

### IN-05: The e2e test's 300-second limit cannot help a slow build

**File:** `e2e/pro-files.spec.ts:343` (with `:44` and `:127`)

**Issue:** The test sets `test.setTimeout(300_000)`, but `waitForStep` gives the STEP button only `BUILD_MS = 60_000` to become live. A slow machine therefore fails at 60 seconds, whatever the test timeout says. The 12'0" Longboard test above it has the same mismatch.

The SUMMARY's measured builds (2–10 s on desktop, iPhone and Android) leave plenty of room, so this is not flaky today. But the larger timeout signals headroom that does not exist.

**Fix:** Either pass a longer timeout into `waitForStep` for the heavy boards, or drop the `setTimeout(300_000)` so the two limits agree.

---

_Reviewed: 2026-12-10T23:21:38Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

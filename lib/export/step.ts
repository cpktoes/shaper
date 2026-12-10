/**
 * The board as one STEP solid (Phase 20, R3; D-01, D-03, D-04, D-17): the file a CAD program — Fusion 360, Rhino,
 * SolidWorks, Shape3D — opens as one closed, smooth solid of the bare shaped foam. A STEP AP214 file written by hand,
 * with no dependency, from the very surface the 3D screen draws (`buildBoardSurface`, `lib/geometry/board-surface.ts`).
 *
 * What the solid is. The surface's rings share their point slots, so every RUN of the half-section — the deck (stringer
 * to the outline's widest point), the rail (to the bottom edge), the bottom, each channel wall's two rows, a swallow's
 * notch wall — is one bicubic B-spline strip lofted along the board through the rings, on each side. A strip is cut
 * along the board where the topology changes (a swallow's crotch, where a channel wall starts or stops having height),
 * so every sharp line the screen draws is an edge of the solid: the outline, the bottom edge, a channel wall's top and
 * foot, the notch's corners. A tail with width (a squash, a square) is closed by one flat cap; a tip with no width (a
 * pin, a diamond, a nose) closes by the strips' own rows meeting — the deck and the bottom at a point, the rail along the
 * tip's edge — with no cap and no degenerate edge written.
 *
 * The fit. A C1 piecewise-cubic Hermite (pchip, Fritsch–Carlson per component, so a wing's step never overshoots)
 * through every ring along the board (the parameter is the station, in mm) and through every slot across (the slot
 * index), written exactly as a degree-3 B-spline with double interior knots. Every edge curve is the same fit of the
 * same mesh vertices, so a strip's boundary IS its edge curve; and the solid passes through every ring vertex the 3D
 * screen draws (D-04), so a wing's step and a channel's end are in the file exactly where the screen draws them. A tip's
 * row, whose slots repeat a few points, is first spread evenly along its own straight edge, so the surface never stands
 * still there (research pitfall 1).
 *
 * Why a channelled board needs more (quick 261210-iuj; D-22, D-28). Fusion 360 read a channelled board's volume 4–33%
 * wrong: a channel floor or wall that narrows to nothing part-way along the board stayed inside one face with its two
 * edges lying on top of each other, and a CAD program that had to work out for itself where an edge sits on a face
 * trimmed that face wrongly. So:
 * - every edge carries its two parameter-space curves (PCURVEs), one on each face it joins, so no CAD program has to
 *   guess where an edge sits on its faces — a strip's edge is a straight line in the strip's own (station, slot)
 *   parameters, and a cap's edge is its own curve laid into the cap's flat plane;
 * - the board is also cut across wherever any strip's width appears or vanishes (a channel floor, a channel wall, the
 *   land between channels, a rail band), so no face runs on at zero width and no two different edges lie on each other;
 * - along the board, a span next to a row whose points are welded together (a tip, a channel's run-out, the tail's
 *   roll) is straight between its two rings, with a triple knot where it meets a curved span, so neighbouring slots can
 *   never cross between rings;
 * - the empty span between a swallow prong's tip edge and the point its cut-through half closes to, which the 3D screen
 *   leaves undrawn (Phase 17 D-40), is left out of the solid too.
 *
 * The axes and the units are the surface's own (Shape3D's): millimetres, x along the board from the tail toward the
 * nose, y across, z up toward the deck, z = 0 at the lowest point of the bottom. The file declares millimetres and
 * nothing here converts a number (D-17). The bare foam only (D-03): the writer reads a `BoardSurface` and nothing else,
 * so no fin, fin box or stringer can reach the file. Every ring is fitted and nothing is thinned (D-20).
 *
 * `readStep` is the writer's own reader, for the tests: it reads the entity graph back and proves the solid closed,
 * manifold, in millimetres, through every ring, and every edge on its own two faces.
 *
 * Pure (CLAUDE.md Rule 1): no React, browser or database import.
 */
import { SURFACE_POINTS, type BoardSurface } from "../geometry/board-surface";

/** The file's schema: STEP AP214, the exact string OpenCascade's own writer emits. */
export const STEP_SCHEMA = "AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }";

/** The header's default time stamp: fixed, so the same board is always the same bytes. */
const DEFAULT_STAMP = "2026-12-09T00:00:00";

/** A point in the surface's millimetres: x, y, z. */
export type V3 = [number, number, number];

/** The ring rows of the bottom edge (the rail's last point) and of the apex (the deck's last point: the outline). */
const BOTTOM_EDGE = SURFACE_POINTS.deck + SURFACE_POINTS.rail - 2;
const APEX = SURFACE_POINTS.deck - 1;

/** pchip tangents (Fritsch–Carlson, scipy's edge rule) for one component. */
function pchipSlopes(t: readonly number[], y: readonly number[]): number[] {
  const n = t.length;
  if (n === 2) {
    const d = (y[1] - y[0]) / (t[1] - t[0]);
    return [d, d];
  }
  const h: number[] = [];
  const d: number[] = [];
  for (let k = 0; k < n - 1; k++) {
    h.push(t[k + 1] - t[k]);
    d.push((y[k + 1] - y[k]) / h[k]);
  }
  const m = new Array<number>(n).fill(0);
  for (let k = 1; k < n - 1; k++) {
    if (d[k - 1] * d[k] <= 0) m[k] = 0;
    else {
      const w1 = 2 * h[k] + h[k - 1];
      const w2 = h[k] + 2 * h[k - 1];
      m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k]);
    }
  }
  const edge = (h0: number, h1: number, d0: number, d1: number) => {
    let e = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
    if (Math.sign(e) !== Math.sign(d0)) e = 0;
    else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(e) > Math.abs(3 * d0)) e = 3 * d0;
    return e;
  };
  m[0] = edge(h[0], h[1], d[0], d[1]);
  m[n - 1] = edge(h[n - 2], h[n - 3], d[n - 2], d[n - 3]);
  return m;
}

/**
 * A C1 cubic Hermite (pchip) through `p` at parameters `t`, as the control points of a degree-3 B-spline with double
 * interior knots: `p[0]`, then each span's two inner Bézier points, then the last point. The curve passes through every
 * `p[k]` at `t[k]` — the double knot puts it between the two control points either side.
 */
export function pchipControl(t: readonly number[], p: readonly V3[]): V3[] {
  return hermite(t, p).ctrl;
}

/**
 * A cubic Hermite through `p` at `t`: pchip slopes, except that a span flagged in `linear` is straight (both its end
 * slopes are its own secant). Written as a degree-3 B-spline: a double knot at a C1 ring, a triple knot (the ring's
 * point itself a control point) where `triple` says so — which must hold wherever a straight span touches the ring.
 */
function hermite(
  t: readonly number[],
  p: readonly V3[],
  linear?: readonly boolean[],
  triple?: readonly boolean[],
): { ctrl: V3[]; knots: number[]; mults: number[] } {
  const n = p.length;
  const slopes = [0, 1, 2].map((c) => pchipSlopes(t, p.map((q) => q[c])));
  const m = (k: number): V3 => [slopes[0][k], slopes[1][k], slopes[2][k]];
  const out: V3[] = [p[0]];
  for (let k = 0; k < n - 1; k++) {
    const h = t[k + 1] - t[k];
    let mk = m(k);
    let mk1 = m(k + 1);
    if (linear?.[k]) {
      const d: V3 = [(p[k + 1][0] - p[k][0]) / h, (p[k + 1][1] - p[k][1]) / h, (p[k + 1][2] - p[k][2]) / h];
      mk = d;
      mk1 = d;
    }
    out.push([p[k][0] + (h * mk[0]) / 3, p[k][1] + (h * mk[1]) / 3, p[k][2] + (h * mk[2]) / 3]);
    out.push([p[k + 1][0] - (h * mk1[0]) / 3, p[k + 1][1] - (h * mk1[1]) / 3, p[k + 1][2] - (h * mk1[2]) / 3]);
    if (k < n - 2 && triple?.[k + 1]) out.push(p[k + 1]);
  }
  out.push(p[n - 1]);
  const mults = t.map((_, k) => (k === 0 || k === n - 1 ? 4 : triple?.[k] ? 3 : 2));
  return { ctrl: out, knots: [...t], mults };
}

/** A degree-3 B-spline from distinct knots and their multiplicities, evaluated at `u` (de Boor). */
function evalBs(ctrl: readonly V3[], knots: readonly number[], mults: readonly number[], u: number): V3 {
  const U: number[] = [];
  knots.forEach((k, i) => {
    for (let r = 0; r < mults[i]; r++) U.push(k);
  });
  const p = 3;
  const n = ctrl.length;
  let span = p;
  if (u >= U[n]) span = n - 1;
  else while (span < n - 1 && U[span + 1] <= u) span++;
  const d: V3[] = [];
  for (let j = 0; j <= p; j++) d.push([...ctrl[span - p + j]] as V3);
  for (let r = 1; r <= p; r++)
    for (let j = p; j >= r; j--) {
      const i = span - p + j;
      const den = U[i + p - r + 1] - U[i];
      const a = den === 0 ? 0 : (u - U[i]) / den;
      for (let c = 0; c < 3; c++) d[j][c] = (1 - a) * d[j - 1][c] + a * d[j][c];
    }
  return d[p];
}

/** The distinct knots (the parameters themselves) and their multiplicities: 4 at each end, 2 inside. */
function knotsFor(t: readonly number[]): { knots: number[]; mults: number[] } {
  const n = t.length;
  return { knots: [...t], mults: t.map((_, k) => (k === 0 || k === n - 1 ? 4 : 2)) };
}

/**
 * A real number as Part 21 wants it: always a decimal point, six places at most, never `-0`. A number that is not finite
 * (NaN, an infinity) has no Part 21 spelling, so it stops the file being written rather than shipping one a CAD program
 * rejects.
 */
function real(v: number): string {
  if (!Number.isFinite(v)) throw new Error(`STEP: a number that is not finite (${v})`);
  let s = (Math.abs(v) < 5e-7 ? 0 : v).toFixed(6);
  s = s.replace(/0+$/, "");
  if (s.endsWith(".")) return s === "-0." ? "0." : s;
  if (!s.includes(".")) s += ".";
  return s === "-0." ? "0." : s;
}

/**
 * The file's entity table: each `add` is one `#n=…;` line, numbered in order. `reserve` keeps a number whose line is
 * written later by `set` — an edge's, whose pcurves are known only once both its faces are made.
 */
class Part21 {
  lines: string[] = [];
  next = 1;
  add(body: string): number {
    const id = this.next++;
    this.lines.push(`#${id}=${body};`);
    return id;
  }
  reserve(): number {
    const id = this.next++;
    this.lines.push("");
    return id;
  }
  set(id: number, body: string): void {
    this.lines[id - 1] = `#${id}=${body};`;
  }
  point(p: readonly number[]): number {
    return this.add(`CARTESIAN_POINT('',(${real(p[0])},${real(p[1])},${real(p[2])}))`);
  }
  dir(p: readonly number[]): number {
    return this.add(`DIRECTION('',(${real(p[0])},${real(p[1])},${real(p[2])}))`);
  }
}

const refs = (ids: readonly number[]) => ids.map((i) => `#${i}`).join(",");
const ints = (xs: readonly number[]) => xs.join(",");
const reals = (xs: readonly number[]) => xs.map(real).join(",");

/**
 * What the writer returns: the file's text, how many cross-sections (rings) the solid passes through — the count the 3D
 * page's done line quotes, never a typed number — and how many faces and edges the solid has.
 */
export interface StepResult {
  text: string;
  sectionCount: number;
  faceCount: number;
  edgeCount: number;
}

/**
 * How a face sees one of its edges in the face's own parameters: a strip's iso-line (u0 + s·du, v0 + s·dv), a cap
 * plane's two axes, or a dense polyline (a cross row a second strip reads at another speed).
 */
type PcurveSpec =
  | { kind: "line"; surface: number; origin: [number, number]; dir: [number, number] }
  | { kind: "plane"; surface: number; origin: V3; x: V3; y: V3 }
  | { kind: "poly"; surface: number; params: number[]; uv: [number, number][] };

/** One edge of the solid: its reserved EDGE_CURVE number, its two vertices, its 3D curve and the pcurves its faces add. */
interface EdgeRec {
  id: number;
  v0: number;
  v1: number;
  curve: number;
  ctrl: V3[];
  knots: number[];
  mults: number[];
  pcurves: number[];
  seq: string;
}

/**
 * The STEP file of the board's solid. `name` goes only inside quoted STEP strings, cut to letters, digits, spaces and
 * `.-_` and to 80 characters (`Board` when nothing is left), so a quote in a name can never break a string (T-20-01).
 * `stamp` is the header's time; the default is fixed, so the same board is always the same bytes.
 */
export function writeStep(surface: BoardSurface, name: string, stamp: string = DEFAULT_STAMP): StepResult {
  const { positions, rings } = surface;
  const at = (v: number): V3 => [positions[3 * v], positions[3 * v + 1], positions[3 * v + 2]];
  const W = SURFACE_POINTS.wall;
  const ringLen = rings[0].right.length;
  const last = ringLen - 1;
  const safe = name.replace(/[^A-Za-z0-9 .\-_]/g, "").slice(0, 80) || "Board";
  const f = new Part21();

  // ---- vertices and edges, shared by vertex-index identity ------------------------------------------------------------
  const vertexIds = new Map<number, number>();
  const vertex = (v: number) => {
    let id = vertexIds.get(v);
    if (id === undefined) {
      id = f.add(`VERTEX_POINT('',#${f.point(at(v))})`);
      vertexIds.set(v, id);
    }
    return id;
  };
  const dedupe = (seq: readonly number[]) => seq.filter((v, i) => i === 0 || v !== seq[i - 1]);
  const edges = new Map<string, EdgeRec>();
  const edgeList: EdgeRec[] = [];
  let edgeCount = 0;

  // ---- pcurves: the geometry, then its DEFINITIONAL_REPRESENTATION, then the PCURVE ----------------------------------
  let ctx2d = 0;
  const pcurve = (spec: PcurveSpec, rec: EdgeRec): number => {
    if (!ctx2d) ctx2d = f.add(`(GEOMETRIC_REPRESENTATION_CONTEXT(2)PARAMETRIC_REPRESENTATION_CONTEXT()REPRESENTATION_CONTEXT('2D SPACE',''))`);
    let geom: number;
    if (spec.kind === "poly") {
      const cps = spec.uv.map((q) => f.add(`CARTESIAN_POINT('',(${real(q[0])},${real(q[1])}))`));
      const mults = spec.params.map((_, k) => (k === 0 || k === spec.params.length - 1 ? 2 : 1));
      geom = f.add(`B_SPLINE_CURVE_WITH_KNOTS('',1,(${refs(cps)}),.UNSPECIFIED.,.F.,.F.,(${ints(mults)}),(${reals(spec.params)}),.UNSPECIFIED.)`);
    } else if (spec.kind === "line") {
      const pt = f.add(`CARTESIAN_POINT('',(${real(spec.origin[0])},${real(spec.origin[1])}))`);
      const d = f.add(`DIRECTION('',(${real(spec.dir[0])},${real(spec.dir[1])}))`);
      const vec = f.add(`VECTOR('',#${d},1.)`);
      geom = f.add(`LINE('',#${pt},#${vec})`);
    } else {
      const { origin: o, x, y } = spec;
      const cps = rec.ctrl.map((c) => {
        const r = [c[0] - o[0], c[1] - o[1], c[2] - o[2]];
        const u = r[0] * x[0] + r[1] * x[1] + r[2] * x[2];
        const v = r[0] * y[0] + r[1] * y[1] + r[2] * y[2];
        return f.add(`CARTESIAN_POINT('',(${real(u)},${real(v)}))`);
      });
      geom = f.add(
        `B_SPLINE_CURVE_WITH_KNOTS('',3,(${refs(cps)}),.UNSPECIFIED.,.F.,.F.,(${ints(rec.mults)}),(${reals(rec.knots)}),.UNSPECIFIED.)`,
      );
    }
    const rep = f.add(`DEFINITIONAL_REPRESENTATION('',(#${geom}),#${ctx2d})`);
    return f.add(`PCURVE('',#${spec.surface},#${rep})`);
  };

  /**
   * An oriented edge for the run `seq` of mesh vertices, its curve the Hermite through them at `t` (straight in the spans
   * `linear` flags, with a triple knot where `triple` says); null if degenerate. The edge is built in increasing parameter
   * (so its knots never run backwards) and shared when it exists. `pc` is how the using face sees it, added to the edge's
   * pcurves.
   */
  const orientedEdge = (
    seqIn: readonly number[],
    tIn: readonly number[],
    ptsIn: readonly V3[] | undefined,
    pcIn: PcurveSpec,
    linearIn?: readonly boolean[],
    tripleIn?: readonly boolean[],
  ): number | null => {
    let pc = pcIn;
    const flip = tIn[0] > tIn[tIn.length - 1];
    const seq = flip ? [...seqIn].reverse() : seqIn;
    const t = flip ? [...tIn].reverse() : tIn;
    const pts = ptsIn ? (flip ? [...ptsIn].reverse() : ptsIn) : seq.map(at);
    const linear = linearIn ? (flip ? [...linearIn].reverse() : linearIn) : undefined;
    const triple = tripleIn ? (flip ? [...tripleIn].reverse() : tripleIn) : undefined;
    const d = dedupe(seq);
    if (d.length < 2) return null;
    const key = d.join(" ");
    const rkey = [...d].reverse().join(" ");
    let rec = edges.get(key);
    let sense = true;
    const full = seq.join(" ");
    if (rec === undefined && edges.has(rkey)) {
      rec = edges.get(rkey)!;
      sense = false;
    }
    if (rec !== undefined && pc.kind === "line") {
      const same = sense ? rec.seq === full : rec.seq === [...seq].reverse().join(" ");
      if (pc.dir[0] !== 0 && !(sense && same)) throw new Error(`along-board edge ${key} reused backwards or with repeats`);
      if (!(sense && same)) {
        // a cross row seen by a second strip with its slots backwards (a tip's row read by the other side) or with its
        // repeats elsewhere (a swallow tip: the rail's 32 slots on the notch wall's 6): the curve is this face's boundary
        // traced at another speed, so its pcurve is (u, v(s)) with v(s) found by projecting the curve onto this face's own
        // boundary row (pchip through `pts` at `t`, the face's own v), written as a dense polyline
        const own = pchipControl(t, pts);
        const ownK = knotsFor(t);
        const R = (v: number) => evalBs(own, ownK.knots, ownK.mults, v);
        const s0 = rec.knots[0];
        const s1 = rec.knots[rec.knots.length - 1];
        const N = Math.max(8, Math.round((s1 - s0) * 16));
        const vMax = t[t.length - 1];
        const grid = Array.from({ length: Math.round(vMax * 64) + 1 }, (_, i) => (vMax * i) / Math.round(vMax * 64));
        const gridPts = grid.map(R);
        const params: number[] = [];
        const uv: [number, number][] = [];
        for (let i = 0; i <= N; i++) {
          const sv = s0 + ((s1 - s0) * i) / N;
          const c = evalBs(rec.ctrl, rec.knots, rec.mults, sv);
          let bi = 0;
          let bd = Infinity;
          gridPts.forEach((q, k) => {
            const dd = Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]);
            if (dd < bd) {
              bd = dd;
              bi = k;
            }
          });
          let lo = grid[Math.max(0, bi - 1)];
          let hi = grid[Math.min(grid.length - 1, bi + 1)];
          for (let it = 0; it < 60; it++) {
            const a = lo + (hi - lo) / 3;
            const b = hi - (hi - lo) / 3;
            const da = Math.hypot(...(R(a).map((x, k) => x - c[k]) as V3));
            const db = Math.hypot(...(R(b).map((x, k) => x - c[k]) as V3));
            if (da < db) hi = b;
            else lo = a;
          }
          let v = (lo + hi) / 2;
          if (i === 0) v = sense ? 0 : vMax;
          if (i === N) v = sense ? vMax : 0;
          params.push(sv);
          uv.push([(pc as { origin: [number, number] }).origin[0], v]);
        }
        pc = { kind: "poly", surface: pc.surface, params, uv };
      }
    }
    if (rec === undefined) {
      const fit = triple && triple.some(Boolean) ? hermite(t, pts, linear, triple) : { ctrl: pchipControl(t, pts), ...knotsFor(t) };
      const cps = fit.ctrl.map((c) => f.point(c));
      const curve = f.add(
        `B_SPLINE_CURVE_WITH_KNOTS('',3,(${refs(cps)}),.UNSPECIFIED.,.F.,.F.,(${ints(fit.mults)}),(${reals(fit.knots)}),.UNSPECIFIED.)`,
      );
      const v0 = vertex(seq[0]);
      const v1 = vertex(seq[seq.length - 1]);
      const id = f.reserve();
      rec = { id, v0, v1, curve, ctrl: fit.ctrl, knots: fit.knots, mults: fit.mults, pcurves: [], seq: full };
      edges.set(key, rec);
      edgeList.push(rec);
      edgeCount++;
    }
    rec.pcurves.push(pcurve(pc, rec));
    return f.add(`ORIENTED_EDGE('',*,*,#${rec.id},${sense !== flip ? ".T." : ".F."})`);
  };

  const faces: number[] = [];

  /**
   * A row across with repeated vertices (a tip's edge: 32 slots on 6 points; a run near the tail where the rail has
   * rolled to one point) with its repeats spread along the row's own straight pieces, so the surface never stalls (a
   * zero-speed boundary makes the kernel's pcurves wrong). Every distinct point stays pinned — the row's first and last
   * at its ends, each other at the middle of its own run — and only the repeated slots move, onto the straight piece to
   * the next point; so the row still passes through every vertex (D-04), and a row read backwards (the other side's
   * strip) gives the same points backwards, so both sides of a shared edge agree. A row of one point stays one point.
   */
  const regularRow = (row: readonly number[]): V3[] => {
    const d = dedupe(row);
    if (d.length === row.length || d.length < 2) return row.map(at);
    const p = d.map(at);
    const starts = row.flatMap((v, j) => (j === 0 || v !== row[j - 1] ? [j] : []));
    const pins = starts.map((s, k) => {
      if (k === 0) return 0;
      if (k === starts.length - 1) return row.length - 1;
      return (s + starts[k + 1] - 1) / 2;
    });
    return row.map((_, j) => {
      let k = 0;
      while (k < pins.length - 2 && pins[k + 1] <= j) k++;
      const w = (j - pins[k]) / (pins[k + 1] - pins[k]);
      if (w <= 0) return p[k];
      if (w >= 1) return p[k + 1];
      return [p[k][0] + (p[k + 1][0] - p[k][0]) * w, p[k][1] + (p[k + 1][1] - p[k][1]) * w, p[k][2] + (p[k + 1][2] - p[k][2]) * w];
    });
  };

  const hasRepeat = (row: readonly number[]) => dedupe(row).length < row.length;
  const noWidth = (grid: number[][]) => grid.every((row) => dedupe(row).length < 2);
  const colKey = (grid: number[][], j: number) => grid.map((row) => row[j]).join(",");

  /**
   * One strip: grid[i][j] mesh vertices, i along the board (stations ts), j across. `linOf(j)` is column j's straight
   * spans; `patchTriple` the patch's triple-knot rings.
   */
  const stripFace = (grid: number[][], ts: number[], linOf: (j: number) => boolean[] | undefined, patchTriple: boolean[]) => {
    const n = grid.length;
    const m = grid[0].length;
    if (noWidth(grid)) return; // no width anywhere: nothing there
    const sj = Array.from({ length: m }, (_, j) => j);
    const pts = grid.map(regularRow);
    const lins = sj.map((j) => linOf(j));
    // the patch's knots: triple wherever any column of the patch has a straight span touching the ring - the same on every
    // face and every along-board edge of the patch, so a face's boundary and its edge have the very same control points
    const triple = patchTriple.some(Boolean) ? patchTriple : undefined;
    const anyLinear = triple !== undefined;
    // along the board, per slot, then across, per control row
    const along: V3[][] = []; // along[j][k]
    for (let j = 0; j < m; j++) {
      const col = pts.map((row) => row[j]);
      along.push(anyLinear ? hermite(ts, col, lins[j], triple).ctrl : pchipControl(ts, col));
    }
    const K = along[0].length;
    const net: V3[][] = [];
    for (let k = 0; k < K; k++) net.push(pchipControl(sj, along.map((col) => col[k])));
    const u = anyLinear ? { knots: [...ts], mults: ts.map((_, k) => (k === 0 || k === n - 1 ? 4 : triple![k] ? 3 : 2)) } : knotsFor(ts);
    const v = knotsFor(sj);
    const rows = net.map((row) => `(${refs(row.map((c) => f.point(c)))})`).join(",");
    const surf = f.add(
      `B_SPLINE_SURFACE_WITH_KNOTS('',3,3,(${rows}),.UNSPECIFIED.,.F.,.F.,.F.,(${ints(u.mults)}),(${ints(v.mults)}),(${reals(u.knots)}),(${reals(v.knots)}),.UNSPECIFIED.)`,
    );
    const line = (origin: [number, number], dir: [number, number]): PcurveSpec => ({ kind: "line", surface: surf, origin, dir });
    const loop = [
      orientedEdge(grid.map((row) => row[0]), ts, undefined, line([0, 0], [1, 0]), lins[0], triple),
      orientedEdge(grid[n - 1], sj, pts[n - 1], line([ts[n - 1], 0], [0, 1])),
      orientedEdge(
        grid.map((row) => row[m - 1]).reverse(),
        [...ts].reverse(),
        undefined,
        line([0, m - 1], [1, 0]),
        lins[m - 1] ? [...lins[m - 1]!].reverse() : undefined,
        triple ? [...triple].reverse() : undefined,
      ),
      orientedEdge([...grid[0]].reverse(), [...sj].reverse(), [...pts[0]].reverse(), line([ts[0], 0], [0, 1])),
    ].filter((e): e is number => e !== null);
    const el = f.add(`EDGE_LOOP('',(${refs(loop)}))`);
    const bound = f.add(`FACE_OUTER_BOUND('',#${el},.T.)`);
    faces.push(f.add(`ADVANCED_FACE('',(#${bound}),#${surf},.T.)`));
  };

  // ---- patches along the board: break where a span's topology changes, or any strip's width appears or vanishes ------
  const wallRows = surface.channelWallRows;
  // rows that split the half-section into strips
  const splits = [...new Set([0, APEX, BOTTOM_EDGE, ...wallRows.flatMap((r) => [r, r + 1]), last])].sort((a, b) => a - b);
  /** Which strips of a ring have width (right, left, then the notch walls), as one code. */
  const widthCode = (ring: (typeof rings)[number]) => {
    let s = "";
    for (let k = 0; k < splits.length - 1; k++) {
      s += dedupe(ring.right.slice(splits[k], splits[k + 1] + 1)).length >= 2 ? "1" : "0";
      s += dedupe(ring.left.slice(splits[k], splits[k + 1] + 1)).length >= 2 ? "1" : "0";
    }
    if (ring.walls) s += (dedupe(ring.walls.right).length >= 2 ? "1" : "0") + (dedupe(ring.walls.left).length >= 2 ? "1" : "0");
    return s;
  };
  const spanSig = (i: number) => {
    const a = rings[i];
    const b = rings[i + 1];
    const notch = a.walls && b.walls && (a.pieces.length === 2 || b.pieces.length === 2) ? "N" : "-";
    const ch = wallRows.map((r) => (a.right[r] !== a.right[r + 1] || b.right[r] !== b.right[r + 1] ? "1" : "0")).join("");
    return `${notch}${ch}|${widthCode(a)}|${widthCode(b)}`;
  };
  const patches: [number, number][] = [];
  let start = 0;
  for (let i = 1; i < rings.length - 1; i++) {
    if (spanSig(i) !== spanSig(i - 1)) {
      patches.push([start, i]);
      start = i;
    }
  }
  patches.push([start, rings.length - 1]);

  // the mesh draws nothing between a swallow prong's tip edge and the point its cut-through half closes to (Phase 17 D-40),
  // so neither does the solid — else the rail and the notch wall lie on each other there. The surface names those spans
  // itself (`undrawnSpans`); the writer reads that list and never works the rule out again from its own numbers
  const undrawn = new Set(surface.undrawnSpans);
  for (const [i0, i1] of patches) {
    if (i1 - i0 === 1 && undrawn.has(i0)) continue;
    const idx = Array.from({ length: i1 - i0 + 1 }, (_, k) => i0 + k);
    // the stations exactly as the file writes its knots, so the fit and the file agree to the last decimal
    const ts = idx.map((i) => Number(real(rings[i].station)));
    const strips: number[][][] = [];
    for (let s = 0; s < splits.length - 1; s++) {
      const [r0, r1] = [splits[s], splits[s + 1]];
      const slots = Array.from({ length: r1 - r0 + 1 }, (_, k) => r0 + k);
      strips.push(idx.map((i) => slots.map((j) => rings[i].right[j])));
      strips.push(idx.map((i) => [...slots].reverse().map((j) => rings[i].left[j])));
    }
    if (idx.every((i) => rings[i].walls)) {
      const w = Array.from({ length: W + 2 }, (_, k) => k);
      strips.push(idx.map((i) => w.map((j) => rings[i].walls!.right[j])));
      strips.push(idx.map((i) => [...w].reverse().map((j) => rings[i].walls!.left[j])));
    }
    // a column is straight in every span where any strip it bounds has a welded row at either ring
    const colLinear = new Map<string, boolean[]>();
    for (const grid of strips) {
      if (noWidth(grid)) continue;
      const ev = Array.from({ length: grid.length - 1 }, (_, k) => hasRepeat(grid[k]) || hasRepeat(grid[k + 1]));
      if (!ev.some(Boolean)) continue;
      for (let j = 0; j < grid[0].length; j++) {
        const key = colKey(grid, j);
        const cur = colLinear.get(key) ?? new Array<boolean>(ev.length).fill(false);
        colLinear.set(key, cur.map((x, k) => x || ev[k]));
      }
    }
    const patchTriple = Array.from({ length: idx.length }, (_, k) => [...colLinear.values()].some((l) => (l[k - 1] ?? false) || (l[k] ?? false)));
    for (const grid of strips) stripFace(grid, ts, (j) => colLinear.get(colKey(grid, j)), patchTriple);
  }

  // ---- caps: a tail (or nose) with width gets a flat face on its ring ----------------------------------------------
  const capRuns = (ring: (typeof rings)[number]) => {
    const runs: number[][] = [];
    for (let s = 0; s < splits.length - 1; s++) runs.push(ring.right.slice(splits[s], splits[s + 1] + 1));
    for (let s = splits.length - 2; s >= 0; s--) runs.push(ring.left.slice(splits[s], splits[s + 1] + 1).reverse());
    return runs;
  };
  const cap = (ring: (typeof rings)[number], nose: boolean) => {
    if (ring.pieces.length !== 1) return;
    const ys = ring.right.map((v) => at(v)[1]);
    if (Math.max(...ys) - Math.min(...ys) < 1e-9) return;
    let runs = capRuns(ring);
    if (nose) runs = runs.reverse().map((r) => [...r].reverse());
    const o = at(ring.right[0]);
    const axisV: V3 = [nose ? 1 : -1, 0, 0];
    const refV: V3 = [0, 0, 1];
    const yV: V3 = [axisV[1] * refV[2] - axisV[2] * refV[1], axisV[2] * refV[0] - axisV[0] * refV[2], axisV[0] * refV[1] - axisV[1] * refV[0]];
    // the plane first: its edges' pcurves name it
    const origin = f.point(o);
    const axis = f.dir(axisV);
    const ref = f.dir(refV);
    const place = f.add(`AXIS2_PLACEMENT_3D('',#${origin},#${axis},#${ref})`);
    const plane = f.add(`PLANE('',#${place})`);
    const loop = runs
      .map((run) => orientedEdge(run, run.map((_, k) => k), undefined, { kind: "plane", surface: plane, origin: o, x: refV, y: yV }))
      .filter((e): e is number => e !== null);
    const el = f.add(`EDGE_LOOP('',(${refs(loop)}))`);
    const bound = f.add(`FACE_OUTER_BOUND('',#${el},.T.)`);
    faces.push(f.add(`ADVANCED_FACE('',(#${bound}),#${plane},.T.)`));
  };
  cap(rings[0], false);
  cap(rings[rings.length - 1], true);

  // ---- every edge's SURFACE_CURVE, once both its faces have said how they see it ------------------------------------
  for (const rec of edgeList) {
    if (rec.pcurves.length !== 2) throw new Error(`edge #${rec.id} has ${rec.pcurves.length} pcurves`);
    const sc = f.add(`SURFACE_CURVE('',#${rec.curve},(${refs(rec.pcurves)}),.PCURVE_S1.)`);
    f.set(rec.id, `EDGE_CURVE('',#${rec.v0},#${rec.v1},#${sc},.T.)`);
  }

  // ---- the solid, the product and the context ----------------------------------------------------------------------
  const shell = f.add(`CLOSED_SHELL('',(${refs(faces)}))`);
  const solid = f.add(`MANIFOLD_SOLID_BREP('${safe}',#${shell})`);
  const lengthUnit = f.add(`(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))`);
  const angleUnit = f.add(`(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))`);
  const solidAngle = f.add(`(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())`);
  const unc = f.add(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-03),#${lengthUnit},'distance_accuracy_value','confusion accuracy')`);
  const ctx = f.add(
    `(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#${unc}))GLOBAL_UNIT_ASSIGNED_CONTEXT((#${lengthUnit},#${angleUnit},#${solidAngle}))REPRESENTATION_CONTEXT('Context #1','3D Context with UNIT and UNCERTAINTY'))`,
  );
  const origin = f.add(`AXIS2_PLACEMENT_3D('',#${f.point([0, 0, 0])},#${f.dir([0, 0, 1])},#${f.dir([1, 0, 0])})`);
  const rep = f.add(`ADVANCED_BREP_SHAPE_REPRESENTATION('${safe}',(#${origin},#${solid}),#${ctx})`);
  const appCtx = f.add(`APPLICATION_CONTEXT('core data for automotive mechanical design processes')`);
  f.add(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#${appCtx})`);
  const prodCtx = f.add(`PRODUCT_CONTEXT('',#${appCtx},'mechanical')`);
  const product = f.add(`PRODUCT('${safe}','${safe}','',(#${prodCtx}))`);
  f.add(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(#${product}))`);
  const formation = f.add(`PRODUCT_DEFINITION_FORMATION('','',#${product})`);
  const defCtx = f.add(`PRODUCT_DEFINITION_CONTEXT('part definition',#${appCtx},'design')`);
  const def = f.add(`PRODUCT_DEFINITION('design','',#${formation},#${defCtx})`);
  const shape = f.add(`PRODUCT_DEFINITION_SHAPE('','',#${def})`);
  f.add(`SHAPE_DEFINITION_REPRESENTATION(#${shape},#${rep})`);

  const header = [
    "ISO-10303-21;",
    "HEADER;",
    `FILE_DESCRIPTION(('Shaper Assistant board, bare foam, ${rings.length} cross-sections'),'2;1');`,
    `FILE_NAME('${safe}.step','${stamp}',(''),(''),'Shaper Assistant','Shaper Assistant','');`,
    `FILE_SCHEMA(('${STEP_SCHEMA}'));`,
    "ENDSEC;",
    "DATA;",
  ];
  const text = [...header, ...f.lines, "ENDSEC;", "END-ISO-10303-21;", ""].join("\n");
  return { text, sectionCount: rings.length, faceCount: faces.length, edgeCount };
}

// ---- the reader ------------------------------------------------------------------------------------------------------

/**
 * What `readStep` finds in a file. `edgeUse` counts, for every `EDGE_CURVE`, the `ORIENTED_EDGE`s that use it: a closed,
 * consistently wound solid uses each exactly twice, once each way. `edgePcurves` counts the edges whose `SURFACE_CURVE`
 * carries exactly two pcurves, one on each of the two faces whose loops use the edge (`onItsTwoFaces`), and every other
 * edge, one with no `SURFACE_CURVE` included (`otherwise`). `vertices` are the `VERTEX_POINT`s' positions; `controlBox`
 * is the box of every 3D `CARTESIAN_POINT` (a pcurve's two-number points are in a face's own parameters, not in the
 * board's space, so they never enter it); `surfaceRows` are every B-spline surface evaluated at every pair of its knots,
 * one row across per knot along — the points the solid passes through, in order across — and `surfaceGrids` the same
 * rows grouped by surface. `edgePoints` is each edge's 3D curve evaluated at 16 evenly spaced parameters in every knot
 * span, its ends included, one list per `EDGE_CURVE`. `sectionCount` is the count the header's FILE_DESCRIPTION
 * carries. `danglingRefs` counts `#n` references to no entity.
 */
export interface StepRead {
  counts: Record<string, number>;
  entityCount: number;
  solids: number;
  shells: number;
  shellFaces: number;
  faces: number;
  edgeUse: { edges: number; usedTwiceOppositely: number; usedOtherwise: number };
  edgePcurves: { edges: number; onItsTwoFaces: number; otherwise: number };
  edgePoints: V3[][];
  /**
   * The largest distance, in mm, between an edge's 3D curve and the same parameter's point on each of its pcurves mapped
   * through that pcurve's surface (a strip's B-spline surface, or a cap's plane from its own placement), over every edge,
   * every pcurve and 16 samples in every knot span of the edge's curve (offset, so they never sit on a pcurve's own knots).
   * Nothing is trusted from the writer: the LINE's origin and direction, the 2D B-spline's points and the plane's axes are
   * read back out of the file and evaluated. Fusion 360 trims a face by exactly this property (quick 261210-iuj, WR-03).
   * `pcurveGapEdge` is the EDGE_CURVE entity that has the largest gap, for a failing test's message; null with no edge.
   */
  pcurveGap: number;
  pcurveGapEdge: number | null;
  vertices: V3[];
  controlBox: { min: V3; max: V3 };
  surfaceRows: V3[][];
  surfaceGrids: V3[][][];
  unitMm: boolean;
  product: string | null;
  schema: string | null;
  sectionCount: number | null;
  knotsNonDecreasing: boolean;
  realsHaveDecimal: boolean;
  danglingRefs: number;
}

/** A Part 21 real: digits, a decimal point, optional digits and exponent; never `-0`. */
const PART21_REAL = /^-?\d+\.\d*(E[-+]?\d+)?$/;

const numberList = (s: string) => (s.trim() === "" ? [] : s.split(",").map(Number));
const refList = (s: string) => (s.match(/#\d+/g) ?? []).map((r) => Number(r.slice(1)));

/** The full knot vector from distinct knots and their multiplicities. */
function fullKnots(knots: readonly number[], mults: readonly number[]): number[] {
  const out: number[] = [];
  knots.forEach((k, i) => {
    for (let r = 0; r < mults[i]; r++) out.push(k);
  });
  return out;
}

/** The B-spline basis at `u` (The NURBS Book, A2.1–A2.2): the span and the `p + 1` functions not zero there. */
function basisAt(U: readonly number[], p: number, nCtrl: number, u: number): { span: number; N: number[] } {
  let span = p;
  if (u >= U[nCtrl]) span = nCtrl - 1;
  else while (span < nCtrl - 1 && U[span + 1] <= u) span++;
  const N = [1];
  const left: number[] = [];
  const right: number[] = [];
  for (let j = 1; j <= p; j++) {
    left[j] = u - U[span + 1 - j];
    right[j] = U[span + j] - u;
    let saved = 0;
    for (let r = 0; r < j; r++) {
      const temp = N[r] / (right[r + 1] + left[j - r]);
      N[r] = saved + right[r + 1] * temp;
      saved = left[j - r] * temp;
    }
    N[j] = saved;
  }
  return { span, N };
}

/** A B-spline curve of any dimension (a 3D edge, a 2D pcurve) evaluated at `u`, from its control points and full knot vector. */
function evalCurve(ctrl: readonly (readonly number[])[], degree: number, U: readonly number[], u: number): number[] {
  const { span, N } = basisAt(U, degree, ctrl.length, u);
  const q = new Array<number>(ctrl[0].length).fill(0);
  for (let a = 0; a <= degree; a++) {
    const c = ctrl[span - degree + a];
    for (let k = 0; k < q.length; k++) q[k] += N[a] * c[k];
  }
  return q;
}

/**
 * The writer's own reader, for the tests: the entity graph read back. With `closureOnly` it reads only what proves the
 * solid closed and well formed — the entities, edge use, edge pcurves, knots and numbers — and leaves out evaluating the
 * surfaces and curves, so `surfaceRows`, `surfaceGrids` and `edgePoints` come back empty and `pcurveGap` is 0: the
 * quick pass over every channelled board (quick 261210-iuj, WR-04) runs several times faster that way.
 */
export function readStep(text: string, options: { closureOnly?: boolean } = {}): StepRead {
  const closureOnly = options.closureOnly === true;
  const counts: Record<string, number> = {};
  const body = new Map<number, string>();
  for (const m of text.matchAll(/^#(\d+)=(.*);$/gm)) {
    body.set(Number(m[1]), m[2]);
    const type = m[2].startsWith("(") ? "COMPLEX" : m[2].slice(0, m[2].indexOf("("));
    counts[type] = (counts[type] ?? 0) + 1;
  }
  const bodies = [...body.values()];

  let danglingRefs = 0;
  for (const b of bodies) for (const r of b.matchAll(/#(\d+)/g)) if (!body.has(Number(r[1]))) danglingRefs++;

  const shell = bodies.find((b) => b.startsWith("CLOSED_SHELL"));
  const shellFaces = shell ? (shell.match(/#\d+/g) ?? []).length : 0;

  // points, and whether every real in them carries a decimal point; a two-number point is a pcurve's, in a face's own
  // parameters, so it is checked but kept out of the board's points
  const points = new Map<number, V3>();
  const points2 = new Map<number, [number, number]>();
  const dirs = new Map<number, number[]>();
  let realsHaveDecimal = true;
  for (const [id, b] of body) {
    const m = b.match(/^(CARTESIAN_POINT|DIRECTION)\('[^']*',\(([^)]*)\)\)$/);
    if (!m) continue;
    const tokens = m[2].split(",");
    for (const token of tokens) if (!PART21_REAL.test(token) || token === "-0.") realsHaveDecimal = false;
    if (m[1] === "CARTESIAN_POINT" && tokens.length === 3) points.set(id, tokens.map(Number) as V3);
    if (m[1] === "CARTESIAN_POINT" && tokens.length === 2) points2.set(id, tokens.map(Number) as [number, number]);
    if (m[1] === "DIRECTION") dirs.set(id, tokens.map(Number));
  }
  const box = { min: [Infinity, Infinity, Infinity] as V3, max: [-Infinity, -Infinity, -Infinity] as V3 };
  for (const p of points.values())
    for (let i = 0; i < 3; i++) {
      box.min[i] = Math.min(box.min[i], p[i]);
      box.max[i] = Math.max(box.max[i], p[i]);
    }
  const pointOf = (ref: string): V3 => {
    const p = points.get(Number(ref.replace("#", "")));
    if (!p) throw new Error(`no point ${ref}`);
    return p;
  };

  const vertices: V3[] = [];
  for (const b of bodies) {
    const m = b.match(/^VERTEX_POINT\('[^']*',(#\d+)\)$/);
    if (m) vertices.push(pointOf(m[1]));
  }

  // edge use: every oriented edge's edge and sense
  const use = new Map<number, { t: number; f: number }>();
  for (const [id, b] of body) if (b.startsWith("EDGE_CURVE(")) use.set(id, { t: 0, f: 0 });
  for (const b of bodies) {
    const m = b.match(/^ORIENTED_EDGE\('[^']*',\*,\*,#(\d+),\.([TF])\.\)$/);
    if (!m) continue;
    const u = use.get(Number(m[1]));
    if (!u) continue;
    if (m[2] === "T") u.t++;
    else u.f++;
  }
  let usedTwiceOppositely = 0;
  for (const u of use.values()) if (u.t === 1 && u.f === 1) usedTwiceOppositely++;

  // knots strictly increasing as written (so every full knot vector is non-decreasing); surfaces through their knots
  let knotsNonDecreasing = true;
  const increasing = (xs: readonly number[]) => xs.every((x, i) => i === 0 || x > xs[i - 1]);
  const curves = new Map<number, { degree: number; ctrl: string[]; mults: number[]; knots: number[] }>();
  const surfaceRows: V3[][] = [];
  const surfaceGrids: V3[][][] = [];
  const bsplineSurfaces = new Map<number, { pu: number; pv: number; net: V3[][]; U: number[]; V: number[] }>();
  for (const [id, b] of body) {
    const curve = b.match(
      /^B_SPLINE_CURVE_WITH_KNOTS\('[^']*',(\d+),\(([^()]*)\),\.[A-Z_]+\.,\.[TF]\.,\.[TF]\.,\(([^()]*)\),\(([^()]*)\),\.[A-Z_]+\.\)$/,
    );
    if (curve) {
      const knots = numberList(curve[4]);
      if (!increasing(knots)) knotsNonDecreasing = false;
      curves.set(id, { degree: Number(curve[1]), ctrl: curve[2].split(","), mults: numberList(curve[3]), knots });
      continue;
    }
    const surf = b.match(
      /^B_SPLINE_SURFACE_WITH_KNOTS\('[^']*',(\d+),(\d+),\((.*)\),\.[A-Z_]+\.,\.[TF]\.,\.[TF]\.,\.[TF]\.,\(([^()]*)\),\(([^()]*)\),\(([^()]*)\),\(([^()]*)\),\.[A-Z_]+\.\)$/,
    );
    if (!surf) continue;
    const [pu, pv] = [Number(surf[1]), Number(surf[2])];
    const net = surf[3]
      .slice(1, -1)
      .split("),(")
      .map((row) => row.split(",").map(pointOf));
    const [uMults, vMults, uKnots, vKnots] = [surf[4], surf[5], surf[6], surf[7]].map(numberList);
    if (!increasing(uKnots) || !increasing(vKnots)) knotsNonDecreasing = false;
    const U = fullKnots(uKnots, uMults);
    const V = fullKnots(vKnots, vMults);
    bsplineSurfaces.set(id, { pu, pv, net, U, V });
    const nu = net.length;
    const nv = net[0].length;
    if (closureOnly) continue;
    const vBasis = vKnots.map((v) => basisAt(V, pv, nv, v));
    const grid: V3[][] = [];
    surfaceGrids.push(grid);
    for (const u of uKnots) {
      const bu = basisAt(U, pu, nu, u);
      const row: V3[] = [];
      surfaceRows.push(row);
      grid.push(row);
      for (const bv of vBasis) {
        const p: V3 = [0, 0, 0];
        for (let a = 0; a <= pu; a++)
          for (let c = 0; c <= pv; c++) {
            const w = bu.N[a] * bv.N[c];
            if (w === 0) continue;
            const q = net[bu.span - pu + a][bv.span - pv + c];
            p[0] += w * q[0];
            p[1] += w * q[1];
            p[2] += w * q[2];
          }
        row.push(p);
      }
    }
  }

  // every edge's 3D curve and its pcurves: EDGE_CURVE → SURFACE_CURVE(curve, (PCURVE, …)) or straight to the curve
  const pcurveSurface = new Map<number, number>();
  for (const [id, b] of body) {
    const m = b.match(/^PCURVE\('[^']*',#(\d+),#\d+\)$/);
    if (m) pcurveSurface.set(id, Number(m[1]));
  }
  const edgeCurves: { id: number; curve: number; pcurves: number[] }[] = [];
  for (const [id, b] of body) {
    const m = b.match(/^EDGE_CURVE\('[^']*',#\d+,#\d+,#(\d+),\.[TF]\.\)$/);
    if (!m) continue;
    const c = Number(m[1]);
    const sc = body.get(c)?.match(/^SURFACE_CURVE\('[^']*',#(\d+),\(([^()]*)\),\.[A-Z0-9_]+\.\)$/);
    edgeCurves.push(sc ? { id, curve: Number(sc[1]), pcurves: refList(sc[2]) } : { id, curve: c, pcurves: [] });
  }
  // the surfaces of the faces whose loops use each edge: ADVANCED_FACE → bound → EDGE_LOOP → ORIENTED_EDGE → EDGE_CURVE
  const edgeFaceSurfaces = new Map<number, number[]>();
  for (const b of bodies) {
    const face = b.match(/^ADVANCED_FACE\('[^']*',\(([^()]*)\),#(\d+),\.[TF]\.\)$/);
    if (!face) continue;
    const faceSurface = Number(face[2]);
    for (const bound of refList(face[1])) {
      const loop = body.get(bound)?.match(/^FACE(?:_OUTER)?_BOUND\('[^']*',#(\d+),\.[TF]\.\)$/);
      if (!loop) continue;
      const oriented = body.get(Number(loop[1]))?.match(/^EDGE_LOOP\('[^']*',\(([^()]*)\)\)$/);
      if (!oriented) continue;
      for (const oe of refList(oriented[1])) {
        const edge = body.get(oe)?.match(/^ORIENTED_EDGE\('[^']*',\*,\*,#(\d+),\.[TF]\.\)$/);
        if (!edge) continue;
        const e = Number(edge[1]);
        edgeFaceSurfaces.set(e, [...(edgeFaceSurfaces.get(e) ?? []), faceSurface]);
      }
    }
  }
  let onItsTwoFaces = 0;
  for (const { id, pcurves } of edgeCurves) {
    const onSurfaces = pcurves.map((p) => pcurveSurface.get(p) ?? -1).sort((a, b) => a - b);
    const faceSurfaces = [...(edgeFaceSurfaces.get(id) ?? [])].sort((a, b) => a - b);
    if (onSurfaces.length === 2 && faceSurfaces.length === 2 && onSurfaces.every((s, i) => s === faceSurfaces[i])) onItsTwoFaces++;
  }
  // each edge's 3D curve at 16 evenly spaced parameters in every knot span, its ends included
  const edgePoints: V3[][] = edgeCurves.map(({ curve: c }) => {
    const curve = curves.get(c);
    if (!curve || closureOnly) return [];
    const ctrl = curve.ctrl.map(pointOf);
    const U = fullKnots(curve.knots, curve.mults);
    const at = (u: number) => evalCurve(ctrl, curve.degree, U, u) as V3;
    const out: V3[] = [];
    const k = curve.knots;
    for (let i = 0; i < k.length - 1; i++) for (let s = 0; s < 16; s++) out.push(at(k[i] + ((k[i + 1] - k[i]) * s) / 16));
    out.push(at(k[k.length - 1]));
    return out;
  });

  // every pcurve laid on its surface must land on the edge's own 3D curve: PCURVE → DEFINITIONAL_REPRESENTATION → LINE or
  // a 2D B-spline, in the face's parameters, then through the face's B-spline surface or its PLANE's placement
  const pcurveParts = new Map<number, { surface: number; rep: number }>();
  for (const [id, b] of body) {
    const m = b.match(/^PCURVE\('[^']*',#(\d+),#(\d+)\)$/);
    if (m) pcurveParts.set(id, { surface: Number(m[1]), rep: Number(m[2]) });
  }
  const planeAxes = (id: number): { o: V3; x: number[]; y: number[] } | null => {
    const place = body.get(id)?.match(/^PLANE\('[^']*',#(\d+)\)$/);
    if (!place) return null;
    const a = body.get(Number(place[1]))?.match(/^AXIS2_PLACEMENT_3D\('[^']*',#(\d+),#(\d+),#(\d+)\)$/);
    if (!a) return null;
    const z = dirs.get(Number(a[2]));
    const x = dirs.get(Number(a[3]));
    const o = points.get(Number(a[1]));
    if (!z || !x || !o) return null;
    return { o, x, y: [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]] };
  };
  /** The point of a face at (u, v) in its own parameters, or null if the surface is neither a B-spline surface nor a plane. */
  const surfacePoint = (surface: number, u: number, v: number): V3 | null => {
    const bs = bsplineSurfaces.get(surface);
    if (bs) {
      const bu = basisAt(bs.U, bs.pu, bs.net.length, u);
      const bv = basisAt(bs.V, bs.pv, bs.net[0].length, v);
      const p: V3 = [0, 0, 0];
      for (let a = 0; a <= bs.pu; a++)
        for (let c = 0; c <= bs.pv; c++) {
          const q = bs.net[bu.span - bs.pu + a][bv.span - bs.pv + c];
          const w = bu.N[a] * bv.N[c];
          p[0] += w * q[0];
          p[1] += w * q[1];
          p[2] += w * q[2];
        }
      return p;
    }
    const plane = planeAxes(surface);
    if (!plane) return null;
    return [0, 1, 2].map((k) => plane.o[k] + u * plane.x[k] + v * plane.y[k]) as V3;
  };
  /** The pcurve's (u, v) at the edge curve's parameter `s`, or null if its geometry is not one the writer writes. */
  const pcurveAt = (rep: number, s: number): [number, number] | null => {
    const geom = body.get(rep)?.match(/^DEFINITIONAL_REPRESENTATION\('[^']*',\(#(\d+)\),#\d+\)$/)?.[1];
    if (!geom) return null;
    const line = body.get(Number(geom))?.match(/^LINE\('[^']*',#(\d+),#(\d+)\)$/);
    if (line) {
      const o = points2.get(Number(line[1]));
      const vec = body.get(Number(line[2]))?.match(/^VECTOR\('[^']*',#(\d+),([^)]*)\)$/);
      const d = vec ? dirs.get(Number(vec[1])) : undefined;
      if (!o || !vec || !d || d.length !== 2) return null;
      const mag = Number(vec[2]);
      return [o[0] + s * mag * d[0], o[1] + s * mag * d[1]];
    }
    const curve = curves.get(Number(geom));
    if (!curve) return null;
    const ctrl = curve.ctrl.map((r) => points2.get(Number(r.replace("#", ""))));
    if (ctrl.some((c) => !c)) return null;
    return evalCurve(ctrl as [number, number][], curve.degree, fullKnots(curve.knots, curve.mults), s) as [number, number];
  };
  let pcurveGap = 0;
  let pcurveGapEdge: number | null = null;
  const note = (edge: number, gap: number) => {
    if (!(gap <= pcurveGap)) {
      pcurveGap = gap; // NaN or an unreadable pcurve counts as the worst gap there is
      pcurveGapEdge = edge;
    }
  };
  for (const { id, curve: c, pcurves } of edgeCurves) {
    const curve = curves.get(c);
    if (!curve || closureOnly) continue;
    const ctrl = curve.ctrl.map(pointOf);
    const U = fullKnots(curve.knots, curve.mults);
    const k = curve.knots;
    const samples: number[] = [];
    for (let i = 0; i < k.length - 1; i++) for (let j = 0; j < 16; j++) samples.push(k[i] + ((k[i + 1] - k[i]) * (j + 0.37)) / 16);
    samples.push(k[0], k[k.length - 1]);
    for (const pc of pcurves) {
      const parts = pcurveParts.get(pc);
      if (!parts) {
        note(id, Infinity);
        continue;
      }
      for (const s of samples) {
        const uv = pcurveAt(parts.rep, s);
        const onFace = uv ? surfacePoint(parts.surface, uv[0], uv[1]) : null;
        if (!onFace) {
          note(id, Infinity);
          break;
        }
        const here = evalCurve(ctrl, curve.degree, U, s);
        note(id, Math.hypot(onFace[0] - here[0], onFace[1] - here[1], onFace[2] - here[2]));
      }
    }
  }

  const unitMm = bodies.some((b) => b.includes("LENGTH_UNIT()") && b.includes("SI_UNIT(.MILLI.,.METRE.)"));
  const product = bodies.find((b) => b.startsWith("PRODUCT("))?.match(/^PRODUCT\('([^']*)'/)?.[1] ?? null;
  const schema = text.match(/FILE_SCHEMA\(\('([^']*)'\)\)/)?.[1] ?? null;
  const described = text.match(/FILE_DESCRIPTION\(\('[^']*?(\d+) cross-sections'\)/)?.[1];

  return {
    counts,
    entityCount: body.size,
    solids: counts.MANIFOLD_SOLID_BREP ?? 0,
    shells: counts.CLOSED_SHELL ?? 0,
    shellFaces,
    faces: counts.ADVANCED_FACE ?? 0,
    edgeUse: { edges: use.size, usedTwiceOppositely, usedOtherwise: use.size - usedTwiceOppositely },
    edgePcurves: { edges: edgeCurves.length, onItsTwoFaces, otherwise: edgeCurves.length - onItsTwoFaces },
    edgePoints,
    pcurveGap,
    pcurveGapEdge,
    vertices,
    controlBox: box,
    surfaceRows,
    surfaceGrids,
    unitMm,
    product,
    schema,
    sectionCount: described === undefined ? null : Number(described),
    knotsNonDecreasing,
    realsHaveDecimal,
    danglingRefs,
  };
}

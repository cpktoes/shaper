/**
 * The board as one STEP solid (Phase 20, R3; D-01, D-03, D-04, D-17): the file a CAD program — Fusion 360, Rhino,
 * SolidWorks, Shape3D — opens as one closed, smooth solid of the bare shaped foam. A STEP AP214 file written by hand,
 * with no dependency, from the very surface the 3D screen draws (`buildBoardSurface`, `lib/geometry/board-surface.ts`).
 *
 * What the solid is. The surface's rings share their point slots, so every RUN of the half-section — the deck (stringer
 * to the outline's widest point), the rail (to the bottom edge), the bottom, each channel wall's two rows, a swallow's
 * notch wall — is one bicubic B-spline strip lofted along the board through every ring, on each side. A strip is cut
 * along the board only where the topology changes (a swallow's crotch, where a channel wall starts or stops having
 * height), so every sharp line the screen draws is an edge of the solid: the outline, the bottom edge, a channel wall's
 * top and foot, the notch's corners. A tail with width (a squash, a square) is closed by one flat cap; a tip with no
 * width (a pin, a diamond, a nose) closes by the strips' own rows meeting — the deck and the bottom at a point, the rail
 * along the tip's edge — with no cap and no degenerate edge written.
 *
 * The fit. A C1 piecewise-cubic Hermite (pchip, Fritsch–Carlson per component, so a wing's step never overshoots)
 * through every ring along the board (the parameter is the station, in mm) and through every slot across (the slot
 * index), written exactly as a degree-3 B-spline with double interior knots. Every edge curve is the same pchip of the
 * same mesh vertices, so a strip's boundary IS its edge curve; and the solid passes through every vertex of every ring
 * (D-04), so a wing's step and a channel's end are in the file exactly where the screen draws them. A tip's row, whose
 * slots repeat a few points, is first spread evenly along its own straight edge, so the surface never stands still there
 * (research pitfall 1); no PCURVE is written — a CAD kernel computes its own.
 *
 * The axes and the units are the surface's own (Shape3D's): millimetres, x along the board from the tail toward the
 * nose, y across, z up toward the deck, z = 0 at the lowest point of the bottom. The file declares millimetres and
 * nothing here converts a number (D-17). The bare foam only (D-03): the writer reads a `BoardSurface` and nothing else,
 * so no fin, fin box or stringer can reach the file. Every ring is fitted and nothing is thinned (D-20).
 *
 * `readStep` is the writer's own reader, for the tests: it reads the entity graph back and proves the solid closed,
 * manifold, in millimetres and through every ring.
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
  const n = p.length;
  const slopes = [0, 1, 2].map((c) => pchipSlopes(t, p.map((q) => q[c])));
  const m = (k: number): V3 => [slopes[0][k], slopes[1][k], slopes[2][k]];
  const out: V3[] = [p[0]];
  for (let k = 0; k < n - 1; k++) {
    const h = t[k + 1] - t[k];
    const mk = m(k);
    const mk1 = m(k + 1);
    out.push([p[k][0] + (h * mk[0]) / 3, p[k][1] + (h * mk[1]) / 3, p[k][2] + (h * mk[2]) / 3]);
    out.push([p[k + 1][0] - (h * mk1[0]) / 3, p[k + 1][1] - (h * mk1[1]) / 3, p[k + 1][2] - (h * mk1[2]) / 3]);
  }
  out.push(p[n - 1]);
  return out;
}

/** The distinct knots (the parameters themselves) and their multiplicities: 4 at each end, 2 inside. */
function knotsFor(t: readonly number[]): { knots: number[]; mults: number[] } {
  const n = t.length;
  return { knots: [...t], mults: t.map((_, k) => (k === 0 || k === n - 1 ? 4 : 2)) };
}

/** A real number as Part 21 wants it: always a decimal point, six places at most, never `-0`. */
function real(v: number): string {
  let s = (Math.abs(v) < 5e-7 ? 0 : v).toFixed(6);
  s = s.replace(/0+$/, "");
  if (s.endsWith(".")) return s === "-0." ? "0." : s;
  if (!s.includes(".")) s += ".";
  return s === "-0." ? "0." : s;
}

/** The file's entity table: each `add` is one `#n=…;` line, numbered in order. */
class Part21 {
  lines: string[] = [];
  next = 1;
  add(body: string): number {
    const id = this.next++;
    this.lines.push(`#${id}=${body};`);
    return id;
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
  const edges = new Map<string, number>();
  let edgeCount = 0;
  /** An oriented edge for the run `seq` of mesh vertices, its curve the pchip through them at `t`; null if degenerate. */
  const orientedEdge = (seqIn: readonly number[], tIn: readonly number[], ptsIn?: readonly V3[]): number | null => {
    const flip = tIn[0] > tIn[tIn.length - 1];
    const seq = flip ? [...seqIn].reverse() : seqIn;
    const t = flip ? [...tIn].reverse() : tIn;
    const pts = ptsIn ? (flip ? [...ptsIn].reverse() : ptsIn) : seq.map(at);
    const id0 = orientedEdgeForward(seq, t, pts);
    if (id0 === null) return null;
    const [edge, sense] = id0;
    return f.add(`ORIENTED_EDGE('',*,*,#${edge},${sense !== flip ? ".T." : ".F."})`);
  };
  /** The edge through `seq` built in increasing parameter (so its knots never run backwards), shared when it exists. */
  function orientedEdgeForward(seq: readonly number[], t: readonly number[], pts: readonly V3[]): [number, boolean] | null {
    const d = dedupe(seq);
    if (d.length < 2) return null;
    const key = d.join(" ");
    const rkey = [...d].reverse().join(" ");
    let id = edges.get(key);
    let sense = true;
    if (id === undefined && edges.has(rkey)) {
      id = edges.get(rkey)!;
      sense = false;
    }
    if (id === undefined) {
      const ctrl = pchipControl(t, pts);
      const { knots, mults } = knotsFor(t);
      const cps = ctrl.map((c) => f.point(c));
      const curve = f.add(
        `B_SPLINE_CURVE_WITH_KNOTS('',3,(${refs(cps)}),.UNSPECIFIED.,.F.,.F.,(${ints(mults)}),(${reals(knots)}),.UNSPECIFIED.)`,
      );
      id = f.add(`EDGE_CURVE('',#${vertex(seq[0])},#${vertex(seq[seq.length - 1])},#${curve},.T.)`);
      edges.set(key, id);
      edgeCount++;
    }
    return [id, sense];
  }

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

  /** One strip: grid[i][j] mesh vertices, i along the board (stations ts), j across (parameter j). */
  const stripFace = (grid: number[][], ts: number[]) => {
    const n = grid.length;
    const m = grid[0].length;
    if (grid.every((row) => dedupe(row).length < 2)) return; // no width anywhere: nothing there
    const sj = Array.from({ length: m }, (_, j) => j);
    // along the board, per slot, then across, per control row
    const along: V3[][] = []; // along[j][k]
    const pts = grid.map(regularRow);
    for (let j = 0; j < m; j++) along.push(pchipControl(ts, pts.map((row) => row[j])));
    const K = along[0].length;
    const net: V3[][] = [];
    for (let k = 0; k < K; k++) net.push(pchipControl(sj, along.map((col) => col[k])));
    const u = knotsFor(ts);
    const v = knotsFor(sj);
    const rows = net.map((row) => `(${refs(row.map((c) => f.point(c)))})`).join(",");
    const surf = f.add(
      `B_SPLINE_SURFACE_WITH_KNOTS('',3,3,(${rows}),.UNSPECIFIED.,.F.,.F.,.F.,(${ints(u.mults)}),(${ints(v.mults)}),(${reals(u.knots)}),(${reals(v.knots)}),.UNSPECIFIED.)`,
    );
    const loop = [
      orientedEdge(grid.map((row) => row[0]), ts),
      orientedEdge(grid[n - 1], sj, pts[n - 1]),
      orientedEdge(grid.map((row) => row[m - 1]).reverse(), [...ts].reverse()),
      orientedEdge([...grid[0]].reverse(), [...sj].reverse(), [...pts[0]].reverse()),
    ].filter((e): e is number => e !== null);
    const el = f.add(`EDGE_LOOP('',(${refs(loop)}))`);
    const bound = f.add(`FACE_OUTER_BOUND('',#${el},.T.)`);
    faces.push(f.add(`ADVANCED_FACE('',(#${bound}),#${surf},.T.)`));
  };

  // ---- patches along the board: break where a span's topology changes ----------------------------------------------
  const wallRows = surface.channelWallRows;
  const spanSig = (i: number) => {
    const a = rings[i];
    const b = rings[i + 1];
    const notch = a.walls && b.walls && (a.pieces.length === 2 || b.pieces.length === 2) ? "N" : "-";
    const ch = wallRows.map((r) => (a.right[r] !== a.right[r + 1] || b.right[r] !== b.right[r + 1] ? "1" : "0")).join("");
    return notch + ch;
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

  // rows that split the half-section into strips
  const splits = [...new Set([0, APEX, BOTTOM_EDGE, ...wallRows.flatMap((r) => [r, r + 1]), last])].sort((a, b) => a - b);

  for (const [i0, i1] of patches) {
    const idx = Array.from({ length: i1 - i0 + 1 }, (_, k) => i0 + k);
    // the stations exactly as the file writes its knots, so the fit and the file agree to the last decimal
    const ts = idx.map((i) => Number(real(rings[i].station)));
    for (let s = 0; s < splits.length - 1; s++) {
      const [r0, r1] = [splits[s], splits[s + 1]];
      const slots = Array.from({ length: r1 - r0 + 1 }, (_, k) => r0 + k);
      stripFace(idx.map((i) => slots.map((j) => rings[i].right[j])), ts);
      stripFace(idx.map((i) => [...slots].reverse().map((j) => rings[i].left[j])), ts);
    }
    const hasWalls = idx.every((i) => rings[i].walls);
    if (hasWalls) {
      const w = Array.from({ length: W + 2 }, (_, k) => k);
      stripFace(idx.map((i) => w.map((j) => rings[i].walls!.right[j])), ts);
      stripFace(idx.map((i) => [...w].reverse().map((j) => rings[i].walls!.left[j])), ts);
    }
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
    const loop = runs
      .map((run) => orientedEdge(run, run.map((_, k) => k)))
      .filter((e): e is number => e !== null);
    const origin = f.point(at(ring.right[0]));
    const axis = f.dir([nose ? 1 : -1, 0, 0]);
    const ref = f.dir([0, 0, 1]);
    const place = f.add(`AXIS2_PLACEMENT_3D('',#${origin},#${axis},#${ref})`);
    const plane = f.add(`PLANE('',#${place})`);
    const el = f.add(`EDGE_LOOP('',(${refs(loop)}))`);
    const bound = f.add(`FACE_OUTER_BOUND('',#${el},.T.)`);
    faces.push(f.add(`ADVANCED_FACE('',(#${bound}),#${plane},.T.)`));
  };
  cap(rings[0], false);
  cap(rings[rings.length - 1], true);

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
 * consistently wound solid uses each exactly twice, once each way. `vertices` are the `VERTEX_POINT`s' positions;
 * `controlBox` is the box of every `CARTESIAN_POINT`; `surfaceRows` are every B-spline surface evaluated at every pair
 * of its knots, one row across per knot along — the points the solid passes through, in order across. `sectionCount` is
 * the count the header's FILE_DESCRIPTION carries. `danglingRefs` counts `#n` references to no entity.
 */
export interface StepRead {
  counts: Record<string, number>;
  entityCount: number;
  solids: number;
  shells: number;
  shellFaces: number;
  faces: number;
  edgeUse: { edges: number; usedTwiceOppositely: number; usedOtherwise: number };
  vertices: V3[];
  controlBox: { min: V3; max: V3 };
  surfaceRows: V3[][];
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

/** The writer's own reader, for the tests: the entity graph read back. */
export function readStep(text: string): StepRead {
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

  // points, and whether every real in them carries a decimal point
  const points = new Map<number, V3>();
  let realsHaveDecimal = true;
  for (const [id, b] of body) {
    const m = b.match(/^(CARTESIAN_POINT|DIRECTION)\('[^']*',\(([^)]*)\)\)$/);
    if (!m) continue;
    const tokens = m[2].split(",");
    for (const token of tokens) if (!PART21_REAL.test(token) || token === "-0.") realsHaveDecimal = false;
    if (m[1] === "CARTESIAN_POINT") points.set(id, tokens.map(Number) as V3);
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
  const surfaceRows: V3[][] = [];
  for (const b of bodies) {
    const curve = b.match(/^B_SPLINE_CURVE_WITH_KNOTS\('[^']*',\d+,\([^()]*\),\.[A-Z_]+\.,\.[TF]\.,\.[TF]\.,\(([^()]*)\),\(([^()]*)\),\.[A-Z_]+\.\)$/);
    if (curve) {
      if (!increasing(numberList(curve[2]))) knotsNonDecreasing = false;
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
    const nu = net.length;
    const nv = net[0].length;
    const vBasis = vKnots.map((v) => basisAt(V, pv, nv, v));
    for (const u of uKnots) {
      const bu = basisAt(U, pu, nu, u);
      const row: V3[] = [];
      surfaceRows.push(row);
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
    vertices,
    controlBox: box,
    surfaceRows,
    unitMm,
    product,
    schema,
    sectionCount: described === undefined ? null : Number(described),
    knotsNonDecreasing,
    realsHaveDecimal,
    danglingRefs,
  };
}

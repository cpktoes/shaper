import { describe, expect, it } from "vitest";
import { buildBoardSurface, type BoardSurface } from "../geometry/board-surface";
import { DEFAULT_BOTTOM } from "../geometry/bottom";
import {
  designBottomBoard,
  designCrossSectionInput,
  designFinPlacement,
  designSideProfile,
  deriveEffectiveRails,
  LIVE_DESIGN_RULES,
  type DesignSummaryFields,
} from "../geometry/design";
import { buildOutline } from "../geometry/outline";
import { inchesToMm } from "../geometry/units";
import { phase16Boards, phase16WingBoards } from "../geometry/__fixtures__/phase16-boards";
import { phase17ChannelBoards } from "../geometry/__fixtures__/phase17-channel-boards";
import { readStep, STEP_SCHEMA, writeStep, type StepRead, type StepResult, type V3 } from "./step";

/**
 * The STEP solid (Phase 20, R3; D-01, D-03, D-04, D-17, D-20). Every expected figure is the app's own — the surface's
 * rings, its vertices, its box — read back from the file through the writer's own reader; never a typed number (Rule 1).
 * Each case is named with its board first, so `vitest run lib/export/step.test.ts -t Shortboard` samples one board.
 */

/** A board's surface, built exactly as the 3D screen builds `built.surface` (three-d-screen.tsx), its bottom included. */
function surfaceOf(fields: DesignSummaryFields): BoardSurface {
  const geometry = buildOutline(fields.outline);
  const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
  const rails = deriveEffectiveRails(fields.rails, profile.effectiveFoil, fields.railsImportFoilThickness);
  const board = designBottomBoard(fields.outline, geometry, profile, designFinPlacement(fields));
  const bottom = fields.bottom ?? DEFAULT_BOTTOM;
  const sections = designCrossSectionInput(geometry, profile, rails, fields.outline.length, { bottom, board });
  return buildBoardSurface({ sections, geometry, rockerAt: profile.rockerAt });
}

const ALL = [...phase16Boards(), ...phase16WingBoards(), ...phase17ChannelBoards()];
const fieldsOf = (label: string): DesignSummaryFields => {
  const board = ALL.find((b) => b.label === label);
  if (!board) throw new Error(`no board ${label}`);
  return board.fields;
};
/** A preset stretched to another length, as TEMPLATE's length control sets `outline.length`. */
const stretched = (label: string, inches: number): DesignSummaryFields => {
  const fields = fieldsOf(label);
  return { ...fields, outline: { ...fields.outline, length: inchesToMm(inches) } };
};

/** The boards, by their plain names. */
const BOARDS: { name: string; fields: () => DesignSummaryFields }[] = [
  { name: "Shortboard (squash tail)", fields: () => fieldsOf("shortboard|asis|hard") },
  { name: "Fish (swallow tail)", fields: () => fieldsOf("fish|asis|hard") },
  { name: "Longboard", fields: () => fieldsOf("longboard|asis|soft") },
  { name: "Midlength", fields: () => fieldsOf("midlength|asis|hard") },
  { name: "Shortboard diamond tail", fields: () => fieldsOf("shortboard|diamond|hard") },
  { name: "Shortboard pin tail", fields: () => fieldsOf("shortboard|pin|hard") },
  { name: "Shortboard 4 channels", fields: () => fieldsOf("shortboard|hard|flat|4") },
  { name: "Fish 8 channels rolled vee", fields: () => fieldsOf("fish|hard|rolled-vee|8") },
  { name: "Shortboard one wing", fields: () => fieldsOf("wing|shortboard|one") },
  { name: "Shortboard square wing", fields: () => fieldsOf("wing|shortboard|square") },
  { name: "Longboard 12ft", fields: () => stretched("longboard|asis|soft", 144) },
  { name: "Shortboard 4ft", fields: () => stretched("shortboard|asis|hard", 48) },
];

const surfaces = new Map<string, BoardSurface>();
const surfaceNamed = (name: string): BoardSurface => {
  let surface = surfaces.get(name);
  if (!surface) {
    const board = BOARDS.find((b) => b.name === name);
    if (!board) throw new Error(`no board ${name}`);
    surface = surfaceOf(board.fields());
    surfaces.set(name, surface);
  }
  return surface;
};

/** Each board's file, written once and read back once, for the checks that only read it. */
const files = new Map<string, { step: StepResult; read: StepRead }>();
const fileNamed = (name: string) => {
  let file = files.get(name);
  if (!file) {
    const step = writeStep(surfaceNamed(name), name);
    file = { step, read: readStep(step.text) };
    files.set(name, file);
  }
  return file;
};

const TOL = 1e-6;
/** How far a pcurve may stray from its edge: the file's own declared uncertainty, 1e-3 mm. */
const PCURVE_TOL = 1e-3;

/** Every vertex index a ring uses: both halves and, inside a swallow's notch, both walls. */
function ringVertices(surface: BoardSurface): number[] {
  const out: number[] = [];
  for (const ring of surface.rings) {
    out.push(...ring.right, ...ring.left);
    if (ring.walls) out.push(...ring.walls.right, ...ring.walls.left);
  }
  return [...new Set(out)];
}

/** The surface's own box: the vertices' least and greatest x, y and z. */
function positionBox(surface: BoardSurface): { min: V3; max: V3 } {
  const min: V3 = [Infinity, Infinity, Infinity];
  const max: V3 = [-Infinity, -Infinity, -Infinity];
  for (let v = 0; v < surface.positions.length; v += 3)
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], surface.positions[v + i]);
      max[i] = Math.max(max[i], surface.positions[v + i]);
    }
  return { min, max };
}

const CELL = 0.01;
const cellKey = (p: readonly number[], d: readonly number[] = [0, 0, 0]) =>
  `${Math.floor(p[0] / CELL) + d[0]} ${Math.floor(p[1] / CELL) + d[1]} ${Math.floor(p[2] / CELL) + d[2]}`;
const dist = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The distance from `p` to the segment `a`–`b`. */
function toSegment(p: readonly number[], a: readonly number[], b: readonly number[]): number {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
  const s = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / len2));
  return dist(p, [a[0] + s * ab[0], a[1] + s * ab[1], a[2] + s * ab[2]]);
}

/**
 * The ring vertices no triangle of the 3D screen's mesh uses: on the Fish with eight channels on a Rolled Vee tail the
 * channels cut right through the swallow prongs' flat tip edge (Phase 17 D-40) and the screen leaves that sliver undrawn.
 * Every other board draws every ring vertex, and the first test below holds each of them to that (quick 261210-iuj, WR-05).
 */
function undrawnRingVertices(surface: BoardSurface): number[] {
  const drawn = new Set(surface.indices);
  return ringVertices(surface).filter((v) => !drawn.has(v));
}

/** The one board that has undrawn ring vertices, and so the one the vertex check excuses them for. */
const BOARD_WITH_UNDRAWN_VERTICES = "Fish 8 channels rolled vee";

/**
 * The ring vertices the 3D screen draws that the solid does not pass through within `TOL` (D-04: the solid is the board
 * as the 3D page draws it). Only the vertices the screen's own triangles use are asked for, since the solid leaves an
 * undrawn sliver out the same way, starting at the next ring. Each is first looked for among the points
 * the file's surfaces pass through at their knots; a tip's vertex — its row's repeated slots spread evenly along the
 * tip's straight edge before fitting (research pitfall 1) — is then looked for on the straight run between two of them.
 */
function verticesOffTheSolid(surface: BoardSurface, read: StepRead): number[] {
  const grid = new Map<string, V3[]>();
  for (const row of read.surfaceRows)
    for (const p of row) {
      const key = cellKey(p);
      const bucket = grid.get(key);
      if (bucket) bucket.push(p);
      else grid.set(key, [p]);
    }
  const near = (p: V3) => {
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -1; dz <= 1; dz++)
          for (const q of grid.get(cellKey(p, [dx, dy, dz])) ?? []) if (dist(p, q) <= TOL) return true;
    return false;
  };
  const at = (v: number): V3 => [surface.positions[3 * v], surface.positions[3 * v + 1], surface.positions[3 * v + 2]];
  const undrawn = new Set(undrawnRingVertices(surface));
  const misses = ringVertices(surface)
    .filter((v) => !undrawn.has(v))
    .filter((v) => !near(at(v)));
  return misses.filter((v) => {
    const p = at(v);
    return !read.surfaceRows.some((row) => row.some((q, j) => j > 0 && toSegment(p, row[j - 1], q) <= TOL));
  });
}

/** Two edges closer than this, in mm, lie on top of each other (the reference check's rule, `coincident.py`). */
const RUN_TOL = 1e-3;
/** …over more than this length, in mm: two edges leaving a shared vertex are that close only for a hair. */
const RUN_MIN = 2;

/**
 * Every pair of different edges that run on top of each other: more than `RUN_MIN` of one edge's sampled curve within
 * `RUN_TOL` of the other's. Two edges stacked like that bound a stretch of face with no width, which a CAD program that
 * works out for itself where an edge sits on a face can trim wrongly (D-28: Fusion 360 read channelled boards' volume
 * wrong). Segments are found through a grid whose cells are no smaller than half the longest sampled segment, so a point
 * near a segment is always in a cell next to the cell of that segment's middle.
 */
function edgesRunningTogether(edgePoints: V3[][]): { a: number; b: number; mm: number }[] {
  let longest = 0;
  for (const pts of edgePoints) for (let i = 1; i < pts.length; i++) longest = Math.max(longest, dist(pts[i - 1], pts[i]));
  const cell = longest / 2 + RUN_TOL;
  const keyOf = (p: readonly number[], d: readonly number[] = [0, 0, 0]) =>
    `${Math.floor(p[0] / cell) + d[0]} ${Math.floor(p[1] / cell) + d[1]} ${Math.floor(p[2] / cell) + d[2]}`;
  const grid = new Map<string, [number, number][]>();
  edgePoints.forEach((pts, e) => {
    for (let i = 1; i < pts.length; i++) {
      const key = keyOf([(pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2, (pts[i - 1][2] + pts[i][2]) / 2]);
      const bucket = grid.get(key);
      if (bucket) bucket.push([e, i]);
      else grid.set(key, [[e, i]]);
    }
  });
  const out: { a: number; b: number; mm: number }[] = [];
  edgePoints.forEach((pts, a) => {
    const near = new Map<number, boolean[]>();
    pts.forEach((p, i) => {
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (let dz = -1; dz <= 1; dz++)
            for (const [b, s] of grid.get(keyOf(p, [dx, dy, dz])) ?? []) {
              if (b === a || near.get(b)?.[i]) continue;
              if (toSegment(p, edgePoints[b][s - 1], edgePoints[b][s]) > RUN_TOL) continue;
              const flags = near.get(b) ?? new Array<boolean>(pts.length).fill(false);
              flags[i] = true;
              near.set(b, flags);
            }
    });
    for (const [b, flags] of near) {
      let run = 0;
      for (let i = 1; i < pts.length; i++) if (flags[i - 1] && flags[i]) run += dist(pts[i - 1], pts[i]);
      if (run > RUN_MIN) out.push({ a, b, mm: Math.round(run * 10) / 10 });
    }
  });
  return out;
}

/**
 * The surfaces (by their order in the file) with a stretch of zero width: two rows in a row, at neighbouring knots
 * along the board, each with every point within `RUN_TOL` of its first. One such row is a tip closing to a point; two
 * mean the face runs on with no width, its two side edges on top of each other.
 */
function zeroWidthStretches(grids: V3[][][]): number[] {
  const zero = (row: V3[]) => row.every((p) => dist(p, row[0]) <= RUN_TOL);
  return grids.flatMap((rows, s) => (rows.some((row, i) => i > 0 && zero(row) && zero(rows[i - 1])) ? [s] : []));
}

describe.each(BOARDS)("$name", ({ name }) => {
  it(`${name}: one closed solid through every ring, in millimetres`, () => {
    const surface = surfaceNamed(name);
    const step = writeStep(surface, name);
    const read = readStep(step.text);

    // one solid on one closed shell, every face in it
    expect(read.solids).toBe(1);
    expect(read.shells).toBe(1);
    expect(read.shellFaces).toBe(step.faceCount);
    expect(read.faces).toBe(step.faceCount);
    expect(read.danglingRefs).toBe(0);
    // closed and consistently wound: every edge used by exactly two faces, once each way
    expect(read.edgeUse.edges).toBe(step.edgeCount);
    expect(read.edgeUse.usedOtherwise).toBe(0);
    expect(read.edgeUse.usedTwiceOppositely).toBe(read.edgeUse.edges);
    // a well-formed file
    expect(read.knotsNonDecreasing).toBe(true);
    expect(read.realsHaveDecimal).toBe(true);
    expect(read.unitMm).toBe(true);
    expect(read.schema).toBe(STEP_SCHEMA);
    // through every ring (D-04), the count in the file's own header
    expect(step.sectionCount).toBe(surface.rings.length);
    expect(read.sectionCount).toBe(surface.rings.length);
    // the control net never leaves the board's own box
    const box = positionBox(surface);
    for (let i = 0; i < 3; i++) {
      expect(read.controlBox.min[i]).toBeGreaterThanOrEqual(box.min[i] - TOL);
      expect(read.controlBox.max[i]).toBeLessThanOrEqual(box.max[i] + TOL);
    }
    // every vertex of every ring is on the solid, within 1e-6 mm; only the one named board has a ring vertex the screen
    // leaves undrawn, so on every other board this asks for all of them
    if (name !== BOARD_WITH_UNDRAWN_VERTICES) expect(undrawnRingVertices(surface)).toEqual([]);
    expect(verticesOffTheSolid(surface, read)).toEqual([]);

    if (name === "Longboard 12ft") console.log(`12'0" Longboard STEP: ${step.text.length} bytes, ${step.sectionCount} cross-sections, ${step.faceCount} faces`);
  }, 120_000);

  it(`${name}: every edge carries its two pcurves, one on each face it joins (D-22)`, () => {
    const { step, read } = fileNamed(name);
    expect(read.edgePcurves.otherwise).toBe(0);
    expect(read.edgePcurves.onItsTwoFaces).toBe(read.edgePcurves.edges);
    expect(read.edgePcurves.edges).toBe(step.edgeCount);
  }, 120_000);

  it(`${name}: every pcurve, laid on its face, lands on its edge's 3D curve within 1e-3 mm (D-22, WR-03)`, () => {
    const { read } = fileNamed(name);
    expect(read.pcurveGapEdge === null ? 0 : read.pcurveGap, `worst edge #${read.pcurveGapEdge}`).toBeLessThan(PCURVE_TOL);
    expect(read.edgePcurves.edges).toBeGreaterThan(0);
  }, 120_000);

  it(`${name}: no two different edges run on top of each other`, () => {
    expect(edgesRunningTogether(fileNamed(name).read.edgePoints)).toEqual([]);
  }, 120_000);

  it(`${name}: no face runs on at zero width`, () => {
    expect(zeroWidthStretches(fileNamed(name).read.surfaceGrids)).toEqual([]);
  }, 120_000);
});

/**
 * The channelled fixture boards (quick 261210-iuj, WR-04). Channel topology changes with the count, the tail, the edge and
 * Off Stringer, and every new branch of the writer follows it, so each board is written and held to the closure rules only
 * — one closed solid, every edge on its two faces with its two pcurves, every number finite — and not to the heavier shape
 * checks the twelve named boards above get. All 49 take about 85 s here, so by default the pass is a sample of 25: the
 * fixture runs in preset order, then edge, tail and count (12 setups a preset), and the sample keeps every other board in
 * a checkerboard of preset against setup — every one of the 12 setups appears on two presets, every preset on six setups —
 * plus the last board, the Fish at Off Stringer 3". Set `SHAPER_ALL_CHANNELLED=1` to write all 49.
 */
const CHANNELLED = phase17ChannelBoards();
const ALL_CHANNELLED = process.env.SHAPER_ALL_CHANNELLED === "1";
const channelledSample = CHANNELLED.filter((_, i) => ALL_CHANNELLED || i === CHANNELLED.length - 1 || (Math.floor(i / 12) + (i % 12)) % 2 === 0);

describe.each(channelledSample.map((b) => ({ label: b.label })))("channelled $label", ({ label }) => {
  it("writes one closed solid, every edge on its two faces with its two pcurves, every number finite", () => {
    const step = writeStep(surfaceOf(fieldsOf(label)), label);
    const read = readStep(step.text, { closureOnly: true });
    expect(read.solids).toBe(1);
    expect(read.danglingRefs).toBe(0);
    expect(read.edgeUse.edges).toBe(step.edgeCount);
    expect(read.edgeUse.usedOtherwise).toBe(0);
    expect(read.edgePcurves.otherwise).toBe(0);
    expect(read.edgePcurves.onItsTwoFaces).toBe(read.edgePcurves.edges);
    expect(read.realsHaveDecimal && read.knotsNonDecreasing).toBe(true);
    expect(step.text).not.toMatch(/NaN|Infinity/);
  }, 120_000);
});

describe("the solid's shape follows the board", { timeout: 120_000 }, () => {
  const facesOf = (name: string) => writeStep(surfaceNamed(name), name).faceCount;

  it("Fish (swallow tail): the notch walls are carried and the crotch split — more faces than the squash Shortboard", () => {
    expect(facesOf("Fish (swallow tail)")).toBeGreaterThan(facesOf("Shortboard (squash tail)"));
  });

  it("Shortboard 4 channels: the wall strips are in the file (never the .brd's no-channels board)", () => {
    expect(facesOf("Shortboard 4 channels")).toBeGreaterThan(facesOf("Shortboard (squash tail)"));
  });

  it("Fish 8 channels rolled vee: more faces than the flat Fish", () => {
    expect(facesOf("Fish 8 channels rolled vee")).toBeGreaterThan(facesOf("Fish (swallow tail)"));
  });

  it("Shortboard pin tail: closed at the tip with no cap", () => {
    const read = readStep(writeStep(surfaceNamed("Shortboard pin tail"), "Pin").text);
    expect(read.counts.PLANE ?? 0).toBe(0);
  });

  it("Shortboard (squash tail): one flat cap, facing back along the board", () => {
    const { text } = writeStep(surfaceNamed("Shortboard (squash tail)"), "Squash");
    const read = readStep(text);
    expect(read.counts.PLANE).toBe(1);
    const plane = text.match(/^#\d+=PLANE\('',#(\d+)\);$/m);
    expect(plane).not.toBeNull();
    const place = text.match(new RegExp(`^#${plane![1]}=AXIS2_PLACEMENT_3D\\('',#\\d+,#(\\d+),#\\d+\\);$`, "m"));
    expect(place).not.toBeNull();
    expect(text).toMatch(new RegExp(`^#${place![1]}=DIRECTION\\('',\\(-1\\.,0\\.,0\\.\\)\\);$`, "m"));
  });

  it("Shortboard (squash tail): the same board is the same file every time", () => {
    const surface = surfaceNamed("Shortboard (squash tail)");
    expect(writeStep(surface, "Same").text).toBe(writeStep(surface, "Same").text);
  });
});

describe("the writer and the mesh skip the same spans (quick 261210-iuj, WR-02)", { timeout: 180_000 }, () => {
  /** The rule the writer used to work out for itself, from the placed positions: kept here as an independent check. */
  function spansByTheOldWriterRule(surface: BoardSurface): number[] {
    const { positions, rings } = surface;
    const at = (v: number): V3 => [positions[3 * v], positions[3 * v + 1], positions[3 * v + 2]];
    const flatHalf = (ring: (typeof rings)[number]) => {
      let a = 0;
      for (let k = 0; k < ring.right.length; k++) {
        const p = at(ring.right[k]);
        const q = at(ring.right[(k + 1) % ring.right.length]);
        a += p[1] * q[2] - q[1] * p[2];
      }
      return Math.abs(a / 2) < 1e-9;
    };
    const isPole = (ring: (typeof rings)[number]) => ring.right.every((v) => v === ring.right[0]) && ring.left.every((v) => v === ring.left[0]);
    const out: number[] = [];
    for (let i = 0; i < rings.length - 1; i++) if (flatHalf(rings[i]) && flatHalf(rings[i + 1]) && (isPole(rings[i]) || isPole(rings[i + 1]))) out.push(i);
    return out;
  }

  it("every fixture board: the surface's own list is the list the old writer rule finds", () => {
    const boards = [...ALL.map((b) => ({ label: b.label, fields: b.fields })), ...BOARDS.map((b) => ({ label: b.name, fields: b.fields() }))];
    let withUndrawn = 0;
    for (const { label, fields } of boards) {
      const surface = surfaceOf(fields);
      expect(surface.undrawnSpans, label).toEqual(spansByTheOldWriterRule(surface));
      if (surface.undrawnSpans.length > 0) withUndrawn++;
    }
    expect(withUndrawn).toBeGreaterThan(0);
  });

  it("Fish 8 channels rolled vee: the mesh draws nothing across an undrawn span, and the solid has no patch there", () => {
    const surface = surfaceNamed("Fish 8 channels rolled vee");
    expect(surface.undrawnSpans.length).toBeGreaterThan(0);
    for (const i of surface.undrawnSpans) {
      const a = new Set([...surface.rings[i].right, ...surface.rings[i].left, ...(surface.rings[i].walls?.right ?? []), ...(surface.rings[i].walls?.left ?? [])]);
      const b = new Set([...surface.rings[i + 1].right, ...surface.rings[i + 1].left, ...(surface.rings[i + 1].walls?.right ?? []), ...(surface.rings[i + 1].walls?.left ?? [])]);
      for (let t = 0; t < surface.indices.length; t += 3) {
        const corners = [surface.indices[t], surface.indices[t + 1], surface.indices[t + 2]];
        const onlyA = corners.some((v) => a.has(v) && !b.has(v));
        const onlyB = corners.some((v) => b.has(v) && !a.has(v));
        expect(onlyA && onlyB, `triangle ${t / 3} crosses undrawn span ${i}`).toBe(false);
      }
    }
  });

  it("the writer reads the surface's list: a surface that names no undrawn span gets a different solid", () => {
    const surface = surfaceNamed("Fish 8 channels rolled vee");
    const real = writeStep(surface, "Same");
    let other: string | null = null;
    try {
      other = writeStep({ ...surface, undrawnSpans: [] }, "Same").text;
    } catch {
      other = null; // the extra span's edges then have one pcurve, and the writer refuses: also a different outcome
    }
    expect(other).not.toBe(real.text);
  });
});

describe("a number that is not finite never reaches the file (quick 261210-iuj, IN-01)", { timeout: 120_000 }, () => {
  it.each([[NaN], [Infinity], [-Infinity]])("a vertex at %s stops the writer instead of writing a malformed number", (bad) => {
    const surface = surfaceNamed("Shortboard (squash tail)");
    const positions = Float64Array.from(surface.positions);
    positions[3 * surface.rings[0].right[0] + 1] = bad;
    expect(() => writeStep({ ...surface, positions }, "Bad")).toThrow(/not finite/);
  });
});

describe("the pcurve check can see a pcurve that is wrong (quick 261210-iuj, WR-03)", { timeout: 120_000 }, () => {
  const text = () => writeStep(surfaceNamed("Shortboard (squash tail)"), "Squash").text;

  it("the untouched file's pcurves all lie on their edges", () => {
    expect(readStep(text()).pcurveGap).toBeLessThan(PCURVE_TOL);
  });

  it("a LINE pcurve whose origin is moved 1 in the face's own parameters is caught", () => {
    const t = text();
    const line = t.match(/^#\d+=LINE\('',#(\d+),#\d+\);$/m)!;
    const point = new RegExp(`^(#${line[1]}=CARTESIAN_POINT\\('',\\()([^,]+),`, "m");
    const moved = t.replace(point, (_, head, x) => `${head}${Number(x) + 1}.,`);
    expect(moved).not.toBe(t);
    expect(readStep(moved).pcurveGap).toBeGreaterThan(PCURVE_TOL);
  });

  it("a cap whose plane axes are swapped is caught", () => {
    const t = text();
    const plane = t.match(/^#\d+=PLANE\('',#(\d+)\);$/m)!;
    const place = t.match(new RegExp(`^#${plane[1]}=AXIS2_PLACEMENT_3D\\('',#(\\d+),#(\\d+),#(\\d+)\\);$`, "m"))!;
    const swapped = t.replace(
      new RegExp(`^(#${plane[1]}=AXIS2_PLACEMENT_3D\\('',#\\d+,)#\\d+,#\\d+\\);$`, "m"),
      (_, head) => `${head}#${place[3]},#${place[2]});`,
    );
    expect(swapped).not.toBe(t);
    expect(readStep(swapped).pcurveGap).toBeGreaterThan(PCURVE_TOL);
  });
});

describe("the board's name inside the file (T-20-01)", { timeout: 120_000 }, () => {
  const surface = () => surfaceNamed("Fish (swallow tail)");

  it(`Fish 5'10": cut to the safe letters`, () => {
    const read = readStep(writeStep(surface(), `Fish 5'10"`).text);
    expect(read.product).toBe("Fish 510");
  });

  it("a board with no name is Board", () => {
    expect(readStep(writeStep(surface(), "").text).product).toBe("Board");
  });

  it("a long name is cut to 80 characters", () => {
    expect(readStep(writeStep(surface(), "x".repeat(200)).text).product).toHaveLength(80);
  });

  it("every quoted string carries only safe characters", () => {
    const { text } = writeStep(surface(), `Fish 5'10" <a/b>\\c:"d"`);
    const read = readStep(text);
    expect(read.solids).toBe(1);
    expect(read.product).toMatch(/^[A-Za-z0-9 .\-_]{1,80}$/);
  });
});

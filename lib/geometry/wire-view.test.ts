import { describe, expect, it } from "vitest";
import { buildBoardSurface, wireLines, type BoardSurface, type SurfaceRing, type Vec3 } from "./board-surface";
import { DEFAULT_BOTTOM } from "./bottom";
import {
  designBottomBoard,
  designCrossSectionInput,
  designFinPlacement,
  designSideProfile,
  deriveEffectiveRails,
  LIVE_DESIGN_RULES,
  type DesignSummaryFields,
} from "./design";
import { buildOutline } from "./outline";
import { inchesToMm, mm } from "./units";
import { phase16Boards, phase16WingBoards } from "./__fixtures__/phase16-boards";
import { phase17ChannelBoards } from "./__fixtures__/phase17-channel-boards";
import { surfaceFacing } from "./wire-facing";
import { dragWireView, projectWire, wireFaces, wireModel, WIRE_OPENING, WIRE_PITCH_MOST, type WireLine, type WireModel } from "./wire-view";

type Pt = [number, number];

/** The solid's pieces, read back from its path: one list of screen points per `M…Z`. */
function piecesOf(d: string): Pt[][] {
  return d
    .split("M")
    .filter((piece) => piece.length > 0)
    .map((piece) => {
      const numbers = (piece.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      const points: Pt[] = [];
      for (let i = 0; i + 1 < numbers.length; i += 2) points.push([numbers[i], numbers[i + 1]]);
      return points;
    });
}

/** A loop's signed area (positive is the one way every piece of the solid is wound). */
function shoelace(points: readonly Pt[]): number {
  let twice = 0;
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length];
    twice += p[0] * q[1] - q[0] * p[1];
  });
  return twice / 2;
}

/** The turn at `b` on the way from `a` to `c`. */
const turn = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);

const CELL = 2;
const cellKey = (gx: number, gy: number) => (gx + 50_000) * 100_000 + (gy + 50_000);

/** The 2-mm cells whose centres lie inside any of these convex, positively wound pieces: each cell counted once. */
function raster(pieces: readonly Pt[][]): Set<number> {
  const cells = new Set<number>();
  for (const piece of pieces) {
    const xs = piece.map((p) => p[0]);
    const ys = piece.map((p) => p[1]);
    for (let gx = Math.floor(Math.min(...xs) / CELL); gx <= Math.ceil(Math.max(...xs) / CELL); gx++) {
      for (let gy = Math.floor(Math.min(...ys) / CELL); gy <= Math.ceil(Math.max(...ys) / CELL); gy++) {
        const [x, y] = [(gx + 0.5) * CELL, (gy + 0.5) * CELL];
        let inside = true;
        for (let j = 0; j < piece.length && inside; j++) {
          const [a, b] = [piece[j], piece[(j + 1) % piece.length]];
          if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) inside = false;
        }
        if (inside) cells.add(cellKey(gx, gy));
      }
    }
  }
  return cells;
}

/** Whether a cell lies within `r` cells of any cell of the set. */
function near(cells: Set<number>, key: number, r: number): boolean {
  for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) if (cells.has(key + dx * 100_000 + dy)) return true;
  return false;
}

/** Whether a point lies inside a closed loop, by the even-odd rule. */
function insideLoop(loop: readonly Pt[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [a, b] = [loop[i], loop[j]];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

/** A board's surface, built exactly as the 3D screen (and the Shop's worker) builds it, its bottom included. */
function surfaceOf(fields: DesignSummaryFields): BoardSurface {
  const geometry = buildOutline(fields.outline);
  const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
  const rails = deriveEffectiveRails(fields.rails, profile.effectiveFoil, fields.railsImportFoilThickness);
  const board = designBottomBoard(fields.outline, geometry, profile, designFinPlacement(fields));
  const bottom = fields.bottom ?? DEFAULT_BOTTOM;
  const sections = designCrossSectionInput(geometry, profile, rails, fields.outline.length, { bottom, board });
  return buildBoardSurface({ sections, geometry, rockerAt: profile.rockerAt });
}

/** A fixture board's surface and its wire model, with no fins. */
function realBoard(fields: DesignSummaryFields): { surface: BoardSurface; model: WireModel; length: number } {
  const surface = surfaceOf(fields);
  const length = fields.outline.length;
  return { surface, model: wireModel(surface, wireLines(surface), [], length, surfaceFacing(surface)), length };
}

const fieldsOf = (boards: { label: string; fields: DesignSummaryFields }[], label: string): DesignSummaryFields => {
  const board = boards.find((b) => b.label === label);
  if (!board) throw new Error(`no board ${label}`);
  return board.fields;
};

/** The seven turns every real board is seen from: the opening, the founder's (tipped toward level), side-on, end-on, from
 * below, an oblique turn and the steepest tip. */
const TURNS: [string, number, number][] = [
  ["the opening", WIRE_OPENING.yaw, WIRE_OPENING.pitch],
  ["the founder's", -0.5, 0.02],
  ["side-on", 0, 0],
  ["end-on", Math.PI / 2, 0],
  ["from below", -0.5, -0.62],
  ["oblique", 1, 0.3],
  ["steepest", 2, 1.25],
];

/** The apex outline as the picture draws it, in screen millimetres. */
const outlineOnScreen = (model: WireModel, yaw: number, pitch: number): Pt[] => piecesOf(projectWire(model, yaw, pitch).outline)[0];

/** A made-up line through these points, every one with this normal and this hollow. */
const line = (points: Vec3[], normal: Vec3, hollow = 0): WireLine => ({ points, normals: points.map(() => normal), hollow: points.map(() => hollow) });

/** A made-up board: a deck line above a bottom line, a closed outline and one fin. */
const model: WireModel = {
  length: 1800,
  rings: [],
  deck: [
    line(
      [
        [-900, 0, 20],
        [900, 0, 20],
      ],
      [0, 0, 1],
    ),
  ],
  bottom: [
    line(
      [
        [-900, 0, -20],
        [900, 0, -20],
      ],
      [0, 0, -1],
    ),
  ],
  outline: [
    [-900, 0, 0],
    [0, 250, 0],
    [900, 0, 0],
    [0, -250, 0],
  ],
  skin: [],
  fins: [
    [
      [-800, 0, -20],
      [-700, 0, -20],
      [-780, 0, -130],
    ],
  ],
};

describe("projectWire — the wire drawing seen at a yaw and a pitch", () => {
  it("side-on with no turn, screen x is the board's own x and screen y is minus its height; a line seen edge-on is far", () => {
    const side = projectWire(model, 0, 0);
    expect(side.near).toBe("");
    expect(side.far).toBe("M-900 -20L900 -20M-900 20L900 20");
    expect(side.outline).toBe("M-900 0L0 0L900 0L0 0Z");
    expect(side.fins).toEqual(["M-800 20L-700 20L-780 130Z"]);
  });

  it("from above the deck's line faces the eye and the fins lie behind the fill; from below the other way round", () => {
    const above = projectWire(model, 0, 0.6);
    expect(above.finsBehind).toBe(true);
    expect(above.near).toBe(projectWire({ ...model, bottom: [] }, 0, 0.6).near);
    expect(above.far).toBe(projectWire({ ...model, deck: [] }, 0, 0.6).far);
    expect(above.near).not.toBe("");
    expect(above.far).not.toBe("");
    const below = projectWire(model, 0, -0.6);
    expect(below.finsBehind).toBe(false);
    expect(below.near).toBe(projectWire({ ...model, deck: [] }, 0, -0.6).near);
    expect(below.far).toBe(projectWire({ ...model, bottom: [] }, 0, -0.6).far);
  });

  it("a piece in a hollow is drawn over the fill only from the hollow's own side", () => {
    const facingTheEye = (hollow: number) => ({
      ...model,
      deck: [],
      bottom: [],
      rings: [
        line(
          [
            [-900, -100, 0],
            [900, -100, 0],
          ],
          [0, -1, 0],
          hollow,
        ),
      ],
    });
    const near = (hollow: number, pitch: number) => wireFaces(facingTheEye(hollow), 0, pitch).near.length;
    expect([near(0, 0.6), near(0, -0.6)]).toEqual([1, 1]);
    expect([near(-1, 0.6), near(-1, -0.6)]).toEqual([0, 1]);
    expect([near(1, 0.6), near(1, -0.6)]).toEqual([1, 0]);
  });

  it("the box holds every point with a margin, and an empty model gets a unit box", () => {
    const side = projectWire(model, 0, 0).viewBox.split(" ").map(Number);
    expect(side[0]).toBeLessThan(-900);
    expect(side[0] + side[2]).toBeGreaterThan(900);
    const turned = projectWire(model, WIRE_OPENING.yaw, WIRE_OPENING.pitch).viewBox.split(" ").map(Number);
    expect(turned.every(Number.isFinite)).toBe(true);
    expect(turned[2]).toBeGreaterThan(0);
    expect(turned[3]).toBeGreaterThan(0);
    expect(projectWire({ length: 0, rings: [], deck: [], bottom: [], outline: [], skin: [], fins: [] }, 0, 0).viewBox).toBe("0 0 1 1");
  });
});

describe("projectWire's solid — the board's whole skin filled, so it reads solid from any angle (quick 261212-w0v)", () => {
  /** One patch of skin: a flat 1800 × 40 rectangle standing in the board's own upright plane. */
  const rows = (a: Vec3[], b: Vec3[]): WireModel => ({ ...model, skin: [[a, b]] });
  const flat = rows(
    [
      [-900, 0, 20],
      [-900, 0, -20],
    ],
    [
      [900, 0, 20],
      [900, 0, -20],
    ],
  );

  it("with no skin, the solid is empty", () => {
    expect(projectWire(model, 0, 0).solid).toBe("");
    expect(projectWire(model, WIRE_OPENING.yaw, WIRE_OPENING.pitch).solid).toBe("");
  });

  it("side-on, a flat patch is one 4-corner piece wound the positive way", () => {
    const pieces = piecesOf(projectWire(flat, 0, 0).solid);
    expect(pieces).toHaveLength(1);
    expect(pieces[0]).toHaveLength(4);
    expect(shoelace(pieces[0])).toBe(72_000);
  });

  it("seen exactly edge-on, the patch draws nothing", () => {
    expect(projectWire(flat, Math.PI / 2, 0).solid).toBe("");
  });

  it("a patch that crosses itself on the screen goes in as its two triangles, each wound the positive way", () => {
    const bowtie = rows(
      [
        [-900, 0, 20],
        [900, 0, -20],
      ],
      [
        [-900, 0, -20],
        [900, 0, 20],
      ],
    );
    const pieces = piecesOf(projectWire(bowtie, 0, 0).solid);
    expect(pieces.map((p) => p.length)).toEqual([3, 3]);
    expect(pieces.map(shoelace)).toEqual([36_000, 36_000]);
  });
});

describe("the real Shortboard's skin and solid (quick 261212-w0v)", { timeout: 60_000 }, () => {
  const { surface, model, length } = realBoard(fieldsOf(phase16Boards(), "shortboard|asis|hard"));

  it("is two sheets, right half and left half, closed round the board and running tip to tip", () => {
    expect(model.skin).toHaveLength(2);
    const [right, left] = model.skin;
    expect(right).toHaveLength(left.length);
    for (const sheet of model.skin) {
      const slots = sheet[0].length;
      for (const row of sheet) {
        expect(row).toHaveLength(slots);
        for (const p of row) for (const v of p) expect(Number.isFinite(v)).toBe(true);
      }
      for (const p of sheet[0]) expect(Math.abs(p[0] + length / 2)).toBeLessThanOrEqual(1);
      for (const p of sheet[sheet.length - 1]) expect(Math.abs(p[0] - length / 2)).toBeLessThanOrEqual(1);
    }
    right.forEach((row, i) => {
      expect(row[0]).toEqual(left[i][0]);
      expect(row[row.length - 1]).toEqual(left[i][left[i].length - 1]);
    });
  });

  it("side-on, the fill is the board's side profile within 3%; at the founder's view it is over four times the old band", () => {
    let profile = 0;
    const thickness = surface.rings.map((ring) => {
      let [low, high] = [Infinity, -Infinity];
      for (const piece of ring.pieces) {
        for (let k = 0; k < piece.count; k++) {
          const z = surface.positions[3 * (piece.first + k) + 2];
          [low, high] = [Math.min(low, z), Math.max(high, z)];
        }
      }
      return high - low;
    });
    for (let i = 1; i < surface.rings.length; i++) {
      profile += ((surface.rings[i].station - surface.rings[i - 1].station) * (thickness[i] + thickness[i - 1])) / 2;
    }
    const side = raster(piecesOf(projectWire(model, 0, 0).solid)).size * CELL * CELL;
    expect(Math.abs(side / profile - 1)).toBeLessThan(0.03);
    const founders = raster(piecesOf(projectWire(model, -0.5, 0.02).solid)).size * CELL * CELL;
    expect(founders).toBeGreaterThan(4 * Math.abs(shoelace(outlineOnScreen(model, -0.5, 0.02))));
  });

  it("from every turn, every piece has 3 or 4 corners and is wound the positive way, a 4-corner one at every corner", () => {
    for (const [, yaw, pitch] of TURNS) {
      const pieces = piecesOf(projectWire(model, yaw, pitch).solid);
      expect(pieces.length).toBeGreaterThan(0);
      for (const piece of pieces) {
        expect([3, 4]).toContain(piece.length);
        expect(shoelace(piece)).toBeGreaterThan(0);
        if (piece.length === 4) for (let j = 0; j < 4; j++) expect(turn(piece[j], piece[(j + 1) % 4], piece[(j + 2) % 4])).toBeGreaterThan(0);
      }
    }
  });

  it("the fill moves nothing else: the lines, the outline, the fins and the frame are as they were with no skin", () => {
    const bare = { ...model, skin: [] };
    for (const [yaw, pitch] of [
      [WIRE_OPENING.yaw, WIRE_OPENING.pitch],
      [-0.5, 0.02],
    ]) {
      const [withSkin, without] = [projectWire(model, yaw, pitch), projectWire(bare, yaw, pitch)];
      expect(withSkin.solid).not.toBe("");
      expect(without.solid).toBe("");
      for (const key of ["far", "near", "outline", "fins", "finsBehind", "viewBox"] as const) expect(withSkin[key]).toEqual(without[key]);
    }
  });

  it("from above and from below, the fill covers everything inside the rail's apex", () => {
    for (const [yaw, pitch] of [
      [WIRE_OPENING.yaw, WIRE_OPENING.pitch],
      [-0.5, -0.62],
    ]) {
      const cells = raster(piecesOf(projectWire(model, yaw, pitch).solid));
      const loop = outlineOnScreen(model, yaw, pitch);
      const xs = loop.map((p) => p[0]);
      const ys = loop.map((p) => p[1]);
      let [inside, covered] = [0, 0];
      for (let gx = Math.floor(Math.min(...xs) / CELL); gx <= Math.ceil(Math.max(...xs) / CELL); gx++) {
        for (let gy = Math.floor(Math.min(...ys) / CELL); gy <= Math.ceil(Math.max(...ys) / CELL); gy++) {
          if (!insideLoop(loop, (gx + 0.5) * CELL, (gy + 0.5) * CELL)) continue;
          inside++;
          if (cells.has(cellKey(gx, gy))) covered++;
        }
      }
      expect(inside).toBeGreaterThan(1000);
      expect(covered / inside).toBeGreaterThanOrEqual(0.999);
      expect(cells.size * CELL * CELL).toBeGreaterThanOrEqual(Math.abs(shoelace(loop)));
    }
  });
});

describe("dragWireView — a drag turns the board", () => {
  it("turns 0.01 a dot across, tips 0.006 a dot, and stops tipping at ±1.25", () => {
    expect(dragWireView(WIRE_OPENING, 100, 0).yaw).toBeCloseTo(WIRE_OPENING.yaw + 1, 9);
    expect(dragWireView(WIRE_OPENING, 0, -50).pitch).toBeCloseTo(WIRE_OPENING.pitch + 0.3, 9);
    expect(dragWireView(WIRE_OPENING, 0, -10_000).pitch).toBe(WIRE_PITCH_MOST);
    expect(dragWireView(WIRE_OPENING, 0, 10_000).pitch).toBe(-WIRE_PITCH_MOST);
  });
});

/**
 * The 3D page's own full mesh seen from here: every triangle of the surface, centred as `wireModel` centres the board (on
 * its middle along its length and on its mid-height), wound the positive way on the screen, a triangle seen edge-on left out.
 */
function meshOnScreen(surface: BoardSurface, length: number, yaw: number, pitch: number): Pt[][] {
  const P = surface.positions;
  let [zLow, zHigh] = [Infinity, -Infinity];
  for (let i = 2; i < P.length; i += 3) [zLow, zHigh] = [Math.min(zLow, P[i]), Math.max(zHigh, P[i])];
  const zMid = (zLow + zHigh) / 2;
  const [c, s, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const out: Pt[][] = [];
  for (let t = 0; t < surface.indices.length; t += 3) {
    const tri = [0, 1, 2].map((j): Pt => {
      const v = surface.indices[t + j];
      const [x, y, z] = [P[3 * v] - length / 2, P[3 * v + 1], P[3 * v + 2] - zMid];
      return [x * c - y * s, -((x * s + y * c) * sp + z * cp)];
    });
    const area = shoelace(tri);
    if (area > 0) out.push(tri);
    else if (area < 0) out.push([tri[0], tri[2], tri[1]]);
  }
  return out;
}

/** Every mesh cell the solid misses lies within two cells of a solid cell, and every solid cell off the mesh within two
 * cells of a mesh cell: the fill matches the 3D page's surface to within 4 mm. */
function expectMatchesMesh(surface: BoardSurface, model: WireModel, length: number, yaw: number, pitch: number) {
  const fill = raster(piecesOf(projectWire(model, yaw, pitch).solid));
  const mesh = raster(meshOnScreen(surface, length, yaw, pitch));
  expect(mesh.size).toBeGreaterThan(1000);
  const missed = [...mesh].filter((k) => !fill.has(k) && !near(fill, k, 2)).length;
  const strayed = [...fill].filter((k) => !mesh.has(k) && !near(mesh, k, 2)).length;
  expect({ yaw, pitch, missed, strayed }).toEqual({ yaw, pitch, missed: 0, strayed: 0 });
}

describe("the fill against the 3D page's full surface (quick 261212-w0v)", { timeout: 60_000 }, () => {
  const FOUR: [string, number, number][] = TURNS.filter(([name]) => ["the opening", "the founder's", "side-on", "from below"].includes(name));

  it("the Shortboard, from all seven turns", () => {
    const { surface, model, length } = realBoard(fieldsOf(phase16Boards(), "shortboard|asis|hard"));
    for (const [, yaw, pitch] of TURNS) expectMatchesMesh(surface, model, length, yaw, pitch);
  });

  it("the Fish: its swallow's notch stays open", () => {
    const { surface, model, length } = realBoard(fieldsOf(phase16Boards(), "fish|asis|hard"));
    expect(surface.rings.some((ring) => ring.pieces.length === 2)).toBe(true);
    for (const [, yaw, pitch] of FOUR) expectMatchesMesh(surface, model, length, yaw, pitch);
  });

  it("a Shortboard with two wings: the wings' steps are followed", () => {
    const { surface, model, length } = realBoard(fieldsOf(phase16WingBoards(), "wing|shortboard|two"));
    expect(surface.rings.some((ring) => ring.wingTake > 0)).toBe(true);
    for (const [, yaw, pitch] of FOUR) expectMatchesMesh(surface, model, length, yaw, pitch);
  });

  it("a channelled Fish whose loft leaves a span undrawn: the empty span is not bridged", () => {
    const { surface, model, length } = realBoard(fieldsOf(phase17ChannelBoards(), "fish|hard|rolled-vee|8"));
    expect(surface.undrawnSpans).toContain(0);
    for (const [, yaw, pitch] of FOUR) expectMatchesMesh(surface, model, length, yaw, pitch);
  });
});

describe("the skin never bridges a span the loft leaves undrawn (quick 261212-w0v)", () => {
  it("a made-up surface of four rings, the middle span undrawn: four sheets of two rows, none across the gap", () => {
    const positions: number[] = [];
    const rings: SurfaceRing[] = [0, 100, 200, 300].map((station, i) => {
      positions.push(station, 0, 10, station, 50, 5, station, 0, 0, station, -50, 5);
      const first = 4 * i;
      return {
        station: mm(station),
        pieces: [{ first, count: 4, inner: mm(0) }],
        bottomEdge: [],
        sharpness: 1,
        walls: null,
        isSlice: false,
        right: [first, first + 1, first + 2],
        left: [first, first + 3, first + 2],
        wingTake: mm(0),
      };
    });
    const surface = { positions: new Float64Array(positions), indices: new Uint32Array(0), faceKinds: new Uint8Array(0), rings, undrawnSpans: [1] };
    const empty = { ringStations: [], rings: [], deck: [], bottom: [], outline: [] };
    const neverAsked = () => {
      throw new Error("no line, so no facing is asked");
    };
    const { skin } = wireModel(surface, empty, [], 300, neverAsked);
    expect(skin).toHaveLength(4);
    for (const sheet of skin) {
      expect(sheet).toHaveLength(2);
      const xs = sheet.map((row) => row[0][0]);
      expect(xs.includes(-50) && xs.includes(50)).toBe(false);
    }
  });
});

describe("the fill stays light enough to redraw on every frame of a drag (quick 261212-w0v)", { timeout: 60_000 }, () => {
  const corners = (model: WireModel) => (projectWire(model, WIRE_OPENING.yaw, WIRE_OPENING.pitch).solid.match(/-?\d+ -?\d+/g) ?? []).length;

  it("a 12-foot Longboard and a Longboard with two wings each draw fewer than 25,000 corners", () => {
    const twelve = fieldsOf(phase16Boards(), "longboard|asis|soft");
    const stretched = { ...twelve, outline: { ...twelve.outline, length: inchesToMm(144) } };
    for (const fields of [stretched, fieldsOf(phase16WingBoards(), "wing|longboard|two")]) {
      const n = corners(realBoard(fields).model);
      expect(n).toBeGreaterThan(1000);
      expect(n).toBeLessThan(25_000);
    }
  });
});

/** A piece of a line: two neighbouring points, keyed the same whichever way round. */
type Piece = [Vec3, Vec3];
const pieceKey = ([a, b]: Piece) => [a.join(","), b.join(",")].sort().join("|");
const piecesOfRuns = (runs: readonly Vec3[][]): Piece[] => runs.flatMap((run) => run.slice(1).map((p, j): Piece => [run[j], p]));
const piecesOfLine = (points: readonly Vec3[]): Piece[] => points.slice(1).map((p, j): Piece => [points[j], p]);

/**
 * The rule before the founder's ruling of 2026-12-13, rebuilt here to compare against: each ring was cut at its own
 * mid-height; from above a ring's piece was on top when both its ends were at or above the mid-height (a piece crossing it
 * never was) and every deck long line's piece was; from below a ring's piece when both were below it and every bottom
 * long line's. (The ring's closing piece, a few millimetres across the deck's stringer, counts as the deck's here: the
 * old drawing left that one step open.)
 */
function oldOnTop(model: WireModel, above: boolean): Set<string> {
  const keys = new Set<string>();
  for (const ring of model.rings) {
    const zs = ring.points.map((p) => p[2]);
    const mid = (Math.min(...zs) + Math.max(...zs)) / 2;
    for (const piece of piecesOfLine(ring.points)) {
      if (above ? piece.every((p) => p[2] >= mid) : piece.every((p) => p[2] < mid)) keys.add(pieceKey(piece));
    }
  }
  for (const l of above ? model.deck : model.bottom) for (const piece of piecesOfLine(l.points)) keys.add(pieceKey(piece));
  return keys;
}

/** How far across the ring nearest this x reaches: the half-width W the rail's pieces are measured against. */
function halfWidthNear(model: WireModel, x: number): number {
  let best = model.rings[0];
  for (const ring of model.rings) if (Math.abs(ring.points[0][0] - x) < Math.abs(best.points[0][0] - x)) best = ring;
  return Math.max(...best.points.map((p) => Math.abs(p[1])));
}

describe("lines all the way down: each piece drawn over the fill where the board faces the eye (quick 261212-w0v)", { timeout: 120_000 }, () => {
  const boards = [
    { name: "the Shortboard", ...realBoard(fieldsOf(phase16Boards(), "shortboard|asis|hard")) },
    { name: "the Fish", ...realBoard(fieldsOf(phase16Boards(), "fish|asis|hard")) },
    { name: "the channelled Fish", ...realBoard(fieldsOf(phase17ChannelBoards(), "fish|hard|rolled-vee|8")) },
  ];
  const awayFromTips = (length: number) => (piece: Piece) => piece.every((p) => Math.abs(p[0]) < length / 2 - inchesToMm(6));

  it("wireFaces and projectWire agree, run for run", () => {
    const { model } = boards[0];
    for (const [yaw, pitch] of [
      [WIRE_OPENING.yaw, WIRE_OPENING.pitch],
      [0, 0],
    ]) {
      const faces = wireFaces(model, yaw, pitch);
      const picture = projectWire(model, yaw, pitch);
      expect(faces.near.length).toBeGreaterThan(0);
      expect(picture.near.split("M").length - 1).toBe(faces.near.length);
      expect(picture.far.split("M").length - 1).toBe(faces.far.length);
    }
  });

  it("at level, every ring in the middle half runs down the near rail below its own mid-height", () => {
    for (const { name, model, length } of boards.slice(0, 2)) {
      const near = piecesOfRuns(wireFaces(model, 0, 0).near);
      const middle = model.rings.filter((ring) => Math.abs(ring.points[0][0]) < length / 4);
      expect(middle.length).toBeGreaterThan(10);
      const short = middle.filter((ring) => {
        const x = ring.points[0][0];
        const zs = ring.points.map((p) => p[2]);
        const mid = (Math.min(...zs) + Math.max(...zs)) / 2;
        return !near.some((piece) => piece.every((p) => p[0] === x && p[1] < 0 && p[2] < mid));
      });
      expect({ name, short: short.map((ring) => ring.points[0][0]) }).toEqual({ name, short: [] });
    }
  });

  it("at level, nothing from the far rail is drawn over the fill", () => {
    for (const { name, model, length } of boards) {
      const stray = piecesOfRuns(wireFaces(model, 0, 0).near)
        .filter(awayFromTips(length))
        .filter((piece) => piece.every((p) => p[1] >= 0.9 * halfWidthNear(model, p[0])));
      expect({ name, stray }).toEqual({ name, stray: [] });
    }
  });

  it("from above as it opens, every line drawn on top before still is, and the only new ones are on the near rail", () => {
    for (const { name, model, length } of boards) {
      const near = piecesOfRuns(wireFaces(model, WIRE_OPENING.yaw, WIRE_OPENING.pitch).near).filter(awayFromTips(length));
      const nearKeys = new Set(near.map(pieceKey));
      const old = oldOnTop(model, true);
      const oldAway = [...model.rings, ...model.deck]
        .flatMap((l) => piecesOfLine(l.points))
        .filter(awayFromTips(length))
        .filter((piece) => old.has(pieceKey(piece)));
      const lost = oldAway.filter((piece) => !nearKeys.has(pieceKey(piece)));
      expect({ name, lost }).toEqual({ name, lost: [] });
      const gained = near.filter((piece) => !old.has(pieceKey(piece)));
      const offRail = gained.filter((piece) => !piece.every((p) => p[1] <= -0.85 * halfWidthNear(model, p[0])));
      expect({ name, offRail }).toEqual({ name, offRail: [] });
    }
  });

  it("from below, the mirror: only the far rail's turned-away pieces are lost, and only the near rail's are new", () => {
    for (const { name, model, length } of boards) {
      const near = piecesOfRuns(wireFaces(model, -0.5, -0.62).near).filter(awayFromTips(length));
      const nearKeys = new Set(near.map(pieceKey));
      const old = oldOnTop(model, false);
      const oldAway = [...model.rings, ...model.bottom]
        .flatMap((l) => piecesOfLine(l.points))
        .filter(awayFromTips(length))
        .filter((piece) => old.has(pieceKey(piece)));
      const lost = oldAway.filter((piece) => !nearKeys.has(pieceKey(piece)));
      const lostInside = lost.filter((piece) => !piece.every((p) => p[1] >= 0.8 * halfWidthNear(model, p[0])));
      expect({ name, lostInside }).toEqual({ name, lostInside: [] });
      const gained = near.filter((piece) => !old.has(pieceKey(piece)));
      const offRail = gained.filter((piece) => !piece.every((p) => p[1] <= -0.85 * halfWidthNear(model, p[0])));
      expect({ name, offRail }).toEqual({ name, offRail: [] });
    }
  });
});

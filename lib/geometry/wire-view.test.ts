import { describe, expect, it } from "vitest";
import { buildBoardSurface, wireLines, type BoardSurface, type Vec3 } from "./board-surface";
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
import { phase16Boards } from "./__fixtures__/phase16-boards";
import { dragWireView, projectWire, wireModel, WIRE_OPENING, WIRE_PITCH_MOST, type WireModel } from "./wire-view";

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
  return { surface, model: wireModel(surface, wireLines(surface), [], length), length };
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

/** A made-up board: a deck line above a bottom line, a closed outline and one fin. */
const model: WireModel = {
  length: 1800,
  deck: [
    [
      [-900, 0, 20],
      [900, 0, 20],
    ],
  ],
  bottom: [
    [
      [-900, 0, -20],
      [900, 0, -20],
    ],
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
  it("side-on with no turn, screen x is the board's own x and screen y is minus its height", () => {
    const side = projectWire(model, 0, 0);
    expect(side.near).toBe("M-900 -20L900 -20");
    expect(side.far).toBe("M-900 20L900 20");
    expect(side.outline).toBe("M-900 0L0 0L900 0L0 0Z");
    expect(side.fins).toEqual(["M-800 20L-700 20L-780 130Z"]);
  });

  it("from above the bottom is the far face and the fins lie behind the fill; from below the other way round", () => {
    const above = projectWire(model, 0, 0.6);
    expect(above.finsBehind).toBe(true);
    expect(above.far).toBe(projectWire({ ...model, deck: [] }, 0, 0.6).far);
    const below = projectWire(model, 0, -0.6);
    expect(below.finsBehind).toBe(false);
    expect(below.far).toBe(projectWire({ ...model, bottom: [] }, 0, -0.6).far);
  });

  it("the box holds every point with a margin, and an empty model gets a unit box", () => {
    const side = projectWire(model, 0, 0).viewBox.split(" ").map(Number);
    expect(side[0]).toBeLessThan(-900);
    expect(side[0] + side[2]).toBeGreaterThan(900);
    const turned = projectWire(model, WIRE_OPENING.yaw, WIRE_OPENING.pitch).viewBox.split(" ").map(Number);
    expect(turned.every(Number.isFinite)).toBe(true);
    expect(turned[2]).toBeGreaterThan(0);
    expect(turned[3]).toBeGreaterThan(0);
    expect(projectWire({ length: 0, deck: [], bottom: [], outline: [], skin: [], fins: [] }, 0, 0).viewBox).toBe("0 0 1 1");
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

describe("the real Shortboard's skin and solid (quick 261212-w0v)", () => {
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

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
import { cameraAxes, dragTurn, GLIDE_MAX_SPEED, GLIDE_MS, quatConjugate, quatMultiply, releaseVelocity, rotateVec, turnAngle, type Quat } from "./view-3d";
import * as wireView from "./wire-view";
import {
  dragWireTurn,
  projectWire,
  wireEye,
  wireFaces,
  wireGlideTurn,
  wireModel,
  wireReleaseVelocity,
  wireScreenOf,
  wireTurnAt,
  wireTurnText,
  WIRE_OPENING,
  WIRE_SCREEN_AXES,
  type WireLine,
  type WireModel,
} from "./wire-view";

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

/** The seven views every real board is seen from, by the drawing's old two numbers (a turn about the board's upright, then a
 * tip): the opening, the founder's (tipped toward level), side-on, end-on, from below, an oblique turn and the steepest tip. */
const OLD_VIEWS: [string, number, number][] = [
  ["the opening", -0.5, 0.62],
  ["the founder's", -0.5, 0.02],
  ["side-on", 0, 0],
  ["end-on", Math.PI / 2, 0],
  ["from below", -0.5, -0.62],
  ["oblique", 1, 0.3],
  ["steepest", 2, 1.25],
];

/** The same seven views as turns of the board (quick 261213-3ah). */
const TURNS: [string, Quat][] = OLD_VIEWS.map(([name, yaw, pitch]) => [name, wireTurnAt(yaw, pitch)]);

/** The apex outline as the picture draws it, in screen millimetres. */
const outlineOnScreen = (model: WireModel, turn: Quat): Pt[] => piecesOf(projectWire(model, turn).outline)[0];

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

describe("projectWire — the wire drawing seen at a turn", () => {
  it("side-on with no turn, screen x is the board's own x and screen y is minus its height; a line seen edge-on is far", () => {
    const side = projectWire(model, wireTurnAt(0, 0));
    expect(side.near).toBe("");
    expect(side.far).toBe("M-900 -20L900 -20M-900 20L900 20");
    expect(side.outline).toBe("M-900 0L0 0L900 0L0 0Z");
    expect(side.fins).toEqual(["M-800 20L-700 20L-780 130Z"]);
  });

  it("from above the deck's line faces the eye and the fins lie behind the fill; from below the other way round", () => {
    const [fromAbove, fromBelow] = [wireTurnAt(0, 0.6), wireTurnAt(0, -0.6)];
    const above = projectWire(model, fromAbove);
    expect(above.finsBehind).toBe(true);
    expect(above.near).toBe(projectWire({ ...model, bottom: [] }, fromAbove).near);
    expect(above.far).toBe(projectWire({ ...model, deck: [] }, fromAbove).far);
    expect(above.near).not.toBe("");
    expect(above.far).not.toBe("");
    const below = projectWire(model, fromBelow);
    expect(below.finsBehind).toBe(false);
    expect(below.near).toBe(projectWire({ ...model, deck: [] }, fromBelow).near);
    expect(below.far).toBe(projectWire({ ...model, bottom: [] }, fromBelow).far);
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
    const near = (hollow: number, pitch: number) => wireFaces(facingTheEye(hollow), wireTurnAt(0, pitch)).near.length;
    expect([near(0, 0.6), near(0, -0.6)]).toEqual([1, 1]);
    expect([near(-1, 0.6), near(-1, -0.6)]).toEqual([0, 1]);
    expect([near(1, 0.6), near(1, -0.6)]).toEqual([1, 0]);
  });

  it("the box holds every point with a margin, and an empty model gets a unit box", () => {
    const side = projectWire(model, wireTurnAt(0, 0)).viewBox.split(" ").map(Number);
    expect(side[0]).toBeLessThan(-900);
    expect(side[0] + side[2]).toBeGreaterThan(900);
    const turned = projectWire(model, WIRE_OPENING).viewBox.split(" ").map(Number);
    expect(turned.every(Number.isFinite)).toBe(true);
    expect(turned[2]).toBeGreaterThan(0);
    expect(turned[3]).toBeGreaterThan(0);
    expect(projectWire({ length: 0, rings: [], deck: [], bottom: [], outline: [], skin: [], fins: [] }, wireTurnAt(0, 0)).viewBox).toBe("0 0 1 1");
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
    expect(projectWire(model, wireTurnAt(0, 0)).solid).toBe("");
    expect(projectWire(model, WIRE_OPENING).solid).toBe("");
  });

  it("side-on, a flat patch is one 4-corner piece wound the positive way", () => {
    const pieces = piecesOf(projectWire(flat, wireTurnAt(0, 0)).solid);
    expect(pieces).toHaveLength(1);
    expect(pieces[0]).toHaveLength(4);
    expect(shoelace(pieces[0])).toBe(72_000);
  });

  it("seen exactly edge-on, the patch draws nothing", () => {
    expect(projectWire(flat, wireTurnAt(Math.PI / 2, 0)).solid).toBe("");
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
    const pieces = piecesOf(projectWire(bowtie, wireTurnAt(0, 0)).solid);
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
    const side = raster(piecesOf(projectWire(model, wireTurnAt(0, 0)).solid)).size * CELL * CELL;
    expect(Math.abs(side / profile - 1)).toBeLessThan(0.03);
    const foundersView = wireTurnAt(-0.5, 0.02);
    const founders = raster(piecesOf(projectWire(model, foundersView).solid)).size * CELL * CELL;
    expect(founders).toBeGreaterThan(4 * Math.abs(shoelace(outlineOnScreen(model, foundersView))));
  });

  it("from every turn, every piece has 3 or 4 corners and is wound the positive way, a 4-corner one at every corner", () => {
    for (const [, view] of TURNS) {
      const pieces = piecesOf(projectWire(model, view).solid);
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
    for (const turn of [WIRE_OPENING, wireTurnAt(-0.5, 0.02)]) {
      const [withSkin, without] = [projectWire(model, turn), projectWire(bare, turn)];
      expect(withSkin.solid).not.toBe("");
      expect(without.solid).toBe("");
      for (const key of ["far", "near", "outline", "fins", "finsBehind", "viewBox"] as const) expect(withSkin[key]).toEqual(without[key]);
    }
  });

  it("from above and from below, the fill covers everything inside the rail's apex", () => {
    for (const turn of [WIRE_OPENING, wireTurnAt(-0.5, -0.62)]) {
      const cells = raster(piecesOf(projectWire(model, turn).solid));
      const loop = outlineOnScreen(model, turn);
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

/** A quaternion's turn read back as an axis and an angle (view-3d.test.ts's own pattern). */
function axisAngle(q: Quat): { axis: Vec3; angle: number } {
  const [x, y, z, w] = q[3] < 0 ? q.map((v) => -v) : q;
  const s = Math.hypot(x, y, z);
  return { axis: s > 0 ? [x / s, y / s, z / s] : [0, 0, 0], angle: 2 * Math.atan2(s, w) };
}

/** The same turn within `tol` a number, either way round: a quaternion and its negative turn a board identically. */
function expectSameTurn(a: Quat, b: Quat, tol = 1e-12) {
  const sign = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  a.forEach((v, i) => expect(Math.abs(v - sign * b[i])).toBeLessThanOrEqual(tol));
}

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

describe("the drawing held as a turn of the board, like the 3D page's (quick 261213-3ah)", () => {
  it("the seven old views as turns: the first is the opening, and no turn is side-on", () => {
    expect(TURNS[0][1]).toEqual(WIRE_OPENING);
    expect(wireTurnAt(0, 0)).toEqual([0, 0, 0, 1]);
  });

  it("every point lands where the old two-number view put it, and the eye is where it was, at all seven views", () => {
    // How the drawing projected before quick 261213-3ah: turned by the yaw about the board's upright, then tipped by the
    // pitch about the picture's left-right line.
    const oldScreen = (p: Vec3, yaw: number, pitch: number) => [
      p[0] * Math.cos(yaw) - p[1] * Math.sin(yaw),
      -((p[0] * Math.sin(yaw) + p[1] * Math.cos(yaw)) * Math.sin(pitch) + p[2] * Math.cos(pitch)),
    ];
    const oldEye = (yaw: number, pitch: number): Vec3 => [-Math.sin(yaw) * Math.cos(pitch), -Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch)];
    const steps = [0, 1, 2, 3, 4, 5, 6].map((i) => i / 6);
    for (const [, yaw, pitch] of OLD_VIEWS) {
      const turn = wireTurnAt(yaw, pitch);
      const screen = wireScreenOf(turn);
      for (const a of steps) {
        for (const b of steps) {
          for (const c of steps) {
            const p: Vec3 = [-1900 + 3800 * a, -400 + 800 * b, -120 + 240 * c];
            const [X, Y] = screen(p);
            const [oldX, oldY] = oldScreen(p, yaw, pitch);
            expect(Math.abs(X - oldX)).toBeLessThanOrEqual(1e-9);
            expect(Math.abs(Y - oldY)).toBeLessThanOrEqual(1e-9);
          }
        }
      }
      const eye = wireEye(turn);
      oldEye(yaw, pitch).forEach((v, i) => expect(Math.abs(eye[i] - v)).toBeLessThanOrEqual(1e-12));
      expect(eye[2] >= 0).toBe(pitch >= 0);
    }
  });

  it("the screen's frame is right-handed like the 3D page's: right × up is the way toward the eye", () => {
    const { right, up } = WIRE_SCREEN_AXES;
    cross(right, up).forEach((v, i) => expect(Math.abs(v - wireEye([0, 0, 0, 1])[i])).toBeLessThanOrEqual(1e-12));
    expect(wireEye([0, 0, 0, 1]).map((v) => v + 0)).toEqual([0, -1, 0]);
    const room = cameraAxes();
    cross(room.right, room.up).forEach((v, i) => expect(Math.abs(v - room.toCamera[i])).toBeLessThanOrEqual(1e-12));
  });

  it("a drag is the 3D page's own ball turn, given the drawing's screen axes", () => {
    const cases: [Quat, number, number, number][] = [
      [WIRE_OPENING, 37, -12, 400],
      [wireTurnAt(1, 0.3), -150, 80, 240],
      [WIRE_OPENING, Number.NaN, 5, 400],
      [WIRE_OPENING, 50, 50, 0],
    ];
    for (const [turn, dx, dy, short] of cases) expect(dragWireTurn(turn, dx, dy, short)).toEqual(dragTurn(turn, dx, dy, short, WIRE_SCREEN_AXES));
  });

  it("it grabs: the board's point nearest the eye moves right with a drag right and down with a drag down", () => {
    for (const turn of [[0, 0, 0, 1] as Quat, WIRE_OPENING]) {
      const nearest = wireEye(turn).map((v) => v * 100) as unknown as Vec3;
      const [x0, y0] = wireScreenOf(turn)(nearest);
      const [xr, yr] = wireScreenOf(dragWireTurn(turn, 10, 0, 400))(nearest);
      expect(xr).toBeGreaterThan(x0);
      expect(Math.abs(yr - y0)).toBeLessThanOrEqual(1e-9);
      const [xd, yd] = wireScreenOf(dragWireTurn(turn, 0, 10, 400))(nearest);
      expect(yd).toBeGreaterThan(y0);
      expect(Math.abs(xd - x0)).toBeLessThanOrEqual(1e-9);
    }
  });

  it("a drag of the shorter side across is half a turn about the upright; half of it down is a quarter turn about left-right", () => {
    const short = 380;
    const across = axisAngle(quatMultiply(dragWireTurn(WIRE_OPENING, short, 0, short), quatConjugate(WIRE_OPENING)));
    expect(Math.abs(across.angle - Math.PI)).toBeLessThanOrEqual(1e-12);
    across.axis.forEach((v, i) => expect(Math.abs(Math.abs(v) - [0, 0, 1][i])).toBeLessThanOrEqual(1e-12));
    const down = axisAngle(quatMultiply(dragWireTurn(WIRE_OPENING, 0, short / 2, short), quatConjugate(WIRE_OPENING)));
    expect(Math.abs(down.angle - Math.PI / 2)).toBeLessThanOrEqual(1e-12);
    down.axis.forEach((v, i) => expect(Math.abs(v - [1, 0, 0][i])).toBeLessThanOrEqual(1e-12));
  });

  it("dragging straight back brings back the opening turn, and the very same picture", () => {
    const back = dragWireTurn(dragWireTurn(WIRE_OPENING, 137, -42, 400), -137, 42, 400);
    expectSameTurn(back, WIRE_OPENING);
    const { model } = realBoard(fieldsOf(phase16Boards(), "shortboard|asis|hard"));
    const [was, now] = [projectWire(model, WIRE_OPENING), projectWire(model, back)];
    for (const key of ["far", "near", "solid", "outline", "fins", "finsBehind", "viewBox"] as const) expect(now[key]).toEqual(was[key]);
  }, 60_000);

  it("nothing stops the tip: a drag up turns the board over to show its bottom, and a drag down looks straight down on the deck", () => {
    const short = 400;
    const over = dragWireTurn(WIRE_OPENING, 0, -short / 2, short);
    expect(wireEye(over)[2]).toBeLessThan(0);
    const { model } = realBoard(fieldsOf(phase16Boards(), "shortboard|asis|hard"));
    expect(projectWire(model, over).finsBehind).toBe(false);
    const deck = wireEye(dragWireTurn(WIRE_OPENING, 0, ((Math.PI / 2 - 0.62) / Math.PI) * short, short));
    deck.forEach((v, i) => expect(Math.abs(v - [0, 0, 1][i])).toBeLessThanOrEqual(1e-9));
  }, 60_000);

  it("the frame fits each turn, as before the one-frame change: the box round that turn's rings, long lines, outline and fins, 4% of its width and 8% of its height either side (quick 261213-btk)", () => {
    const { model: real } = realBoard(fieldsOf(phase16Boards(), "shortboard|asis|hard"));
    const points = [...real.rings, ...real.deck, ...real.bottom].flatMap((l) => l.points).concat(real.outline, real.fins.flat());
    /** The frame the rule gives at a turn, worked out here from the points themselves. */
    const fitted = (turn: Quat) => {
      const screen = wireScreenOf(turn);
      const xs = points.map((p) => screen(p)[0]);
      const ys = points.map((p) => screen(p)[1]);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const [padX, padY] = [(x1 - x0) * 0.04, (y1 - y0) * 0.08];
      return [x0 - padX, y0 - padY, x1 - x0 + 2 * padX, y1 - y0 + 2 * padY].map((v) => Math.round(v));
    };
    const quarterRight = dragWireTurn(WIRE_OPENING, 200, 0, 400);
    for (const turn of [WIRE_OPENING, quarterRight, dragWireTurn(WIRE_OPENING, 0, 100, 400), dragWireTurn(WIRE_OPENING, 0, -80, 400)]) {
      expect(projectWire(real, turn).viewBox.split(" ").map(Number)).toEqual(fitted(turn));
    }
    // Turned a quarter about the picture's upright, the board is seen nearly end-on: a much narrower frame, at the very same
    // height, since that turn moves no point up or down.
    const [, openY, openW, openH] = projectWire(real, WIRE_OPENING).viewBox.split(" ").map(Number);
    const [, turnY, turnW, turnH] = projectWire(real, quarterRight).viewBox.split(" ").map(Number);
    expect(turnW).toBeLessThan(openW * 0.75);
    expect(Math.abs(turnY - openY)).toBeLessThanOrEqual(1);
    expect(Math.abs(turnH - openH)).toBeLessThanOrEqual(1);
  }, 60_000);

  it("reports a turn as four numbers to 1e-4, minus zero written 0", () => {
    expect(wireTurnText([0.12344, -0.00004, 1, -0.5])).toBe("0.1234 0 1 -0.5");
  });
});

describe("the glide on release, like the 3D page's (quick 261213-3ah)", () => {
  const samples = [
    { t: 0, x: 0, y: 0 },
    { t: 40, x: 60, y: 0 },
  ];

  it("the release's speed is the 3D page's recipe, given the drawing's screen axes", () => {
    expect(wireReleaseVelocity(samples, 40, 400)).toEqual(releaseVelocity(samples, 40, 400, WIRE_SCREEN_AXES));
    expect(wireReleaseVelocity(samples, 400, 400)).toBeNull();
  });

  it("a glide starts at the turn at release, and by GLIDE_MS has turned a third of the (capped) speed times GLIDE_MS", () => {
    const v = wireReleaseVelocity(samples, 40, 400)!;
    expect(wireGlideTurn(WIRE_OPENING, v, 0)).toEqual({ turn: WIRE_OPENING, done: false });
    const end = wireGlideTurn(WIRE_OPENING, v, GLIDE_MS);
    expect(end.done).toBe(true);
    const speed = Math.min(Math.hypot(...v), GLIDE_MAX_SPEED);
    expect(Math.abs(turnAngle(end.turn, WIRE_OPENING) - (speed * GLIDE_MS) / 3)).toBeLessThanOrEqual(1e-12);
  });

  it("a glide from a drag to the right keeps the board's point nearest the eye moving right", () => {
    const v = wireReleaseVelocity(samples, 40, 400)!;
    const nearest = wireEye(WIRE_OPENING).map((c) => c * 100) as unknown as Vec3;
    const xAt = (ms: number) => wireScreenOf(wireGlideTurn(WIRE_OPENING, v, ms).turn)(nearest)[0];
    expect(xAt(300)).toBeGreaterThan(xAt(0));
  });

  it("the module's runtime exports are exactly these", () => {
    expect(Object.keys(wireView).sort()).toEqual([
      "GLIDE_SAMPLE_MS",
      "WIRE_LINE_EVERY",
      "WIRE_OPENING",
      "WIRE_RING_EVERY",
      "WIRE_SCREEN_AXES",
      "WIRE_SKIN_RING_GAP",
      "WIRE_SKIN_TOLERANCE_MM",
      "dragWireTurn",
      "projectWire",
      "wireEye",
      "wireFaces",
      "wireGlideTurn",
      "wireModel",
      "wireReleaseVelocity",
      "wireScreenOf",
      "wireTurnAt",
      "wireTurnText",
    ]);
  });
});

/**
 * The 3D page's own full mesh seen from here: every triangle of the surface, centred as `wireModel` centres the board (on
 * its middle along its length and on its mid-height), wound the positive way on the screen, a triangle seen edge-on left out.
 */
function meshOnScreen(surface: BoardSurface, length: number, turn: Quat): Pt[][] {
  const P = surface.positions;
  let [zLow, zHigh] = [Infinity, -Infinity];
  for (let i = 2; i < P.length; i += 3) [zLow, zHigh] = [Math.min(zLow, P[i]), Math.max(zHigh, P[i])];
  const zMid = (zLow + zHigh) / 2;
  const out: Pt[][] = [];
  for (let t = 0; t < surface.indices.length; t += 3) {
    const tri = [0, 1, 2].map((j): Pt => {
      const v = surface.indices[t + j];
      const turned = rotateVec(turn, [P[3 * v] - length / 2, P[3 * v + 1], P[3 * v + 2] - zMid]);
      return [turned[0], -turned[2]];
    });
    const area = shoelace(tri);
    if (area > 0) out.push(tri);
    else if (area < 0) out.push([tri[0], tri[2], tri[1]]);
  }
  return out;
}

/** Every mesh cell the solid misses lies within two cells of a solid cell, and every solid cell off the mesh within two
 * cells of a mesh cell: the fill matches the 3D page's surface to within 4 mm. */
function expectMatchesMesh(surface: BoardSurface, model: WireModel, length: number, turn: Quat) {
  const fill = raster(piecesOf(projectWire(model, turn).solid));
  const mesh = raster(meshOnScreen(surface, length, turn));
  expect(mesh.size).toBeGreaterThan(1000);
  const missed = [...mesh].filter((k) => !fill.has(k) && !near(fill, k, 2)).length;
  const strayed = [...fill].filter((k) => !mesh.has(k) && !near(mesh, k, 2)).length;
  const view = wireTurnText(turn);
  expect({ view, missed, strayed }).toEqual({ view, missed: 0, strayed: 0 });
}

describe("the fill against the 3D page's full surface (quick 261212-w0v)", { timeout: 60_000 }, () => {
  const FOUR: [string, Quat][] = TURNS.filter(([name]) => ["the opening", "the founder's", "side-on", "from below"].includes(name));

  it("the Shortboard, from all seven turns", () => {
    const { surface, model, length } = realBoard(fieldsOf(phase16Boards(), "shortboard|asis|hard"));
    for (const [, turn] of TURNS) expectMatchesMesh(surface, model, length, turn);
  });

  it("the Fish: its swallow's notch stays open", () => {
    const { surface, model, length } = realBoard(fieldsOf(phase16Boards(), "fish|asis|hard"));
    expect(surface.rings.some((ring) => ring.pieces.length === 2)).toBe(true);
    for (const [, turn] of FOUR) expectMatchesMesh(surface, model, length, turn);
  });

  it("a Shortboard with two wings: the wings' steps are followed", () => {
    const { surface, model, length } = realBoard(fieldsOf(phase16WingBoards(), "wing|shortboard|two"));
    expect(surface.rings.some((ring) => ring.wingTake > 0)).toBe(true);
    for (const [, turn] of FOUR) expectMatchesMesh(surface, model, length, turn);
  });

  it("a channelled Fish whose loft leaves a span undrawn: the empty span is not bridged", () => {
    const { surface, model, length } = realBoard(fieldsOf(phase17ChannelBoards(), "fish|hard|rolled-vee|8"));
    expect(surface.undrawnSpans).toContain(0);
    for (const [, turn] of FOUR) expectMatchesMesh(surface, model, length, turn);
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
  const corners = (model: WireModel) => (projectWire(model, WIRE_OPENING).solid.match(/-?\d+ -?\d+/g) ?? []).length;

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
    for (const turn of [WIRE_OPENING, wireTurnAt(0, 0)]) {
      const faces = wireFaces(model, turn);
      const picture = projectWire(model, turn);
      expect(faces.near.length).toBeGreaterThan(0);
      expect(picture.near.split("M").length - 1).toBe(faces.near.length);
      expect(picture.far.split("M").length - 1).toBe(faces.far.length);
    }
  });

  it("at level, every ring in the middle half runs down the near rail below its own mid-height", () => {
    for (const { name, model, length } of boards.slice(0, 2)) {
      const near = piecesOfRuns(wireFaces(model, wireTurnAt(0, 0)).near);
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
      const stray = piecesOfRuns(wireFaces(model, wireTurnAt(0, 0)).near)
        .filter(awayFromTips(length))
        .filter((piece) => piece.every((p) => p[1] >= 0.9 * halfWidthNear(model, p[0])));
      expect({ name, stray }).toEqual({ name, stray: [] });
    }
  });

  it("from above as it opens, every line drawn on top before still is, and the only new ones are on the near rail", () => {
    for (const { name, model, length } of boards) {
      const near = piecesOfRuns(wireFaces(model, WIRE_OPENING).near).filter(awayFromTips(length));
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
      const near = piecesOfRuns(wireFaces(model, wireTurnAt(-0.5, -0.62)).near).filter(awayFromTips(length));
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

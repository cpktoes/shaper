/**
 * A board's wire drawing turned in the hand (the Community Board Shop's 3D preview; sketch 024, rounds five and sixteen): the
 * 3D page's own wire lines (`wireLines`) and fins (`placedFins`), thinned for a small picture, and projected onto the screen
 * for a turn about the board's upright axis (yaw) and a tip toward or away from the eye (pitch). One SVG, no WebGL.
 *
 * The fill is the board's whole skin (quick 261212-w0v), so the board reads solid from any turn and tip. Each piece of each
 * line is drawn over the fill where the board's skin there faces the eye, and under it otherwise, so at level the rings run
 * all the way down the near rail (the founder, 2026-12-13: "yes, add lines all the way down too"); a channel's or a
 * concave's pieces only from their own side. The fins lie behind the fill from above and at level, in front from below.
 *
 * Pure (CLAUDE.md Rule 1): no React, browser or database import.
 */

import type { BoardSurface, Vec3, WireLines } from "./board-surface";
import type { PlacedFin } from "./fin-outline";
import { SECTION_POINTS } from "./finished-rail";
import type { FacingAt } from "./wire-facing";

/**
 * One wire line as the drawing turns it: its points as drawn (centred, to a tenth of a millimetre); at each, the skin's
 * outward normal (to a hundredth) and `hollow` — 0 on the section's outer hull, 1 in a hollow on the deck's side (a deck
 * concave), −1 on the bottom's (a channel, a concave).
 */
export interface WireLine {
  points: Vec3[];
  normals: Vec3[];
  hollow: number[];
}

/** The thinned wire model: board millimetres, x along the board from its middle, y across, z up from mid-height. */
export interface WireModel {
  length: number;
  /**
   * The rings across the board, each whole round the board and closed by repeating its first point — except the two
   * loops at a swallow's notch station, left open so the notch's wall is not drawn.
   */
  rings: WireLine[];
  /** The long lines on the deck. */
  deck: WireLine[];
  /** The long lines on the bottom. */
  bottom: WireLine[];
  /** The rail's apex, right round the board, closed. */
  outline: Vec3[];
  /** Each fin's outline, stood on the bottom. */
  fins: Vec3[][];
  /**
   * The board's skin, for the fill that makes it read solid (quick 261212-w0v): sheets of rows — the right half's sheet,
   * then the left's, split wherever the loft leaves a span undrawn. Each row is one kept ring's half-section, every row
   * the same slots (inside edge on the deck, round the rail, to the inside edge on the bottom), so the patch between two
   * neighbouring rows and two neighbouring slots is a piece of the board's surface. Rows run from the tail's end to the
   * nose's tip.
   */
  skin: Vec3[][][];
}

/** Every `n`th point of a line, and always its last. */
function every<T>(line: readonly T[], n: number): T[] {
  return line.filter((_, i) => i % n === 0 || i === line.length - 1);
}

/** Every 4th point round a ring and every 2nd along a long line (sketch 024's thinning): enough for a 760-dot picture. */
export const WIRE_RING_EVERY = 4;
export const WIRE_LINE_EVERY = 2;

/** The skin's kept rings are never more than this many of the surface's rings apart (about 2 inches). */
export const WIRE_SKIN_RING_GAP = 4;
/** A ring is skipped only when its width, its highest point and its lowest all lie this close to the straight line
 * between the kept rings either side of it, in millimetres. */
export const WIRE_SKIN_TOLERANCE_MM = 0.5;

/** A tenth of a millimetre: plenty for a picture, and a small message from the background worker. */
const tenth = (v: number) => Math.round(v * 10) / 10;

/** A hundredth: plenty for which way a piece of skin faces. */
const hundredth = (v: number) => Math.round(v * 100) / 100;

/**
 * The wire model from the 3D page's own surface and fins: thinned, centred on the board's middle along its length and on
 * its mid-height, every line's points carrying the skin's facing there (`facing`, from `surfaceFacing`, built beside the
 * surface in the background worker). Each fin is placed from its leading root along its base and down square to the
 * bottom (`n = (tan tilt, 0, -1)` normalised), as the 3D page stands it.
 */
export function wireModel(
  surface: Pick<BoardSurface, "positions" | "rings" | "undrawnSpans">,
  lines: WireLines,
  fins: readonly PlacedFin[],
  length: number,
  facing: FacingAt,
): WireModel {
  let zLow = Infinity;
  let zHigh = -Infinity;
  for (let i = 2; i < surface.positions.length; i += 3) {
    zLow = Math.min(zLow, surface.positions[i]);
    zHigh = Math.max(zHigh, surface.positions[i]);
  }
  const zMid = Number.isFinite(zLow) ? (zLow + zHigh) / 2 : 0;
  const at = (p: readonly number[]): Vec3 => [tenth(p[0] - length / 2), tenth(p[1]), tenth(p[2] - zMid)];

  const wire = (points: readonly Vec3[]): WireLine => {
    const facings = points.map((p) => facing(p));
    return {
      points: points.map(at),
      normals: facings.map(({ normal }) => [hundredth(normal[0]), hundredth(normal[1]), hundredth(normal[2])]),
      hollow: facings.map(({ hollow }) => hollow),
    };
  };
  // A swallow's notch station gives two loops, one per prong, whose first points share one x: they stay open.
  const atNotch = (i: number) =>
    [i - 1, i + 1].some((j) => j >= 0 && j < lines.rings.length && lines.rings[j].length > 0 && lines.rings[i].length > 0 && lines.rings[j][0][0] === lines.rings[i][0][0]);
  const rings = lines.rings.map((ring, i) => {
    const thinned = every(ring, WIRE_RING_EVERY);
    return wire(thinned.length > 1 && !atNotch(i) ? [...thinned, thinned[0]] : thinned);
  });

  const finLines = fins.map((fin) => {
    const m = Math.tan(fin.tiltRad);
    const k = 1 / Math.sqrt(1 + m * m);
    const base = fin.outline.base;
    const run = [(fin.trailing[0] - fin.leading[0]) / base, (fin.trailing[1] - fin.leading[1]) / base];
    return every(fin.outline.points, WIRE_LINE_EVERY).map(({ u, v }) =>
      at([fin.leading[0] + run[0] * u + m * k * v, fin.leading[1] + run[1] * u, fin.leading[2] - k * v]),
    );
  });

  return {
    length,
    rings,
    deck: lines.deck.map((line) => wire(every(line, WIRE_LINE_EVERY))),
    bottom: lines.bottom.map((line) => wire(every(line, WIRE_LINE_EVERY))),
    outline: every(lines.outline, WIRE_LINE_EVERY).map(at),
    fins: finLines,
    skin: wireSkin(surface, at),
  };
}

/**
 * The board's skin from the surface's own rings (quick 261212-w0v), thinned for a small picture: every
 * `WIRE_RING_EVERY`th slot of a half plus the rail's apex, the bottom edge and the last slot; and the rings kept where the
 * board's width, top or bottom bends — never more than `WIRE_SKIN_RING_GAP` apart, always the tips, where a swallow's
 * notch begins and ends, and both rings of a span the loft leaves undrawn. A sheet ends at an undrawn span, so no patch
 * bridges foam that is not there.
 */
function wireSkin(surface: Pick<BoardSurface, "positions" | "rings" | "undrawnSpans">, at: (p: readonly number[]) => Vec3): Vec3[][][] {
  const { positions, rings } = surface;
  if (rings.length < 2) return [];
  const vertex = (v: number) => at([positions[3 * v], positions[3 * v + 1], positions[3 * v + 2]]);

  const half = rings[0].right.length;
  const apex = SECTION_POINTS.deck - 1;
  const edge = SECTION_POINTS.deck + SECTION_POINTS.rail - 2;
  const slots = Array.from({ length: half }, (_, k) => k).filter(
    (k) => k % WIRE_RING_EVERY === 0 || k === apex || k === edge || k === half - 1,
  );

  const undrawn = new Set(surface.undrawnSpans);
  const last = rings.length - 1;
  const always = rings.map(
    (ring, i) =>
      i === 0 ||
      i === last ||
      (i > 0 && ring.pieces.length !== rings[i - 1].pieces.length) ||
      (i < last && ring.pieces.length !== rings[i + 1].pieces.length) ||
      undrawn.has(i) ||
      undrawn.has(i - 1),
  );
  // Each ring's width, highest point and lowest point.
  const figures = rings.map((ring) => {
    let [width, high, low] = [0, -Infinity, Infinity];
    for (const piece of ring.pieces) {
      for (let k = 0; k < piece.count; k++) {
        const v = piece.first + k;
        width = Math.max(width, Math.abs(positions[3 * v + 1]));
        high = Math.max(high, positions[3 * v + 2]);
        low = Math.min(low, positions[3 * v + 2]);
      }
    }
    return [width, high, low];
  });
  // Whether every ring between `a` and `b` lies within the tolerance of the straight line between them, by station.
  const straight = (a: number, b: number) => {
    for (let j = a + 1; j < b; j++) {
      const t = (rings[j].station - rings[a].station) / (rings[b].station - rings[a].station);
      for (let q = 0; q < 3; q++) {
        if (Math.abs(figures[a][q] + (figures[b][q] - figures[a][q]) * t - figures[j][q]) > WIRE_SKIN_TOLERANCE_MM) return false;
      }
    }
    return true;
  };
  const kept = [0];
  for (let a = 0; a < last; ) {
    let b = a + 1;
    while (b < last && b + 1 - a <= WIRE_SKIN_RING_GAP && !always[b] && straight(a, b + 1)) b++;
    kept.push(b);
    a = b;
  }

  const sheets: Vec3[][][] = [];
  for (const side of ["right", "left"] as const) {
    let sheet: Vec3[][] = [];
    let previous = -1;
    for (const i of kept) {
      if (previous >= 0 && undrawn.has(previous)) {
        if (sheet.length > 1) sheets.push(sheet);
        sheet = [];
      }
      sheet.push(slots.map((k) => vertex(rings[i][side][k])));
      previous = i;
    }
    if (sheet.length > 1) sheets.push(sheet);
  }
  return sheets;
}

/** Where the wire drawing opens: turned a little, looked at from above (sketch 024). */
export const WIRE_OPENING = { yaw: -0.5, pitch: 0.62 } as const;
/** How far the board tips toward or away from the eye, either way. */
export const WIRE_PITCH_MOST = 1.25;
/** Radians of turn per dot dragged across, and of tip per dot dragged up or down. */
export const WIRE_YAW_PER_DOT = 0.01;
export const WIRE_PITCH_PER_DOT = 0.006;

/** A drag of `dx`, `dy` dots applied to a view: the yaw turns freely, the pitch stops at ±1.25. */
export function dragWireView(view: { yaw: number; pitch: number }, dx: number, dy: number): { yaw: number; pitch: number } {
  return {
    yaw: view.yaw + dx * WIRE_YAW_PER_DOT,
    pitch: Math.max(-WIRE_PITCH_MOST, Math.min(WIRE_PITCH_MOST, view.pitch - dy * WIRE_PITCH_PER_DOT)),
  };
}

/** The projected picture: path data in screen millimetres, in the order they are painted, and the box round them. */
export interface WireProjection {
  /** The lines' pieces where the board's skin is turned away from the eye (or seen exactly edge-on): drawn first, under the
   * fill. */
  far: string;
  /** The fins, each a closed path. */
  fins: string[];
  /** True when the fins lie behind the board's fill (looking from above): drawn after the far lines, before the fill. */
  finsBehind: boolean;
  /**
   * The board's whole skin seen from here, filled to hide the far face (quick 261212-w0v). Every patch is wound the same
   * way on the screen, so the nonzero fill joins them and none cancels another; a patch that turns both ways on the screen
   * goes in as its two triangles.
   */
  solid: string;
  /** The rail's apex, closed: stroked on top. */
  outline: string;
  /** The lines' pieces where the board's skin faces the eye, drawn over the fill — all the way down the near rail at level;
   * a channel's or a concave's only from its own side. */
  near: string;
  viewBox: string;
}

/**
 * Each line split into runs where the board's skin faces the eye (`near`, drawn over the fill) and where it does not
 * (`far`, under it). `e = (−sin yaw·cos pitch, −cos yaw·cos pitch, sin pitch)` is the direction toward the eye in the
 * model's axes (`projectWire`'s screen x crossed with its screen up; at yaw 0 and pitch 0 it is −y, so the −y rail is
 * near). A piece — two neighbouring points — faces the eye when the sum of its ends' normals has a positive part along
 * `e`; exactly edge-on counts as turned away. Its hollow is its first end's if not 0, else its second's: a piece in a hollow
 * is near only from that hollow's own side (the deck's, 1, from above and at level; the bottom's, −1, from below), because
 * there the board can hide its own facing pieces behind the rail. Neighbouring pieces of one kind join into one run; runs
 * come rings first, then the deck's long lines, then the bottom's.
 */
export function wireFaces(model: WireModel, yaw: number, pitch: number): { near: Vec3[][]; far: Vec3[][] } {
  const ex = -Math.sin(yaw) * Math.cos(pitch);
  const ey = -Math.cos(yaw) * Math.cos(pitch);
  const ez = Math.sin(pitch);
  const shown = pitch >= 0 ? 1 : -1;
  const near: Vec3[][] = [];
  const far: Vec3[][] = [];
  const split = (line: WireLine) => {
    const { points, normals, hollow } = line;
    let run: Vec3[] | null = null;
    let runNear = false;
    for (let j = 0; j + 1 < points.length; j++) {
      const a = normals[j];
      const b = normals[j + 1];
      const facesEye = (a[0] + b[0]) * ex + (a[1] + b[1]) * ey + (a[2] + b[2]) * ez > 0;
      const h = hollow[j] !== 0 ? hollow[j] : hollow[j + 1];
      const isNear = facesEye && (h === 0 || h === shown);
      if (run !== null && runNear === isNear) run.push(points[j + 1]);
      else {
        run = [points[j], points[j + 1]];
        runNear = isNear;
        (isNear ? near : far).push(run);
      }
    }
  };
  for (const line of model.rings) split(line);
  for (const line of model.deck) split(line);
  for (const line of model.bottom) split(line);
  return { near, far };
}

/**
 * The model seen at a yaw and a pitch: each point turned about the upright axis by the yaw, then tipped by the pitch —
 * screen X is the turned x, screen Y is `-(y·sin pitch + z·cos pitch)` — and the box round everything, with a margin.
 */
export function projectWire(model: WireModel, yaw: number, pitch: number): WireProjection {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  const screenX = (p: Vec3) => p[0] * c - p[1] * s;
  const screenY = (p: Vec3) => -((p[0] * s + p[1] * c) * sp + p[2] * cp);
  const point = (p: Vec3) => {
    const X = screenX(p);
    const Y = screenY(p);
    x0 = Math.min(x0, X);
    x1 = Math.max(x1, X);
    y0 = Math.min(y0, Y);
    y1 = Math.max(y1, Y);
    return `${Math.round(X)} ${Math.round(Y)}`;
  };
  const path = (lines: readonly (readonly Vec3[])[]) => lines.filter((l) => l.length > 0).map((l) => `M${l.map(point).join("L")}`).join("");
  const above = pitch >= 0;
  const faces = wireFaces(model, yaw, pitch);
  const far = path(faces.far);
  const near = path(faces.near);
  const outline = model.outline.length > 0 ? `${path([model.outline])}Z` : "";
  const fins = model.fins.filter((f) => f.length > 0).map((f) => `${path([f])}Z`);
  // The skin's points never move the box: the picture is framed by its lines, as it always was.
  const solid = solidPath(model.skin, (p) => [Math.round(screenX(p)), Math.round(screenY(p))]);
  if (!Number.isFinite(x0)) return { far, fins, finsBehind: above, solid, outline, near, viewBox: "0 0 1 1" };
  const padX = (x1 - x0) * 0.04;
  const padY = (y1 - y0) * 0.08;
  const box = [x0 - padX, y0 - padY, x1 - x0 + 2 * padX, y1 - y0 + 2 * padY].map((v) => Math.round(v));
  return { far, fins, finsBehind: above, solid, outline, near, viewBox: box.join(" ") };
}

type ScreenPoint = readonly [number, number];

/** The turn at `b` on the way from `a` to `c`: positive one way round, negative the other, 0 in a straight line. */
const turnAt = (a: ScreenPoint, b: ScreenPoint, c: ScreenPoint) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);

/**
 * The skin's patches on the screen, each wound the positive way: a patch whose four corners all turn the same way is one
 * piece (reversed if they all turn the negative way); any other (a bowtie, or a dart near the silhouette) goes in as its
 * two triangles, each wound the positive way, and a triangle with no area goes in as nothing.
 */
function solidPath(skin: readonly (readonly (readonly Vec3[])[])[], project: (p: Vec3) => ScreenPoint): string {
  const out: string[] = [];
  const piece = (...corners: ScreenPoint[]) => out.push(`M${corners.map((q) => `${q[0]} ${q[1]}`).join("L")}Z`);
  const triangle = (a: ScreenPoint, b: ScreenPoint, d: ScreenPoint) => {
    const w = turnAt(a, b, d);
    if (w > 0) piece(a, b, d);
    else if (w < 0) piece(a, d, b);
  };
  for (const sheet of skin) {
    const rows = sheet.map((row) => row.map(project));
    for (let i = 0; i + 1 < rows.length; i++) {
      for (let k = 0; k + 1 < rows[i].length; k++) {
        const [a, b, c, d] = [rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]];
        const turns = [turnAt(d, a, b), turnAt(a, b, c), turnAt(b, c, d), turnAt(c, d, a)];
        if (turns.every((t) => t > 0)) piece(a, b, c, d);
        else if (turns.every((t) => t < 0)) piece(a, d, c, b);
        else {
          triangle(a, b, c);
          triangle(a, c, d);
        }
      }
    }
  }
  return out.join("");
}

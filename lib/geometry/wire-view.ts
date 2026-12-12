/**
 * A board's wire drawing turned in the hand (the Community Board Shop's 3D preview; sketch 024, rounds five and sixteen): the
 * 3D page's own wire lines (`wireLines`) and fins (`placedFins`), thinned for a small picture, and projected onto the screen
 * for a turn about the board's upright axis (yaw) and a tip toward or away from the eye (pitch). One SVG, no WebGL.
 *
 * The lines are split into the deck's and the bottom's, so the near face can be drawn over the far one: from above (pitch at
 * or over level) the bottom's lines and the fins lie behind the deck's fill; from below, the deck's do.
 *
 * Pure (CLAUDE.md Rule 1): no React, browser or database import.
 */

import type { BoardSurface, Vec3, WireLines } from "./board-surface";
import type { PlacedFin } from "./fin-outline";

/** The thinned wire model: board millimetres, x along the board from its middle, y across, z up from mid-height. */
export interface WireModel {
  length: number;
  /** The deck's lines: the upper halves of the rings and the long lines on the deck. */
  deck: Vec3[][];
  /** The bottom's: the lower halves of the rings and the long lines on the bottom. */
  bottom: Vec3[][];
  /** The rail's apex, right round the board, closed. */
  outline: Vec3[];
  /** Each fin's outline, stood on the bottom. */
  fins: Vec3[][];
}

/** Every `n`th point of a line, and always its last. */
function every<T>(line: readonly T[], n: number): T[] {
  return line.filter((_, i) => i % n === 0 || i === line.length - 1);
}

/** Every 4th point round a ring and every 2nd along a long line (sketch 024's thinning): enough for a 760-dot picture. */
export const WIRE_RING_EVERY = 4;
export const WIRE_LINE_EVERY = 2;

/** A tenth of a millimetre: plenty for a picture, and a small message from the background worker. */
const tenth = (v: number) => Math.round(v * 10) / 10;

/**
 * The wire model from the 3D page's own surface and fins: thinned, centred on the board's middle along its length and on
 * its mid-height, each ring split at its mid-height into a deck half and a bottom half. Each fin is placed from its leading
 * root along its base and down square to the bottom (`n = (tan tilt, 0, -1)` normalised), as the 3D page stands it.
 */
export function wireModel(surface: Pick<BoardSurface, "positions">, lines: WireLines, fins: readonly PlacedFin[], length: number): WireModel {
  let zLow = Infinity;
  let zHigh = -Infinity;
  for (let i = 2; i < surface.positions.length; i += 3) {
    zLow = Math.min(zLow, surface.positions[i]);
    zHigh = Math.max(zHigh, surface.positions[i]);
  }
  const zMid = Number.isFinite(zLow) ? (zLow + zHigh) / 2 : 0;
  const at = (p: readonly number[]): Vec3 => [tenth(p[0] - length / 2), tenth(p[1]), tenth(p[2] - zMid)];

  const deckHalves: Vec3[][] = [];
  const bottomHalves: Vec3[][] = [];
  for (const ring of lines.rings) {
    const thinned = every(ring, WIRE_RING_EVERY);
    let mid = 0;
    if (thinned.length > 0) {
      const zs = thinned.map((p) => p[2]);
      mid = (Math.min(...zs) + Math.max(...zs)) / 2;
    }
    let current: Vec3[] | null = null;
    let currentUp: boolean | null = null;
    for (const p of thinned) {
      const up = p[2] >= mid;
      if (up !== currentUp) {
        current = [];
        (up ? deckHalves : bottomHalves).push(current);
        currentUp = up;
      }
      current!.push(at(p));
    }
  }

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
    deck: [...deckHalves, ...lines.deck.map((line) => every(line, WIRE_LINE_EVERY).map(at))],
    bottom: [...bottomHalves, ...lines.bottom.map((line) => every(line, WIRE_LINE_EVERY).map(at))],
    outline: every(lines.outline, WIRE_LINE_EVERY).map(at),
    fins: finLines,
  };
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
  /** The far face's lines, drawn first. */
  far: string;
  /** The fins, each a closed path. */
  fins: string[];
  /** True when the fins lie behind the deck's fill (looking from above): drawn after the far lines, before the fill. */
  finsBehind: boolean;
  /** The rail's apex, closed: filled to hide the far face, then stroked on top. */
  outline: string;
  /** The near face's lines. */
  near: string;
  viewBox: string;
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
  const point = (p: Vec3) => {
    const X = p[0] * c - p[1] * s;
    const Y = -((p[0] * s + p[1] * c) * sp + p[2] * cp);
    x0 = Math.min(x0, X);
    x1 = Math.max(x1, X);
    y0 = Math.min(y0, Y);
    y1 = Math.max(y1, Y);
    return `${Math.round(X)} ${Math.round(Y)}`;
  };
  const path = (lines: readonly (readonly Vec3[])[]) => lines.filter((l) => l.length > 0).map((l) => `M${l.map(point).join("L")}`).join("");
  const above = pitch >= 0;
  const far = path(above ? model.bottom : model.deck);
  const near = path(above ? model.deck : model.bottom);
  const outline = model.outline.length > 0 ? `${path([model.outline])}Z` : "";
  const fins = model.fins.filter((f) => f.length > 0).map((f) => `${path([f])}Z`);
  if (!Number.isFinite(x0)) return { far, fins, finsBehind: above, outline, near, viewBox: "0 0 1 1" };
  const padX = (x1 - x0) * 0.04;
  const padY = (y1 - y0) * 0.08;
  const box = [x0 - padX, y0 - padY, x1 - x0 + 2 * padX, y1 - y0 + 2 * padY].map((v) => Math.round(v));
  return { far, fins, finsBehind: above, outline, near, viewBox: box.join(" ") };
}

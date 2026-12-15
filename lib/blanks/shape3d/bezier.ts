/**
 * Evaluating a Shape3D curve (Phase 22, D-05) — the cubic Bézier a maker's file stores — and reading
 * its height or half-width at any distance from the tail.
 *
 * Segment i runs from anchor i to anchor i + 1 through anchor i's OUTGOING handle (`tangents2[i]`) and
 * anchor i + 1's INCOMING handle (`tangents1[i + 1]`). The order matters: over every readable maker's
 * file this rule reproduces the file's own stated thickness within 0.005 cm, the swapped order misses
 * by up to 6 cm (22-RESEARCH.md Pattern 1).
 *
 * The curve is sampled densely into a polyline, and a value at a distance x is read off the polyline
 * as an ENVELOPE — the largest (outline, deck) or smallest (bottom) of every crossing of x — because on
 * some outlines the handles reach past the tips, so the curve doubles back on itself near a tip and x
 * alone does not pick one point.
 *
 * Pure: no file system, no React, browser or database import. Centimetres in, centimetres out.
 */
import type { Bezier3d, P3 } from "./scan";

/** Which coordinate to read: 0 = x along the board, 1 = y across it, 2 = z up. */
export type Axis = 0 | 1 | 2;

/** The fewest samples per segment the dense polyline accepts — finer is always allowed. */
export const MIN_SAMPLES_PER_SEGMENT = 64;

/**
 * The samples per segment the generator reads a maker's curve at, and the tests rebuild it at. 400,
 * not the 96 first planned: at 96 the straight pieces between samples stray from the maker's curve by
 * enough that the 0.05 mm thinning gate spends knots following the polyline's own corners (about a
 * fifth more width knots); from 400 up the knot count no longer moves, so the knots follow the maker's
 * curve and nothing else.
 */
export const SHAPE3D_SAMPLES_PER_SEGMENT = 400;

/** One coordinate of the cubic Bézier through p0..p3 at t in [0, 1] (the Bernstein form). */
export function evaluateSegment(p0: P3, p1: P3, p2: P3, p3: P3, t: number, axis: Axis): number {
  const u = 1 - t;
  return u * u * u * p0[axis] + 3 * u * u * t * p1[axis] + 3 * u * t * t * p2[axis] + t * t * t * p3[axis];
}

/**
 * The curve as a polyline: `samplesPerSegment` evenly spaced values of t on every segment, plus the
 * last anchor. Throws below MIN_SAMPLES_PER_SEGMENT.
 */
export function densePolyline(curve: Bezier3d, samplesPerSegment: number): P3[] {
  if (!Number.isInteger(samplesPerSegment) || samplesPerSegment < MIN_SAMPLES_PER_SEGMENT) {
    throw new Error(`densePolyline needs at least ${MIN_SAMPLES_PER_SEGMENT} samples per segment`);
  }
  const { points, tangents1, tangents2 } = curve;
  const out: P3[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = tangents2[i];
    const p2 = tangents1[i + 1];
    const p3 = points[i + 1];
    for (let s = 0; s < samplesPerSegment; s++) {
      const t = s / samplesPerSegment;
      out.push([
        evaluateSegment(p0, p1, p2, p3, t, 0),
        evaluateSegment(p0, p1, p2, p3, t, 1),
        evaluateSegment(p0, p1, p2, p3, t, 2),
      ]);
    }
  }
  const last = points[points.length - 1];
  out.push([last[0], last[1], last[2]]);
  return out;
}

/**
 * The polyline's value on `axis` at distance `x` along the board: among every polyline crossing of x,
 * the `max` (an outline's half-width, a deck) or the `min` (a bottom). Past the polyline's x-range, x
 * is held at the nearest end of that range. Throws on an empty polyline.
 */
export function envelopeAt(polyline: readonly P3[], x: number, axis: Axis, mode: "max" | "min"): number {
  if (polyline.length === 0) throw new Error("envelopeAt needs a polyline");
  if (polyline.length === 1) return polyline[0][axis];
  let lowest = Infinity;
  let highest = -Infinity;
  for (const point of polyline) {
    if (point[0] < lowest) lowest = point[0];
    if (point[0] > highest) highest = point[0];
  }
  const at = Math.min(highest, Math.max(lowest, x));
  let best: number | null = null;
  for (let i = 0; i < polyline.length - 1; i++) {
    const a = polyline[i];
    const b = polyline[i + 1];
    const lo = Math.min(a[0], b[0]);
    const hi = Math.max(a[0], b[0]);
    if (at < lo || at > hi) continue;
    const value = hi === lo ? Math[mode](a[axis], b[axis]) : a[axis] + ((at - a[0]) / (b[0] - a[0])) * (b[axis] - a[axis]);
    if (best === null || (mode === "max" ? value > best : value < best)) best = value;
  }
  // Every x inside [lowest, highest] lies on some segment of a connected polyline.
  return best as number;
}

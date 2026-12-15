/**
 * Thinning a maker's dense curve to the few knots the app keeps (Phase 22, D-05, research Pattern 2).
 *
 * The gate is the app's OWN sampler: the knots are kept only when `preparePchip` drawn through them —
 * exactly as `prepareBlank` will draw them on every screen — lies within the tolerance of every dense
 * sample. Knots are added greedily at the worst sample until it does, and the gate is checked again on
 * the knots as they are written (to 0.01 mm), so rounding can never carry a curve past the gate.
 *
 * Pure: no file system, no React, browser or database import. Millimetres in, millimetres out.
 */
import { BLANK_CURVE_KNOTS_MAX, type Knot } from "@/lib/geometry/blank";
import { preparePchip } from "@/lib/geometry/pchip";

/** How far the knots' curve may stray from the maker's curve: five hundredths of a millimetre. */
export const THIN_TOLERANCE_MM = 0.05;

/** Two x values closer than this are the same knot. */
const SAME_X_MM = 1e-6;

/** A value as written: to the hundredth of a millimetre. */
function hundredth(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/** The knots for the dense samples at `indices` (sorted), rounded as written, near-equal x merged. */
function knotsAt(dense: readonly { x: number; y: number }[], indices: readonly number[]): Knot[] {
  const knots: Knot[] = [];
  for (const index of indices) {
    const knot: Knot = [hundredth(dense[index].x), hundredth(dense[index].y)];
    if (knots.length > 0 && knot[0] - knots[knots.length - 1][0] < SAME_X_MM) continue;
    knots.push(knot);
  }
  return knots;
}

/**
 * The fewest knots, chosen from `dense`, whose pchip lies within `toleranceMm` of every dense sample.
 * Throws when the dense x values are not strictly increasing (naming the offending x), when there are
 * fewer than two samples, or when the gate would need more than BLANK_CURVE_KNOTS_MAX knots.
 */
export function thinToKnots(dense: readonly { x: number; y: number }[], toleranceMm: number): Knot[] {
  if (dense.length < 2) throw new Error("thinToKnots needs at least two samples");
  dense.forEach((point, index) => {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
      throw new Error(`thinToKnots: sample ${index} is not a finite number (x=${point.x}, y=${point.y})`);
    }
    if (index > 0 && !(point.x > dense[index - 1].x)) {
      throw new Error(`thinToKnots: x=${point.x} does not lie after x=${dense[index - 1].x}`);
    }
  });

  const chosen = new Set<number>([0, dense.length - 1]);
  for (;;) {
    const indices = [...chosen].sort((a, b) => a - b);
    const knots = knotsAt(dense, indices);
    if (knots.length > BLANK_CURVE_KNOTS_MAX) {
      throw new Error(`thinToKnots: the curve needs more than ${BLANK_CURVE_KNOTS_MAX} knots`);
    }
    const curve = preparePchip(knots.map(([x, y]) => ({ x, y })));
    let worst = 0;
    let worstIndex = -1;
    let worstAny = 0;
    dense.forEach((point, index) => {
      const error = Math.abs(curve.sample(point.x) - point.y);
      if (error > worstAny) worstAny = error;
      if (!chosen.has(index) && error > worst) {
        worst = error;
        worstIndex = index;
      }
    });
    if (worstAny <= toleranceMm) return knots;
    if (worstIndex < 0) {
      throw new Error(`thinToKnots: the rounded knots cannot meet ${toleranceMm} mm`);
    }
    chosen.add(worstIndex);
  }
}

import { describe, expect, it } from "vitest";
import { BLANK_CURVE_KNOTS_MAX } from "@/lib/geometry/blank";
import { preparePchip } from "@/lib/geometry/pchip";
import { THIN_TOLERANCE_MM, thinToKnots } from "./thin";

/** Samples of `f` every `step` mm over [0, length]. */
function sampled(f: (x: number) => number, length: number, step = 1) {
  const out: { x: number; y: number }[] = [];
  for (let x = 0; x <= length + 1e-9; x += step) out.push({ x, y: f(x) });
  return out;
}

function hasAtMostTwoDecimals(value: number): boolean {
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

describe("thinToKnots", () => {
  it("is 0.05 mm", () => {
    expect(THIN_TOLERANCE_MM).toBe(0.05);
  });

  it("thins a parabola to a handful of knots whose pchip stays within the gate", () => {
    const dense = sampled((x) => 0.00004 * (x - 900) ** 2 + 3.3, 1800);
    const knots = thinToKnots(dense, THIN_TOLERANCE_MM);
    expect(knots.length).toBeGreaterThan(2);
    expect(knots.length).toBeLessThan(40);
    const curve = preparePchip(knots.map(([x, y]) => ({ x, y })));
    for (const point of dense) expect(Math.abs(curve.sample(point.x) - point.y)).toBeLessThanOrEqual(THIN_TOLERANCE_MM);
  });

  it("thins a straight line to its two ends", () => {
    const knots = thinToKnots(sampled((x) => 0.25 * x + 10, 400), THIN_TOLERANCE_MM);
    expect(knots).toEqual([
      [0, 10],
      [400, 110],
    ]);
  });

  it("writes knots strictly tail to nose, each to the hundredth of a millimetre", () => {
    const dense = sampled((x) => 30 * Math.sqrt(x / 7) + Math.sin(x / 37) * 1.234567, 700, 0.5);
    const knots = thinToKnots(dense, THIN_TOLERANCE_MM);
    knots.forEach(([x, y], i) => {
      if (i > 0) expect(x).toBeGreaterThan(knots[i - 1][0]);
      expect(hasAtMostTwoDecimals(x)).toBe(true);
      expect(hasAtMostTwoDecimals(y)).toBe(true);
    });
    expect(knots.length).toBeLessThanOrEqual(BLANK_CURVE_KNOTS_MAX);
  });

  it("refuses samples whose x does not increase, naming the x", () => {
    const dense = [
      { x: 0, y: 1 },
      { x: 5, y: 2 },
      { x: 5, y: 3 },
      { x: 9, y: 4 },
    ];
    expect(() => thinToKnots(dense, THIN_TOLERANCE_MM)).toThrow(/x=5 does not lie after x=5/);
    expect(() =>
      thinToKnots(
        [
          { x: 0, y: 0 },
          { x: 7, y: 0 },
          { x: 3, y: 0 },
        ],
        THIN_TOLERANCE_MM,
      ),
    ).toThrow(/x=3/);
  });

  it("refuses a curve that would need more knots than a blank may carry", () => {
    // Noise at every millimetre cannot be drawn by 200 knots within 0.05 mm.
    const dense = sampled((x) => (x % 2 === 0 ? 0 : 1), 600);
    expect(() => thinToKnots(dense, THIN_TOLERANCE_MM)).toThrow(/more than 200 knots/);
  });
});

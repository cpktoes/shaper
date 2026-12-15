import { describe, expect, it } from "vitest";
import { densePolyline, envelopeAt, evaluateSegment } from "./bezier";
import type { Bezier3d, P3 } from "./scan";

const P0: P3 = [0, 0, 0];
const P1: P3 = [10, 30, 3];
const P2: P3 = [20, -6, 9];
const P3_: P3 = [30, 12, 6];

describe("evaluateSegment", () => {
  it("is the cubic Bernstein form", () => {
    // At t = 0.5 each weight is 1/8, 3/8, 3/8, 1/8.
    const half = (axis: 0 | 1 | 2) => (P0[axis] + 3 * P1[axis] + 3 * P2[axis] + P3_[axis]) / 8;
    for (const axis of [0, 1, 2] as const) {
      expect(evaluateSegment(P0, P1, P2, P3_, 0, axis)).toBe(P0[axis]);
      expect(evaluateSegment(P0, P1, P2, P3_, 1, axis)).toBe(P3_[axis]);
      expect(evaluateSegment(P0, P1, P2, P3_, 0.5, axis)).toBeCloseTo(half(axis), 12);
    }
    // y at t = 0.5: (0 + 90 − 18 + 12) / 8 = 10.5
    expect(evaluateSegment(P0, P1, P2, P3_, 0.5, 1)).toBeCloseTo(10.5, 12);
  });
});

describe("densePolyline", () => {
  const curve: Bezier3d = {
    points: [[0, 5, 0], [100, 20, 0], [200, 4, 0]],
    tangents1: [[0, 5, 0], [70, 20, 0], [190, 9, 0]],
    tangents2: [[10, 12, 0], [130, 20, 0], [200, 4, 0]],
  };

  it("passes through every anchor and samples each segment evenly", () => {
    const line = densePolyline(curve, 64);
    expect(line).toHaveLength(2 * 64 + 1);
    expect(line[0]).toEqual([0, 5, 0]);
    expect(line[64]).toEqual([100, 20, 0]);
    expect(line[128]).toEqual([200, 4, 0]);
  });

  it("builds segment i from anchor i, its outgoing handle, the next anchor's incoming handle", () => {
    const line = densePolyline(curve, 64);
    // t = 0.5 on segment 0 (sample 32) is P[0], T2[0], T1[1], P[1] in the Bernstein form.
    const expected = evaluateSegment(curve.points[0], curve.tangents2[0], curve.tangents1[1], curve.points[1], 0.5, 1);
    expect(line[32][1]).toBeCloseTo(expected, 12);
    // The swapped handles give a different curve between the same anchors.
    const swapped = densePolyline({ ...curve, tangents1: curve.tangents2, tangents2: curve.tangents1 }, 64);
    expect(swapped[0]).toEqual(line[0]);
    expect(Math.abs(swapped[32][1] - line[32][1])).toBeGreaterThan(1);
  });

  it("refuses too few samples per segment", () => {
    expect(() => densePolyline(curve, 8)).toThrow(/at least 64/);
  });
});

describe("envelopeAt", () => {
  // A line that runs out to x = 12, doubles back to x = 8 and on again: three crossings at x = 10.
  const doubling: P3[] = [
    [0, 0, 0],
    [12, 6, 0],
    [8, 10, 0],
    [20, 2, 0],
  ];

  it("takes the largest or smallest of every crossing", () => {
    // Crossings at x = 10: y = 5 (first leg), y = 8 (back), y = 10 − 8/6 (last leg).
    expect(envelopeAt(doubling, 10, 1, "max")).toBeCloseTo(26 / 3, 12);
    expect(envelopeAt(doubling, 10, 1, "min")).toBeCloseTo(5, 12);
  });

  it("holds x at the nearest end of the polyline's range", () => {
    expect(envelopeAt(doubling, -5, 1, "max")).toBe(0);
    expect(envelopeAt(doubling, 99, 1, "max")).toBe(2);
  });
});

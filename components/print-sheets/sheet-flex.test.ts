import { describe, expect, it } from "vitest";
import { shareColumn } from "./sheet-flex";

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe("shareColumn", () => {
  it("splits the free height by grow, after the fixed parts and the gaps", () => {
    const heights = shareColumn(100, 2, [
      { kind: "grow", grow: 1.6, minMm: 0 },
      { kind: "grow", grow: 1, minMm: 0 },
      { kind: "fixed", heightMm: 30 },
    ]);
    // 100 − two gaps of 2 − 30 fixed = 66 to share 1.6 : 1.
    expect(heights[2]).toBe(30);
    expect(heights[0] / heights[1]).toBeCloseTo(1.6, 10);
    expect(sum(heights) + 4).toBeCloseTo(100, 10);
  });

  it("never makes a part shorter than its content: it keeps its floor and the others share the rest", () => {
    const heights = shareColumn(100, 2, [
      { kind: "grow", grow: 1.6, minMm: 0 },
      { kind: "grow", grow: 1, minMm: 30 },
      { kind: "fixed", heightMm: 30 },
    ]);
    // The second's 1/2.6 share of 66 is 25.4 — under its 30 — so it is held at 30 and the first takes the other 36.
    expect(heights[1]).toBe(30);
    expect(heights[0]).toBeCloseTo(36, 10);
    expect(sum(heights) + 4).toBeCloseTo(100, 10);
  });

  it("a floor that is under the share changes nothing", () => {
    const free = shareColumn(100, 2, [
      { kind: "grow", grow: 1, minMm: 0 },
      { kind: "grow", grow: 1, minMm: 0 },
    ]);
    const floored = shareColumn(100, 2, [
      { kind: "grow", grow: 1, minMm: 10 },
      { kind: "grow", grow: 1, minMm: 10 },
    ]);
    expect(floored).toEqual(free);
  });

  it("when the floors alone are taller than the column, every part takes its floor (the column overruns)", () => {
    const heights = shareColumn(50, 2, [
      { kind: "grow", grow: 1, minMm: 40 },
      { kind: "grow", grow: 1, minMm: 40 },
    ]);
    expect(heights).toEqual([40, 40]);
  });

  it("a part's own outline is kept before the rest is shared: the bordered one ends up a little taller than its share", () => {
    const heights = shareColumn(100, 0, [
      { kind: "grow", grow: 1.6, minMm: 0 },
      { kind: "grow", grow: 1, minMm: 0, baseMm: 0.5 },
    ]);
    // 100 less the 0.5 outline is shared 1.6 : 1, and the bordered part keeps its 0.5 on top.
    expect(heights[0]).toBeCloseTo((99.5 * 1.6) / 2.6, 10);
    expect(heights[1]).toBeCloseTo(0.5 + 99.5 / 2.6, 10);
    expect(sum(heights)).toBeCloseTo(100, 10);
  });

  it("a column of one fixed part takes its own height", () => {
    expect(shareColumn(100, 5, [{ kind: "fixed", heightMm: 12 }])).toEqual([12]);
  });
});

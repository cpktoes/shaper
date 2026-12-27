import { describe, expect, it } from "vitest";
import { LIFT_SANDING, liftAdded, liftedUnderside, liftOnce, liftsCountOnce } from "./rail-lift";

/**
 * The rule on its own (quick 261226-skr, the founder, 2026-12-26, D-01): the lift or the rail's own roll, whichever goes
 * deeper, the edge between them sanded. Heights in millimetres, walked over a grid of rolls, lifts and outermost points.
 */

const APEXES = [6, 20, 40];
const STEPS = 40;
/** Every height from 0 to a little past the outermost point, for the roll and the lift alike. */
const heights = (apex: number) => Array.from({ length: STEPS + 9 }, (_, i) => (apex * i) / STEPS);
const sandingAt = (h: number, l: number, apex: number) => LIFT_SANDING * l * (1 - h / apex);

describe("where the rule applies", () => {
  it("on a Symmetrical rail, never on a Hard Edge tail whatever its tick says", () => {
    expect(liftsCountOnce(true, false)).toBe(true);
    expect(liftsCountOnce(true, true)).toBe(false);
    expect(liftsCountOnce(false, false)).toBe(false);
    expect(liftsCountOnce(false, true)).toBe(false);
  });
});

describe("liftOnce", () => {
  it("with no lift is the rail's own height, the same number; with no roll there is the lift", () => {
    for (const apex of APEXES) {
      for (const at of heights(apex)) {
        expect(liftOnce(at, 0, apex)).toBe(at);
        expect(liftOnce(0, at, apex)).toBe(at);
      }
    }
  });

  it("gives the plain higher of the two where the lift or the roll reaches the outermost point, or there is no such point", () => {
    for (const apex of APEXES) {
      for (const at of heights(apex)) {
        expect(liftOnce(at, apex, apex)).toBe(Math.max(at, apex));
        expect(liftOnce(at, apex * 1.1, apex)).toBe(Math.max(at, apex * 1.1));
        expect(liftOnce(apex, at, apex)).toBe(Math.max(apex, at));
        expect(liftOnce(at, apex / 2, 0)).toBe(Math.max(at, apex / 2));
      }
    }
  });

  it("is never under the higher of the two, and never more than a quarter of the sanding's reach over it", () => {
    let sanded = 0;
    for (const apex of APEXES) {
      for (const h of heights(apex)) {
        for (const l of heights(apex)) {
          const over = liftOnce(h, l, apex) - Math.max(h, l);
          expect(over).toBeGreaterThanOrEqual(0);
          if (over > 0) {
            sanded++;
            expect(over).toBeLessThanOrEqual(sandingAt(h, l, apex) / 4 + 1e-12);
          }
        }
      }
    }
    expect(sanded).toBeGreaterThan(100);
  });

  it("never falls as the roll rises or as the lift does", () => {
    for (const apex of APEXES) {
      const at = heights(apex);
      for (let i = 1; i < at.length; i++) {
        for (const other of at) {
          expect(liftOnce(at[i], other, apex)).toBeGreaterThanOrEqual(liftOnce(at[i - 1], other, apex) - 1e-12);
          expect(liftOnce(other, at[i], apex)).toBeGreaterThanOrEqual(liftOnce(other, at[i - 1], apex) - 1e-12);
        }
      }
    }
  });

  it("has no step and no corner where the sanding starts and stops, as a lift comes up from nothing, or as the roll nears the outermost point", () => {
    const apex = 40;
    const d = 1e-5;
    const slopes = (f: (x: number) => number, x: number) => [(f(x) - f(x - d)) / d, (f(x + d) - f(x)) / d];
    for (const l of [2, 6, 12, 25]) {
      const f = (h: number) => liftOnce(h, l, apex);
      // The two rolls the sanding runs between: |h - l| is its reach there.
      const from = (l * (1 - LIFT_SANDING)) / (1 - (LIFT_SANDING * l) / apex);
      const to = (l * (1 + LIFT_SANDING)) / (1 + (LIFT_SANDING * l) / apex);
      for (const at of [from, to]) {
        expect(sandingAt(at, l, apex) - Math.abs(at - l)).toBeCloseTo(0, 9);
        expect(f(at + d) - f(at - d)).toBeLessThan(3 * d);
        const [before, after] = slopes(f, at);
        expect(after).toBeCloseTo(before, 4);
      }
      // where the two meet, the crease a plain "higher of the two" would leave is gone
      const [before, after] = slopes(f, l);
      expect(after).toBeCloseTo(before, 4);
      expect(f(apex)).toBe(apex);
      expect(f(apex - d)).toBeCloseTo(apex, 4);
    }
    for (const h of [2, 10, 30]) {
      expect(liftOnce(h, d, apex)).toBe(h);
      const [before, after] = slopes((l) => liftOnce(h, l, apex), h);
      expect(after).toBeCloseTo(before, 4);
    }
  });
});

describe("liftedUnderside", () => {
  it("on a rail that is not Symmetrical is the added rule's own number, and with no lift too", () => {
    for (const apex of APEXES) {
      for (const h of heights(apex)) {
        for (const f of heights(apex)) {
          expect(liftedUnderside(h, f, f / 2, apex, 0)).toBe(liftAdded(h, f, apex));
          expect(liftedUnderside(h, f, 0, apex, 1)).toBe(liftAdded(h, f, apex));
          expect(liftedUnderside(h, f, 0, apex, 0.4)).toBe(liftAdded(h, f, apex));
        }
      }
    }
  });

  it("on a Symmetrical rail with a lift alone is the once-only rule's own number", () => {
    for (const apex of APEXES) {
      for (const h of heights(apex)) for (const l of heights(apex)) expect(liftedUnderside(h, l, l, apex, 1)).toBe(liftOnce(h, l, apex));
    }
  });

  it("between the two rails goes that much of the way from the one to the other", () => {
    const [h, l, apex] = [7, 9, 38];
    const added = liftedUnderside(h, l, l, apex, 0);
    const once = liftedUnderside(h, l, l, apex, 1);
    expect(once).toBeLessThan(added);
    for (const share of [0.01, 0.25, 0.5, 0.99]) expect(liftedUnderside(h, l, l, apex, share)).toBeCloseTo(added + (once - added) * share, 12);
  });

  it("on the flat bottom reads the cut's own depth, the same number on every rail", () => {
    for (const share of [0, 0.3, 1]) expect(liftedUnderside(0, 5.1, 2.3, 38, share)).toBe(liftAdded(0, 5.1, 38));
  });

  it("beside a concave never stands below the bottom that was cut, never takes more than the old rule, and never falls as the roll or the lift rises", () => {
    let beside = 0;
    for (const apex of APEXES) {
      const at = heights(apex);
      for (const c of [0.5, 2, apex / 3, apex * 0.9, apex, apex * 1.3]) {
        for (let i = 0; i < at.length; i++) {
          for (let j = 1; j < at.length; j++) {
            const [h, l] = [at[i], at[j]];
            const once = liftedUnderside(h, l + c, l, apex, 1);
            expect(once).toBeGreaterThanOrEqual(l + c - 1e-12);
            expect(once).toBeGreaterThanOrEqual(liftAdded(h, c, apex) - 1e-12);
            expect(once).toBeLessThanOrEqual(liftAdded(h, l + c, apex) + 1e-9);
            if (i > 0) expect(once).toBeGreaterThanOrEqual(liftedUnderside(at[i - 1], l + c, l, apex, 1) - 1e-9);
            if (j > 1) expect(once).toBeGreaterThanOrEqual(liftedUnderside(h, at[j - 1] + c, at[j - 1], apex, 1) - 1e-9);
            if (once > l + c + 1e-6) beside++;
          }
        }
      }
    }
    expect(beside).toBeGreaterThan(100);
  });

  it("starts from where the rail was as a lift comes up from nothing, however deep a concave is cut beside it", () => {
    const apex = 6;
    for (const h of heights(apex)) {
      for (const c of [0, 1, 5.9, 6, 9, 14]) {
        for (const share of [0.5, 1]) {
          const none = liftedUnderside(h, c, 0, apex, share);
          expect(Math.abs(liftedUnderside(h, c + 1e-9, 1e-9, apex, share) - none), `${h} ${c}`).toBeLessThan(1e-8);
        }
      }
    }
  });
});

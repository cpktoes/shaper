import { describe, expect, it } from "vitest";
import {
  CROP_BAND_FRACTION,
  CROP_FADE_STOPS,
  MIN_PICK_DISTANCE_PX,
  applyMatrix,
  clampToPhoto,
  composeMatrix,
  cropBand,
  invertMatrix,
  photoBounds,
  matrixAttribute,
  matrixScale,
  matrixTurnDegrees,
  picksAreUsable,
  tipsMatrix,
  type BoardTips,
  type PhotoMatrix,
  type PhotoPicks,
  type PhotoPoint,
} from "./photo-guide";

/**
 * The photo guide's fit (Phase 23, D-10, D-20), on round invented numbers worked out by hand. The drawing's tips are
 * TEMPLATE's frame: the stringer at x 170, the nose tip at y 24 and the tail's end at y 596 (572 units apart).
 */

const TIPS: BoardTips = { nose: { x: 170, y: 24 }, tail: { x: 170, y: 596 } };
const CLOSE = 9;

function expectPoint(actual: PhotoPoint, expected: PhotoPoint) {
  expect(actual.x).toBeCloseTo(expected.x, CLOSE);
  expect(actual.y).toBeCloseTo(expected.y, CLOSE);
}

function expectNoMirror(m: PhotoMatrix) {
  expect(m.d).toBe(m.a);
  expect(m.c).toBe(-m.b);
  expect(m.a * m.d - m.b * m.c).toBeGreaterThan(0);
}

/** Which side of the line nose → tail a point lies on: the sign of the cross product. */
function side(nose: PhotoPoint, tail: PhotoPoint, p: PhotoPoint): number {
  return Math.sign((tail.x - nose.x) * (p.y - nose.y) - (tail.y - nose.y) * (p.x - nose.x));
}

/** Picks turned by `deg` about the picture point (500, 500), from an upright pair 1000 px apart. */
function turnedPicks(deg: number): PhotoPicks {
  const t = (deg * Math.PI) / 180;
  const turn = (p: PhotoPoint) => ({
    x: 500 + (p.x - 500) * Math.cos(t) - (p.y - 500) * Math.sin(t),
    y: 500 + (p.x - 500) * Math.sin(t) + (p.y - 500) * Math.cos(t),
  });
  return { nose: turn({ x: 500, y: 0 }), tail: turn({ x: 500, y: 1000 }) };
}

const CASES: { name: string; picks: PhotoPicks; turn: number }[] = [
  // Nose straight above the tail, 1000 px apart: no turn, a scale of 572 / 1000.
  { name: "an upright pick", picks: { nose: { x: 500, y: 0 }, tail: { x: 500, y: 1000 } }, turn: 0 },
  // Nose at the left, tail at the right: the board lies on its side in the picture and turns a quarter back.
  { name: "a pick lying on its side", picks: { nose: { x: 0, y: 300 }, tail: { x: 800, y: 300 } }, turn: 90 },
  // Nose below the tail: a half turn.
  { name: "an upside-down pick", picks: { nose: { x: 400, y: 900 }, tail: { x: 400, y: 100 } }, turn: 180 },
  // The upright pair turned 37° about the picture's middle: the fit turns it back by 37°.
  { name: "a pick turned by 37 degrees", picks: turnedPicks(37), turn: -37 },
];

describe("tipsMatrix — the picked tips land on the drawing's tips", () => {
  for (const { name, picks, turn } of CASES) {
    it(`${name}: nose on nose, tail on tail, never mirrored`, () => {
      const m = tipsMatrix(picks, TIPS);
      expect(m).not.toBeNull();
      if (!m) return;
      expectPoint(applyMatrix(m, picks.nose), TIPS.nose);
      expectPoint(applyMatrix(m, picks.tail), TIPS.tail);
      expectNoMirror(m);
      const pickLength = Math.hypot(picks.tail.x - picks.nose.x, picks.tail.y - picks.nose.y);
      expect(matrixScale(m)).toBeCloseTo(572 / pickLength, CLOSE);
      // The turn the fit makes, folded into (-180, 180].
      const folded = ((((matrixTurnDegrees(m) - turn) % 360) + 540) % 360) - 180;
      expect(Math.abs(folded)).toBeLessThan(1e-9);
    });

    it(`${name}: a point right of the picked stringer stays right of it`, () => {
      const m = tipsMatrix(picks, TIPS);
      if (!m) throw new Error("no fit");
      // A point 100 px off the middle of the picked stringer, square to it, on the right-hand side of someone walking
      // from the nose to the tail (y runs down, so for an upright pick that is the picture's left).
      const dx = picks.tail.x - picks.nose.x;
      const dy = picks.tail.y - picks.nose.y;
      const len = Math.hypot(dx, dy);
      const mid = { x: (picks.nose.x + picks.tail.x) / 2, y: (picks.nose.y + picks.tail.y) / 2 };
      const right = { x: mid.x - (dy / len) * 100, y: mid.y + (dx / len) * 100 };
      const before = side(picks.nose, picks.tail, right);
      expect(before).not.toBe(0);
      expect(side(TIPS.nose, TIPS.tail, applyMatrix(m, right))).toBe(before);
    });
  }

  it("an upright pick is a plain scale and move, worked out by hand", () => {
    const m = tipsMatrix({ nose: { x: 500, y: 0 }, tail: { x: 500, y: 1000 } }, TIPS);
    if (!m) throw new Error("no fit");
    // a = 572/1000 = 0.572, b = 0; e = 170 − 0.572·500 = −116, f = 24 − 0 = 24.
    expect(m.a).toBeCloseTo(0.572, CLOSE);
    expect(m.b).toBeCloseTo(0, CLOSE);
    expect(m.e).toBeCloseTo(-116, CLOSE);
    expect(m.f).toBeCloseTo(24, CLOSE);
  });

  it("gives no fit for picks closer than the minimum, or for tips on top of each other", () => {
    const near: PhotoPicks = { nose: { x: 10, y: 10 }, tail: { x: 10, y: 10 + MIN_PICK_DISTANCE_PX - 0.01 } };
    expect(picksAreUsable(near)).toBe(false);
    expect(tipsMatrix(near, TIPS)).toBeNull();
    const enough: PhotoPicks = { nose: { x: 10, y: 10 }, tail: { x: 10, y: 10 + MIN_PICK_DISTANCE_PX } };
    expect(picksAreUsable(enough)).toBe(true);
    expect(tipsMatrix(enough, TIPS)).not.toBeNull();
    expect(tipsMatrix(enough, { nose: { x: 5, y: 5 }, tail: { x: 5, y: 5 } })).toBeNull();
    expect(picksAreUsable({ nose: { x: Number.NaN, y: 0 }, tail: { x: 0, y: 100 } })).toBe(false);
  });

  it("doubling the tip distance doubles the scale and leaves the nose where it was", () => {
    const picks = turnedPicks(37);
    const one = tipsMatrix(picks, TIPS);
    const two = tipsMatrix(picks, { nose: TIPS.nose, tail: { x: 170, y: 24 + 2 * 572 } });
    if (!one || !two) throw new Error("no fit");
    expect(matrixScale(two)).toBeCloseTo(2 * matrixScale(one), CLOSE);
    expectPoint(applyMatrix(two, picks.nose), TIPS.nose);
  });
});

describe("composeMatrix, matrixAttribute", () => {
  it("composes outer after inner", () => {
    const inner: PhotoMatrix = { a: 2, b: 0, c: 0, d: 2, e: 10, f: 20 };
    const outer: PhotoMatrix = { a: 0, b: 1, c: -1, d: 0, e: 5, f: 0 }; // a quarter turn, then 5 across
    const both = composeMatrix(outer, inner);
    const p = { x: 3, y: 4 };
    expectPoint(applyMatrix(both, p), applyMatrix(outer, applyMatrix(inner, p)));
    // By hand: inner(3,4) = (16, 28); outer(16, 28) = (−28 + 5, 16) = (−23, 16).
    expectPoint(applyMatrix(both, p), { x: -23, y: 16 });
  });

  it("writes every number at full precision, so it reads back without loss", () => {
    const m = tipsMatrix(turnedPicks(37), TIPS);
    if (!m) throw new Error("no fit");
    const text = matrixAttribute(m);
    expect(text.startsWith("matrix(")).toBe(true);
    const numbers = text.slice("matrix(".length, -1).split(" ").map(Number);
    expect(numbers).toEqual([m.a, m.b, m.c, m.d, m.e, m.f]);
  });
});

describe("invertMatrix — the drawing's tips back onto the picks", () => {
  for (const { name, picks } of CASES) {
    it(`${name}: the inverse carries the tips back onto the picks`, () => {
      const m = tipsMatrix(picks, TIPS);
      if (!m) throw new Error("no fit");
      const back = invertMatrix(m);
      expect(back).not.toBeNull();
      if (!back) return;
      expectPoint(applyMatrix(back, TIPS.nose), picks.nose);
      expectPoint(applyMatrix(back, TIPS.tail), picks.tail);
    });
  }

  it("a matrix that flattens everything has no inverse", () => {
    expect(invertMatrix({ a: 1, b: 2, c: 2, d: 4, e: 5, f: 6 })).toBeNull();
    expect(invertMatrix({ a: 0, b: 0, c: 0, d: 0, e: 0, f: 0 })).toBeNull();
  });
});

describe("clampToPhoto", () => {
  it("keeps a point inside the picture", () => {
    expect(clampToPhoto({ x: -5, y: 9000 }, { width: 1200, height: 1600 })).toEqual({ x: 0, y: 1600 });
    expect(clampToPhoto({ x: 1300, y: -1 }, { width: 1200, height: 1600 })).toEqual({ x: 1200, y: 0 });
  });

  it("leaves a point inside as it is", () => {
    expect(clampToPhoto({ x: 300.25, y: 41.5 }, { width: 1200, height: 1600 })).toEqual({ x: 300.25, y: 41.5 });
  });
});

describe("photoBounds", () => {
  it("an upright fit carries the picture's own box through the matrix", () => {
    // Upright picks 1000 px apart on a 1000 × 1000 picture: a = 0.572, e = −116, f = 24 (worked above), so the
    // corners run from (−116, 24) to (−116 + 572, 24 + 572).
    const m = tipsMatrix({ nose: { x: 500, y: 0 }, tail: { x: 500, y: 1000 } }, TIPS);
    if (!m) throw new Error("no fit");
    const box = photoBounds(m, { width: 1000, height: 1000 });
    expect(box.x).toBeCloseTo(-116, CLOSE);
    expect(box.y).toBeCloseTo(24, CLOSE);
    expect(box.width).toBeCloseTo(572, CLOSE);
    expect(box.height).toBeCloseTo(572, CLOSE);
  });

  it("a fit turned a quarter swaps the box's width and height", () => {
    // A picture 800 wide and 300 tall with the board lying along it: the fit turns it upright.
    const size = { width: 800, height: 300 };
    const m = tipsMatrix({ nose: { x: 0, y: 150 }, tail: { x: 800, y: 150 } }, TIPS);
    if (!m) throw new Error("no fit");
    const box = photoBounds(m, size);
    const scale = matrixScale(m);
    expect(box.width).toBeCloseTo(size.height * scale, CLOSE);
    expect(box.height).toBeCloseTo(size.width * scale, CLOSE);
  });
});

describe("cropBand — Crop to This Board (D-12)", () => {
  it("keeps the band's fraction and its fade", () => {
    expect(CROP_BAND_FRACTION).toBe(0.4);
    expect(CROP_FADE_STOPS).toEqual([0, 0.3, 0.7, 1]);
  });

  it("is 0.4 of the tip distance wide, centred on the stringer, as tall as the fitted picture", () => {
    // Tips 572 apart on a stringer at x 170: 0.4 × 572 = 228.8 wide, starting at 170 − 114.4 = 55.6.
    const bounds = { x: -40, y: -10.5, width: 700, height: 650.25 };
    const band = cropBand(TIPS, bounds);
    expect(band.width).toBeCloseTo(228.8, CLOSE);
    expect(band.x).toBeCloseTo(55.6, CLOSE);
    expect(band.y).toBe(bounds.y);
    expect(band.height).toBe(bounds.height);
  });
});

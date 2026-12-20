import { describe, expect, it } from "vitest";
import {
  CROP_BAND_FRACTION,
  CROP_RAIL_CLEARANCE,
  CROP_SOFT_EDGE_FRACTION,
  CROP_WIDTH_RANGE_IN,
  CROP_WIDTH_STEP_IN,
  CROP_WIDTH_STEP_MM,
  MIN_PICK_DISTANCE_PX,
  applyMatrix,
  autoCropWidth,
  clampToPhoto,
  composeMatrix,
  cropBand,
  cropShareOf,
  cropWidthOf,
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
import { inchesToMm, mm } from "./units";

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

describe("cropBand — Crop to This Board (D-12, a band that keeps the rails)", () => {
  it("keeps the band's floor and the rail clearance", () => {
    expect(CROP_BAND_FRACTION).toBe(0.4);
    expect(CROP_RAIL_CLEARANCE).toBe(1.25);
  });

  it("is 0.4 of the tip distance wide on a narrow board, centred on the stringer, as tall as the fitted picture", () => {
    // Tips 572 apart on a stringer at x 170, a board 100 wide (half 50): 0.4 × 572 = 228.8 beats 1.25 × 100 = 125.
    const bounds = { x: -40, y: -10.5, width: 700, height: 650.25 };
    const band = cropBand(TIPS, bounds, 50);
    expect(band.width).toBeCloseTo(228.8, CLOSE);
    expect(band.x).toBeCloseTo(55.6, CLOSE);
    expect(band.y).toBe(bounds.y);
    expect(band.height).toBe(bounds.height);
  });

  it("is 1.25 × the board's widest width when that is more than 0.4 of its length", () => {
    // Half-width 150 (300 wide) on the same 572 tips: 1.25 × 300 = 375 beats 228.8.
    const band = cropBand(TIPS, { x: -40, y: -10.5, width: 700, height: 650.25 }, 150);
    expect(band.width).toBeCloseTo(375, CLOSE);
    expect(band.x + band.width / 2).toBeCloseTo(170, CLOSE);
  });

  // The boards the founder named, in inches on a drawing at one unit an inch: the band's half-width always clears the half
  // width at the widepoint, so the board's own rails are never in the cut.
  it.each([
    ["4'0\" × 20\"", 48, 20],
    ["5'6\" Fish × 21\"", 66, 21],
    ["6'2\" × 18 3/4\"", 74, 18.75],
    ["9'0\" × 22 1/2\"", 108, 22.5],
    ["7'0\" × 31\"", 84, 31],
    ["a wide short 5'0\" × 22\"", 60, 22],
  ])("%s: the band's half-width exceeds the half-width at the widepoint", (_name, lengthIn, widthIn) => {
    const tips = { nose: { x: 100, y: 10 }, tail: { x: 100, y: 10 + lengthIn } };
    const band = cropBand(tips, { x: 0, y: 0, width: 400, height: 400 }, widthIn / 2);
    expect(band.width / 2).toBeGreaterThan(widthIn / 2);
    expect(band.width / 2).toBeGreaterThanOrEqual((CROP_RAIL_CLEARANCE * widthIn) / 2 - 1e-9);
    expect(band.width).toBeGreaterThanOrEqual(CROP_BAND_FRACTION * lengthIn - 1e-9);
    // Centred on the stringer, so both rails have the same room.
    expect(band.x + band.width / 2).toBeCloseTo(100, CLOSE);
  });
});

describe("the crop's soft edge lies wholly outside the band", () => {
  it("the soft edge is a few per cent of the board's length", () => {
    expect(CROP_SOFT_EDGE_FRACTION).toBe(0.03);
  });

  it.each([
    ["4'0\" × 20\"", 48, 20],
    ["5'6\" Fish × 21\"", 66, 21],
    ["6'2\" × 18 3/4\"", 74, 18.75],
    ["9'0\" × 22 1/2\"", 108, 22.5],
    ["7'0\" × 31\"", 84, 31],
    ["5'0\" × 22\"", 60, 22],
  ])("%s: the stops are hidden, whole at the band's edges, whole, hidden, and the rail is at full strength", (_n, lengthIn, widthIn) => {
    const tips = { nose: { x: 100, y: 10 }, tail: { x: 100, y: 10 + lengthIn } };
    const band = cropBand(tips, { x: 0, y: 0, width: 400, height: 400 }, widthIn / 2);
    expect(band.soft).toBeCloseTo(CROP_SOFT_EDGE_FRACTION * lengthIn, CLOSE);
    // The outer extent is the band plus the soft edge on each side, centred on the stringer.
    expect(band.outer.width).toBeCloseTo(band.width + 2 * band.soft, CLOSE);
    expect(band.outer.x + band.outer.width / 2).toBeCloseTo(100, CLOSE);
    // The gradient's two middle stops sit exactly on the inner band's edges: whole across all of it, nothing faded inside.
    const [s0, s1, s2, s3] = band.stops;
    expect([s0, s3]).toEqual([0, 1]);
    expect(band.outer.x + s1 * band.outer.width).toBeCloseTo(band.x, CLOSE);
    expect(band.outer.x + s2 * band.outer.width).toBeCloseTo(band.x + band.width, CLOSE);
    expect(s1).toBeGreaterThan(0);
    expect(s2).toBeLessThan(1);
    // The widepoint rail (half-width widthIn / 2 from the stringer) lies inside the whole part, with room to spare, and the
    // fade starts at or beyond the band's edge, which is beyond the rail.
    const softStartsAt = band.outer.x + s1 * band.outer.width;
    expect(100 - softStartsAt).toBeGreaterThan(widthIn / 2);
    expect(band.x).toBeLessThan(100 - widthIn / 2);
  });
});

describe("the crop mask's gradient is fully opaque across the inner band", () => {
  it("photo-layer.tsx builds the mask from cropBand's stops: hidden, whole, whole, hidden; no other stop", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync(new URL("../../components/outline/photo-layer.tsx", import.meta.url), "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
    // The only stops are cropBand's four, with the two middle ones white (whole) and the two outer ones black (hidden).
    expect(code.match(/<stop\b/g)).toHaveLength(1); // one stop element, mapped over band.stops
    expect(code).toMatch(/band\.stops\.map/);
    expect(code).toMatch(/CROP_MASK_COLOURS = \["#000", "#fff", "#fff", "#000"\]/);
    // The mask spans the outer extent, and the inner band never carries any fill of its own.
    expect(code).toMatch(/<mask[\s\S]*?x=\{band\.outer\.x\}[\s\S]*?width=\{band\.outer\.width\}/);
    expect(code).not.toMatch(/CROP_FADE|fill="#fff"/);
  });
});

/**
 * Crop Width (quick 261220-k0m, the founder 2026-12-20: "build the crop width slider"): the band's width as a share of the
 * picked tip-to-tip length, null = the automatic rule above. Every inch figure is made with the app's own `inchesToMm`.
 */
const BOARDS = [
  ["4'0\" × 20\"", 48, 20],
  ["5'6\" Fish × 21\"", 66, 21],
  ["6'2\" × 18 3/4\"", 74, 18.75],
  ["9'0\" × 22 1/2\"", 108, 22.5],
  ["9'4\" × 22 1/2\"", 112, 22.5],
  ["7'0\" × 31\"", 84, 31],
  ["5'0\" × 22\"", 60, 22],
] as const;

describe("Crop Width's range and step", () => {
  it("runs 4\" to 60\" in 1/4\" steps, or 5 mm in Metric", () => {
    expect(CROP_WIDTH_RANGE_IN).toEqual({ min: 4, max: 60 });
    expect(CROP_WIDTH_STEP_IN).toBe(0.25);
    expect(CROP_WIDTH_STEP_MM).toBe(5);
  });
});

describe("autoCropWidth — the automatic band, as a width on the board", () => {
  it("is 0.4 of the length on a 9'4\" × 22 1/2\" longboard (44.8\")", () => {
    expect(autoCropWidth(inchesToMm(112), inchesToMm(22.5))).toBeCloseTo(inchesToMm(44.8), CLOSE);
  });

  it("is 1.25 × the width on a 4'0\" × 20\" (25\")", () => {
    expect(autoCropWidth(inchesToMm(48), inchesToMm(20))).toBeCloseTo(inchesToMm(25), CLOSE);
  });

  it.each(BOARDS)("%s: the untouched slider and the untouched drawing agree", (_n, lengthIn, widthIn) => {
    const tips = { nose: { x: 100, y: 10 }, tail: { x: 100, y: 10 + lengthIn } };
    const band = cropBand(tips, { x: 0, y: 0, width: 400, height: 400 }, widthIn / 2);
    const auto = autoCropWidth(inchesToMm(lengthIn), inchesToMm(widthIn));
    expect(auto / inchesToMm(lengthIn)).toBeCloseTo(band.width / lengthIn, CLOSE);
    expect(band.share).toBeCloseTo(band.width / lengthIn, CLOSE);
  });
});

describe("cropShareOf and cropWidthOf", () => {
  it("a width over the length is its share, and back", () => {
    expect(cropShareOf(inchesToMm(28), inchesToMm(112))).toBeCloseTo(0.25, CLOSE);
    expect(cropWidthOf(0.25, inchesToMm(112), inchesToMm(22.5))).toBeCloseTo(inchesToMm(28), CLOSE);
  });

  it("answers null for a length or width that is not a real positive number", () => {
    expect(cropShareOf(inchesToMm(28), mm(0))).toBeNull();
    expect(cropShareOf(inchesToMm(28), mm(-5))).toBeNull();
    expect(cropShareOf(inchesToMm(28), mm(Number.NaN))).toBeNull();
    expect(cropShareOf(mm(Number.POSITIVE_INFINITY), inchesToMm(112))).toBeNull();
    expect(cropShareOf(mm(Number.NaN), inchesToMm(112))).toBeNull();
    expect(cropShareOf(mm(0), inchesToMm(112))).toBeNull();
  });

  it("an unusable share follows the automatic rule", () => {
    const auto = autoCropWidth(inchesToMm(112), inchesToMm(22.5));
    for (const share of [null, 0, -0.2, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(cropWidthOf(share, inchesToMm(112), inchesToMm(22.5))).toBe(auto);
    }
  });
});

describe("cropBand with a Crop Width share", () => {
  it("with no share, or null, draws exactly today's band", () => {
    const bounds = { x: -40, y: -10.5, width: 700, height: 650.25 };
    const today = cropBand(TIPS, bounds, 50);
    expect(cropBand(TIPS, bounds, 50, null)).toEqual(today);
    expect(today.share).toBeCloseTo(228.8 / 572, CLOSE);
  });

  it("draws share × the tip distance, centred on the stringer, and reports the share", () => {
    const band = cropBand(TIPS, { x: -40, y: -10.5, width: 700, height: 650.25 }, 50, 0.2);
    expect(band.width).toBeCloseTo(0.2 * 572, CLOSE);
    expect(band.x + band.width / 2).toBeCloseTo(170, CLOSE);
    expect(band.share).toBeCloseTo(0.2, CLOSE);
    // The soft edge is still the same few per cent of the length, outside the band.
    expect(band.soft).toBeCloseTo(CROP_SOFT_EDGE_FRACTION * 572, CLOSE);
  });

  it("falls back to the automatic band for a share that is zero, negative or not a number", () => {
    const bounds = { x: -40, y: -10.5, width: 700, height: 650.25 };
    const today = cropBand(TIPS, bounds, 50);
    for (const share of [0, -0.3, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(cropBand(TIPS, bounds, 50, share)).toEqual(today);
    }
  });

  it("reports a share of 0 for tips that coincide", () => {
    const band = cropBand({ nose: { x: 5, y: 5 }, tail: { x: 5, y: 5 } }, { x: 0, y: 0, width: 10, height: 10 }, 0);
    expect(band.share).toBe(0);
  });

  it.each(BOARDS)("%s, a band narrower than the board (0.05): the soft edge still lies wholly outside it", (_n, lengthIn) => {
    const tips = { nose: { x: 100, y: 10 }, tail: { x: 100, y: 10 + lengthIn } };
    const band = cropBand(tips, { x: 0, y: 0, width: 400, height: 400 }, 15, 0.05);
    expect(band.width).toBeCloseTo(0.05 * lengthIn, CLOSE);
    expect(band.outer.width).toBeCloseTo(band.width + 2 * band.soft, CLOSE);
    expect(band.outer.x + band.outer.width / 2).toBeCloseTo(100, CLOSE);
    const [s0, s1, s2, s3] = band.stops;
    expect([s0, s3]).toEqual([0, 1]);
    expect(band.outer.x + s1 * band.outer.width).toBeCloseTo(band.x, CLOSE);
    expect(band.outer.x + s2 * band.outer.width).toBeCloseTo(band.x + band.width, CLOSE);
  });
});

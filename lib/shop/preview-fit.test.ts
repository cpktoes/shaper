import { describe, expect, it } from "vitest";
import { PREVIEW_FIT_FLOOR, PREVIEW_FLAT_SHARE, PREVIEW_WIRE_LEAST, previewFitScale, previewWireFit, standingViewBox, type PreviewDrawingShape } from "./preview-fit";

const height = (shapes: readonly PreviewDrawingShape[], width: number) => shapes.reduce((sum, d) => sum + d.perWidth * width + d.fixed, 0);

describe("previewFitScale — the preview's drawings share the room at one scale (sketch 024)", () => {
  const shapes: PreviewDrawingShape[] = [
    { perWidth: 0.25, fixed: 0 },
    { perWidth: 0.25, fixed: 24 },
    { perWidth: 0.12, fixed: 24 },
  ];

  it("draws at full width when the stack already fits", () => {
    expect(previewFitScale(height(shapes, 760) + 1, 760, shapes)).toBe(1);
  });

  it("narrows every drawing by one factor so the stack ends exactly at the room's edge", () => {
    const room = 300;
    const scale = previewFitScale(room, 760, shapes);
    expect(scale).toBeLessThan(1);
    expect(height(shapes, 760 * scale)).toBeCloseTo(room, 9);
  });

  it("never draws under the floor: below it the body scrolls", () => {
    expect(previewFitScale(10, 760, shapes)).toBe(PREVIEW_FIT_FLOOR);
    expect(PREVIEW_FIT_FLOOR).toBe(0.35);
  });

  it("stays at full width before anything is measured", () => {
    expect(previewFitScale(300, 0, shapes)).toBe(1);
    expect(previewFitScale(300, 760, [])).toBe(1);
    expect(previewFitScale(Number.NaN, 760, shapes)).toBe(1);
  });
});

describe("previewWireFit — the flat drawings take at most 55% of the room and the 3D the rest (sketch 024, round sixteen)", () => {
  const flat: PreviewDrawingShape[] = [
    { perWidth: 0.25, fixed: 13 },
    { perWidth: 0.12, fixed: 24 },
  ];

  it("narrows the flat drawings to 55% of the room and gives the 3D everything else", () => {
    const room = 500;
    const { scale, wireHeight } = previewWireFit(room, 760, flat);
    expect(scale).toBeLessThan(1);
    expect(height(flat, 760 * scale)).toBeCloseTo(room * PREVIEW_FLAT_SHARE, 9);
    expect(wireHeight).toBeCloseTo(room - room * PREVIEW_FLAT_SHARE, 9);
  });

  it("keeps the flat drawings whole when they fit, and the 3D takes the rest", () => {
    const { scale, wireHeight } = previewWireFit(2000, 300, flat);
    expect(scale).toBe(1);
    expect(wireHeight).toBeCloseTo(2000 - height(flat, 300), 9);
  });

  it("never draws the 3D under 120 dots", () => {
    expect(previewWireFit(100, 760, flat).wireHeight).toBe(PREVIEW_WIRE_LEAST);
    expect(PREVIEW_WIRE_LEAST).toBe(120);
  });
});

describe("standingViewBox — a lying drawing turned a quarter to stand nose up", () => {
  it("swaps the box's sides and carries its corners as rotate(90) carries a point", () => {
    expect(standingViewBox("0 10 1000 120")).toBe("-130 0 120 1000");
    const [sx, sy, sw, sh] = standingViewBox("-20 -60 900 80").split(" ").map(Number);
    for (const [x, y] of [
      [-20, -60],
      [880, -60],
      [-20, 20],
      [880, 20],
    ]) {
      expect(-y).toBeGreaterThanOrEqual(sx);
      expect(-y).toBeLessThanOrEqual(sx + sw);
      expect(x).toBeGreaterThanOrEqual(sy);
      expect(x).toBeLessThanOrEqual(sy + sh);
    }
  });
});

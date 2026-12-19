import { describe, expect, it } from "vitest";
import {
  PICK_MARKER_RADIUS_DOTS,
  PICK_STAGE_PAD_DOTS,
  fitPhotoToStage,
  markerAt,
  nextTipToPlace,
  pickHitRadiusDots,
  pixelsPerDot,
} from "./pick-tips-layout";

// The Pick the Tips view's own layout (Phase 23, 23-03): where the picture sits in the stage, how big a screen dot is
// in picture pixels, and which marker a press lands on. No formula lives in the stage or the dialog; they call these.

describe("fitPhotoToStage — the picture whole inside the stage, the box shaped like the stage", () => {
  it("a tall picture in a wide stage is fitted by its height and centred across", () => {
    const fit = fitPhotoToStage({ width: 1200, height: 1600 }, { width: 800, height: 600 }, 0);
    expect(fit.dotsPerPixel).toBeCloseTo(0.375, 12);
    expect(fit.viewBox.height).toBeCloseTo(1600, 9);
    expect(fit.viewBox.width).toBeCloseTo(2133.3333333, 6);
    // Centred on the picture: the same room either side of it.
    expect(fit.viewBox.y).toBeCloseTo(0, 9);
    expect(fit.viewBox.x + fit.viewBox.width / 2).toBeCloseTo(600, 9);
  });

  it("a wide picture in a tall stage is fitted by its width and centred up and down", () => {
    const fit = fitPhotoToStage({ width: 2000, height: 1000 }, { width: 400, height: 800 }, 0);
    expect(fit.dotsPerPixel).toBeCloseTo(0.2, 12);
    expect(fit.viewBox.width).toBeCloseTo(2000, 9);
    expect(fit.viewBox.x).toBeCloseTo(0, 9);
    expect(fit.viewBox.height).toBeCloseTo(4000, 9);
    expect(fit.viewBox.y + fit.viewBox.height / 2).toBeCloseTo(500, 9);
  });

  it("the box always has the stage's own proportions, so the stage is filled edge to edge", () => {
    const stage = { width: 390, height: 517 };
    const fit = fitPhotoToStage({ width: 1600, height: 1600 }, stage, PICK_STAGE_PAD_DOTS);
    expect(fit.viewBox.width / fit.viewBox.height).toBeCloseTo(stage.width / stage.height, 12);
    expect(fit.viewBox.width * fit.dotsPerPixel).toBeCloseTo(stage.width, 9);
  });

  it("the padding is kept clear round the picture on its tight side", () => {
    const fit = fitPhotoToStage({ width: 1000, height: 1000 }, { width: 840, height: 640 }, 20);
    // 600 dots of picture inside 640 less 20 each end.
    expect(fit.dotsPerPixel).toBeCloseTo(0.6, 12);
    expect(-fit.viewBox.y * fit.dotsPerPixel).toBeCloseTo(20, 9);
  });

  it("an unmeasured stage answers the picture itself and no scale", () => {
    const fit = fitPhotoToStage({ width: 1200, height: 900 }, { width: 0, height: 0 }, 20);
    expect(fit).toEqual({ viewBox: { x: 0, y: 0, width: 1200, height: 900 }, dotsPerPixel: 0 });
  });

  it("a padding bigger than the stage is dropped rather than turning the picture inside out", () => {
    const fit = fitPhotoToStage({ width: 100, height: 100 }, { width: 30, height: 30 }, 20);
    expect(fit.dotsPerPixel).toBeCloseTo(0.3, 12);
  });
});

describe("pixelsPerDot — one screen dot in picture pixels, so a marker keeps its drawn size", () => {
  it("is one over the fit times the zoom", () => {
    expect(pixelsPerDot(0.375, 3)).toBeCloseTo(1 / (0.375 * 3), 12);
    expect(pixelsPerDot(0.5, 1)).toBe(2);
  });

  it("is 1 while nothing is measured yet", () => {
    expect(pixelsPerDot(0, 1)).toBe(1);
    expect(pixelsPerDot(0.5, 0)).toBe(1);
  });
});

describe("the markers' size and reach", () => {
  it("a marker's ring is 11 dots", () => {
    expect(PICK_MARKER_RADIUS_DOTS).toBe(11);
  });

  it("a finger reaches 28 dots, a mouse 20", () => {
    expect(pickHitRadiusDots(true)).toBe(28);
    expect(pickHitRadiusDots(false)).toBe(20);
  });
});

describe("markerAt — which marker a press takes", () => {
  const markers = { nose: { x: 100, y: 100 }, tail: { x: 100, y: 400 } };

  it("answers the marker within reach", () => {
    expect(markerAt({ x: 110, y: 105 }, markers, false)).toBe("nose");
    expect(markerAt({ x: 100, y: 390 }, markers, false)).toBe("tail");
  });

  it("answers the nearer of two in reach", () => {
    const close = { nose: { x: 100, y: 100 }, tail: { x: 100, y: 120 } };
    expect(markerAt({ x: 100, y: 108 }, close, false)).toBe("nose");
    expect(markerAt({ x: 100, y: 112 }, close, false)).toBe("tail");
  });

  it("answers null beyond 20 dots with a mouse and beyond 28 on a coarse pointer", () => {
    expect(markerAt({ x: 100, y: 100 + 20 }, markers, false)).toBe("nose");
    expect(markerAt({ x: 100, y: 100 + 20.5 }, markers, false)).toBeNull();
    expect(markerAt({ x: 100, y: 100 + 20.5 }, markers, true)).toBe("nose");
    expect(markerAt({ x: 100, y: 100 + 28 }, markers, true)).toBe("nose");
    expect(markerAt({ x: 100, y: 100 + 28.5 }, markers, true)).toBeNull();
  });

  it("skips a marker not yet placed", () => {
    expect(markerAt({ x: 100, y: 100 }, { nose: null, tail: null }, false)).toBeNull();
    expect(markerAt({ x: 100, y: 400 }, { nose: null, tail: { x: 100, y: 400 } }, false)).toBe("tail");
  });
});

describe("nextTipToPlace — nose, then tail, then neither", () => {
  it("answers in order", () => {
    expect(nextTipToPlace({ nose: null, tail: null })).toBe("nose");
    expect(nextTipToPlace({ nose: { x: 1, y: 1 }, tail: null })).toBe("tail");
    expect(nextTipToPlace({ nose: { x: 1, y: 1 }, tail: { x: 1, y: 9 } })).toBeNull();
  });

  it("asks for the nose again when only the tail is in", () => {
    expect(nextTipToPlace({ nose: null, tail: { x: 1, y: 9 } })).toBe("nose");
  });
});

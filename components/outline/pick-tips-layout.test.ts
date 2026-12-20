import { describe, expect, it } from "vitest";
import { DEFAULT_MAX_ZOOM, ZOOM_STEP } from "@/components/viewer/zoom-math";
import {
  arrowKeysTip,
  LOUPE_EDGE_DOTS,
  LOUPE_LIFT_DOTS,
  LOUPE_MIN_FACTOR,
  LOUPE_MIN_TOTAL,
  PICK_MARKER_RADIUS_DOTS,
  PICK_STAGE_PAD_DOTS,
  PRESS_CLICK_MAX_DOTS,
  STRINGER_OVERRUN_DOTS,
  fitPhotoToStage,
  loupeFactor,
  loupeLabel,
  loupeMatrix,
  loupePlace,
  loupeRadiusDots,
  loupeTotal,
  markerAt,
  NUDGE_DOTS,
  NUDGE_SHIFT_DOTS,
  nudgeDots,
  nextTipToPlace,
  pickHitRadiusDots,
  pixelsPerDot,
  pressIsDrag,
  stringerDirection,
  stringerEnds,
  viewCentre,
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

describe("stringerEnds — the dashed stringer runs a little past each marker", () => {
  it("runs past each end along the pair's own line", () => {
    expect(stringerEnds({ x: 0, y: 0 }, { x: 0, y: 100 }, 30)).toEqual({ from: { x: 0, y: -30 }, to: { x: 0, y: 130 } });
  });

  it("a slanted pair runs past along its own slant", () => {
    const { from, to } = stringerEnds({ x: 10, y: 20 }, { x: 40, y: 60 }, 10);
    // The pair is a 3-4-5 line: 10 along it is 6 across and 8 down.
    expect(from.x).toBeCloseTo(4, 12);
    expect(from.y).toBeCloseTo(12, 12);
    expect(to.x).toBeCloseTo(46, 12);
    expect(to.y).toBeCloseTo(68, 12);
  });

  it("two marks on one spot run straight up and down", () => {
    expect(stringerEnds({ x: 5, y: 5 }, { x: 5, y: 5 }, 30)).toEqual({ from: { x: 5, y: -25 }, to: { x: 5, y: 35 } });
  });

  it("the overrun is 30 dots", () => {
    expect(STRINGER_OVERRUN_DOTS).toBe(30);
  });
});

describe("stringerDirection — which way the stringer runs, for the loupe", () => {
  it("runs from nose to tail", () => {
    const d = stringerDirection({ nose: { x: 10, y: 20 }, tail: { x: 40, y: 60 } });
    expect(d.x).toBeCloseTo(0.6, 12);
    expect(d.y).toBeCloseTo(0.8, 12);
  });

  it("runs straight down until both tips are in, or when they share a spot", () => {
    expect(stringerDirection({ nose: { x: 10, y: 20 }, tail: null })).toEqual({ x: 0, y: 1 });
    expect(stringerDirection({ nose: null, tail: null })).toEqual({ x: 0, y: 1 });
    expect(stringerDirection({ nose: { x: 3, y: 3 }, tail: { x: 3, y: 3 } })).toEqual({ x: 0, y: 1 });
  });
});

describe("the loupe's size, lift and magnification (the orchestrator's ruling on D-07, 2026-12-18)", () => {
  it("is 72.5 dots round on a coarse pointer and 85 with a mouse: 25% over sketch 028's 58 and 68 (quick 261220-k0m)", () => {
    expect(loupeRadiusDots(true)).toBe(72.5);
    expect(loupeRadiusDots(false)).toBe(85);
    expect(loupeRadiusDots(true)).toBe(1.25 * 58);
    expect(loupeRadiusDots(false)).toBe(1.25 * 68);
  });

  it("is lifted 44 dots clear of the finger", () => {
    expect(LOUPE_LIFT_DOTS).toBe(44);
  });

  it("its own factor is the larger of 2 and 6 over the view's zoom", () => {
    expect(LOUPE_MIN_FACTOR).toBe(2);
    expect(LOUPE_MIN_TOTAL).toBe(6);
    expect(loupeFactor(1)).toBe(6);
    expect(loupeFactor(2)).toBe(3);
    expect(loupeFactor(3)).toBe(2);
    expect(loupeFactor(4)).toBe(2);
    expect(loupeFactor(10)).toBe(2);
  });

  it("its total over the fitted photo is 6 up to 3x and twice the zoom beyond", () => {
    expect(loupeTotal(1)).toBe(6);
    expect(loupeTotal(2)).toBe(6);
    expect(loupeTotal(2.5)).toBeCloseTo(6, 12);
    expect(loupeTotal(3)).toBe(6);
    expect(loupeTotal(3.5)).toBe(7);
    expect(loupeTotal(4)).toBe(8);
    expect(loupeTotal(10)).toBe(20);
  });

  it("its total is never under 6 at any level from 1x to the viewers' maximum", () => {
    for (let zoom = 1; zoom <= DEFAULT_MAX_ZOOM; zoom += ZOOM_STEP) {
      expect(loupeTotal(zoom)).toBeGreaterThanOrEqual(6 - 1e-12);
    }
  });

  it("its label reads the total", () => {
    expect(loupeLabel(1)).toBe("×6");
    expect(loupeLabel(2.5)).toBe("×6");
    expect(loupeLabel(3)).toBe("×6");
    expect(loupeLabel(3.5)).toBe("×7");
    expect(loupeLabel(4)).toBe("×8");
  });
});

describe("loupePlace — straight above the pointer, below it near the top, never off the stage sideways", () => {
  const stage = { width: 800, height: 600 };
  // The radii the view draws with (quick 261220-k0m: 25% bigger than sketch 028's), so every rule is proved at that size.
  const FINE = loupeRadiusDots(false);
  const R = loupeRadiusDots(true);

  it("sits straight above the pointer by its radius and the lift", () => {
    expect(loupePlace({ x: 400, y: 400 }, stage, FINE)).toEqual({ cx: 400, cy: 400 - FINE - LOUPE_LIFT_DOTS, below: false });
  });

  it("drops below the pointer by the same when above would cross the stage's top edge", () => {
    expect(loupePlace({ x: 400, y: 100 }, stage, FINE)).toEqual({ cx: 400, cy: 100 + FINE + LOUPE_LIFT_DOTS, below: true });
  });

  it("is kept inside the stage at either side", () => {
    expect(loupePlace({ x: 10, y: 400 }, stage, R).cx).toBe(R + LOUPE_EDGE_DOTS);
    expect(loupePlace({ x: 795, y: 400 }, stage, R).cx).toBe(800 - R - LOUPE_EDGE_DOTS);
  });

  it("is centred across a stage too narrow for it", () => {
    expect(loupePlace({ x: 10, y: 400 }, { width: 100, height: 600 }, R).cx).toBe(50);
  });

  it("never drops below the pointer when the bottom of the stage would cut it off", () => {
    // 600 tall, finger 560 down: above fits, so it stays above; finger 100 down: below fits.
    expect(loupePlace({ x: 400, y: 560 }, stage, R).below).toBe(false);
    const place = loupePlace({ x: 400, y: 100 }, stage, R);
    expect(place.below).toBe(true);
    expect(place.cy + R).toBeLessThanOrEqual(600 - LOUPE_EDGE_DOTS);
  });

  describe("on a sideways phone's short stage (WR-03)", () => {
    for (const height of [197, 227]) {
      const short = { width: 844, height };
      it(`at ${String(height)} dots tall the loupe is whole on the stage and the pointer is on it, at every finger height`, () => {
        for (const x of [20, 200, 422, 700, 830]) {
          for (let y = 0; y <= height; y += 1) {
            const { cx, cy } = loupePlace({ x, y }, short, R);
            expect(cy - R, `top at x ${String(x)} y ${String(y)}`).toBeGreaterThanOrEqual(LOUPE_EDGE_DOTS - 1e-9);
            expect(cy + R, `bottom at x ${String(x)} y ${String(y)}`).toBeLessThanOrEqual(height - LOUPE_EDGE_DOTS + 1e-9);
            expect(cx - R).toBeGreaterThanOrEqual(LOUPE_EDGE_DOTS - 1e-9);
            expect(cx + R).toBeLessThanOrEqual(844 - LOUPE_EDGE_DOTS + 1e-9);
          }
        }
      });
    }

    it("a 197-dot stage puts the loupe beside the finger, level with it and clear of it, wherever neither above nor below fits", () => {
      const height = 197;
      const short = { width: 844, height };
      const aboveFrom = 2 * R + LOUPE_LIFT_DOTS + LOUPE_EDGE_DOTS;
      const belowTo = height - 2 * R - LOUPE_LIFT_DOTS - LOUPE_EDGE_DOTS;
      const beside: number[] = [];
      for (let y = 0; y <= height; y += 1) {
        if (y >= aboveFrom || y <= belowTo) continue;
        beside.push(y);
        const place = loupePlace({ x: 422, y }, short, R);
        expect(place.below).toBe(false);
        // To the left of the finger by the radius and the lift, so the finger never sits under the loupe.
        expect(place.cx).toBe(422 - (R + LOUPE_LIFT_DOTS));
        expect(Math.abs(place.cx - 422)).toBeGreaterThan(R);
        // As level with the finger as the stage allows.
        expect(place.cy).toBe(Math.min(Math.max(y, R + LOUPE_EDGE_DOTS), height - R - LOUPE_EDGE_DOTS));
      }
      // At 72.5 dots that is every finger height from 3 to 194.
      expect(beside[0]).toBe(3);
      expect(beside[beside.length - 1]).toBe(194);
      expect(beside).toHaveLength(192);
    });

    it("goes to the right when the finger is at the stage's left end, and back inside the stage when neither side has room", () => {
      const short = { width: 844, height: 197 };
      expect(loupePlace({ x: 30, y: 100 }, short, R).cx).toBe(30 + R + LOUPE_LIFT_DOTS);
      const narrow = { width: 200, height: 197 };
      const place = loupePlace({ x: 100, y: 100 }, narrow, R);
      expect(place.cx).toBeGreaterThanOrEqual(R + LOUPE_EDGE_DOTS);
      expect(place.cx).toBeLessThanOrEqual(200 - R - LOUPE_EDGE_DOTS);
    });
  });
});

describe("loupeMatrix — the picture inside the loupe, the marker's point at the loupe's centre", () => {
  it("scales by the given dots per picture pixel and puts the point at the centre", () => {
    const m = loupeMatrix({ x: 500, y: 900 }, { cx: 300, cy: 200 }, 0.46 * 3 * 2);
    expect(m.scale).toBeCloseTo(2.76, 12);
    expect(500 * m.scale + m.e).toBeCloseTo(300, 9);
    expect(900 * m.scale + m.f).toBeCloseTo(200, 9);
  });
});

describe("pressIsDrag — a mouse press is a click until it travels more than a few dots (WR-05)", () => {
  it("is a click when it stays still or moves no more than the limit, in any direction", () => {
    expect(pressIsDrag({ x: 100, y: 100 }, { x: 100, y: 100 })).toBe(false);
    expect(pressIsDrag({ x: 100, y: 100 }, { x: 100 + PRESS_CLICK_MAX_DOTS, y: 100 })).toBe(false);
    expect(pressIsDrag({ x: 100, y: 100 }, { x: 100, y: 100 - PRESS_CLICK_MAX_DOTS })).toBe(false);
  });

  it("is a drag once it is farther than the limit, straight or at a slant", () => {
    expect(pressIsDrag({ x: 100, y: 100 }, { x: 100 + PRESS_CLICK_MAX_DOTS + 0.5, y: 100 })).toBe(true);
    expect(pressIsDrag({ x: 0, y: 0 }, { x: 4, y: 4 })).toBe(true);
  });
});

describe("nudgeDots — the arrow keys move a tip a dot, ten with Shift (WR-07)", () => {
  it("moves one dot a press, right and down being positive", () => {
    expect(nudgeDots("ArrowLeft", false)).toEqual({ x: -NUDGE_DOTS, y: 0 });
    expect(nudgeDots("ArrowRight", false)).toEqual({ x: NUDGE_DOTS, y: 0 });
    expect(nudgeDots("ArrowUp", false)).toEqual({ x: 0, y: -NUDGE_DOTS });
    expect(nudgeDots("ArrowDown", false)).toEqual({ x: 0, y: NUDGE_DOTS });
  });

  it("moves ten times as far with Shift held", () => {
    expect(NUDGE_SHIFT_DOTS).toBe(10 * NUDGE_DOTS);
    expect(nudgeDots("ArrowRight", true)).toEqual({ x: NUDGE_SHIFT_DOTS, y: 0 });
    expect(nudgeDots("ArrowUp", true)).toEqual({ x: 0, y: -NUDGE_SHIFT_DOTS });
  });

  it("answers null for any other key", () => {
    expect(nudgeDots("Enter", false)).toBeNull();
    expect(nudgeDots("a", true)).toBeNull();
  });
});

describe("viewCentre — the middle of what is on screen (WR-07)", () => {
  it("is the middle of the box", () => {
    expect(viewCentre({ x: 100, y: 200, width: 400, height: 300 })).toEqual({ x: 300, y: 350 });
  });
});

describe("arrowKeysTip — the arrows move the last tip touched, and nothing before (quick 261220-j91)", () => {
  const placed = { x: 120, y: 340 };
  const other = { x: 130, y: 1800 };

  it("answers none before any tip has been touched, whatever is placed", () => {
    expect(arrowKeysTip(null, { nose: null, tail: null })).toBeNull();
    expect(arrowKeysTip(null, { nose: placed, tail: null })).toBeNull();
    expect(arrowKeysTip(null, { nose: placed, tail: other })).toBeNull();
  });

  it("answers the tip last touched while it is placed", () => {
    expect(arrowKeysTip("nose", { nose: placed, tail: null })).toBe("nose");
    expect(arrowKeysTip("tail", { nose: placed, tail: other })).toBe("tail");
  });

  it("answers none for a tip touched but since taken back (a pinch), so the arrows never place it", () => {
    expect(arrowKeysTip("tail", { nose: placed, tail: null })).toBeNull();
    expect(arrowKeysTip("nose", { nose: null, tail: null })).toBeNull();
  });

  it("never minds the other tip's state", () => {
    expect(arrowKeysTip("nose", { nose: placed, tail: null })).toBe("nose");
    expect(arrowKeysTip("nose", { nose: placed, tail: other })).toBe("nose");
    expect(arrowKeysTip("tail", { nose: null, tail: other })).toBe("tail");
  });
});

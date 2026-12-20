import { describe, expect, it } from "vitest";
import { inchesToMm, mm } from "./units";
import { formatDim } from "./measure-display";
import { CROP_WIDTH_RANGE_IN, CROP_WIDTH_STEP_IN, autoCropWidth } from "./photo-guide";
import {
  PHOTO_OPACITY_PERCENT,
  photoChipText,
  photoCropWidthSlider,
  photoLengthNote,
  photoOpacityFromPercent,
  photoOpacityPercent,
  photoSeeThroughLabel,
} from "./photo-guide-text";

/**
 * The photo guide's length note (Phase 23, D-02), word for word: three parts so the live length can be drawn in bold,
 * and the length in the shaper's own system.
 */

const BEFORE = "Set this board's length to the board in the photo first (it is ";
const AFTER = " now). The tips you pick land on this board's tips, and that is what makes the sizes true.";

describe("photoLengthNote", () => {
  it("reads a 7'2\" board in Imperial", () => {
    expect(photoLengthNote(mm(2184.4), "imperial")).toEqual({ before: BEFORE, length: "7'2\"", after: AFTER });
  });

  it("reads the same board in centimetres in Metric, the words around it unchanged", () => {
    expect(photoLengthNote(mm(2184.4), "metric")).toEqual({ before: BEFORE, length: "218.4 cm", after: AFTER });
  });

  it("reads the whole note as one sentence", () => {
    const note = photoLengthNote(mm(2184.4), "imperial");
    expect(`${note.before}${note.length}${note.after}`).toBe(
      "Set this board's length to the board in the photo first (it is 7'2\" now). The tips you pick land on this board's tips, and that is what makes the sizes true.",
    );
  });
});

/**
 * The See-through slider and the chip's words (Phase 23, 23-04, D-02, D-03): the slider runs 10% to 90% in steps of 5 (the
 * sketch's range, flagged for the founder), and a stored see-through always reads as a whole step inside it.
 */
describe("the See-through slider's percent", () => {
  it("runs 10 to 90 in steps of 5", () => {
    expect(PHOTO_OPACITY_PERCENT).toEqual({ min: 10, max: 90, step: 5 });
  });

  it("reads 35 for the starting see-through, and for a value a hair under it", () => {
    expect(photoOpacityPercent(0.35)).toBe(35);
    expect(photoOpacityPercent(0.349999)).toBe(35);
  });

  it("keeps a value outside the range at its nearest end", () => {
    expect(photoOpacityPercent(0.02)).toBe(10);
    expect(photoOpacityPercent(1)).toBe(90);
  });

  it("turns a percent back into a see-through and round again, at every step", () => {
    expect(photoOpacityFromPercent(35)).toBe(0.35);
    for (let p = PHOTO_OPACITY_PERCENT.min; p <= PHOTO_OPACITY_PERCENT.max; p += PHOTO_OPACITY_PERCENT.step) {
      expect(photoOpacityPercent(photoOpacityFromPercent(p))).toBe(p);
    }
  });
});

describe("the See-through row's label and the chip's words", () => {
  it("labels the row in the house form, Name — value", () => {
    expect(photoSeeThroughLabel(0.35)).toBe("See-through — 35%");
  });

  it("gives the chip its two words", () => {
    expect(photoChipText(0.35)).toEqual({ label: "Photo", percent: "35%" });
  });
});

/**
 * The Crop Width slider (quick 261220-k0m): a dim, read through the app's own `formatDim` — inches to the usual 1/16" in
 * Imperial with 1/4" steps over 4" to 60", centimetres to one decimal in Metric with 0.5 cm steps over 10.5 to 152.0 cm.
 */
describe("photoCropWidthSlider", () => {
  const LENGTH = inchesToMm(112); // 9'4"
  const WIDTH = inchesToMm(22.5);

  it("untouched on a 9'4\" × 22 1/2\" reads the automatic 44.8\" in Imperial", () => {
    const view = photoCropWidthSlider(null, LENGTH, WIDTH, "imperial");
    expect(view.value).toBeCloseTo(44.8, 9);
    expect(view.min).toBe(CROP_WIDTH_RANGE_IN.min);
    expect(view.max).toBe(CROP_WIDTH_RANGE_IN.max);
    expect(view.step).toBe(CROP_WIDTH_STEP_IN);
    expect(view.valueText).toBe(formatDim(autoCropWidth(LENGTH, WIDTH), "imperial"));
    expect(view.valueText).toBe('44 13/16"');
  });

  it("the same in Metric reads centimetres, over 10.5 to 152.0 cm in 5 mm steps", () => {
    const view = photoCropWidthSlider(null, LENGTH, WIDTH, "metric");
    expect(view.min).toBe(105);
    expect(view.max).toBe(1520);
    expect(view.step).toBe(5);
    expect(view.valueText).toBe(formatDim(autoCropWidth(LENGTH, WIDTH), "metric"));
    expect(view.valueText).toBe("113.8 cm");
    expect(formatDim(mm(view.min), "metric")).toBe("10.5 cm");
    expect(formatDim(mm(view.max), "metric")).toBe("152.0 cm");
  });

  it("the slider's left end is a share of exactly 4\" (Imperial) or 105 mm (Metric) over the length", () => {
    const imperial = photoCropWidthSlider(null, LENGTH, WIDTH, "imperial");
    expect(imperial.toShare(imperial.min)).toBeCloseTo(inchesToMm(4) / LENGTH, 12);
    const metric = photoCropWidthSlider(null, LENGTH, WIDTH, "metric");
    expect(metric.toShare(metric.min)).toBeCloseTo(105 / LENGTH, 12);
  });

  it("a set share reads share × the length, and reads it back", () => {
    const share = inchesToMm(26.25) / LENGTH;
    const view = photoCropWidthSlider(share, LENGTH, WIDTH, "imperial");
    expect(view.valueText).toBe('26 1/4"');
    expect(view.value).toBeCloseTo(26.25, 9);
    expect(view.toShare(26.25)).toBeCloseTo(share, 12);
  });

  it("set at 4\" on 9'4\", then the length set to 4'0\": the label tells the true width and the dot rests at the end", () => {
    const share = inchesToMm(4) / LENGTH;
    const shorter = inchesToMm(48);
    const view = photoCropWidthSlider(share, shorter, WIDTH, "imperial");
    expect(view.valueText).toBe(formatDim(mm(share * shorter), "imperial"));
    expect(view.valueText).toBe('1 11/16"');
    expect(view.value).toBe(view.min);
    const metric = photoCropWidthSlider(share, shorter, WIDTH, "metric");
    expect(metric.value).toBe(metric.min);
    expect(metric.valueText).toBe(formatDim(mm(share * shorter), "metric"));
  });
});

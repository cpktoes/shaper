import { describe, expect, it } from "vitest";
import { mm } from "./units";
import {
  PHOTO_OPACITY_PERCENT,
  photoChipText,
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

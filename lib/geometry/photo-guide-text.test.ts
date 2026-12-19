import { describe, expect, it } from "vitest";
import { mm } from "./units";
import { photoLengthNote } from "./photo-guide-text";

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

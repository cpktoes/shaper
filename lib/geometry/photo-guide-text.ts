/**
 * The photo guide's length note (Phase 23, D-02), built in three parts so the board's live length can be drawn in bold
 * and no component ever formats it. The length reads in the shaper's own system through the display boundary: `7'2"` in
 * Imperial, `218.4 cm` in Metric.
 *
 * Pure: no React, no browser, no database.
 */
import { formatLength } from "./measure-display";
import type { Mm, UnitsSystem } from "./units";

export interface PhotoLengthNote {
  before: string;
  length: string;
  after: string;
}

/** "Set this board's length to the board in the photo first (it is 7'2" now). …", with the length in its own part. */
export function photoLengthNote(length: Mm, system: UnitsSystem): PhotoLengthNote {
  return {
    before: "Set this board's length to the board in the photo first (it is ",
    length: formatLength(length, system),
    after: " now). The tips you pick land on this board's tips, and that is what makes the sizes true.",
  };
}

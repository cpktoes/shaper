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

/**
 * The See-through slider's range, in whole percent (Phase 23, 23-04, D-02): 10% (Faint) to 90% (Solid) in steps of 5. The
 * sketch's range, flagged for the founder: a picture never goes fully clear (it would look gone while the chip says it is
 * in) and never fully solid (the outline always reads over it).
 */
export const PHOTO_OPACITY_PERCENT = { min: 10, max: 90, step: 5 } as const;

/** A stored see-through (0 to 1) as the slider's whole percent: the nearest step, kept inside the range. */
export function photoOpacityPercent(opacity: number): number {
  const { min, max, step } = PHOTO_OPACITY_PERCENT;
  const percent = Math.round((opacity * 100) / step) * step;
  if (!Number.isFinite(percent)) return min;
  return Math.min(max, Math.max(min, percent));
}

/** The slider's whole percent as the see-through the picture is drawn at (0 to 1). */
export function photoOpacityFromPercent(percent: number): number {
  return photoOpacityPercent(percent / 100) / 100;
}

/** The See-through row's label in the house form, `Name — value`: `See-through — 35%`. */
export function photoSeeThroughLabel(opacity: number): string {
  return `See-through — ${String(photoOpacityPercent(opacity))}%`;
}

/** The chip's two words (D-03): `Photo` and the live percent, `35%`. */
export function photoChipText(opacity: number): { label: string; percent: string } {
  return { label: "Photo", percent: `${String(photoOpacityPercent(opacity))}%` };
}

/**
 * The photo guide's length note (Phase 23, D-02), built in three parts so the board's live length can be drawn in bold
 * and no component ever formats it. The length reads in the shaper's own system through the display boundary: `7'2"` in
 * Imperial, `218.4 cm` in Metric.
 *
 * Pure: no React, no browser, no database.
 */
import { formatDim, formatLength, measureSlider } from "./measure-display";
import { CROP_WIDTH_RANGE_IN, CROP_WIDTH_STEP_IN, CROP_WIDTH_STEP_MM, cropShareOf, cropWidthOf } from "./photo-guide";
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

/** The Crop Width slider's view: what its dot, track and label show, and how a dragged value becomes a share. */
export interface PhotoCropWidthSlider {
  /** The true width the band is drawn at now, as a dim: `44 13/16"` or `113.8 cm`. */
  valueText: string;
  /** Where the dot sits, kept inside the track (the label, not the dot, tells a width past either end). */
  value: number;
  min: number;
  max: number;
  step: number;
  /** A dragged slider value as the share of the length the store keeps, or null when it makes no usable share. */
  toShare: (dragged: number) => number | null;
}

/**
 * The Crop Width slider (quick 261220-k0m). A crop width is a distance across the board, so it reads as a dim through
 * `formatDim` and slides through `measureSlider`: inches in 1/4" steps over 4" to 60" in Imperial, whole millimetres in
 * 5 mm steps over 105 to 1520 in Metric. `share` is the store's (null = automatic, today's band); the label always reads
 * the width drawn now, `share × length`, even when a later change of length takes it past either end of the track.
 */
export function photoCropWidthSlider(
  share: number | null,
  length: Mm,
  widePointWidth: Mm,
  system: UnitsSystem,
): PhotoCropWidthSlider {
  const width = cropWidthOf(share, length, widePointWidth);
  const view = measureSlider(width, CROP_WIDTH_RANGE_IN, CROP_WIDTH_STEP_IN, CROP_WIDTH_STEP_MM, system);
  return {
    valueText: formatDim(width, system),
    value: Math.min(view.max, Math.max(view.min, view.value)),
    min: view.min,
    max: view.max,
    step: view.step,
    toShare: (dragged: number) => cropShareOf(view.toMm(dragged), length),
  };
}

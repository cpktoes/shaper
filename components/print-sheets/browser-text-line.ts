/**
 * Where a browser stands a line of text on its baseline.
 *
 * Today's sheet is drawn by a browser, and a browser does not put a baseline exactly where the font's own numbers say: it
 * rounds the font's ascent and descent to whole dots and floors the half-leading (the space a taller line puts above the
 * text). The result is the baseline's distance below the top of the line. The printed pages use the same rule so a word stands
 * where today's sheet stands it, to the dot.
 *
 * This is a fact about Inter and about how browsers lay a line out, not a layout figure, so it lives here rather than in
 * `order-form-layout.ts`. Pure: no React, no browser.
 */
import { inchesToMm } from "@/lib/geometry/units";

/** Inter's ascent and descent, as shares of the type size (1984 and 494 of 2048 units — `sheet-font-metrics.json`). */
const ASCENT_EM = 1984 / 2048;
const DESCENT_EM = 494 / 2048;

/** One CSS dot (a pixel at 96 to the inch) in millimetres. */
const DOT_MM = inchesToMm(1 / 96);

/**
 * How far below the top of its line the baseline stands, in millimetres, for type of `sizePt` points set on a line
 * `lineHeightMultiple` times as tall as the type is.
 */
export function baselineBelowLineTopMm(sizePt: number, lineHeightMultiple: number): number {
  const dots = sizePt / 0.75;
  const ascent = Math.round(ASCENT_EM * dots);
  const descent = Math.round(DESCENT_EM * dots);
  const line = dots * lineHeightMultiple;
  const halfLeading = Math.floor((line - (ascent + descent)) / 2);
  return (halfLeading + ascent) * DOT_MM;
}

/** How tall a line of type `sizePt` points is when set `lineHeightMultiple` times the type size, in millimetres. */
export function lineHeightMm(sizePt: number, lineHeightMultiple: number): number {
  return (sizePt / 0.75) * lineHeightMultiple * DOT_MM;
}

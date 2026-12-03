/**
 * The founder's logo as a page-description drawing: one even-odd filled path in the ink (so the holes in the e, a, p, o, c and
 * m stay open), scaled to a width and standing on a baseline — exactly where the `Wordmark` component's `baseline` mode puts it
 * on today's sheet: the letters stand on the line, and the p's tail hangs below it.
 *
 * Pure: no React, no browser.
 */
import { WORDMARK_BASELINE, WORDMARK_PATH, WORDMARK_WIDTH } from "@/components/wordmark-path";
import type { SheetItem } from "../sheet-page";
import { parsePath } from "../sheet-path";

/**
 * The logo `widthMm` wide, its left edge at `x` and the letters' baseline at `baselineY` (the p's tail falls below it).
 * `part` names the item for tests.
 */
export function wordmarkItem(x: number, baselineY: number, widthMm: number, color: string, part = "wordmark"): SheetItem {
  const scale = widthMm / WORDMARK_WIDTH;
  return {
    kind: "path",
    d: parsePath(WORDMARK_PATH, { scaleX: scale, scaleY: scale, offsetX: x, offsetY: baselineY - WORDMARK_BASELINE * scale }),
    fill: color,
    fillRule: "evenodd",
    part,
  };
}

/** How far the logo stands above its baseline, in millimetres, at this width (the letters' own height). */
export function wordmarkHeightAboveBaselineMm(widthMm: number): number {
  return (WORDMARK_BASELINE * widthMm) / WORDMARK_WIDTH;
}

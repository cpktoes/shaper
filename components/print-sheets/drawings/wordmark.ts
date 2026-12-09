/**
 * The founder's logo as a page-description drawing: one even-odd filled path in the ink (so the holes in the e, a, p, o, c and
 * m stay open), scaled to a width and standing on a baseline — exactly where the `Wordmark` component's `baseline` mode puts it
 * on today's sheet: the letters stand on the line, and the p's tail hangs below it.
 *
 * Pure: no React, no browser.
 *
 * Also the Shaper Assistant mark's block for the printed templates (`markBlockFor`, quick 261209-keo).
 */
import { WORDMARK_BASELINE, WORDMARK_HEIGHT, WORDMARK_PATH, WORDMARK_WIDTH } from "@/components/wordmark-path";
import type { BrandLogo } from "@/lib/brand-preference";
import { logoInBox, markBlockLayout, type MarkArrangement, type MarkBlockLayout } from "@/lib/geometry/print-mark";
import { MARK_BRAND_LOGO_MAX_HEIGHT_MM, MARK_LETTER_HEIGHT_MM } from "@/lib/geometry/template";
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

/**
 * The top of the h, the wordmark's tallest letter, in the path's own units (quick 261209-keo): the smallest y of the h's
 * outline (the path's second shape). Its letters stand `WORDMARK_BASELINE - WORDMARK_ASCENDER_TOP` = 145.51 units tall.
 * `mark-block.test.ts` reads it back off the path.
 */
export const WORDMARK_ASCENDER_TOP = 2.44;

/** Millimetres per path unit that make the wordmark's tall letters (the h, top to baseline) stand `letterMm` tall. */
export function wordmarkScaleForLetterHeight(letterMm: number): number {
  return letterMm / (WORDMARK_BASELINE - WORDMARK_ASCENDER_TOP);
}

/** The wordmark's whole box on a printed template, its tall letters exactly half an inch: 142.26 x 16.48 mm (5.60" long). */
export function markLogoSlotMm(): { widthMm: number; heightMm: number } {
  const scale = wordmarkScaleForLetterHeight(MARK_LETTER_HEIGHT_MM);
  return { widthMm: WORDMARK_WIDTH * scale, heightMm: WORDMARK_HEIGHT * scale };
}

/**
 * The Shaper Assistant mark's block for one sheet — the one place every sheet gets it, so no sheet can size a logo
 * differently. Free (no logo): the wordmark at half-inch letters. Premium: the shaper's logo in the wordmark's place, as large
 * as fits a box an inch tall and the wordmark's 5.6" long, its shape kept (the founder, 2026-12-09, answer A4).
 */
export function markBlockFor(brandLogo: BrandLogo | null, arrangement: MarkArrangement): MarkBlockLayout {
  const slot = markLogoSlotMm();
  const logo = brandLogo === null ? slot : logoInBox(brandLogo, slot.widthMm, MARK_BRAND_LOGO_MAX_HEIGHT_MM);
  return markBlockLayout(logo, arrangement, slot.widthMm);
}

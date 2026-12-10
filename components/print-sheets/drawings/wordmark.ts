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
import {
  logoInBox,
  markBlockLayout,
  overviewMarkScale,
  scaleMarkBlock,
  type MarkArrangement,
  type MarkBlockLayout,
} from "@/lib/geometry/print-mark";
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

/** The wordmark's whole box at the mark's design size, its tall letters exactly half an inch: 142.26 x 16.48 mm (5.60" long).
 * Every sheet prints it shrunk by `markPrintScale`. */
export function markLogoSlotMm(): { widthMm: number; heightMm: number } {
  const scale = wordmarkScaleForLetterHeight(MARK_LETTER_HEIGHT_MM);
  return { widthMm: WORDMARK_WIDTH * scale, heightMm: WORDMARK_HEIGHT * scale };
}

/** The logo's size at the design size: the wordmark at half-inch letters, or the shaper's logo as large as fits a box an
 * inch tall and the wordmark's 5.6" long, its shape kept (the founder, 2026-12-09, answer A4). */
function designLogo(brandLogo: BrandLogo | null): { widthMm: number; heightMm: number } {
  const slot = markLogoSlotMm();
  return !brandLogo ? slot : logoInBox(brandLogo, slot.widthMm, MARK_BRAND_LOGO_MAX_HEIGHT_MM);
}

/**
 * The size every sheet prints the mark at, as a share of the design size: the Overview corner's own rule
 * (`overviewMarkScale`) applied to the design-size column block for this logo. The founder's second look (2026-12-09): "Oh,
 * the logo came out bigger than I expected. how about all of them get only as big as the Overview sheet." So free prints at
 * 0.534 and an inch-tall logo at 0.495 on every sheet; a logo up to about 20.9 mm tall prints at the free size.
 */
export function markPrintScale(brandLogo: BrandLogo | null): number {
  const logo = designLogo(brandLogo);
  return overviewMarkScale(markBlockLayout(logo, "column", markLogoSlotMm().widthMm));
}

/**
 * The Shaper Assistant mark's block for one sheet, at the size it prints — the one place every sheet gets it, so no sheet
 * can size the mark or a logo differently. Laid out at the design size in this sheet's arrangement (a row on the cut-out
 * sheets and the rail page, a column on the Overview), then shrunk as one piece by `markPrintScale`. The Overview's corner
 * therefore draws its column at scale 1, and every sheet's QR, wordmark and line match it.
 */
export function markBlockFor(brandLogo: BrandLogo | null, arrangement: MarkArrangement): MarkBlockLayout {
  const block = markBlockLayout(designLogo(brandLogo), arrangement, markLogoSlotMm().widthMm);
  return scaleMarkBlock(block, markPrintScale(brandLogo));
}

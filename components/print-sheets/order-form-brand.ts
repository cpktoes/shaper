/**
 * A premium shaper's own brand in page 1's logo box (Phase 19, D-09, D-10, D-11; UI-SPEC § 6): their logo and up to five
 * lines — name, phone, two address lines, contact — drawn inside the same rounded box the Shaper Assistant wordmark sits in
 * today, in place of the wordmark.
 *
 * Two layouts. **Logo on Top**: the logo across the top, as large as the room the lines leave, the lines centred under it.
 * **Logo at Left**: the logo at most 22 mm wide at the room's left, the lines left-aligned beside it. With no lines typed
 * the logo fills the whole room, centred. A line left empty prints nothing and takes no room (the next one moves up).
 *
 * Light and pure on purpose: no React, no board and no page builder, only the sheet's text measures and the layout file,
 * so App Default Settings' preview (a later plan) can draw the very same block without loading the whole order form.
 * Every figure is read from `ORDER_FORM_LAYOUT`; nothing here is a layout number of its own.
 */
import type { BrandLineKey, SheetBrand } from "@/lib/brand-preference";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import { textItem, type SheetItem, type SheetWeight } from "./sheet-page";
import { ascentMm, descentMm, pointsToMm } from "./sheet-text";

const L = ORDER_FORM_LAYOUT;
const P1 = L.page1;
const B = P1.brand;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The sheet part each line prints as, in the order the lines print (`BRAND_LINE_KEYS`' order; the test holds them equal). */
export const BRAND_LINE_PARTS: Record<BrandLineKey, string> = {
  name: "brand-name",
  phone: "brand-phone",
  address1: "brand-address-1",
  address2: "brand-address-2",
  contact: "brand-contact",
};

/**
 * Page 1's logo box, worked from the layout file alone, exactly as `page1Frame()` places it: the sheet's content box
 * (inside its border and padding), the header band's share of its height, and as wide as the spine, the band gap and the
 * left column together.
 */
export function logoBoxRect(): Rect {
  const inset = L.sheetBorderMm + L.sheetPaddingMm;
  const content = { x: L.sheet.x + inset, y: L.sheet.y + inset, w: L.sheet.w - 2 * inset, h: L.sheet.h - 2 * inset };
  const spineW = P1.spine.widthMm;
  const gap = L.bandGapMm;
  const leftW = (content.w - spineW - gap) * P1.share.leftColumn;
  return { x: content.x, y: content.y, w: spineW + gap + leftW, h: content.h * P1.share.header };
}

/** One line to print: its words (trimmed), type size, weight and part. */
interface BrandLine {
  text: string;
  sizePt: number;
  weight: SheetWeight;
  part: string;
}

/** The lines that print, in order: every typed line, trimmed; an empty or all-space line is left out (D-11). */
function printedLines(brand: SheetBrand): BrandLine[] {
  const lines: BrandLine[] = [];
  for (const key of Object.keys(BRAND_LINE_PARTS) as BrandLineKey[]) {
    const text = brand.lines[key].trim();
    if (text.length === 0) continue;
    const isName = key === "name";
    lines.push({ text, sizePt: isName ? B.namePt : B.linePt, weight: isName ? 700 : 400, part: BRAND_LINE_PARTS[key] });
  }
  return lines;
}

/** Baseline to the next line's baseline, after this line. */
function pitchMm(line: BrandLine): number {
  return pointsToMm(line.sizePt * B.leading);
}

/** How tall the lines stand together: the first line's ascent, each pitch between them, the last line's descent. */
function blockHeightMm(lines: readonly BrandLine[]): number {
  if (lines.length === 0) return 0;
  const first = lines[0];
  const last = lines[lines.length - 1];
  let h = ascentMm(first.sizePt, first.weight) + descentMm(last.sizePt, last.weight);
  for (let i = 0; i < lines.length - 1; i += 1) h += pitchMm(lines[i]);
  return h;
}

/** The largest box of the logo's own proportions that fits `maxW` × `maxH` (never stretched). */
function fitLogo(brand: SheetBrand, maxW: number, maxH: number): { w: number; h: number } {
  const aspect = brand.logo.width / brand.logo.height;
  const w = Math.max(0, maxW);
  const h = Math.max(0, maxH);
  return w / h > aspect ? { w: h * aspect, h } : { w, h: w / aspect };
}

/** The lines' text items, the first line's top (its ascent) at `top`. */
function lineItems(lines: readonly BrandLine[], x: number, top: number, align: "left" | "center"): SheetItem[] {
  const items: SheetItem[] = [];
  let baseline = top + (lines.length > 0 ? ascentMm(lines[0].sizePt, lines[0].weight) : 0);
  for (const line of lines) {
    items.push(
      textItem({ x, y: baseline, text: line.text, sizePt: line.sizePt, weight: line.weight, color: L.palette.ink, align, part: line.part }),
    );
    baseline += pitchMm(line);
  }
  return items;
}

function logoItem(brand: SheetBrand, x: number, y: number, size: { w: number; h: number }): SheetItem {
  return { kind: "image", src: brand.logo.src, x, y, w: size.w, h: size.h, part: "brand-logo" };
}

/**
 * The brand block's items inside `box` (page 1's logo box): the room is the box less its border and `padMm` on every side.
 * The box's own rounded border is drawn by page 1, unchanged; nothing here crosses it.
 */
export function brandBlockItems(brand: SheetBrand, box: Rect): SheetItem[] {
  const inset = P1.box.borderMm + B.padMm;
  const room = { x: box.x + inset, y: box.y + inset, w: box.w - 2 * inset, h: box.h - 2 * inset };
  const lines = printedLines(brand);

  if (lines.length === 0) {
    const size = fitLogo(brand, room.w, room.h);
    return [logoItem(brand, room.x + (room.w - size.w) / 2, room.y + (room.h - size.h) / 2, size)];
  }

  const blockH = blockHeightMm(lines);
  if (brand.layout === "top") {
    const size = fitLogo(brand, room.w, room.h - B.topGapMm - blockH);
    const top = room.y + (room.h - (size.h + B.topGapMm + blockH)) / 2;
    return [
      logoItem(brand, room.x + (room.w - size.w) / 2, top, size),
      ...lineItems(lines, room.x + room.w / 2, top + size.h + B.topGapMm, "center"),
    ];
  }

  const size = fitLogo(brand, Math.min(B.leftLogoMaxWidthMm, room.w), room.h);
  return [
    logoItem(brand, room.x, room.y + (room.h - size.h) / 2, size),
    ...lineItems(lines, room.x + size.w + B.leftGapMm, room.y + (room.h - blockH) / 2, "left"),
  ];
}

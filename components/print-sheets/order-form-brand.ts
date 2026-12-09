/**
 * A premium shaper's own brand in page 1's logo box (Phase 19, D-09, D-10, D-11; UI-SPEC § 6): their logo and up to five
 * lines — name, phone, two address lines, contact — drawn inside the same rounded box the Shaper Assistant wordmark sits in
 * today, in place of the wordmark.
 *
 * Two layouts. **Logo on Top**: the logo across the top, as large as the room the lines leave, the lines centred under it.
 * **Logo at Left**: the logo at most 22 mm wide at the room's left, the lines left-aligned beside it. With no lines typed
 * the logo fills the whole room, centred. A line left empty prints nothing and takes no room (the next one moves up).
 *
 * Any line a shaper types fits (D-25, the founder's rule; UI-SPEC § 7), and the lines print as large as the room allows
 * (the founder, 2026-12-08, fast 226): every line starts at the Rider Info fields' label size — the name in bold, the rest
 * in regular, all the same size — and when the widest line would wrap, or the lines would not stand in the room's height
 * (beside the logo at the left, or under a logo kept at least `topLogoMinHeightMm` tall on top), the WHOLE block is drawn
 * smaller by one factor, down to a 7 pt floor (5 pt until fast 228, 2026-12-08: "still not big enough"); only a line still
 * too wide at the floor ends in `…`. Characters the sheet's
 * typeface has no letter for are left off and named, so the preview can say so.
 *
 * The same module gives the identification strip its logo slot (D-13, UI-SPEC § 10): the shaper's logo stands where the
 * wordmark stood on page 2 and the bottom-contour pages.
 *
 * Light and pure on purpose: no React, no board and no page builder, only the sheet's text measures and the layout file,
 * so App Default Settings' preview (a later plan) can draw the very same block without loading the whole order form.
 * Every figure is read from `ORDER_FORM_LAYOUT`; nothing here is a layout number of its own.
 */
import type { BrandLayout, BrandLineKey, BrandLines, BrandLogo, SheetBrand } from "@/lib/brand-preference";
import { WORDMARK_BASELINE, WORDMARK_HEIGHT, WORDMARK_WIDTH } from "@/components/wordmark-path";
import { DOT_MM, ORDER_FORM_LAYOUT } from "./order-form-layout";
import { textItem, type SheetItem, type SheetWeight } from "./sheet-page";
import { ascentMm, descentMm, fitWithEllipsis, missingGlyphs, pointsToMm, textWidthMm } from "./sheet-text";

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
 * The smallest any line is ever drawn, in points (D-25) — the name too, since every line shares one size. 5 pt until the
 * founder raised it two sizes (2026-12-08, fast 228: "it's still not big enough for me"): a line that will not fit at 7 pt
 * is cut with `…` rather than drawn smaller.
 */
export const BRAND_FLOOR_PT = 7;

/** The smallest the block is ever drawn, as a share of its full size: a line is cut with `…` only below it. */
export const BRAND_FLOOR_FACTOR = BRAND_FLOOR_PT / B.linePt;

/**
 * The words in the settings preview's dashed box before a logo is uploaded (UI-SPEC § 8). Kept here, not in
 * `order-form-words.ts`, because this light module may not import the order form's words.
 */
export const BRAND_PLACEHOLDER_WORDS = "Your logo";

/** What the block is drawn from: a `SheetBrand` is one; the settings preview passes `logo: null` before an upload. */
export interface BrandBlockInput {
  logo: BrandLogo | null;
  layout: BrandLayout;
  lines: BrandLines;
}

/**
 * The drawn block, and what the preview's notes need: the one factor every line was drawn at (1 = full size), whether any
 * line was cut with `…` at the floor, and the characters left off because the sheet's typeface has no letter for them (each
 * once, in the order typed).
 */
export interface BrandBlockFit {
  items: SheetItem[];
  factor: number;
  /** True when a long line set the factor (the room's width), so shortening it or the other layout would help; false when
   * the lines only share the room's height (fast 226) or print at full size. */
  widthBound: boolean;
  cut: boolean;
  missing: string[];
}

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

/** One line to print: its words (cleaned), its full type size, weight and part. */
interface BrandLine {
  text: string;
  fullPt: number;
  weight: SheetWeight;
  part: string;
}

/** A line as drawn: its words (cut at the floor when they must be) and the size it is drawn at. */
interface DrawnLine {
  text: string;
  sizePt: number;
  weight: SheetWeight;
  part: string;
}

/**
 * The lines that print, in order, and the characters left off. Every character the typeface lacks in that line's weight is
 * removed, the gap it leaves closes to one space, and the line is trimmed; a line left empty is left out (D-11).
 */
function printedLines(lines: BrandLines): { lines: BrandLine[]; missing: string[] } {
  const out: BrandLine[] = [];
  const missing: string[] = [];
  for (const key of Object.keys(BRAND_LINE_PARTS) as BrandLineKey[]) {
    const isName = key === "name";
    const weight: SheetWeight = isName ? 700 : 400;
    const typed = lines[key];
    const lacking = missingGlyphs(typed, weight);
    for (const char of lacking) if (!missing.includes(char)) missing.push(char);
    const kept = Array.from(typed)
      .filter((char) => !lacking.includes(char))
      .join("");
    const text = kept.replace(/ {2,}/g, " ").trim();
    if (text.length === 0) continue;
    out.push({ text, fullPt: isName ? B.namePt : B.linePt, weight, part: BRAND_LINE_PARTS[key] });
  }
  return { lines: out, missing };
}

/**
 * The block's one factor and the lines as drawn, for a room `roomW` wide and `roomH` tall (D-25, research Pitfall 1). The
 * raw factor is the smaller of the room's width over the widest line and the room's height over the lines' full-size block,
 * never above 1 — so the lines are as large as they can be without wrapping or overflowing. At or above the floor it is
 * used as it is and no line is ever cut: every line is at most the widest, so at that factor it fits by construction —
 * cutting anyway would cut the very line the factor was worked from (a float overshoot of 10⁻¹⁵ mm). Only below the floor
 * is the factor set to the floor and each line cut with `…` at that size.
 */
function fitLines(
  lines: readonly BrandLine[],
  roomW: number,
  roomH: number,
): { drawn: DrawnLine[]; factor: number; widthBound: boolean; cut: boolean } {
  if (lines.length === 0) return { drawn: [], factor: 1, widthBound: false, cut: false };
  const widest = Math.max(...lines.map((line) => textWidthMm(line.text, line.fullPt, line.weight)));
  const fullH = blockHeightMm(lines.map((line) => ({ text: line.text, sizePt: line.fullPt, weight: line.weight, part: line.part })));
  const byWidth = widest > 0 ? Math.max(0, roomW) / widest : 1;
  const byHeight = fullH > 0 ? Math.max(0, roomH) / fullH : 1;
  const raw = Math.min(1, byWidth, byHeight);
  const widthBound = byWidth < 1 && byWidth <= byHeight;
  const atFloor = raw < BRAND_FLOOR_FACTOR;
  const factor = atFloor ? BRAND_FLOOR_FACTOR : raw;
  let cut = false;
  const drawn = lines.map((line) => {
    const sizePt = line.fullPt * factor;
    let text = line.text;
    if (atFloor) {
      text = fitWithEllipsis(line.text, Math.max(0, roomW), sizePt, line.weight);
      if (text !== line.text) cut = true;
    }
    return { text, sizePt, weight: line.weight, part: line.part };
  });
  return { drawn, factor, widthBound, cut };
}

/** Baseline to the next line's baseline, after this line, at its drawn size. */
function pitchMm(line: DrawnLine): number {
  return pointsToMm(line.sizePt * B.leading);
}

/** How tall the lines stand together: the first line's ascent, each pitch between them, the last line's descent. */
function blockHeightMm(lines: readonly DrawnLine[]): number {
  if (lines.length === 0) return 0;
  const first = lines[0];
  const last = lines[lines.length - 1];
  let h = ascentMm(first.sizePt, first.weight) + descentMm(last.sizePt, last.weight);
  for (let i = 0; i < lines.length - 1; i += 1) h += pitchMm(lines[i]);
  return h;
}

/** The largest box of `aspect` (width over height) that fits `maxW` × `maxH` (never stretched). */
function fitAspect(aspect: number, maxW: number, maxH: number): { w: number; h: number } {
  const w = Math.max(0, maxW);
  const h = Math.max(0, maxH);
  return w / h > aspect ? { w: h * aspect, h } : { w, h: w / aspect };
}

/** The lines' text items, the first line's top (its ascent) at `top`. */
function lineItems(lines: readonly DrawnLine[], x: number, top: number, align: "left" | "center"): SheetItem[] {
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

/**
 * What stands where the logo goes: the logo itself; before an upload, the preview's dashed box with `Your logo` centred in
 * it (only when asked for); otherwise nothing, the room it would take still kept so the lines stand where they will.
 */
function logoSlotItems(logo: BrandLogo | null, placeholder: boolean, rect: Rect): SheetItem[] {
  if (logo !== null) return [{ kind: "image", src: logo.src, x: rect.x, y: rect.y, w: rect.w, h: rect.h, part: "brand-logo" }];
  if (!placeholder) return [];
  const { x, y, w, h } = rect;
  const color = L.palette.placeholder;
  const ascent = ascentMm(B.linePt, 400);
  const descent = descentMm(B.linePt, 400);
  return [
    {
      kind: "path",
      d: [{ op: "M", x, y }, { op: "L", x: x + w, y }, { op: "L", x: x + w, y: y + h }, { op: "L", x, y: y + h }, { op: "Z" }],
      strokeMm: P1.box.borderMm,
      stroke: color,
      dash: P1.railPlot.refDashDots.map((dots) => dots * DOT_MM),
      part: "brand-placeholder",
    },
    textItem({
      x: x + w / 2,
      y: y + h / 2 + (ascent - descent) / 2,
      text: BRAND_PLACEHOLDER_WORDS,
      sizePt: B.linePt,
      weight: 400,
      color,
      align: "center",
      part: "brand-placeholder-label",
    }),
  ];
}

/**
 * The brand block inside `box` (page 1's logo box), fitted (D-25): the room is the box less its border and `padMm` on every
 * side. The box's own rounded border is drawn by page 1, unchanged; nothing here crosses it. `placeholder` asks for the
 * settings preview's dashed `Your logo` box when there is no logo yet; the order form never passes it.
 */
export function fitBrandBlock(brand: BrandBlockInput, box: Rect, options: { placeholder?: boolean } = {}): BrandBlockFit {
  const inset = P1.box.borderMm + B.padMm;
  const room = { x: box.x + inset, y: box.y + inset, w: box.w - 2 * inset, h: box.h - 2 * inset };
  const placeholder = options.placeholder === true;
  const { lines, missing } = printedLines(brand.lines);
  // Before an upload the placeholder stands for a logo: 4:1 on top, square at the left.
  const aspect = brand.logo !== null ? brand.logo.width / brand.logo.height : brand.layout === "top" ? 4 : 1;

  if (lines.length === 0) {
    const size = fitAspect(aspect, room.w, room.h);
    const rect = { x: room.x + (room.w - size.w) / 2, y: room.y + (room.h - size.h) / 2, ...size };
    return { items: logoSlotItems(brand.logo, placeholder, rect), factor: 1, widthBound: false, cut: false, missing };
  }

  if (brand.layout === "top") {
    const { drawn, factor, widthBound, cut } = fitLines(lines, room.w, room.h - B.topGapMm - B.topLogoMinHeightMm);
    const blockH = blockHeightMm(drawn);
    const size = fitAspect(aspect, room.w, room.h - B.topGapMm - blockH);
    const top = room.y + (room.h - (size.h + B.topGapMm + blockH)) / 2;
    const rect = { x: room.x + (room.w - size.w) / 2, y: top, ...size };
    return {
      items: [...logoSlotItems(brand.logo, placeholder, rect), ...lineItems(drawn, room.x + room.w / 2, top + size.h + B.topGapMm, "center")],
      factor,
      widthBound,
      cut,
      missing,
    };
  }

  const size = fitAspect(aspect, Math.min(B.leftLogoMaxWidthMm, room.w), room.h);
  const { drawn, factor, widthBound, cut } = fitLines(lines, room.w - size.w - B.leftGapMm, room.h);
  const blockH = blockHeightMm(drawn);
  const rect = { x: room.x, y: room.y + (room.h - size.h) / 2, ...size };
  return {
    items: [...logoSlotItems(brand.logo, placeholder, rect), ...lineItems(drawn, room.x + size.w + B.leftGapMm, room.y + (room.h - blockH) / 2, "left")],
    factor,
    widthBound,
    cut,
    missing,
  };
}

/**
 * Where the shaper's logo stands in a loose page's identification strip (D-13, UI-SPEC § 10): the wordmark's own slot — its
 * left edge at `x`, its top at the wordmark's top (as far above `baselineY` as the wordmark rises), as tall as the wordmark
 * and at most as wide. The logo is fitted by its proportions: a logo of the wordmark's height when that is no wider than the
 * slot, else the slot's full width, centred in the slot's height. Derived from the strip's wordmark width and the wordmark's
 * own proportions; no layout figure of its own.
 */
export function stripBrandSlot(logo: { width: number; height: number }, x: number, baselineY: number): Rect {
  const slotW = L.strip.wordmarkWidthMm;
  const slotH = (slotW * WORDMARK_HEIGHT) / WORDMARK_WIDTH;
  const slotTop = baselineY - (WORDMARK_BASELINE * slotW) / WORDMARK_WIDTH;
  const aspect = logo.width / logo.height;
  const w = Math.min(aspect * slotH, slotW);
  const h = w / aspect;
  return { x, y: slotTop + (slotH - h) / 2, w, h };
}

/** The brand block's items inside `box` (page 1's logo box): `fitBrandBlock`'s, for the order form's page builder. */
export function brandBlockItems(brand: SheetBrand, box: Rect): SheetItem[] {
  return fitBrandBlock(brand, box).items;
}

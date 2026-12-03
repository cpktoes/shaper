/**
 * Page 2 of the order form — the shaper's reference — as a page description.
 *
 * Every position, size and type size is read from `ORDER_FORM_LAYOUT`; nothing in this file is a layout figure. The words
 * come from `order-form-words.ts`, the same module today's HTML sheet reads.
 *
 * This file also exports the three pieces every loose page shares — the sheet's border, the identification strip across the
 * top and the page mark at the foot — so the pages after it can reuse them rather than draw their own.
 */
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import type { OrderFormSheetInput } from "./order-form-input";
import {
  PAGE_MARK_SITE,
  PAGE_TITLES,
  identificationStrip,
  pageOfText,
} from "./order-form-words";
import { boxItem, ruleItem, textItem, type SheetItem, type SheetPage } from "./sheet-page";
import { fitWithEllipsis, textWidthMm } from "./sheet-text";

const L = ORDER_FORM_LAYOUT;

/** The box inside the sheet's border and padding, where the bands stack. */
export function sheetContentBox(): { x: number; y: number; w: number; h: number } {
  const inset = L.sheetBorderMm + L.sheetPaddingMm;
  return { x: L.sheet.x + inset, y: L.sheet.y + inset, w: L.sheet.w - 2 * inset, h: L.sheet.h - 2 * inset };
}

/** The ink border drawn round the whole sheet (the stroke sits inside the sheet's box, as a CSS border does). */
export function sheetBorderItem(): SheetItem {
  const half = L.sheetBorderMm / 2;
  return boxItem({
    x: L.sheet.x + half,
    y: L.sheet.y + half,
    w: L.sheet.w - L.sheetBorderMm,
    h: L.sheet.h - L.sheetBorderMm,
    strokeMm: L.sheetBorderMm,
    stroke: L.palette.ink,
    fill: L.palette.paper,
    part: "sheet-border",
  });
}

/** How tall the identification strip is: its line, the air under it, and its rule. */
export function stripHeightMm(): number {
  return L.strip.rowHeightMm + L.strip.padBottomMm + L.strip.ruleMm;
}

/**
 * The identification strip across the top of a loose page: the board's name at the left (after the logo's room), the four
 * figures that identify a board at the right, and a rule under both. A back page comes off the printer as a loose sheet,
 * so it says which board it belongs to without the front in hand.
 */
export function identificationStripItems(input: OrderFormSheetInput): SheetItem[] {
  const content = sheetContentBox();
  const type = L.page2Type;
  const words = identificationStrip({
    boardName: input.boardName,
    length: input.outline.length,
    widePointWidth: input.outline.widePointWidth,
    thickness: input.boardThickness,
    volume: input.quotedVolumeLitres,
    system: input.system,
  });
  const baseline = content.y + L.strip.baselineFromTopMm;
  const right = content.x + content.w;
  const figuresWidth = textWidthMm(words.figures, type.valuePt, 700);
  const nameX = content.x + L.strip.wordmarkWidthMm + L.strip.wordmarkGapMm;
  // The name takes what the logo and the figures leave; a name too long for it ends in an ellipsis, never under the figures.
  const nameRoom = right - figuresWidth - L.strip.nameToFiguresGapMm - nameX;
  const name = fitWithEllipsis(words.name, nameRoom, type.valuePt, 700);
  return [
    textItem({ x: nameX, y: baseline, text: name, sizePt: type.valuePt, weight: 700, color: L.palette.ink, part: "strip-name" }),
    textItem({
      x: right,
      y: baseline,
      text: words.figures,
      sizePt: type.valuePt,
      weight: 700,
      color: L.palette.inkMuted,
      align: "right",
      part: "strip-figures",
    }),
    ruleItem({
      x1: content.x,
      y1: content.y + L.strip.rowHeightMm + L.strip.padBottomMm + L.strip.ruleMm / 2,
      x2: right,
      y2: content.y + L.strip.rowHeightMm + L.strip.padBottomMm + L.strip.ruleMm / 2,
      widthMm: L.strip.ruleMm,
      color: L.palette.ink,
      part: "strip-rule",
    }),
  ];
}

/** How tall the page mark is: the air above its line, and its line. */
export function pageMarkHeightMm(): number {
  return L.pageMark.padTopMm + L.pageMark.rowHeightMm;
}

/**
 * The page mark at the foot of a sheet: the page's title in tracked capitals at the left; at the right the site address
 * (a link, one per page) then `Page N of M`. `of` is the sheet count actually about to print.
 */
export function pageMarkItems(title: string, page: number, of: number): SheetItem[] {
  const content = sheetContentBox();
  const type = L.page2Type;
  const top = content.y + content.h - pageMarkHeightMm();
  const baseline = top + L.pageMark.padTopMm + L.pageMark.baselineFromTopMm;
  const right = content.x + content.w;
  const addressWidth = textWidthMm(PAGE_MARK_SITE.text, type.microPt, 400);
  const spaceWidth = textWidthMm(" ", type.microPt, 400);
  const tail = `· ${pageOfText(page, of)}`;
  const tailWidth = textWidthMm(tail, type.microPt, 400);
  const addressX = right - tailWidth - spaceWidth - addressWidth;
  return [
    textItem({
      x: content.x,
      y: baseline,
      text: title.toUpperCase(),
      sizePt: type.microPt,
      weight: 800,
      color: L.palette.inkMuted,
      letterSpacingEm: L.captionTrackingEm,
      part: "page-mark-title",
    }),
    textItem({
      x: addressX,
      y: baseline,
      text: PAGE_MARK_SITE.text,
      sizePt: type.microPt,
      weight: 400,
      color: L.palette.inkMuted,
      link: PAGE_MARK_SITE.href,
      part: "page-mark-site",
    }),
    textItem({
      x: right,
      y: baseline,
      text: tail,
      sizePt: type.microPt,
      weight: 400,
      color: L.palette.inkMuted,
      align: "right",
      part: "page-mark-page",
    }),
  ];
}

/** Page 2, numbered `page` of `of`. */
export function buildPage2(input: OrderFormSheetInput, page: number, of: number): SheetPage {
  return {
    widthMm: L.paper.widthMm,
    heightMm: L.paper.heightMm,
    sheet: { ...L.sheet },
    label: `${pageOfText(page, of)} — ${PAGE_TITLES.reference}`,
    items: [sheetBorderItem(), ...identificationStripItems(input), ...pageMarkItems(PAGE_TITLES.reference, page, of)],
  };
}

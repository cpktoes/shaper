/**
 * Page 2 of the order form — the shaper's reference — as a page description.
 *
 * Every position, size and type size is read from `ORDER_FORM_LAYOUT`; nothing in this file is a layout figure. The words
 * come from `order-form-words.ts`, the same module today's HTML sheet reads.
 *
 * This file also exports the pieces every loose page shares — the sheet's border, the identification strip across the top and
 * the page mark at the foot — so the pages after it can reuse them rather than draw their own.
 *
 * What page 2 holds, top to bottom: the strip (logo, the board's name, its four figures); then a body with the shaded
 * `Shaping Data` spine at the left and, beside it, a column of four boxes — PLANING and Rail Bands side by side, Fin
 * Placement under them and Shaper Use Only at the foot — then the page mark. The boxes are drawn here with their captions;
 * what goes inside them is the next plan's work (`page2Frame` hands each box's body rectangle over).
 */
import { wordmarkItem } from "./drawings/wordmark";
import { stripBrandSlot } from "./order-form-brand";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import type { OrderFormSheetInput } from "./order-form-input";
import {
  PAGE_MARK_CREDIT,
  PAGE_MARK_DESIGNED,
  PAGE_MARK_SITE,
  PAGE_TITLES,
  finSetupLabel,
  identificationStrip,
  pageMarkCreditOf,
  pageMarkTitle,
  pageOfText,
  type PageMarkCredit,
} from "./order-form-words";
import {
  finPlacementContentMm,
  finPlacementItems,
  planingContentMm,
  planingItems,
  planingMinBoxWidthMm,
  railBandsContentMm,
  railTableItems,
  shaperUseItems,
} from "./order-form-page-2-tables";
import { shareColumn } from "./sheet-flex";
import { boxItem, ruleItem, textItem, type SheetItem, type SheetPage } from "./sheet-page";
import { fitWithEllipsis, pointsToMm, textWidthMm } from "./sheet-text";

const L = ORDER_FORM_LAYOUT;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The box inside the sheet's border and padding, where the bands stack. */
export function sheetContentBox(): Rect {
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

/** What sets a strip's size: the height of its line, where its baseline stands, and the type size. Page 2's own by default. */
export interface StripLook {
  rowHeightMm: number;
  baselineFromTopMm: number;
  valuePt: number;
}

const PAGE2_STRIP_LOOK: StripLook = { rowHeightMm: L.strip.rowHeightMm, baselineFromTopMm: L.strip.baselineFromTopMm, valuePt: L.page2Type.valuePt };

/** How tall the identification strip is: its line, the air under it, and its rule. */
export function stripHeightMm(look: StripLook = PAGE2_STRIP_LOOK): number {
  return look.rowHeightMm + L.strip.padBottomMm + L.strip.ruleMm;
}

/**
 * The identification strip across the top of a loose page: the logo and the board's name at the left, the four figures that
 * identify a board at the right, and a rule under both. A back page comes off the printer as a loose sheet, so it says which
 * board it belongs to without the front in hand. The logo stands on the same baseline as the name.
 *
 * On a branded sheet (Phase 19, D-13) the shaper's logo takes the wordmark's slot, fitted by its proportions, and the board's
 * name starts the same gap right of the logo's actual edge — so a narrow logo leaves the name more room. Nothing else moves.
 */
export function identificationStripItems(input: OrderFormSheetInput, look: StripLook = PAGE2_STRIP_LOOK): SheetItem[] {
  const content = sheetContentBox();
  const type = { valuePt: look.valuePt };
  const words = identificationStrip({
    boardName: input.boardName,
    length: input.outline.length,
    widePointWidth: input.outline.widePointWidth,
    thickness: input.boardThickness,
    volume: input.quotedVolumeLitres,
    system: input.system,
  });
  const baseline = content.y + look.baselineFromTopMm;
  const right = content.x + content.w;
  const figuresWidth = textWidthMm(words.figures, type.valuePt, 700);
  const brandSlot = input.brand !== null ? stripBrandSlot(input.brand.logo, content.x, baseline) : null;
  const logo: SheetItem =
    input.brand !== null && brandSlot !== null
      ? { kind: "image", src: input.brand.logo.src, ...brandSlot, part: "strip-brand-logo" }
      : wordmarkItem(content.x, baseline, L.strip.wordmarkWidthMm, L.palette.ink, "strip-logo");
  const nameX =
    brandSlot !== null ? brandSlot.x + brandSlot.w + L.strip.wordmarkGapMm : content.x + L.strip.wordmarkWidthMm + L.strip.wordmarkGapMm;
  // The name takes what the logo and the figures leave; a name too long for it ends in an ellipsis, never under the figures.
  const nameRoom = right - figuresWidth - L.strip.nameToFiguresGapMm - nameX;
  const name = fitWithEllipsis(words.name, nameRoom, type.valuePt, 700);
  const ruleY = content.y + look.rowHeightMm + L.strip.padBottomMm + L.strip.ruleMm / 2;
  return [
    logo,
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
    ruleItem({ x1: content.x, y1: ruleY, x2: right, y2: ruleY, widthMm: L.strip.ruleMm, color: L.palette.ink, part: "strip-rule" }),
  ];
}

/** What sets a page mark's size: the air above its line, its height and baseline, and its type size. Page 2's own by default. */
export interface PageMarkLook {
  mark: { padTopMm: number; rowHeightMm: number; baselineFromTopMm: number };
  microPt: number;
}

export const PAGE2_MARK_LOOK: PageMarkLook = { mark: L.pageMark, microPt: L.page2Type.microPt };

/** How tall the page mark is: the air above its line, and its line. */
export function pageMarkHeightMm(look: PageMarkLook = PAGE2_MARK_LOOK): number {
  return look.mark.padTopMm + look.mark.rowHeightMm;
}

/**
 * The page mark at the foot of a sheet: the page's title in tracked capitals at the left; at the right the site address
 * (a link, one per page) then `Page N of M`. `of` is the sheet count actually about to print.
 *
 * `credit` (`pageMarkCreditOf`) is what ends one space left of the address, in the mark's own size and grey, with no link of
 * its own — so the page still carries exactly one link. A branded sheet's is `Made with` (Phase 19, D-12, D-22), which reads
 * `Made with www.ShaperAssistant.com · Page N of M`; a free sheet's, once charging has started, is
 * `Designed with Shaper Assistant ·` (Phase 27, D-10), beside which a title too long to stand clear drops its lead
 * (`pageMarkTitle`). With neither, the mark is the address and the page number alone.
 */
export function pageMarkItems(
  title: string,
  page: number,
  of: number,
  look: PageMarkLook = PAGE2_MARK_LOOK,
  credit: PageMarkCredit = null,
): SheetItem[] {
  const content = sheetContentBox();
  const type = { microPt: look.microPt };
  const top = content.y + content.h - pageMarkHeightMm(look);
  const baseline = top + look.mark.padTopMm + look.mark.baselineFromTopMm;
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
      text: pageMarkTitle(title, credit, page, of, look).toUpperCase(),
      sizePt: type.microPt,
      weight: 800,
      color: L.palette.inkMuted,
      letterSpacingEm: L.captionTrackingEm,
      part: "page-mark-title",
    }),
    ...(credit !== null
      ? [
          textItem({
            x: addressX - spaceWidth,
            y: baseline,
            text: credit === "made" ? PAGE_MARK_CREDIT : PAGE_MARK_DESIGNED,
            sizePt: type.microPt,
            weight: 400,
            color: L.palette.inkMuted,
            align: "right",
            part: credit === "made" ? "page-mark-credit" : "page-mark-designed",
          }),
        ]
      : []),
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

/* ---------------------------------------------------------------------------------------- the body: spine and boxes */

/** A captioned box: where it is and the rectangle left for what it holds. */
export interface FrameBox {
  /** The box's outer edge. */
  box: Rect;
  /** What is inside under the caption row: where the box's own content goes. */
  body: Rect;
}

/** What page 2's boxes hold, as heights — the boxes never take less. The next plan fills these in; none yet means no floor. */
export interface Page2ContentFloors {
  /** The rail row (PLANING beside Rail Bands) is never shorter than this. */
  railRowMm: number;
  /** The Fin Placement box is never shorter than this. */
  finPlacementMm: number;
  /** The PLANING box is never narrower than this (its table's own minimum): a column's 28% share gives way to it. */
  planingColumnMm?: number;
}

/** Where every part of page 2's body sits. */
export interface Page2Frame {
  /** The shaded spine with its label, full height of the body. */
  spine: Rect;
  planing: FrameBox;
  railBands: FrameBox;
  finPlacement: FrameBox;
  shaperUse: FrameBox;
}

/** The Shaper Use Only box's natural height: its frame, its caption row (no note beside it) and its three fields with their air. */
export function shaperUseNaturalHeightMm(): number {
  const { box, caption, shaperUse } = L.page2;
  return (
    2 * box.borderMm +
    caption.rowAloneMm +
    2 * shaperUse.bodyPadMm +
    shaperUse.fieldCount * shaperUse.fieldHeightMm +
    (shaperUse.fieldCount - 1) * shaperUse.fieldGapMm
  );
}

function frameBox(box: Rect, withNote: boolean): FrameBox {
  const { box: edge, caption } = L.page2;
  const row = withNote ? caption.rowWithNoteMm : caption.rowAloneMm;
  const innerTop = box.y + edge.borderMm + row;
  return {
    box,
    body: { x: box.x + edge.borderMm, y: innerTop, w: box.w - 2 * edge.borderMm, h: box.y + box.h - edge.borderMm - innerTop },
  };
}

/**
 * Where everything in page 2's body goes. The column of boxes shares its height as today's does: Shaper Use Only keeps its
 * natural height, the rail row takes 1.6 shares and Fin Placement 1 of the rest, and neither is ever shorter than what it
 * holds (`floors`).
 */
export function page2Frame(floors: Page2ContentFloors = { railRowMm: 0, finPlacementMm: 0 }): Page2Frame {
  const content = sheetContentBox();
  const { spine, gapMm, columnGrow, planingWidthShare } = L.page2;
  const bodyTop = content.y + stripHeightMm() + L.bandGapMm;
  const bodyBottom = content.y + content.h - pageMarkHeightMm() - L.bandGapMm;
  const bodyHeight = bodyBottom - bodyTop;
  const columnX = content.x + spine.widthMm + gapMm;
  const columnWidth = content.w - spine.widthMm - gapMm;

  // A browser starts every flexing box from nothing but its own outline and shares what is left: Fin Placement's two borders
  // are kept first, which is why it ends up a hair taller than its 1-in-2.6 share (79.88 mm, not 79.55, on every measured board).
  const [railRow, fin, shaper] = shareColumn(bodyHeight, gapMm, [
    { kind: "grow", grow: columnGrow.railRow, minMm: floors.railRowMm },
    { kind: "grow", grow: columnGrow.finPlacement, minMm: floors.finPlacementMm, baseMm: 2 * L.page2.box.borderMm },
    { kind: "fixed", heightMm: shaperUseNaturalHeightMm() },
  ]);
  const railTop = bodyTop;
  const finTop = railTop + railRow + gapMm;
  const shaperTop = finTop + fin + gapMm;
  // PLANING takes 28% of the column, but never less than its own table needs (so no planing number is ever cut off).
  const planingWidth = Math.max(columnWidth * planingWidthShare, floors.planingColumnMm ?? 0);
  return {
    spine: { x: content.x, y: bodyTop, w: spine.widthMm, h: bodyHeight },
    planing: frameBox({ x: columnX, y: railTop, w: planingWidth, h: railRow }, true),
    railBands: frameBox({ x: columnX + planingWidth + gapMm, y: railTop, w: columnWidth - planingWidth - gapMm, h: railRow }, true),
    finPlacement: frameBox({ x: columnX, y: finTop, w: columnWidth, h: fin }, true),
    shaperUse: frameBox({ x: columnX, y: shaperTop, w: columnWidth, h: shaper }, false),
  };
}

/** What sets a spine's look: its outline and where its label stands, and the label's type size. Page 2's own by default. */
export interface SpineLook {
  spine: { borderMm: number; radiusMm: number; labelBaselineFromLeftMm: number };
  captionPt: number;
}

const PAGE2_SPINE_LOOK: SpineLook = { spine: L.page2.spine, captionPt: L.page2Type.captionPt };

/** The spine: a box filled with the theme's print shade, its label reading bottom to top, centred. */
export function spineItems(spine: Rect, label: string, shade: string, look: SpineLook = PAGE2_SPINE_LOOK, part = "spine"): SheetItem[] {
  const edge = look.spine;
  const half = edge.borderMm / 2;
  const type = { captionPt: look.captionPt };
  // Letter-spaced text carries one space after its last letter; read bottom to top that space is at the top of the run, so the
  // letters themselves sit half a space below the box's centre.
  const trailing = pointsToMm(type.captionPt * L.captionTrackingEm);
  return [
    boxItem({
      x: spine.x + half,
      y: spine.y + half,
      w: spine.w - edge.borderMm,
      h: spine.h - edge.borderMm,
      strokeMm: edge.borderMm,
      stroke: L.palette.ink,
      fill: shade,
      radiusMm: edge.radiusMm,
      part,
    }),
    textItem({
      x: spine.x + edge.labelBaselineFromLeftMm,
      y: spine.y + spine.h / 2 + trailing / 2,
      text: label.toUpperCase(),
      sizePt: type.captionPt,
      weight: 800,
      color: L.palette.ink,
      letterSpacingEm: L.captionTrackingEm,
      align: "center",
      rotate: -90,
      part: `${part}-label`,
    }),
  ];
}

/** What sets a boxed panel's look: its outline, its caption row and the two type sizes in it. Page 2's own by default. */
export interface BoxLook {
  box: { borderMm: number; radiusMm: number };
  caption: {
    padXMm: number;
    baselineWithNoteMm: number;
    baselineAloneMm: number;
    ruleMm: number;
    noteGapMm: number;
  };
  captionPt: number;
  microPt: number;
}

const PAGE2_BOX_LOOK: BoxLook = { box: L.page2.box, caption: L.page2.caption, captionPt: L.page2Type.captionPt, microPt: L.page2Type.microPt };

/**
 * A hairline-boxed panel with its caption: the outline (with rounded corners, filled when `fill` is given), the caption in
 * tracked capitals at the left, the right-hand note (bold, muted, cut with an ellipsis if it would overrun) and the rule under
 * the caption row. `part` names the pieces for tests (`<part>`, `<part>-caption`, `<part>-note`).
 */
export function formBoxItems(
  frame: FrameBox,
  caption: string,
  note: string | null,
  part: string,
  fill?: string,
  look: BoxLook = PAGE2_BOX_LOOK,
): SheetItem[] {
  const { box: edge, caption: row } = look;
  const type = { captionPt: look.captionPt, microPt: look.microPt };
  const { box } = frame;
  const half = edge.borderMm / 2;
  const captionText = caption.toUpperCase();
  const captionWidth = textWidthMm(captionText, type.captionPt, 800, L.captionTrackingEm);
  const innerLeft = box.x + edge.borderMm + row.padXMm;
  const innerRight = box.x + box.w - edge.borderMm - row.padXMm;
  const baseline = box.y + (note === null ? row.baselineAloneMm : row.baselineWithNoteMm);
  const ruleY = frame.body.y - row.ruleMm / 2;
  const items: SheetItem[] = [
    boxItem({
      x: box.x + half,
      y: box.y + half,
      w: box.w - edge.borderMm,
      h: box.h - edge.borderMm,
      strokeMm: edge.borderMm,
      stroke: L.palette.ink,
      fill,
      radiusMm: edge.radiusMm,
      part,
    }),
    textItem({
      x: innerLeft,
      y: baseline,
      text: captionText,
      sizePt: type.captionPt,
      weight: 800,
      color: L.palette.ink,
      letterSpacingEm: L.captionTrackingEm,
      part: `${part}-caption`,
    }),
  ];
  if (note !== null) {
    // The note never wraps: what does not fit beside the caption (and one gap's air) is cut.
    const room = innerRight - innerLeft - captionWidth - row.noteGapMm;
    items.push(
      textItem({
        x: innerRight,
        y: baseline,
        text: fitWithEllipsis(note, room, type.microPt, 700),
        sizePt: type.microPt,
        weight: 700,
        color: L.palette.inkMuted,
        align: "right",
        part: `${part}-note`,
      }),
    );
  }
  items.push(
    ruleItem({
      x1: box.x + edge.borderMm,
      y1: ruleY,
      x2: box.x + box.w - edge.borderMm,
      y2: ruleY,
      widthMm: row.ruleMm,
      color: L.palette.ink,
      part: `${part}-rule`,
    }),
  );
  return items;
}

/** How tall each of page 2's boxes must be for what the board puts in it. */
export function page2FloorsFor(input: OrderFormSheetInput): Page2ContentFloors {
  const content = sheetContentBox();
  const columnWidth = content.w - L.page2.spine.widthMm - L.page2.gapMm;
  const planingMin = planingMinBoxWidthMm(input);
  const planingWidth = Math.max(columnWidth * L.page2.planingWidthShare, planingMin);
  return {
    // The rail row is as tall as the taller of its two boxes' content; PLANING's footnote wraps to the width it ends up with.
    railRowMm: Math.max(railBandsContentMm(input), planingContentMm(input, planingWidth)),
    finPlacementMm: finPlacementContentMm(input, columnWidth),
    planingColumnMm: planingMin,
  };
}

/** Page 2's body as items: the spine and the four boxes with their captions and empty bodies. */
export function page2BodyItems(input: OrderFormSheetInput, frame: Page2Frame): SheetItem[] {
  return [
    ...spineItems(frame.spine, "Shaping Data", input.printShade),
    // A non-breaking space as PLANING's note: it keeps this caption row as tall as Rail Bands' beside it.
    ...formBoxItems(frame.planing, "Planing", " ", "box-planing"),
    ...formBoxItems(frame.railBands, "Rail Bands", "plots overleaf", "box-rail-bands"),
    ...planingItems(input, frame.planing.body),
    ...railTableItems(input, frame.railBands.body),
    ...formBoxItems(frame.finPlacement, "Fin Placement", finSetupLabel(input.finSetup), "box-fin-placement"),
    ...finPlacementItems(input, frame.finPlacement.body),
    ...formBoxItems(frame.shaperUse, "Shaper Use Only", null, "box-shaper-use", L.palette.paper),
    ...shaperUseItems(input, frame.shaperUse.body),
  ];
}

/** Page 2, numbered `page` of `of`. */
export function buildPage2(input: OrderFormSheetInput, page: number, of: number): SheetPage {
  return {
    widthMm: L.paper.widthMm,
    heightMm: L.paper.heightMm,
    sheet: { ...L.sheet },
    label: `${pageOfText(page, of)} — ${PAGE_TITLES.reference}`,
    items: [
      sheetBorderItem(),
      ...identificationStripItems(input),
      ...page2BodyItems(input, page2Frame(page2FloorsFor(input))),
      ...pageMarkItems(PAGE_TITLES.reference, page, of, PAGE2_MARK_LOOK, pageMarkCreditOf(input)),
    ],
  };
}

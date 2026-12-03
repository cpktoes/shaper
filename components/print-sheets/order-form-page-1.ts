/**
 * Page 1 of the order form — the form the customer fills in — as a page description.
 *
 * Every position, size and type size is read from `ORDER_FORM_LAYOUT.page1`; nothing in this file is a layout figure. The words
 * come from `order-form-words.ts`, the same module today's HTML sheet reads. The strip, border and page mark are page 2's own
 * (`order-form-page-2.ts`), reused.
 *
 * What page 1 holds, top to bottom: a header band (the logo block, the `Rider Info` spine and the lines a customer writes on);
 * the `Surfboard Shape and Design` body — a dimensions row, then the Rail Sections box with the three plots on the left and, on
 * the right, the Rocker strip over the Color Design & Logos panel; the `Glassing` band (Laminating, Fin System, Leash, Finish);
 * and the page mark. The Rocker box carries the board's side profile with its nine readings (`drawings/rocker-strip.ts`), and the
 * Color Design & Logos box the board from above twice, Deck and Bottom (`drawings/outline-plan.ts`).
 */
import { WORDMARK_BASELINE, WORDMARK_HEIGHT, WORDMARK_WIDTH } from "@/components/wordmark-path";
import { dimensionValueFitStep } from "@/components/summary/dimension-fit";
import { baselineBelowLineTopMm, lineHeightMm } from "./browser-text-line";
import { drawOutlinePlan } from "./drawings/outline-plan";
import { drawRailSection } from "./drawings/rail-section";
import { drawRockerStrip } from "./drawings/rocker-strip";
import { wordmarkItem } from "./drawings/wordmark";
import { ORDER_FORM_LAYOUT } from "./order-form-layout";
import type { OrderFormSheetInput } from "./order-form-input";
import {
  formBoxItems,
  pageMarkItems,
  sheetBorderItem,
  sheetContentBox,
  spineItems,
  type BoxLook,
  type FrameBox,
  type PageMarkLook,
  type SpineLook,
} from "./order-form-page-2";
import {
  ORDER_FORM_WORDS,
  PAGE_TITLES,
  RAIL_SECTION_KEYS,
  RAIL_SECTION_TITLES,
  dimensionsRow,
  finSystemNote,
  pageOfText,
} from "./order-form-words";
import { boxItem, ruleItem, textItem, type SheetItem, type SheetPage } from "./sheet-page";
import { fitWithEllipsis, pointsToMm, textWidthMm, wrapAtSpaces } from "./sheet-text";
import { inchesToMm, mm } from "@/lib/geometry/units";

const L = ORDER_FORM_LAYOUT;
const P1 = L.page1;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The look of page 1's boxed panels, spines and page mark: page 1's own smaller type and caption rows. */
const BOX_LOOK: BoxLook = { box: P1.box, caption: P1.caption, captionPt: P1.type.captionPt, microPt: P1.type.microPt };
const SPINE_LOOK: SpineLook = { spine: P1.spine, captionPt: P1.type.captionPt };
const MARK_LOOK: PageMarkLook = { mark: P1.pageMark, microPt: P1.type.microPt };

/** One plot's slot in the Rail Sections box: its title line and the box its plot is fitted into. */
export interface PlotSlot {
  key: (typeof RAIL_SECTION_KEYS)[number];
  slot: Rect;
  title: Rect;
  plot: Rect;
}

/** Where every part of page 1 sits. */
export interface Page1Frame {
  /** The header band, and in it the logo block, the `Rider Info` spine and the column of write-in fields. */
  header: Rect;
  logoBox: Rect;
  riderSpine: Rect;
  riderFields: Rect;
  /** The `Surfboard Shape and Design` spine, full height of the body. */
  bodySpine: Rect;
  /** The dimensions row's box. */
  dims: Rect;
  railSections: FrameBox;
  plots: PlotSlot[];
  rocker: FrameBox;
  /** The room the rocker's drawing is given inside its box. */
  rockerDrawing: Rect;
  colorDesign: FrameBox;
  /** The two outline drawings' boxes and the caption lines under them, Deck at the left and Bottom at the right. */
  colorHalves: { deck: { drawing: Rect; caption: Rect }; bottom: { drawing: Rect; caption: Rect } };
  /** The Glassing band, its spine, and its four boxes. */
  glassing: Rect;
  glassingSpine: Rect;
  laminating: FrameBox;
  finSystem: FrameBox;
  leash: FrameBox;
  finish: FrameBox;
}

function frameBox(box: Rect, withNote: boolean): FrameBox {
  const { box: edge, caption } = P1;
  const row = withNote ? caption.rowWithNoteMm : caption.rowAloneMm;
  const innerTop = box.y + edge.borderMm + row;
  return {
    box,
    body: { x: box.x + edge.borderMm, y: innerTop, w: box.w - 2 * edge.borderMm, h: box.y + box.h - edge.borderMm - innerTop },
  };
}

/**
 * Where everything on page 1 goes. The bands share the sheet as today's do: the header takes 12% of its height, Glassing 11%,
 * the page mark its own line and the body what is left; inside the body the dimensions row takes 7.4%, and the drawings row
 * the rest, split into a left column (32% of the width) and a right one, the Rocker strip taking 18% of the right column's
 * height. The three boxes in the Glassing band after Laminating share what the left column leaves equally.
 */
export function page1Frame(): Page1Frame {
  const content = sheetContentBox();
  const gap = L.bandGapMm;
  const spineW = P1.spine.widthMm;
  const headerH = content.h * P1.share.header;
  const glassingH = content.h * P1.share.glassing;
  const markH = P1.pageMark.padTopMm + P1.pageMark.rowHeightMm;
  const bodyH = content.h - headerH - glassingH - markH - 3 * gap;

  const headerY = content.y;
  const bodyY = headerY + headerH + gap;
  const glassingY = bodyY + bodyH + gap;

  // The three left-edge panels share one right edge: the logo block spans the spine, the gap and the left column together.
  const columnX = content.x + spineW + gap;
  const columnW = content.w - spineW - gap;
  const leftW = columnW * P1.share.leftColumn;

  const logoW = spineW + gap + leftW;
  const riderSpineX = content.x + logoW + gap;
  const fieldsX = riderSpineX + spineW + gap;

  const dimsH = bodyH * P1.share.dims;
  const drawingsY = bodyY + dimsH + gap;
  const drawingsH = bodyH - dimsH - gap;
  const rightX = columnX + leftW + gap;
  const rightW = columnW - leftW - gap;
  const rockerH = drawingsH * P1.share.rocker;
  const colorY = drawingsY + rockerH + gap;
  const colorH = drawingsH - rockerH - gap;

  const railSections = frameBox({ x: columnX, y: drawingsY, w: leftW, h: drawingsH }, true);
  const rs = P1.railSections;
  const slotsH = railSections.body.h - 2 * rs.padMm;
  const slotH = (slotsH - (RAIL_SECTION_KEYS.length - 1) * rs.gapMm) / RAIL_SECTION_KEYS.length;
  const plots: PlotSlot[] = RAIL_SECTION_KEYS.map((key, i) => {
    const slot = { x: railSections.body.x + rs.padMm, y: railSections.body.y + rs.padMm + i * (slotH + rs.gapMm), w: railSections.body.w - 2 * rs.padMm, h: slotH };
    return {
      key,
      slot,
      title: { x: slot.x, y: slot.y, w: slot.w, h: rs.titleLineMm },
      plot: { x: slot.x, y: slot.y + rs.titleLineMm, w: slot.w, h: slotH - rs.titleLineMm },
    };
  });

  const rocker = frameBox({ x: rightX, y: drawingsY, w: rightW, h: rockerH }, true);
  const colorDesign = frameBox({ x: rightX, y: colorY, w: rightW, h: colorH }, true);
  const cd = P1.colorDesign;
  const halfW = (colorDesign.body.w - 2 * cd.padMm - cd.halfGapMm) / 2;
  const innerTop = colorDesign.body.y + cd.padMm;
  const innerBottom = colorDesign.body.y + colorDesign.body.h - cd.padMm;
  const captionH = cd.captionPadTopMm + cd.captionLineMm;
  const half = (x: number) => ({
    drawing: { x, y: innerTop, w: halfW, h: innerBottom - captionH - innerTop },
    caption: { x, y: innerBottom - captionH, w: halfW, h: captionH },
  });
  const deckX = colorDesign.body.x + cd.padMm;

  const gl = { x: columnX, y: glassingY, h: glassingH };
  const boxW = (columnW - leftW - 3 * gap) / 3;
  const finX = columnX + leftW + gap;
  const glassingBox = (x: number, w: number) => frameBox({ x, y: glassingY, w, h: glassingH }, false);

  return {
    header: { x: content.x, y: headerY, w: content.w, h: headerH },
    logoBox: { x: content.x, y: headerY, w: logoW, h: headerH },
    riderSpine: { x: riderSpineX, y: headerY, w: spineW, h: headerH },
    riderFields: { x: fieldsX, y: headerY, w: content.x + content.w - fieldsX, h: headerH },
    bodySpine: { x: content.x, y: bodyY, w: spineW, h: bodyH },
    dims: { x: columnX, y: bodyY, w: columnW, h: dimsH },
    railSections,
    plots,
    rocker,
    rockerDrawing: {
      x: rocker.body.x + P1.rocker.padXMm,
      y: rocker.body.y + P1.rocker.padYMm,
      w: rocker.body.w - 2 * P1.rocker.padXMm,
      h: rocker.body.h - 2 * P1.rocker.padYMm,
    },
    colorDesign,
    colorHalves: { deck: half(deckX), bottom: half(deckX + halfW + cd.halfGapMm) },
    glassing: { x: content.x, y: glassingY, w: content.w, h: glassingH },
    glassingSpine: { x: content.x, y: gl.y, w: spineW, h: gl.h },
    laminating: glassingBox(columnX, leftW),
    finSystem: glassingBox(finX, boxW),
    leash: glassingBox(finX + boxW + gap, boxW),
    finish: glassingBox(finX + 2 * (boxW + gap), boxW),
  };
}

/** The shared axis the three plots draw on: the smallest of the three sections' axis minimums, never further out than -6.5 in. */
export function sharedPlotAxisMin(input: OrderFormSheetInput) {
  const raw = Math.min(...RAIL_SECTION_KEYS.map((key) => input.railBandsOnBottom[key].bounds.xAxisMin));
  return mm(Math.max(raw, inchesToMm(-6.5)));
}

/** The rail section plots with their small titles, one per slot in `keys`. */
function railPlotItems(input: OrderFormSheetInput, frame: Page1Frame, keys: readonly string[]): SheetItem[] {
  const xAxisMin = sharedPlotAxisMin(input);
  const items: SheetItem[] = [];
  for (const slot of frame.plots) {
    if (!keys.includes(slot.key)) continue;
    const titleBaseline = slot.title.y + P1.railSections.titleBaselineMm;
    items.push(
      textItem({
        x: slot.title.x,
        y: titleBaseline,
        text: RAIL_SECTION_TITLES[slot.key].toUpperCase(),
        sizePt: P1.type.captionPt,
        weight: 800,
        color: L.palette.inkMuted,
        letterSpacingEm: L.captionTrackingEm,
        part: "rail-plot-title",
      }),
      ...drawRailSection(input.railBandsOnBottom[slot.key], xAxisMin, input.system, slot.plot, { part: "rail-plot" }).items,
    );
  }
  return items;
}

/** A tracked capital caption (extrabold), the way every label on page 1 is set. */
function captionText(text: string, x: number, y: number, color: string, part: string, align: "left" | "center" | "right" = "left"): SheetItem {
  return textItem({
    x,
    y,
    text: text.toUpperCase(),
    sizePt: P1.type.captionPt,
    weight: 800,
    color,
    letterSpacingEm: L.captionTrackingEm,
    align,
    part,
  });
}

/** The space a tracked run carries after its last letter, which a browser's box includes and a centred caption's centre allows for. */
function trackingTrailingMm(): number {
  return pointsToMm(P1.type.captionPt * L.captionTrackingEm);
}

/* ---------------------------------------------------------------------------------------------------- the header band */

/**
 * A write-in field: a tracked capital label and, after it, a ruled line to write on running to `right`. The label and the
 * line stand on the same baseline; the line is the field's own bottom edge. `top` is the field's top.
 */
function fieldItems(label: string, x: number, top: number, right: number, part: string): SheetItem[] {
  const h = P1.header;
  const text = `${label}:`.toUpperCase();
  // The label's box includes the space the tracking leaves after its last letter.
  const labelW = textWidthMm(text, P1.type.captionPt, 800, L.captionTrackingEm) + trackingTrailingMm();
  const ruleX = x + labelW + h.fieldLabelGapMm;
  const ruleY = top + h.fieldHeightMm - h.fieldRuleMm / 2;
  return [
    captionText(text, x, top + h.fieldBaselineMm, L.palette.ink, `${part}-label`),
    ruleItem({ x1: ruleX, y1: ruleY, x2: right, y2: ruleY, widthMm: h.fieldRuleMm, color: L.palette.ink, part: `${part}-rule` }),
  ];
}

/**
 * The header band: the logo block (a rounded ink box with the logo centred in it, as wide as its inside), the `Rider Info`
 * spine and the four write-in lines. The lines are spread evenly down the band — the same space above Name and between each
 * pair of lines — with Height and Weight sharing the last line.
 */
function headerItems(input: OrderFormSheetInput, frame: Page1Frame): SheetItem[] {
  const { logoBox, riderFields } = frame;
  const half = P1.box.borderMm / 2;
  const inner = P1.box.borderMm + P1.header.logoPadXMm;
  const logoW = logoBox.w - 2 * inner;
  const logoH = (logoW * WORDMARK_HEIGHT) / WORDMARK_WIDTH;
  const logoTop = logoBox.y + (logoBox.h - logoH) / 2;
  const baseline = logoTop + (WORDMARK_BASELINE * logoW) / WORDMARK_WIDTH;

  const h = P1.header;
  const slot = (riderFields.h - h.lineCount * h.fieldHeightMm) / (h.lineCount + 1);
  const lineTop = (i: number) => riderFields.y + slot + i * (h.fieldHeightMm + slot);
  const right = riderFields.x + riderFields.w;
  const pairW = (riderFields.w - h.pairGapMm) / 2;
  const f = ORDER_FORM_WORDS.fields;
  return [
    boxItem({
      x: logoBox.x + half,
      y: logoBox.y + half,
      w: logoBox.w - P1.box.borderMm,
      h: logoBox.h - P1.box.borderMm,
      strokeMm: P1.box.borderMm,
      stroke: L.palette.ink,
      radiusMm: P1.box.radiusMm,
      part: "logo-box",
    }),
    wordmarkItem(logoBox.x + inner, baseline, logoW, L.palette.ink, "logo"),
    ...spineItems(frame.riderSpine, ORDER_FORM_WORDS.riderInfo, input.printShade, SPINE_LOOK, "spine-rider"),
    ...fieldItems(f.name, riderFields.x, lineTop(0), right, "rider"),
    ...fieldItems(f.phone, riderFields.x, lineTop(1), right, "rider"),
    ...fieldItems(f.height, riderFields.x, lineTop(2), riderFields.x + pairW, "rider"),
    ...fieldItems(f.weight, riderFields.x + pairW + h.pairGapMm, lineTop(2), right, "rider"),
  ];
}

/* ------------------------------------------------------------------------------------------------ the dimensions row */

/** One cell of the dimensions row: where it stands, and the room its text has (the cell less its side padding). */
export interface DimCell {
  x: number;
  w: number;
  textX: number;
  textW: number;
}

/**
 * The seven cells' boxes. They share the row as a browser shares flex space: every cell starts from its own side padding (and
 * the six that have a divider, from that too) and the rest is shared equally, so the last cell, with no divider, is a hair narrower.
 */
export function page1DimCells(frame: Page1Frame): DimCell[] {
  const d = P1.dims;
  const count = 7;
  const innerX = frame.dims.x + P1.box.borderMm;
  const innerW = frame.dims.w - 2 * P1.box.borderMm;
  const withDivider = count - 1;
  const share = (innerW - withDivider * (2 * d.cellPadXMm + d.dividerMm) - 2 * d.cellPadXMm) / count;
  const cells: DimCell[] = [];
  let x = innerX;
  for (let i = 0; i < count; i++) {
    const w = share + 2 * d.cellPadXMm + (i < withDivider ? d.dividerMm : 0);
    cells.push({ x, w, textX: x + d.cellPadXMm, textW: share });
    x += w;
  }
  return cells;
}

/**
 * The dimensions row: a rounded ink box with seven cells divided by ink rules, each a muted capital caption over its value. A
 * value too long for its cell steps its type down by the one rule today's cell uses (`dimensionValueFitStep`) and never loses a
 * digit. Each cell's two lines are centred in the cell, so a stepped-down value sits a little differently from its neighbours.
 */
function dimsItems(input: OrderFormSheetInput, frame: Page1Frame): SheetItem[] {
  const d = P1.dims;
  const { dims } = frame;
  const half = P1.box.borderMm / 2;
  const cells = page1DimCells(frame);
  const row = dimensionsRow({
    outline: input.outline,
    outlineGeometry: input.outlineGeometry,
    thickness: input.boardThickness,
    volume: input.quotedVolumeLitres,
    system: input.system,
  });
  const innerTop = dims.y + P1.box.borderMm;
  const innerH = dims.h - 2 * P1.box.borderMm;
  const items: SheetItem[] = [
    boxItem({
      x: dims.x + half,
      y: dims.y + half,
      w: dims.w - P1.box.borderMm,
      h: dims.h - P1.box.borderMm,
      strokeMm: P1.box.borderMm,
      stroke: L.palette.ink,
      radiusMm: P1.box.radiusMm,
      part: "dims-box",
    }),
  ];
  row.forEach((cell, i) => {
    const box = cells[i];
    const step = dimensionValueFitStep(cell.value);
    const valuePt = P1.type.dimPt[step];
    const valueLine = lineHeightMm(valuePt, d.valueLineHeight);
    const content = d.captionLineMm + d.captionGapMm + valueLine;
    const captionTop = innerTop + d.cellPadYMm + (innerH - 2 * d.cellPadYMm - content) / 2;
    const valueTop = captionTop + d.captionLineMm + d.captionGapMm;
    items.push(
      captionText(cell.label, box.textX, captionTop + d.captionBaselineMm, L.palette.inkMuted, "dims-caption"),
      textItem({
        x: box.textX,
        y: valueTop + baselineBelowLineTopMm(valuePt, d.valueLineHeight),
        text: cell.value,
        sizePt: valuePt,
        weight: 800,
        color: L.palette.ink,
        part: "dims-value",
      }),
    );
    if (i < cells.length - 1) {
      const x = box.x + box.w - d.dividerMm / 2;
      items.push(ruleItem({ x1: x, y1: innerTop, x2: x, y2: innerTop + innerH, widthMm: d.dividerMm, color: L.palette.ink, part: "dims-divider" }));
    }
  });
  return items;
}

/* ------------------------------------------------------------------------------------------------- the colour design */

/** The `DECK` and `BOTTOM` captions under the two outline drawings. */
function colorHalfCaptionItems(frame: Page1Frame): SheetItem[] {
  const cd = P1.colorDesign;
  const words = ORDER_FORM_WORDS.colorDesign;
  return [
    [words.deck, frame.colorHalves.deck.caption] as const,
    [words.bottom, frame.colorHalves.bottom.caption] as const,
  ].map(([label, caption]) =>
    // Centred as a browser centres a tracked word: its box includes the space after the last letter, so the letters sit half of it left of centre.
    captionText(label, caption.x + caption.w / 2 - trackingTrailingMm() / 2, caption.y + cd.captionPadTopMm + cd.captionBaselineMm, L.palette.ink, "color-half-caption", "center"),
  );
}

/* ---------------------------------------------------------------------------------------------------- the glassing band */

/** Laminating: a Deck line and a Bottom line to write the glass weight on, centred in the box. */
function laminatingItems(frame: Page1Frame): SheetItem[] {
  const g = P1.glassing;
  const { body } = frame.laminating;
  const content = 2 * P1.header.fieldHeightMm + g.lineGapMm;
  const top = body.y + g.bodyPadMm + (body.h - 2 * g.bodyPadMm - content) / 2;
  const x = body.x + g.bodyPadMm;
  const right = body.x + body.w - g.bodyPadMm;
  return [
    ...fieldItems(ORDER_FORM_WORDS.laminating.deck, x, top, right, "laminating"),
    ...fieldItems(ORDER_FORM_WORDS.laminating.bottom, x, top + P1.header.fieldHeightMm + g.lineGapMm, right, "laminating"),
  ];
}

/**
 * Fin System: where today's sheet has a drop-down there is an empty ruled line, for the box system to be written in by hand
 * (the founder's ruling, D-04), and under it the muted line saying which fin setup the FINS screen chose. The stored fin system
 * is never read. The two are centred in the box together.
 */
function finSystemItems(input: OrderFormSheetInput, frame: Page1Frame): SheetItem[] {
  const f = P1.glassing.finSystem;
  const { body } = frame.finSystem;
  const pad = P1.glassing.bodyPadMm;
  const room = body.w - 2 * pad;
  const wrapped = wrapAtSpaces(finSystemNote(input.finSetup), room, P1.type.microPt, 400);
  // A note longer than the lines the box allows ends in an ellipsis rather than running out of the box.
  const lines = wrapped.slice(0, f.noteMaxLines);
  if (wrapped.length > f.noteMaxLines) lines[lines.length - 1] = fitWithEllipsis(`${lines[lines.length - 1]} …`, room, P1.type.microPt, 400);
  const content = f.ruledRowMm + f.noteGapMm + lines.length * f.noteLineMm;
  const top = body.y + pad + (body.h - 2 * pad - content) / 2;
  const x = body.x + pad;
  const ruleY = top + f.ruledRowMm - f.ruleMm / 2;
  return [
    ruleItem({ x1: x, y1: ruleY, x2: x + room, y2: ruleY, widthMm: f.ruleMm, color: L.palette.ink, part: "fin-system-rule" }),
    ...lines.map((line, i) =>
      textItem({
        x,
        y: top + f.ruledRowMm + f.noteGapMm + i * f.noteLineMm + f.noteBaselineMm,
        text: line,
        sizePt: P1.type.microPt,
        weight: 400,
        color: L.palette.inkMuted,
        part: "fin-system-note",
      }),
    ),
  ];
}

/** Leash and Finish: two ticked options each, a small ink square and the bold capital name beside it, centred in the box. */
function tickItems(labels: readonly string[], frame: FrameBox): SheetItem[] {
  const g = P1.glassing;
  const t = g.tick;
  const { body } = frame;
  const content = labels.length * t.lineMm + (labels.length - 1) * g.lineGapMm;
  const top = body.y + g.bodyPadMm + (body.h - 2 * g.bodyPadMm - content) / 2;
  const x = body.x + g.bodyPadMm;
  const items: SheetItem[] = [];
  labels.forEach((label, i) => {
    const rowTop = top + i * (t.lineMm + g.lineGapMm);
    const squareTop = rowTop + (t.lineMm - t.squareMm) / 2;
    items.push(
      boxItem({
        x: x + t.squareBorderMm / 2,
        y: squareTop + t.squareBorderMm / 2,
        w: t.squareMm - t.squareBorderMm,
        h: t.squareMm - t.squareBorderMm,
        strokeMm: t.squareBorderMm,
        stroke: L.palette.ink,
        part: "tick-square",
      }),
      textItem({
        x: x + t.squareMm + t.squareGapMm,
        y: rowTop + t.baselineMm,
        text: label.toUpperCase(),
        sizePt: P1.type.valuePt,
        weight: 700,
        color: L.palette.ink,
        part: "tick-label",
      }),
    );
  });
  return items;
}

/** Page 1, numbered `page` of `of`. */
export function buildPage1(input: OrderFormSheetInput, page: number, of: number): SheetPage {
  const frame = page1Frame();
  const words = ORDER_FORM_WORDS;
  return {
    widthMm: L.paper.widthMm,
    heightMm: L.paper.heightMm,
    sheet: { ...L.sheet },
    label: `${pageOfText(page, of)} — ${PAGE_TITLES.orderForm}`,
    items: [
      sheetBorderItem(),
      ...headerItems(input, frame),
      ...spineItems(frame.bodySpine, words.surfboardShape, input.printShade, SPINE_LOOK, "spine-body"),
      ...dimsItems(input, frame),
      ...formBoxItems(frame.railSections, words.railSections.caption, words.railSections.note, "box-rail-sections", undefined, BOX_LOOK),
      ...railPlotItems(input, frame, RAIL_SECTION_KEYS),
      ...spineItems(frame.glassingSpine, words.glassing, input.printShade, SPINE_LOOK, "spine-glassing"),
      ...formBoxItems(frame.rocker, words.rocker.caption, words.rocker.note, "box-rocker", undefined, BOX_LOOK),
      ...drawRockerStrip(input.sideProfile, input.system, frame.rockerDrawing).items,
      ...formBoxItems(frame.colorDesign, words.colorDesign.caption, words.colorDesign.note, "box-color-design", undefined, BOX_LOOK),
      ...drawOutlinePlan(input.outlineGeometry, "deck", input.finPlacement.marks, frame.colorHalves.deck.drawing).items,
      ...drawOutlinePlan(input.outlineGeometry, "bottom", input.finPlacement.marks, frame.colorHalves.bottom.drawing).items,
      ...colorHalfCaptionItems(frame),
      ...formBoxItems(frame.laminating, words.laminating.caption, null, "box-laminating", undefined, BOX_LOOK),
      ...laminatingItems(frame),
      ...formBoxItems(frame.finSystem, words.finSystem.caption, null, "box-fin-system", undefined, BOX_LOOK),
      ...finSystemItems(input, frame),
      ...formBoxItems(frame.leash, words.leash.caption, null, "box-leash", undefined, BOX_LOOK),
      ...tickItems([words.leash.cup, words.leash.drillHole], frame.leash),
      ...formBoxItems(frame.finish, words.finish.caption, null, "box-finish", undefined, BOX_LOOK),
      ...tickItems([words.finish.sanded, words.finish.glossAndPolish], frame.finish),
      ...pageMarkItems(PAGE_TITLES.orderForm, page, of, MARK_LOOK),
    ],
  };
}

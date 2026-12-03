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
 * and the page mark. The Rocker and Color Design boxes stand empty here, captions in place: their drawings come next.
 */
import { drawRailSection } from "./drawings/rail-section";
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
import { ORDER_FORM_WORDS, PAGE_TITLES, RAIL_SECTION_KEYS, RAIL_SECTION_TITLES, pageOfText } from "./order-form-words";
import { textItem, type SheetItem, type SheetPage } from "./sheet-page";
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
      ...spineItems(frame.bodySpine, words.surfboardShape, input.printShade, SPINE_LOOK, "spine-body"),
      ...spineItems(frame.glassingSpine, words.glassing, input.printShade, SPINE_LOOK, "spine-glassing"),
      ...formBoxItems(frame.railSections, words.railSections.caption, words.railSections.note, "box-rail-sections", undefined, BOX_LOOK),
      ...railPlotItems(input, frame, ["center"]),
      ...formBoxItems(frame.rocker, words.rocker.caption, words.rocker.note, "box-rocker", undefined, BOX_LOOK),
      ...formBoxItems(frame.colorDesign, words.colorDesign.caption, words.colorDesign.note, "box-color-design", undefined, BOX_LOOK),
      ...formBoxItems(frame.laminating, words.laminating.caption, null, "box-laminating", undefined, BOX_LOOK),
      ...formBoxItems(frame.finSystem, words.finSystem.caption, null, "box-fin-system", undefined, BOX_LOOK),
      ...formBoxItems(frame.leash, words.leash.caption, null, "box-leash", undefined, BOX_LOOK),
      ...formBoxItems(frame.finish, words.finish.caption, null, "box-finish", undefined, BOX_LOOK),
      ...pageMarkItems(PAGE_TITLES.orderForm, page, of, MARK_LOOK),
    ],
  };
}

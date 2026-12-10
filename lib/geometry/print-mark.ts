/**
 * Where the Shaper Assistant mark goes on a printed sheet, and how its three parts sit inside it (quick 261209-keo, the
 * founder, 2026-12-09).
 *
 * The mark is one block: the QR code that opens www.shaperassistant.com, the shaperassistant.com wordmark (or a premium
 * shaper's own logo in its place) and the line "Designed and printed with www.ShaperAssistant.com". The founder's principle:
 * sheets that get cut out — the Full Sized Template, the Paper Saver and the One Long Sheet — carry it INSIDE the board's
 * outline, because a cut-out template is kept and seen by others; the Overview Sheet is never cut out, so its mark sits in
 * the page's bottom-left corner; the full-sized rail page carries it at the foot of the page under the rail.
 *
 * Every figure here is in millimetres. On the cut-out sheets a placement is in the board's own frame (station from the tail,
 * half-width out from the stringer), exactly as the name block's is; on the Overview and the rail page it is on the paper.
 * Pure: no jsPDF, no React, no browser — the drawing modules turn these numbers into ink.
 */

import type { OutlineGeometry } from "./outline";
import {
  MARK_CLEARANCE_MM,
  MARK_LINE_FONT_SIZE_PT,
  MARK_LINE_GAP_MM,
  MARK_QR_MODULE_MM,
  NAME_BLOCK_SEARCH_STEP_MM,
  OVERVIEW_MARK_BOX_MM,
  OVERVIEW_MARK_CLEARANCE_MM,
  STRIP_FURNITURE_NUMERAL_GAP_MM,
  STRIP_FURNITURE_ROW_GAP_MM,
  computeTailClosure,
  minMaxHalfWidthOverStationSpanFine,
  templatePageBoxes,
  type StripLabelRow,
  type StripLayout,
  type StripMarkSegment,
  type StripPage,
  type TemplateLayout,
  type TemplatePage,
} from "./template";
import { inchesToMm, mm, type Mm } from "./units";

/** The QR code's squares across, and the blank border (in squares) round it — the code in `lib/site/shaper-qr.ts`. */
const QR_SQUARES = 25;
const QR_QUIET_SQUARES = 4;

/** How the block is arranged: a row (the QR at the left, the logo and the line beside it — the cut-out sheets and the rail
 * page) or a column (the logo, the line under it, the QR under that — the Overview's corner, the founder's "Logo, line, QR
 * stacked on eachother"). */
export type MarkArrangement = "row" | "column";

/** The block's parts, in millimetres from its own top-left corner. `markBlockLayout` lays it out at the design size (letters
 * half an inch, 1 mm QR squares, a 12 pt line); `scaleMarkBlock` shrinks it, line size included, to the size it prints at. */
export interface MarkBlockLayout {
  widthMm: number;
  heightMm: number;
  /** The credit line's type size, in points. */
  lineSizePt: number;
  /** The QR code's box, quiet zone included: its top-left corner, its side, one square's size and the quiet zone in squares.
   * In the column arrangement the box reaches past the block's left and bottom edges by its quiet zone (into the page margin,
   * which is blank by rule). */
  qr: { x: number; y: number; boxMm: number; moduleMm: number; quiet: number };
  /** The wordmark's or the logo's box. */
  logo: { x: number; y: number; w: number; h: number };
  /** Where the credit line starts, on its baseline. */
  line: { x: number; baselineY: number };
}

/** The credit line's em, in millimetres. */
function lineEmMm(): number {
  return inchesToMm(MARK_LINE_FONT_SIZE_PT / 72);
}

/**
 * The block laid out round a logo of the given size (the wordmark's 142.26 x 16.48 mm, or a premium logo already fitted by
 * `logoInBox`). `slotWidthMm` is the room the logo is given — the wordmark's length, whatever the logo's own — so every block
 * of one arrangement is the same width.
 *
 * Row: the QR's box at the left; the logo to its right with its top on the QR's top row of squares; the line under the logo
 * at the QR's bottom row of squares, or lower when a tall logo needs it (2 mm below the logo, plus three quarters of the em).
 * At the design size a free block and a premium one with a logo up to 19.83 mm tall share one footprint, 175.26 x 33 mm; a logo an inch tall
 * makes the block 35.63 mm tall.
 *
 * Column: the logo at the top-left; the line under it; the QR under the line, its squares on the same left edge, the line's
 * descent and the QR's own quiet zone as the air between them.
 */
export function markBlockLayout(
  logo: { widthMm: number; heightMm: number },
  arrangement: MarkArrangement,
  slotWidthMm: number = logo.widthMm,
): MarkBlockLayout {
  const em = lineEmMm();
  const square = MARK_QR_MODULE_MM;
  const quietMm = QR_QUIET_SQUARES * square;
  const boxMm = (QR_SQUARES + 2 * QR_QUIET_SQUARES) * square;
  if (arrangement === "row") {
    const logoBox = { x: boxMm, y: quietMm, w: logo.widthMm, h: logo.heightMm };
    const qrBottomRow = quietMm + QR_SQUARES * square;
    const baselineY = Math.max(qrBottomRow, logoBox.y + logoBox.h + MARK_LINE_GAP_MM + 0.75 * em);
    return {
      widthMm: boxMm + slotWidthMm,
      heightMm: Math.max(boxMm, baselineY + 0.25 * em),
      lineSizePt: MARK_LINE_FONT_SIZE_PT,
      qr: { x: 0, y: 0, boxMm, moduleMm: square, quiet: QR_QUIET_SQUARES },
      logo: logoBox,
      line: { x: boxMm, baselineY },
    };
  }
  const baselineY = logo.heightMm + MARK_LINE_GAP_MM + 0.75 * em;
  const squaresTop = baselineY + 0.25 * em + quietMm;
  return {
    widthMm: slotWidthMm,
    heightMm: squaresTop + QR_SQUARES * square,
    lineSizePt: MARK_LINE_FONT_SIZE_PT,
    qr: { x: -quietMm, y: squaresTop - quietMm, boxMm, moduleMm: square, quiet: QR_QUIET_SQUARES },
    logo: { x: 0, y: 0, w: logo.widthMm, h: logo.heightMm },
    line: { x: 0, baselineY },
  };
}

/** The block shrunk (or grown) by `scale` as one piece: every distance, the QR's squares and the line's type size. */
export function scaleMarkBlock(block: MarkBlockLayout, scale: number): MarkBlockLayout {
  return {
    widthMm: block.widthMm * scale,
    heightMm: block.heightMm * scale,
    lineSizePt: block.lineSizePt * scale,
    qr: {
      x: block.qr.x * scale,
      y: block.qr.y * scale,
      boxMm: block.qr.boxMm * scale,
      moduleMm: block.qr.moduleMm * scale,
      quiet: block.qr.quiet,
    },
    logo: { x: block.logo.x * scale, y: block.logo.y * scale, w: block.logo.w * scale, h: block.logo.h * scale },
    line: { x: block.line.x * scale, baselineY: block.line.baselineY * scale },
  };
}

/**
 * The Overview corner's own size rule: the largest a block fits the fixed corner box, never above its design size —
 * min(1, box width / block width, box height / block height). On the design-size column block that is 0.534 free and
 * 0.495 with an inch-tall logo. Since the founder's second look (2026-12-09, "how about all of them get only as big as the
 * Overview sheet") this one rule sizes the mark on every sheet (`markBlockFor`).
 */
export function overviewMarkScale(
  block: { widthMm: number; heightMm: number },
  box: { width: number; height: number } = OVERVIEW_MARK_BOX_MM,
): number {
  return Math.min(1, box.width / block.widthMm, box.height / block.heightMm);
}

/** A logo as large as fits a box, its shape kept (a square logo in a 142.26 x 25.4 box prints 25.4 x 25.4; a 4:1 one
 * 101.6 x 25.4). The layout puts it left-aligned, its top on the box's top (the founder's answer A4, 2026-12-09). */
export function logoInBox(
  logo: { width: number; height: number },
  boxWidthMm: number,
  boxHeightMm: number,
): { widthMm: number; heightMm: number } {
  const scale = Math.min(boxWidthMm / logo.width, boxHeightMm / logo.height);
  return { widthMm: logo.width * scale, heightMm: logo.height * scale };
}

/** One page's room for the block, in the board's frame: its station range [bottom, top] and half-width range [left, right]. */
export interface MarkWindow {
  pageIndex: number;
  stationRange: [number, number];
  halfWidthRange: [number, number];
}

/** A station band the block may not cross (a mark's line and label, a label row, the tail closure). */
export interface MarkBand {
  top: number;
  bottom: number;
}

/** A piece of furniture the block keeps `clearanceMm` away from, in the board's frame. */
export interface MarkRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** What one page asks the block to keep out of. */
export interface MarkKeepOut {
  bands: readonly MarkBand[];
  rects: readonly MarkRect[];
}

/** Where the block's top-left corner goes, in the board's frame. */
export interface MarkBlockPlacement {
  pageIndex: number;
  topStation: Mm;
  halfWidthStart: Mm;
  /** True when the outline clears the block by the clearance on both sides over its whole height — false only on the last
   * resort, which no board the app allows reaches (the sweeps in the builders' tests). */
  insideOutline: boolean;
}

/**
 * The first spot from the nose, page by page in reading order, where the block lies inside the outline with `clearanceMm` all
 * round: `clearanceMm` off the window's left edge (the stringer, or a slid page's edge) and off every window edge, clear of
 * every keep-out band and `clearanceMm` clear of every keep-out rect, and the outline at least `clearanceMm` past the block's
 * outboard edge over its whole height (the fine 1 mm sampler the how-to box and the long sheet's square use). The block's
 * top walks toward the tail in the name block's own 1 mm steps.
 *
 * Last resort (no board in the sweeps reaches it): the first window's deepest spot, flagged `insideOutline: false`.
 */
export function markBlockPlacement(
  geometry: OutlineGeometry,
  windows: readonly MarkWindow[],
  blockWidthMm: number,
  blockHeightMm: number,
  keepOut: (pageIndex: number) => MarkKeepOut,
  clearanceMm: number = MARK_CLEARANCE_MM,
): MarkBlockPlacement {
  for (const window of windows) {
    const left = window.halfWidthRange[0] + clearanceMm;
    if (left + blockWidthMm + clearanceMm > window.halfWidthRange[1]) continue;
    const right = left + blockWidthMm;
    const required = right + clearanceMm;
    const { bands, rects } = keepOut(window.pageIndex);
    const floor = window.stationRange[0] + clearanceMm;
    for (
      let top = Math.min(window.stationRange[1] - clearanceMm, geometry.length);
      top - blockHeightMm >= floor;
      top -= NAME_BLOCK_SEARCH_STEP_MM
    ) {
      const bottom = top - blockHeightMm;
      if (bands.some((band) => band.bottom < top && band.top > bottom)) continue;
      if (
        rects.some(
          (r) =>
            r.bottom - clearanceMm < top &&
            r.top + clearanceMm > bottom &&
            r.left - clearanceMm < right &&
            r.right + clearanceMm > left,
        )
      ) {
        continue;
      }
      if (minMaxHalfWidthOverStationSpanFine(geometry, top, bottom).min >= required) {
        return { pageIndex: window.pageIndex, topStation: mm(top), halfWidthStart: mm(left), insideOutline: true };
      }
    }
  }
  const first = windows[0];
  const top = Math.min(first.stationRange[0] + clearanceMm + blockHeightMm, first.stationRange[1]);
  return {
    pageIndex: first.pageIndex,
    topStation: mm(top),
    halfWidthStart: mm(first.halfWidthRange[0] + clearanceMm),
    insideOutline: false,
  };
}

/** The Full Sized Template's windows: each page's own box (`templatePageBoxes`, which already stop at the overlap midlines),
 * in reading order. The block keeps 4 mm off every box line, so it is whole on one page and never crosses a seam. */
export function tiledMarkWindows(layout: TemplateLayout): MarkWindow[] {
  return templatePageBoxes(layout).map((box) => ({
    pageIndex: box.pageIndex,
    stationRange: [box.stationRange[0], box.stationRange[1]],
    halfWidthRange: [Math.max(0, box.halfWidthRange[0]), box.halfWidthRange[1]],
  }));
}

/** The Paper Saver's windows: each strip page less the overlap it shares with a neighbour (the name block's own floor and
 * ceiling), from the stringer — or a slid page's own left edge — to the page's right edge. */
export function stripMarkWindows(layout: StripLayout): MarkWindow[] {
  return layout.pages.map((page) => {
    const hasNoseward = page.index > 0;
    const hasTailward = page.index < layout.pages.length - 1;
    return {
      pageIndex: page.index,
      stationRange: [
        page.stationRange[0] + (hasTailward ? layout.overlap : 0),
        page.stationRange[1] - (hasNoseward ? layout.overlap : 0),
      ],
      halfWidthRange: [Math.max(0, page.halfWidthRange[0]), page.halfWidthRange[1]],
    };
  });
}

/** The Paper Saver bands one page keeps the block out of: every label row (`STRIP_FURNITURE_ROW_GAP_MM` either side), the big
 * page numeral (`STRIP_FURNITURE_NUMERAL_GAP_MM`), and every mark line on the page (`clearanceMm`) — kept out by station, as
 * the name block already is, because the labels and the numeral reach across the block's width. */
export function stripMarkKeepOutBands(
  page: StripPage,
  labelRows: readonly StripLabelRow[],
  markSegments: readonly StripMarkSegment[],
  clearanceMm: number = MARK_CLEARANCE_MM,
): MarkBand[] {
  const rowGapMm = STRIP_FURNITURE_ROW_GAP_MM;
  const numeralGapMm = STRIP_FURNITURE_NUMERAL_GAP_MM;
  const bands: MarkBand[] = [];
  for (const row of labelRows) {
    if (row.pageIndex !== page.index) continue;
    bands.push({ top: row.baselineStation + rowGapMm, bottom: row.baselineStation - rowGapMm });
  }
  bands.push({ top: page.pageNumberStation + numeralGapMm, bottom: page.pageNumberStation - numeralGapMm });
  for (const segment of markSegments) {
    if (segment.pageIndex !== page.index) continue;
    bands.push({ top: segment.station + clearanceMm, bottom: segment.station - clearanceMm });
  }
  return bands;
}

/** The One Long Sheet's window: its one page, from the tail up to `ceilingStation` (the measurement block's foot, D-25 — the
 * mark goes under it, never moves it), across the page's whole width. */
export function longSheetMarkWindows(
  layout: { pages: readonly Pick<TemplatePage, "index" | "stationRange" | "halfWidthRange">[] },
  ceilingStation: number,
): MarkWindow[] {
  const page = layout.pages[0];
  return [
    {
      pageIndex: page.index,
      stationRange: [page.stationRange[0], ceilingStation],
      halfWidthRange: [Math.max(0, page.halfWidthRange[0]), page.halfWidthRange[1]],
    },
  ];
}

/** The tail's closing cut, kept out: everything aft of its forward end plus the clearance. None for a pin or round tail. */
export function tailClosureKeepOutBand(geometry: OutlineGeometry, clearanceMm: number = MARK_CLEARANCE_MM): MarkBand | undefined {
  const closure = computeTailClosure(geometry);
  if (!closure) return undefined;
  return { top: Math.max(closure.corner.station, closure.tip.station) + clearanceMm, bottom: -Infinity };
}

/**
 * The Overview Sheet's corner (answer A3 and its follow-up, 2026-12-09): the fixed `box` on the page's left and bottom
 * margins, and the column block scaled as one piece to fit it (never enlarged), anchored to its bottom-left. The same box on
 * every board; the corner sweep in `build-overview-pdf.test.ts` proves it clear of every board's drawing and labels.
 */
export function overviewMarkCorner(
  paperWidthMm: number,
  paperHeightMm: number,
  marginMm: number,
  block: { widthMm: number; heightMm: number },
  box: { width: number; height: number } = OVERVIEW_MARK_BOX_MM,
): { box: { x: number; y: number; w: number; h: number }; x: number; y: number; scale: number } {
  const bottom = paperHeightMm - marginMm;
  const scale = overviewMarkScale(block, box);
  return {
    box: { x: marginMm, y: bottom - box.height, w: box.width, h: box.height },
    x: marginMm,
    y: bottom - block.heightMm * scale,
    scale,
  };
}

/** The lowest baseline the Overview's spec list may use: the corner box's top, less the 2 mm daylight and a quarter of the
 * spec type's em (its descenders) — 236.61 mm on Letter, 254.21 on A4. */
export function overviewSpecFloorMm(paperHeightMm: number, marginMm: number, specFontSizePt: number): number {
  const boxTop = paperHeightMm - marginMm - OVERVIEW_MARK_BOX_MM.height;
  return boxTop - OVERVIEW_MARK_CLEARANCE_MM - inchesToMm(specFontSizePt / 72) / 4;
}

/**
 * The full-sized rail page's block (answers A1 and A2, 2026-12-09): centred across the content box with its foot on the
 * content box's foot, at its print size when the room under the drawing allows. On a rail too thick for it the block and the air
 * above it shrink together as one piece — scale = room / (block height + air) — so even a 5" rail keeps QR squares of about
 * 0.28 mm, which the Mac's reader reads.
 */
export function footMarkRect(
  content: { x: number; y: number; w: number; h: number },
  occupiedBottomMm: number,
  blockWidthMm: number,
  blockHeightMm: number,
  gapMm: number,
): { x: number; y: number; scale: number } {
  const contentBottom = content.y + content.h;
  const room = contentBottom - occupiedBottomMm;
  const scale = Math.max(0, Math.min(1, room / (blockHeightMm + gapMm), content.w / blockWidthMm));
  return {
    x: content.x + (content.w - blockWidthMm * scale) / 2,
    y: contentBottom - blockHeightMm * scale,
    scale,
  };
}

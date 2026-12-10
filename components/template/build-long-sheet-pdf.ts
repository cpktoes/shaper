/**
 * The One Long Sheet (Phase 20, R1): the Full Sized Template drawn once, true size, on one page made
 * for a 24-inch plotter or print-shop roll — 23 inches wide and as long as the board plus a margin at
 * each end, nose at the top (D-08, D-09).
 *
 * It draws exactly what the tiled Full Sized Template draws — the half outline, the dashed stringer,
 * every station mark and its label, any wing marks, the tail closure and the name-and-dims block —
 * with the tiled builder's own drawing helpers (`build-template-pdf.ts`), on a one-page layout from
 * `lib/geometry/template.ts`'s `computeLongSheetLayout`, placed by that file's own placement rules.
 * In the tiled sheet's how-to box's place it carries the two-inch scale square with the caption
 * "measure before cutting" and a two-line shop note (D-11), inside the outline under the name block
 * (D-25), so they stay with the template when the waste is cut away; under them, still inside the
 * outline, the Shaper Assistant mark — the QR code, the wordmark (or a premium shaper's logo) and the
 * line "Designed and printed with www.ShaperAssistant.com" (quick 261209-keo). It has no page box, no
 * page label and no tape-together instructions, because nothing is taped.
 *
 * Helvetica, pure black, like its three siblings in the Print Template popup (UI-SPEC § 13), and
 * built synchronously with nothing fetched, so the dialog can build and download it inside the tap
 * (D-10). Every number is a millimetre of the board or the paper; every label is formatted by the
 * functions the tiled template already uses (D-17, Rule 2) — `lib/units-isolation.test.ts`'s ledger
 * names this file.
 */

import jsPDF from "jspdf";
import type { OutlineGeometry } from "@/lib/geometry/outline";
import {
  NAME_BOX_CLEARANCE_MM,
  NAME_BOX_WIDTH_MM,
  computeLongSheetLayout,
  computeTailClosure,
  longSheetShopLines,
  longSheetSquareBlockPlacement,
  longSheetSquareCaption,
  markLineSegments,
  markPlacements,
  nameBlockPlacement,
  tailClosureSegments,
  type HowToBoxPlacement,
  type LongSheetLayout,
  type LongSheetSquareBlockPlacement,
  type NameBlockPlacement,
  type ScaleSquarePlacement,
  type TemplateMarkPlacement,
  type TemplateMarks,
  type TemplatePage,
} from "@/lib/geometry/template";
import { mm, type UnitsSystem } from "@/lib/geometry/units";
import { boardFileStem } from "@/lib/models/board-file";
import {
  SCALE_SQUARE_FOOTPRINT_HEIGHT_MM,
  SCALE_SQUARE_MM,
  STRINGER_DASH_PATTERN,
  STRINGER_LINE_WEIGHT_MM,
  drawMarks,
  drawNameBlock,
  drawOutlineCurve,
  drawScaleSquare,
  drawTailClosure,
  halfWidthToX,
  markKeepOutBands,
  nameBlockContent,
  stationToY,
  type BuildTemplatePdfOptions,
} from "./build-template-pdf";
import type { BrandLogo } from "@/lib/brand-preference";
import {
  longSheetMarkWindows,
  markBlockPlacement,
  tailClosureKeepOutBand,
  type MarkBand,
  type MarkBlockLayout,
  type MarkBlockPlacement,
} from "@/lib/geometry/print-mark";
import { markBlockFor } from "@/components/print-sheets/drawings/wordmark";
import { drawMarkBlock } from "./draw-mark-block";

/** Everything the long sheet needs — the tiled builder's inputs without the layout and the paper,
 * which the sheet works out for itself (one width, D-09). */
export interface BuildLongSheetPdfOptions {
  geometry: OutlineGeometry;
  /** `computeTemplateMarks(geometry, placedWings(...))`, as the dialog computes them for every printout. */
  marks: TemplateMarks;
  boardName: string;
  /** Required, never defaulted, so a caller that forgets it fails to compile rather than printing Imperial. */
  system: UnitsSystem;
  dims: BuildTemplatePdfOptions["dims"];
  /** A premium shaper's paper logo for the Shaper Assistant mark, or `null` for our wordmark (quick 261209-keo) — required,
   * never defaulted, mirroring `BuildTemplatePdfOptions.brandLogo`. */
  brandLogo: BrandLogo | null;
}

/** The shop note's slot, in paper millimetres: wide enough for its widest line — Metric's first
 * sentence measures 77.1 mm in 9 pt Helvetica — so `"Fit to page."` is never cut across two lines. */
export const SHOP_SLOT_WIDTH_MM = 80;
/** Two lines, 5 mm apart. */
export const SHOP_SLOT_HEIGHT_MM = 10;
/** The shop note's type — 9 pt regular, a quieter weight than the square's bold caption above it. */
const SHOP_LINE_FONT_SIZE_PT = 9;
/** Each shop line's baseline, measured down from the slot's top edge: 5 mm apart. */
const SHOP_LINE_BASELINES_MM = [4, 9] as const;
/** The measurement block's width: the shop slot, the widest thing in it (the square is 50.8 mm). */
export const SQUARE_BLOCK_WIDTH_MM = SHOP_SLOT_WIDTH_MM;
/** The measurement block's height: the square with its caption band, then the two shop lines. */
export const SQUARE_BLOCK_HEIGHT_MM = SCALE_SQUARE_FOOTPRINT_HEIGHT_MM + SHOP_SLOT_HEIGHT_MM;
/** The station bands the measurement block keeps out of (D-25) — each mark's line and its label. It lives beside
 * `drawMarks` in `build-template-pdf.ts` now (quick 261209-keo: the Shaper Assistant mark keeps out of them too) and is
 * re-exported here, unchanged, for this sheet's tests. */
export { markKeepOutBands };

/**
 * The long sheet's furniture, all inside the board's outline (D-25 — the founder, 2026-12-09: "Let's
 * move the measurement square to inside the template"): the name-and-dims block first, near the nose
 * exactly as before (`nameBlockPlacement`); then, under it on the stringer side, one measurement block
 * — the square, its caption, and the two shop lines under the caption — placed off the curve by
 * `longSheetSquareBlockPlacement`, which walks it further down the board when the nose is too narrow
 * and steps it over any station mark (`placements`, the marks as `drawMarks` draws them). The square
 * and the shop slot are handed back in the tiled template's own placement shapes, so
 * `drawScaleSquare` draws the square exactly as it draws it there.
 */
export function longSheetFurniture(
  layout: LongSheetLayout,
  geometry: OutlineGeometry,
  nameBlockHeightMm: number,
  placements: readonly TemplateMarkPlacement[],
  markBlock: MarkBlockLayout = markBlockFor(null, "row"),
): {
  nameBlock: NameBlockPlacement;
  block: LongSheetSquareBlockPlacement;
  square: ScaleSquarePlacement;
  shopSlot: HowToBoxPlacement;
  /** The Shaper Assistant mark (quick 261209-keo): under the measurement block, inside the outline, clear of it, the name
   * block, every station mark with its label and the tail cut — placed after the first three, which it never moves. */
  mark: MarkBlockPlacement;
} {
  const nameBlock = nameBlockPlacement(layout, geometry, NAME_BOX_WIDTH_MM, nameBlockHeightMm, NAME_BOX_CLEARANCE_MM);
  const block = longSheetSquareBlockPlacement(
    layout,
    geometry,
    nameBlock,
    nameBlockHeightMm,
    SQUARE_BLOCK_WIDTH_MM,
    SQUARE_BLOCK_HEIGHT_MM,
    markKeepOutBands(placements),
  );
  const square: ScaleSquarePlacement = {
    pageIndex: block.pageIndex,
    topStation: block.topStation,
    halfWidthStart: block.halfWidthStart,
    position: "interior",
  };
  const shopSlot: HowToBoxPlacement = {
    pageIndex: block.pageIndex,
    topStation: mm(block.topStation - SCALE_SQUARE_FOOTPRINT_HEIGHT_MM),
    halfWidthStart: block.halfWidthStart,
    position: "interior",
  };
  const bands: MarkBand[] = [...markKeepOutBands(placements)];
  const tail = tailClosureKeepOutBand(geometry);
  if (tail) bands.push(tail);
  const rects = [
    {
      top: nameBlock.topStation,
      bottom: nameBlock.topStation - nameBlockHeightMm,
      left: nameBlock.halfWidthStart,
      right: nameBlock.halfWidthStart + NAME_BOX_WIDTH_MM,
    },
    {
      top: block.topStation,
      bottom: block.topStation - SQUARE_BLOCK_HEIGHT_MM,
      left: block.halfWidthStart,
      right: block.halfWidthStart + SQUARE_BLOCK_WIDTH_MM,
    },
  ];
  const mark = markBlockPlacement(
    geometry,
    longSheetMarkWindows(layout, block.topStation - SQUARE_BLOCK_HEIGHT_MM),
    markBlock.widthMm,
    markBlock.heightMm,
    () => ({ bands, rects }),
  );
  return { nameBlock, block, square, shopSlot, mark };
}

/** The board's centreline, dashed as the tiled template dashes it, down the page's left margin from
 * the nose tip to the tail. */
function drawStringer(doc: jsPDF, geometry: OutlineGeometry, page: TemplatePage, margin: number): void {
  const x = halfWidthToX(0, page, margin);
  doc.setDrawColor(0);
  doc.setLineWidth(STRINGER_LINE_WEIGHT_MM);
  doc.setLineDashPattern(STRINGER_DASH_PATTERN, 0);
  doc.line(x, stationToY(geometry.length, page, margin), x, stationToY(0, page, margin));
  doc.setLineDashPattern([], 0);
}

/** The two shop lines, left-aligned in their slot. */
function drawShopLines(
  doc: jsPDF,
  page: TemplatePage,
  margin: number,
  slot: HowToBoxPlacement,
  lines: readonly [string, string],
): void {
  const x = halfWidthToX(slot.halfWidthStart, page, margin);
  const y = stationToY(slot.topStation, page, margin);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(SHOP_LINE_FONT_SIZE_PT);
  doc.setTextColor(0);
  lines.forEach((line, i) => doc.text(line, x, y + SHOP_LINE_BASELINES_MM[i]));
}

/** Builds the one-page jsPDF document. Synchronous and self-contained: Helvetica is built into jsPDF. */
export function buildLongSheetPdf(options: BuildLongSheetPdfOptions): jsPDF {
  const { geometry, marks, boardName, system, dims } = options;
  const layout = computeLongSheetLayout(geometry);
  const page = layout.pages[0];
  const margin = layout.margin;

  const doc = new jsPDF({ unit: "mm", format: [layout.widthMm, layout.heightMm], orientation: "portrait" });
  doc.setDrawColor(0);
  doc.setTextColor(0);

  const placements = markPlacements(layout, marks, geometry, system);
  const segments = markLineSegments(layout, marks, geometry, system);
  const tailClosure = computeTailClosure(geometry);
  const tailClosureSeg = tailClosure ? tailClosureSegments(layout, tailClosure) : [];
  const content = nameBlockContent(doc, dims, system);
  const markBlock = markBlockFor(options.brandLogo, "row");
  const furniture = longSheetFurniture(layout, geometry, content.height, placements, markBlock);

  drawStringer(doc, geometry, page, margin);
  drawOutlineCurve(doc, geometry, page, margin);
  drawMarks(doc, page, margin, placements, segments, system);
  drawTailClosure(doc, page, margin, tailClosureSeg);
  drawScaleSquare(
    doc,
    page,
    margin,
    { placement: furniture.square, squareMm: SCALE_SQUARE_MM, footprintHeightMm: SCALE_SQUARE_FOOTPRINT_HEIGHT_MM },
    system,
    longSheetSquareCaption(SCALE_SQUARE_MM, system),
  );
  drawShopLines(doc, page, margin, furniture.shopSlot, longSheetShopLines(SCALE_SQUARE_MM, system));
  drawNameBlock(doc, page, margin, { placement: furniture.nameBlock, content }, boardName);
  // The Shaper Assistant mark, under the measurement block (quick 261209-keo).
  drawMarkBlock(
    doc,
    { x: halfWidthToX(furniture.mark.halfWidthStart, page, margin), y: stationToY(furniture.mark.topStation, page, margin) },
    markBlock,
    { brandLogo: options.brandLogo, scale: 1 },
  );

  return doc;
}

/** `<board name>-long-sheet.pdf`, safe on any computer — the board's `boardFileStem`, as every file the
 * app saves is named (D-10): `Fish 5'10"` saves as `Fish 5'10-long-sheet.pdf`. */
export function longSheetFileName(boardName: string): string {
  return `${boardFileStem(boardName)}-long-sheet.pdf`;
}

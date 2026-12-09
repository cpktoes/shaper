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
 * "measure before cutting" and a two-line shop note (D-11); it has no page box, no page label and no
 * tape-together instructions, because nothing is taped.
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
  howToBoxPlacement,
  longSheetShopLines,
  longSheetSquareCaption,
  markLineSegments,
  markPlacements,
  nameBlockPlacement,
  scaleSquarePlacement,
  tailClosureSegments,
  type HowToBoxPlacement,
  type LongSheetLayout,
  type NameBlockPlacement,
  type ScaleSquarePlacement,
  type TemplateMarks,
  type TemplatePage,
} from "@/lib/geometry/template";
import type { UnitsSystem } from "@/lib/geometry/units";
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
  nameBlockContent,
  stationToY,
  type BuildTemplatePdfOptions,
} from "./build-template-pdf";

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
}

/** The shop note's slot, in paper millimetres: wide enough for its widest line — Metric's first
 * sentence measures 77.1 mm in 9 pt Helvetica — so `"Fit to page."` is never cut across two lines. */
export const SHOP_SLOT_WIDTH_MM = 80;
/** Two lines, 5 mm apart. */
export const SHOP_SLOT_HEIGHT_MM = 10;
/** From the square's bottom edge to the slot's top: the square's caption band, as the tiled how-to
 * box's own gap below the square (`SCALE_SQUARE_MM + SHOP_GAP_MM` is the square's whole footprint). */
export const SHOP_GAP_MM = 8;
/** The shop note's type — 9 pt regular, a quieter weight than the square's bold caption above it. */
const SHOP_LINE_FONT_SIZE_PT = 9;
/** Each shop line's baseline, measured down from the slot's top edge: 5 mm apart. */
const SHOP_LINE_BASELINES_MM = [4, 9] as const;

/**
 * The long sheet's three pieces of furniture, placed by the tiled template's own rules in the order
 * they depend on each other: the name-and-dims block inside the outline near the nose; the shop
 * slot under the square's corner spot, against the right margin; then the square in the
 * top-outward corner. On every board the app allows the slot and the square sit beside the nose,
 * clear of the curve; on a board whose curve reached that corner they would stack inside the
 * outline under the block, exactly as on the tiled template.
 */
export function longSheetFurniture(
  layout: LongSheetLayout,
  geometry: OutlineGeometry,
  nameBlockHeightMm: number,
): { nameBlock: NameBlockPlacement; shopSlot: HowToBoxPlacement; square: ScaleSquarePlacement } {
  const page = layout.pages[0];
  const top = page.stationRange[1];
  const right = page.halfWidthRange[1];
  const nameBlock = nameBlockPlacement(layout, geometry, NAME_BOX_WIDTH_MM, nameBlockHeightMm, NAME_BOX_CLEARANCE_MM);
  const shopSlot = howToBoxPlacement(
    layout,
    geometry,
    { topStation: top - SCALE_SQUARE_MM - SHOP_GAP_MM, halfWidthStart: right - SHOP_SLOT_WIDTH_MM },
    SHOP_SLOT_WIDTH_MM,
    SHOP_SLOT_HEIGHT_MM,
    nameBlock,
    nameBlockHeightMm,
  );
  const square = scaleSquarePlacement(
    layout,
    geometry,
    { topStation: top, halfWidthStart: right - SCALE_SQUARE_MM },
    SCALE_SQUARE_MM,
    SCALE_SQUARE_FOOTPRINT_HEIGHT_MM,
    shopSlot,
    SHOP_SLOT_HEIGHT_MM,
    nameBlock,
    nameBlockHeightMm,
  );
  return { nameBlock, shopSlot, square };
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
  const furniture = longSheetFurniture(layout, geometry, content.height);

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

  return doc;
}

/** `<board name>-long-sheet.pdf`, safe on any computer — the board's `boardFileStem`, as every file the
 * app saves is named (D-10): `Fish 5'10"` saves as `Fish 5'10-long-sheet.pdf`. */
export function longSheetFileName(boardName: string): string {
  return `${boardFileStem(boardName)}-long-sheet.pdf`;
}

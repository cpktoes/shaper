/**
 * The Paper Saver strip — the second jsPDF drawing module in this codebase, alongside
 * `build-template-pdf.ts`. Draws the strip layout `lib/geometry/template.ts`'s
 * `computeStripLayout` and its siblings already compute onto an actual multi-page PDF. Computes
 * nothing itself: every number here either comes from `StripLayout` / `StripRegistrationLine` /
 * `StripMarkSegment` / `StripLabelRow` / `StripFurniture` or is a fixed drawing constant
 * (line weights, dash patterns, the 2in scale square, the name/dims box sizing) — no page
 * arithmetic happens in this file.
 *
 * What makes this drawing module different from the tiled template's is that every page carries
 * its OWN sideways slide (`page.halfWidthRange[0]`, computed in `lib/geometry/template.ts`) rather
 * than a fixed column start, which is what lets a single landscape column follow the curve across
 * the whole board instead of tiling it across a two-column grid.
 */

import jsPDF from "jspdf";
import type { OutlineGeometry } from "@/lib/geometry/outline";
import {
  NAME_BOX_WIDTH_MM,
  type PaperSize,
  type StripFurniturePlacement,
  type StripLabelRow,
  type StripLayout,
  type StripMarkSegment,
  type StripPage,
  type StripRegistrationLine,
  type TailClosureSegment,
  type TemplateMarks,
  computeTailClosure,
  stripFurniture,
  stripLabelRows,
  stripMarkSegments,
  stripRegistrationLines,
  tailClosureSegments,
} from "@/lib/geometry/template";
import { formatCalibrationMark } from "@/lib/geometry/measure-display";
import { inchesToMm, type UnitsSystem } from "@/lib/geometry/units";
import {
  drawScaleSquareCaption,
  nameBlockContent,
  rectContains,
  scaleSquareCaptionRects,
  rectsOverlap,
  templateNameBlockText,
  type BuildTemplatePdfOptions,
  type TemplateFurnitureRect,
} from "@/components/template/build-template-pdf";
import { printPdf } from "@/components/template/print-pdf";
import type { BrandLogo } from "@/lib/brand-preference";
import {
  markBlockPlacement,
  stripMarkKeepOutBands,
  stripMarkWindows,
  tailClosureKeepOutBand,
  type MarkBlockLayout,
  type MarkBlockPlacement,
  type MarkRect,
} from "@/lib/geometry/print-mark";
import { markBlockFor } from "@/components/print-sheets/drawings/wordmark";
import { drawMarkBlock } from "@/components/template/draw-mark-block";

/** Every input `buildStripPdf` needs, fixed complete now — `dims` is the SAME seven-value shape
 * `BuildTemplatePdfOptions.dims` carries, so the export dialog builds one object and hands it to
 * whichever branch the shaper picked, never two copies that could drift apart. */
export interface BuildStripPdfOptions {
  layout: StripLayout;
  marks: TemplateMarks;
  geometry: OutlineGeometry;
  paper: PaperSize;
  boardName: string;
  dims: BuildTemplatePdfOptions["dims"];
  /** Which units system every printed label on this strip reads in (07-01) — required, never
   * defaulted, mirroring `BuildTemplatePdfOptions.system`. This plan wires the field through; the
   * strip's own call sites (`stripMarkSegments`/`stripLabelRows`, still on their imperial default
   * here) flip to it in Plan 02. */
  system: UnitsSystem;
  /** A premium shaper's paper logo for the Shaper Assistant mark, or `null` for our wordmark (quick 261209-keo) — required,
   * never defaulted, mirroring `BuildTemplatePdfOptions.brandLogo`. */
  brandLogo: BrandLogo | null;
}

const OUTLINE_LINE_WEIGHT_MM = 0.5;
const STRINGER_LINE_WEIGHT_MM = 0.35;
const STRINGER_DASH_PATTERN = [16, 4, 4, 4];
const REGISTRATION_LINE_WEIGHT_MM = 0.25;

/** The five working marks' own tick weight and dash grammar — identical to the tiled template's
 * own `MARK_TICK_LINE_WEIGHT_MM`/dash constants, declared fresh here rather than imported since
 * `build-template-pdf.ts` doesn't export them (CLAUDE.md Rule 1: the strip performs no page
 * arithmetic of its own, but a drawing constant is not page arithmetic — it's still allowed to
 * duplicate a fixed number rather than reach into a sibling file for it). */
const MARK_TICK_LINE_WEIGHT_MM = 0.25;
const MARK_STATION_DASH_PATTERN = [5, 4];
const MARK_WIDEPOINT_DASH_PATTERN = [2, 3];
const MARK_TAILBLOCK_LINE_WEIGHT_MM = OUTLINE_LINE_WEIGHT_MM;

/** Exactly 2in x 2in (locked decision) — the printed scale check page 1 rests on, declared here
 * rather than importing `build-template-pdf.ts`'s own (unexported) constant of the same value —
 * the same call `overviewFileName` already makes for its own file-naming sibling. */
const SCALE_SQUARE_MM = inchesToMm(2);
const SCALE_SQUARE_LINE_WEIGHT_MM = 0.35;
const SCALE_SQUARE_CAPTION_GAP_MM = 5;
const SCALE_SQUARE_CAPTION_HEIGHT_MM = 3;

/** The Paper Saver's own scale-check square caption (07-02 D-01/D-02) — the sibling half of the
 * edit Plan 01 made to `build-template-pdf.ts`'s own `scaleSquareCaptionText`. These two files
 * deliberately do not import from each other (this file's own header comment), so this is an
 * independent composition that happens to produce the identical string for a given `system`:
 * Metric reads `50.8 mm x 50.8 mm — measure before taping`, Imperial reads exactly the constant
 * this caption replaced, `2" x 2" — measure before taping`, because `formatCalibrationMark`'s
 * imperial branch is `formatInchesFraction`. Exported for testability, mirroring
 * `build-template-pdf.ts`'s own pattern. */
export function scaleSquareCaptionText(system: UnitsSystem): string {
  const mark = formatCalibrationMark(SCALE_SQUARE_MM, system);
  return `${mark} x ${mark} — measure before taping`;
}

const NAME_BOX_LINE_WEIGHT_MM = 0.25;
const NAME_BOX_PADDING_MM = 3;
const NAME_TEXT_WIDTH_LIMIT_MM = NAME_BOX_WIDTH_MM - 2 * NAME_BOX_PADDING_MM;
const NAME_FONT_SIZE_PT = 14;
const NAME_BOX_NAME_LINE_HEIGHT_MM = 8;
const NAME_BOX_DIMS_TOP_GAP_MM = 2;
const NAME_BOX_DIMS_FONT_SIZE_PT = 8;
const NAME_BOX_DIMS_LINE_HEIGHT_MM = 4.2;

/** The fixed-width column the big page numeral owns, measured from wherever
 * `page.pageNumberHalfWidth` places the numeral on THIS page (the printable left edge on most
 * pages; nudged clear of the stringer on the pages where it prints) — every label row starts to
 * the right of it, so a numeral can never sit under a label (locked decision: page furniture). */
export const STRIP_PAGE_NUMBER_COLUMN_MM = 22;
const STRIP_PAGE_NUMBER_FONT_SIZE_PT = 36;
const STRIP_LABEL_FONT_SIZE_PT = 9;

/** Converts a page-local station to a page-local y (mm from the page's top edge): the page's own
 * nose-most edge (`stationRange[1]`) sits at the top, and y grows toward the tail — mirrors
 * `build-template-pdf.ts`'s own (unexported) `stationToY`, re-declared here since the strip's
 * pages are landscape, not portrait, but the mapping itself is identical. */
function stationToY(station: number, page: StripPage, margin: number): number {
  return margin + (page.stationRange[1] - station);
}

/** Converts a page-local half-width to a page-local x (mm from the page's left edge): a page's own
 * slid `halfWidthRange[0]` sits at the left printable edge, and x grows outward. */
function halfWidthToX(halfWidth: number, page: StripPage, margin: number): number {
  return margin + (halfWidth - page.halfWidthRange[0]);
}

/** The run of sampled outline points that cover this page, plus the one sample immediately
 * outside each end of its `stationRange` — mirrors `build-template-pdf.ts`'s own `pointsForPage`,
 * so the curve reaches the page's own edge rather than stopping a fraction short of it. */
function pointsForPage(points: OutlineGeometry["points"], page: StripPage): OutlineGeometry["points"] {
  const [start, end] = page.stationRange;
  let firstIndex = points.findIndex((point) => point.station >= start);
  if (firstIndex === -1) firstIndex = points.length - 1;
  if (firstIndex > 0) firstIndex -= 1;

  let lastIndex = points.length - 1;
  for (let i = firstIndex; i < points.length; i++) {
    if (points[i].station > end) {
      lastIndex = i;
      break;
    }
  }
  return points.slice(firstIndex, lastIndex + 1);
}

function drawOutlineCurve(doc: jsPDF, geometry: OutlineGeometry, page: StripPage, margin: number): void {
  const pagePoints = pointsForPage(geometry.points, page);
  if (pagePoints.length < 2) return;
  doc.setDrawColor(0);
  doc.setLineWidth(OUTLINE_LINE_WEIGHT_MM);
  doc.setLineDashPattern([], 0);
  for (let i = 0; i < pagePoints.length - 1; i++) {
    const a = pagePoints[i];
    const b = pagePoints[i + 1];
    doc.line(
      halfWidthToX(a.halfWidth, page, margin),
      stationToY(a.station, page, margin),
      halfWidthToX(b.halfWidth, page, margin),
      stationToY(b.station, page, margin),
    );
  }
}

/** The dashed stringer centreline — drawn only on the pages whose own slid window reaches the
 * stringer (`page.stringerOnPage`), which is the nose page and the tail pages on a real board,
 * exactly matching the founder's reference. */
function drawStringer(doc: jsPDF, page: StripPage, margin: number): void {
  if (!page.stringerOnPage) return;
  const x = halfWidthToX(0, page, margin);
  const yTop = stationToY(page.stationRange[1], page, margin);
  const yBottom = stationToY(page.stationRange[0], page, margin);
  doc.setDrawColor(0);
  doc.setLineWidth(STRINGER_LINE_WEIGHT_MM);
  doc.setLineDashPattern(STRINGER_DASH_PATTERN, 0);
  doc.line(x, yTop, x, yBottom);
  doc.setLineDashPattern([], 0);
}

/** The two registration lines a page carries, solid across its own full printable half-width —
 * `stripRegistrationLines` already decided which pages get which lines and at what station, so
 * this only converts board space into page-local mm. */
function drawRegistrationLines(
  doc: jsPDF,
  page: StripPage,
  margin: number,
  lines: StripRegistrationLine[],
): void {
  const pageLines = lines.filter((line) => line.pageIndex === page.index);
  if (pageLines.length === 0) return;

  const xStart = halfWidthToX(page.halfWidthRange[0], page, margin);
  const xEnd = halfWidthToX(page.halfWidthRange[1], page, margin);

  doc.setDrawColor(0);
  doc.setLineWidth(REGISTRATION_LINE_WEIGHT_MM);
  doc.setLineDashPattern([], 0);
  for (const line of pageLines) {
    const y = stationToY(line.station, page, margin);
    doc.line(xStart, y, xEnd, y);
  }
}

/** The working-mark ticks on this page, in the tiled template's own grammar — widepoint dotted,
 * every other station mark dashed. The tail block is not a tick: its straight line at one station
 * printed a swallow or a diamond like a squash (fast task, 2026-10-15), so `drawTailClosure` draws
 * the real cut instead, and the tail block keeps only its label. */
function drawMarkTicks(doc: jsPDF, page: StripPage, margin: number, segments: StripMarkSegment[]): void {
  const pageSegments = segments.filter((segment) => segment.pageIndex === page.index && segment.mark !== "tailBlock");
  if (pageSegments.length === 0) return;

  doc.setDrawColor(0);
  for (const segment of pageSegments) {
    const y = stationToY(segment.station, page, margin);
    const xStart = halfWidthToX(segment.halfWidthRange[0], page, margin);
    const xEnd = halfWidthToX(segment.halfWidthRange[1], page, margin);

    if (segment.mark === "widepoint") {
      doc.setLineWidth(MARK_TICK_LINE_WEIGHT_MM);
      doc.setLineDashPattern(MARK_WIDEPOINT_DASH_PATTERN, 0);
    } else {
      doc.setLineWidth(MARK_TICK_LINE_WEIGHT_MM);
      doc.setLineDashPattern(MARK_STATION_DASH_PATTERN, 0);
    }
    doc.line(xStart, y, xEnd, y);
    doc.setLineDashPattern([], 0);
  }
}

/** The tail's true closing edge on this page — the cut from the rail corner to the stringer that
 * `computeTailClosure` / `tailClosureSegments` give the Full Sized Template too, so a swallow's
 * notch and a diamond's point print as they are cut (fast task, 2026-10-15, the founder: "paper
 * save didn't pick up the swallow tail"). Solid, at the outline's own weight: a real cut edge. */
function drawTailClosure(doc: jsPDF, page: StripPage, margin: number, segments: TailClosureSegment[]): void {
  const pageSegments = segments.filter((segment) => segment.pageIndex === page.index);
  if (pageSegments.length === 0) return;

  doc.setDrawColor(0);
  doc.setLineWidth(MARK_TAILBLOCK_LINE_WEIGHT_MM);
  doc.setLineDashPattern([], 0);
  for (const segment of pageSegments) {
    doc.line(
      halfWidthToX(segment.from.halfWidth, page, margin),
      stationToY(segment.from.station, page, margin),
      halfWidthToX(segment.to.halfWidth, page, margin),
      stationToY(segment.to.station, page, margin),
    );
  }
}

/** Every printed text row on this page — registration labels and mark labels alike, at their own
 * final baseline station (`stripLabelRows` already de-collided them), left-aligned to the right of
 * the page-numeral column so a numeral can never sit under a label. */
function drawLabelRows(doc: jsPDF, page: StripPage, margin: number, rows: StripLabelRow[]): void {
  const pageRows = rows.filter((row) => row.pageIndex === page.index);
  if (pageRows.length === 0) return;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(STRIP_LABEL_FONT_SIZE_PT);
  doc.setTextColor(0);
  const x = halfWidthToX(page.pageNumberHalfWidth, page, margin) + STRIP_PAGE_NUMBER_COLUMN_MM;
  for (const row of pageRows) {
    const y = stationToY(row.baselineStation, page, margin);
    doc.text(row.text, x, y);
  }
}

/** The big page numeral — the reference's own idiom, a large number rather than a caption —
 * vertically centred in the page's own registration band, left-aligned at
 * `page.pageNumberHalfWidth` (the printable left edge on most pages, but nudged clear of the
 * stringer on the pages where it prints — see that field's own doc comment). */
function drawPageNumber(doc: jsPDF, page: StripPage, margin: number): void {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(STRIP_PAGE_NUMBER_FONT_SIZE_PT);
  doc.setTextColor(0);
  const x = halfWidthToX(page.pageNumberHalfWidth, page, margin);
  const y = stationToY(page.pageNumberStation, page, margin);
  doc.text(page.pageNumber, x, y, { baseline: "middle" });
}

function drawScaleSquare(
  doc: jsPDF,
  page: StripPage,
  margin: number,
  placement: StripFurniturePlacement,
  system: UnitsSystem,
): void {
  const x = halfWidthToX(placement.halfWidthStart, page, margin);
  const y = stationToY(placement.topStation, page, margin);

  doc.setDrawColor(0);
  doc.setLineWidth(SCALE_SQUARE_LINE_WEIGHT_MM);
  doc.rect(x, y, SCALE_SQUARE_MM, SCALE_SQUARE_MM, "S");

  // One 9pt line when the caption fits within the square, two smaller lines broken at its dash when
  // it doesn't (Metric) — laid out by the full-size template's own helper, so the two prints can
  // never disagree, and kept inside the same caption band `stripFurnitureRects` reserves below.
  drawScaleSquareCaption(doc, scaleSquareCaptionText(system), x, y, SCALE_SQUARE_MM);
}

function drawNameBlock(
  doc: jsPDF,
  page: StripPage,
  margin: number,
  placement: StripFurniturePlacement,
  boardName: string,
  dims: BuildStripPdfOptions["dims"],
  system: UnitsSystem,
): void {
  const { dimsLines, height } = nameBlockContent(doc, dims, system);
  const x = halfWidthToX(placement.halfWidthStart, page, margin);
  const y = stationToY(placement.topStation, page, margin);

  doc.setDrawColor(0);
  doc.setLineWidth(NAME_BOX_LINE_WEIGHT_MM);
  doc.rect(x, y, NAME_BOX_WIDTH_MM, height, "S");

  const displayName = templateNameBlockText(boardName, NAME_TEXT_WIDTH_LIMIT_MM, doc);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(NAME_FONT_SIZE_PT);
  doc.setTextColor(0);
  doc.text(displayName, x + NAME_BOX_PADDING_MM, y + 8);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(NAME_BOX_DIMS_FONT_SIZE_PT);
  dimsLines.forEach((line, i) => {
    doc.text(
      line,
      x + NAME_BOX_PADDING_MM,
      y + NAME_BOX_NAME_LINE_HEIGHT_MM + NAME_BOX_DIMS_TOP_GAP_MM + (i + 1) * NAME_BOX_DIMS_LINE_HEIGHT_MM,
    );
  });
}

/** The strip's own furniture placements, in board station/half-width space — computed once so
 * `buildStripPdf` and `stripFurnitureRects` (the pure-test half of "furniture stays inside its own
 * page and never overlaps") always agree on exactly the same boxes and the same pages. */
function computeStripFurniture(
  doc: jsPDF,
  layout: StripLayout,
  marks: TemplateMarks,
  geometry: OutlineGeometry,
  dims: BuildStripPdfOptions["dims"],
  system: UnitsSystem,
): { scaleSquare: StripFurniturePlacement; nameBlock: StripFurniturePlacement; nameBoxHeight: number } {
  const { height: nameBoxHeight } = nameBlockContent(doc, dims, system);
  const labelRows = stripLabelRows(layout, marks, geometry, system);
  const furniture = stripFurniture(layout, geometry, labelRows, {
    scaleSquareMm: SCALE_SQUARE_MM,
    nameBoxWidthMm: NAME_BOX_WIDTH_MM,
    nameBoxHeightMm: nameBoxHeight,
  });
  return { scaleSquare: furniture.scaleSquare, nameBlock: furniture.nameBlock, nameBoxHeight };
}

/** The Shaper Assistant mark on the Paper Saver (quick 261209-keo): its block and where it goes — the first spot from the
 * nose, page by page, inside the outline and inside one page's own room (clear of the overlap it shares with a neighbour),
 * 4 mm off the stringer or a slid page's edge, clear of every label row, the page numeral, every mark line, the tail cut,
 * the name block and the scale square. */
export interface ResolvedStripMark {
  block: MarkBlockLayout;
  placement: MarkBlockPlacement;
}

function resolveStripMark(
  options: BuildStripPdfOptions,
  furniture: { scaleSquare: StripFurniturePlacement; nameBlock: StripFurniturePlacement; nameBoxHeight: number },
): ResolvedStripMark {
  const { layout, marks, geometry, system, brandLogo } = options;
  const block = markBlockFor(brandLogo, "row");
  const rows = stripLabelRows(layout, marks, geometry, system);
  const segments = stripMarkSegments(layout, marks, geometry, system);
  const tail = tailClosureKeepOutBand(geometry);
  const rect = (p: StripFurniturePlacement, width: number, height: number): MarkRect => ({
    top: p.topStation,
    bottom: p.topStation - height,
    left: p.halfWidthStart,
    right: p.halfWidthStart + width,
  });
  const furnitureRects: { pageIndex: number; rect: MarkRect }[] = [
    { pageIndex: furniture.nameBlock.pageIndex, rect: rect(furniture.nameBlock, NAME_BOX_WIDTH_MM, furniture.nameBoxHeight) },
    {
      pageIndex: furniture.scaleSquare.pageIndex,
      rect: rect(furniture.scaleSquare, SCALE_SQUARE_MM, SCALE_SQUARE_MM + SCALE_SQUARE_CAPTION_GAP_MM + SCALE_SQUARE_CAPTION_HEIGHT_MM),
    },
  ];
  const placement = markBlockPlacement(geometry, stripMarkWindows(layout), block.widthMm, block.heightMm, (pageIndex) => {
    const bands = stripMarkKeepOutBands(layout.pages[pageIndex], rows, segments);
    if (tail) bands.push(tail);
    return { bands, rects: furnitureRects.filter((f) => f.pageIndex === pageIndex).map((f) => f.rect) };
  });
  return { block, placement };
}

/** Builds the multi-page jsPDF document for one `StripLayout` — a landscape page per station band,
 * each one slid sideways onto the curve. Iterates data handed to it; nothing in this function
 * computes strip geometry of its own. The scale square and the name block are each drawn on
 * whichever page their own `pageIndex` names — almost always both page 0, but a narrow-nosed
 * board's name block can land on a later page (`stripFurniture`), so the two are checked
 * independently rather than both being gated on `page.index === 0`. */
export function buildStripPdf(options: BuildStripPdfOptions): jsPDF {
  const { layout, marks, geometry, paper, boardName, dims, system } = options;
  const margin = layout.margin;

  const doc = new jsPDF({ unit: "mm", format: paper, orientation: "landscape" });
  doc.setDrawColor(0);
  doc.setTextColor(0);

  const lines = stripRegistrationLines(layout, geometry, system);
  const segments = stripMarkSegments(layout, marks, geometry, system);
  const rows = stripLabelRows(layout, marks, geometry, system);
  const tailClosure = computeTailClosure(geometry);
  const tailClosureSeg = tailClosure ? tailClosureSegments(layout, tailClosure) : [];
  const furniture = computeStripFurniture(doc, layout, marks, geometry, dims, system);
  const { scaleSquare, nameBlock } = furniture;
  const mark = resolveStripMark(options, furniture);

  layout.pages.forEach((page, i) => {
    if (i > 0) doc.addPage(paper, "landscape");

    drawOutlineCurve(doc, geometry, page, margin);
    drawStringer(doc, page, margin);
    drawRegistrationLines(doc, page, margin, lines);
    drawMarkTicks(doc, page, margin, segments);
    drawTailClosure(doc, page, margin, tailClosureSeg);
    drawLabelRows(doc, page, margin, rows);
    drawPageNumber(doc, page, margin);

    if (page.index === scaleSquare.pageIndex) {
      drawScaleSquare(doc, page, margin, scaleSquare, system);
    }
    if (page.index === nameBlock.pageIndex) {
      drawNameBlock(doc, page, margin, nameBlock, boardName, dims, system);
    }
    // The Shaper Assistant mark, last, on its own page only (quick 261209-keo).
    if (page.index === mark.placement.pageIndex) {
      const origin = {
        x: halfWidthToX(mark.placement.halfWidthStart, page, margin),
        y: stationToY(mark.placement.topStation, page, margin),
      };
      drawMarkBlock(doc, origin, mark.block, { brandLogo: options.brandLogo, scale: 1 });
    }
  });

  return doc;
}

/** The Shaper Assistant mark on the Paper Saver — its block, its placement in the board's frame, and its page and page-local
 * rectangle — from the same furniture `buildStripPdf` draws with. Exported for testability (quick 261209-keo). */
export function stripMarkBlock(options: BuildStripPdfOptions): ResolvedStripMark & { pageIndex: number; rect: StripFurnitureRect } {
  const { layout, marks, geometry, dims, paper, system } = options;
  const doc = new jsPDF({ unit: "mm", format: paper, orientation: "landscape" });
  const mark = resolveStripMark(options, computeStripFurniture(doc, layout, marks, geometry, dims, system));
  const page = layout.pages[mark.placement.pageIndex];
  return {
    ...mark,
    pageIndex: mark.placement.pageIndex,
    rect: {
      name: "shaper-assistant-mark",
      pageIndex: mark.placement.pageIndex,
      x: halfWidthToX(mark.placement.halfWidthStart, page, layout.margin),
      y: stationToY(mark.placement.topStation, page, layout.margin),
      width: mark.block.widthMm,
      height: mark.block.heightMm,
    },
  };
}

/** A `TemplateFurnitureRect` that also carries the page it was projected onto — the strip's own
 * furniture can land on different pages of the same document (the scale square always page 0, the
 * name block wherever `stripFurniture` scanned it to), so a rect alone is no longer enough to say
 * where it prints. */
export interface StripFurnitureRect extends TemplateFurnitureRect {
  pageIndex: number;
}

/** The strip's scale square and name block, each converted into ITS OWN page's local millimetre
 * rectangle — the pure-test half of "furniture stays inside its own page and the two pieces never
 * overlap when they share one," mirroring `templatePageZeroFurnitureRects`'s own contract for the
 * tiled template. */
export function stripFurnitureRects(options: BuildStripPdfOptions): StripFurnitureRect[] {
  const { layout, marks, geometry, dims, paper, system } = options;
  const margin = layout.margin;
  const doc = new jsPDF({ unit: "mm", format: paper, orientation: "landscape" });

  const { scaleSquare, nameBlock, nameBoxHeight } = computeStripFurniture(doc, layout, marks, geometry, dims, system);

  const toRect = (
    name: string,
    placement: StripFurniturePlacement,
    width: number,
    height: number,
  ): StripFurnitureRect => {
    const page = layout.pages[placement.pageIndex];
    return {
      name,
      pageIndex: placement.pageIndex,
      x: halfWidthToX(placement.halfWidthStart, page, margin),
      y: stationToY(placement.topStation, page, margin),
      width,
      height,
    };
  };

  return [
    toRect(
      "scale-square",
      scaleSquare,
      SCALE_SQUARE_MM,
      SCALE_SQUARE_MM + SCALE_SQUARE_CAPTION_GAP_MM + SCALE_SQUARE_CAPTION_HEIGHT_MM,
    ),
    toRect("name-block", nameBlock, NAME_BOX_WIDTH_MM, nameBoxHeight),
  ];
}

/** Page 1's scale-square caption lines as page-local rectangles — the Paper Saver's half of
 * `templateScaleSquareCaptionRects`, so a test can hold them against `stripPrintableRect` and the
 * square's own footprint in `stripFurnitureRects`. */
export function stripScaleSquareCaptionRects(options: BuildStripPdfOptions): TemplateFurnitureRect[] {
  const { layout, marks, geometry, dims, paper, system } = options;
  const doc = new jsPDF({ unit: "mm", format: paper, orientation: "landscape" });
  const { scaleSquare } = computeStripFurniture(doc, layout, marks, geometry, dims, system);
  const page = layout.pages[scaleSquare.pageIndex];
  return scaleSquareCaptionRects(
    doc,
    scaleSquareCaptionText(system),
    halfWidthToX(scaleSquare.halfWidthStart, page, layout.margin),
    stationToY(scaleSquare.topStation, page, layout.margin),
    SCALE_SQUARE_MM,
  );
}

/** One page's own printable rectangle, in the same page-local millimetre space
 * `stripFurnitureRects` returns — so a test can assert a piece of furniture is fully contained
 * inside the page it actually landed on (`rectContains`) without re-deriving the
 * station/half-width-to-mm conversion. Takes the page index it should describe, since furniture
 * is no longer always on page 0. Exported for testability alongside the re-exported
 * `rectContains`/`rectsOverlap`. */
export function stripPrintableRect(layout: StripLayout, pageIndex: number): TemplateFurnitureRect {
  const page = layout.pages[pageIndex];
  const margin = layout.margin;
  const left = halfWidthToX(page.halfWidthRange[0], page, margin);
  const right = halfWidthToX(page.halfWidthRange[1], page, margin);
  const top = stationToY(page.stationRange[1], page, margin);
  const bottom = stationToY(page.stationRange[0], page, margin);
  return { name: "printable-rect", x: left, y: top, width: right - left, height: bottom - top };
}

export { rectContains, rectsOverlap };

/** Slugifies a board name into a safe file-name fragment — identical rule to
 * `build-template-pdf.ts`'s own `templateFileName` and `build-overview-pdf.ts`'s own
 * `overviewFileName`, kept as a sibling function rather than an import for the same reason
 * `overviewFileName`'s own header comment gives: this module's download naming doesn't reach into
 * a sibling file for a one-line string transform (T-cj5-01). */
export function stripFileName(boardName: string): string {
  const slug = boardName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.length > 0 ? `${slug}-paper-saver.pdf` : "board-paper-saver.pdf";
}

/** Builds the document then prints it (`print-pdf.ts`) — mirrors
 * `printTemplatePdf`/`printOverviewPdf`'s own one call site. */
export function printStripPdf(options: BuildStripPdfOptions, tab: Window | null): void {
  printPdf(buildStripPdf(options), stripFileName(options.boardName), tab);
}

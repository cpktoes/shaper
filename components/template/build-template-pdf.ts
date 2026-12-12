/**
 * The one module in this codebase that imports jsPDF.
 *
 * New project logic — draws the tile layout `lib/geometry/template.ts` computes onto an actual
 * PDF page. Computes nothing itself: every number here either comes from `TemplateLayout` /
 * `OutlineGeometry` or is a fixed drawing constant (line weights, the 2in scale square, dims-block
 * sizing). Constructed with jsPDF's own `unit: "mm"` mode and the caller's `PaperSize` as its page
 * format, so the geometry's own millimetres are drawn 1:1 with no second conversion layer — the
 * physical scale a shaper measures with a ruler IS the millimetre value this module writes into
 * the PDF content stream (T-03-01).
 */

import jsPDF from "jspdf";
import type { OutlineGeometry } from "@/lib/geometry/outline";
import {
  NAME_BOX_CLEARANCE_MM,
  NAME_BOX_WIDTH_MM,
  PAPER_MM,
  computeTailClosure,
  howToBoxPlacement,
  isWingMark,
  markLineSegments,
  markPlacements,
  nameBlockPlacement,
  scaleSquarePlacement,
  tailClosureSegments,
  wingMarkDistanceText,
  type HowToBoxPlacement,
  type NameBlockPlacement,
  type PaperSize,
  type ScaleSquarePlacement,
  type TailClosureSegment,
  type TemplateLayout,
  type TemplateMarkLineSegment,
  type TemplateMarkPlacement,
  type TemplateMarks,
  type TemplatePage,
  type TemplatePageBox,
  templatePageBoxes,
} from "@/lib/geometry/template";
import { formatLitres, inchesToMm, mm, type Litres, type Mm, type UnitsSystem } from "@/lib/geometry/units";
import { wingPrintName, type WingFigures } from "@/lib/geometry/wing-figures";
import { printPdf } from "@/components/template/print-pdf";
import type { BrandLogo } from "@/lib/brand-preference";
import {
  markBlockPlacement,
  tailClosureKeepOutBand,
  tiledMarkWindows,
  type MarkBand,
  type MarkBlockLayout,
  type MarkBlockPlacement,
  type MarkRect,
} from "@/lib/geometry/print-mark";
import { markBlockFor } from "@/components/print-sheets/drawings/wordmark";
import { drawMarkBlock } from "@/components/template/draw-mark-block";
import {
  formatCalibrationMark,
  formatDim,
  formatDimBare,
  formatLength,
  formatSignedDim,
} from "@/lib/geometry/measure-display";

/** Every input `buildTemplatePdf` needs, fixed complete now, so later plans (the preview dialog)
 * extend the drawing without touching a call site. */
export interface BuildTemplatePdfOptions {
  layout: TemplateLayout;
  /** Computed alongside `layout` for every caller (`computeTemplateMarks`) — the working marks
   * `drawMarks` draws (nose 12in, tail 12in, centre, widepoint, and Tail Block when the tail has
   * a squared block). */
  marks: TemplateMarks;
  geometry: OutlineGeometry;
  paper: PaperSize;
  boardName: string;
  /** Which units system every printed label on this template reads in (07-01) — required, never
   * defaulted, so a caller that forgets it fails to compile rather than silently printing
   * imperial. Reaches the printer through exactly one path: `useUnits()` in
   * `export-preview-dialog.tsx` -> this field -> `markPlacements`/`markLineSegments` and every
   * `templateMarkLabelText`/`templateMarkDimensionText` call site below. */
  system: UnitsSystem;
  /** A premium shaper's paper logo, printed in the Shaper Assistant mark in place of our wordmark (quick 261209-keo, D-23's
   * `activeBrandOf`), or `null` — a free shaper, a premium one with no logo stored, or a brand that could not be read — and
   * the mark prints our wordmark. Required, never defaulted, like `system`: a caller that forgets it fails to compile. */
  brandLogo: BrandLogo | null;
  /** The page 1 name block's own dims row — every value the Summary order form's core dimensions
   * row carries (`components/summary/order-form.tsx`'s `DimensionCell` strip), read from the same
   * design state and formatted with the same `lib/geometry/units.ts` functions, so the printed
   * template never disagrees with the order form over what a board measures (post-checkpoint fix,
   * defect 3 refinement). */
  dims: {
    length: Mm;
    widePointWidth: Mm;
    centerThickness: Mm;
    /** Full (not half) width 12in in from the nose — `OutlineGeometry.noseWidthAt12in`. */
    noseWidth12in: Mm;
    /** Full (not half) width 12in in from the tail — `OutlineGeometry.tailWidthAt12in`. */
    tailWidth12in: Mm;
    /** Signed offset of the widepoint from mid-length — positive toward the nose. */
    widePointOffset: Mm;
    volumeLitres: Litres;
    /** On a winged board, each wing's figures as its card on the WINGS close-up reads them
     * (quick 261015-sei, D1, D2) — listed in the name box under the dims row, one paragraph per
     * wing. Absent or empty on a board without wings, so the box prints exactly as before (D4).
     * The Paper Saver shares this type. */
    wings?: readonly WingFigures[];
  };
}

// Phase 20 (plan 20-03): these constants and the drawing helpers below (stationToY, halfWidthToX, drawOutlineCurve, drawMarks,
// drawTailClosure, drawScaleSquare, drawNameBlock, ResolvedNameBlock) are exported, unchanged, so the One Long Sheet
// (`build-long-sheet-pdf.ts`) draws with the very same hands and the two printouts cannot drift.
/** Exactly 2in x 2in (D-07) — the printed scale check the whole export rests on. Derived through
 * `inchesToMm`, never a bare millimetre literal, per CLAUDE.md Rule 2. */
export const SCALE_SQUARE_MM = inchesToMm(2);
const OUTLINE_LINE_WEIGHT_MM = 0.5;
export const STRINGER_LINE_WEIGHT_MM = 0.35;
export const STRINGER_DASH_PATTERN = [16, 4, 4, 4];
const SCALE_SQUARE_LINE_WEIGHT_MM = 0.35;
/** Room reserved below the scale square for its own caption text (round 3 post-checkpoint fix,
 * defect 2: "the 2in box and instructions are not inside the margin/line up lines") — split into a
 * gap and a text-height allowance so the scale-square furniture rectangle's own bottom edge lands
 * exactly where the how-to box begins when the square sits in its usual outboard corner
 * (`SCALE_SQUARE_CAPTION_GAP_MM + SCALE_SQUARE_CAPTION_HEIGHT_MM` equals `HOWTO_BOX_TOP_GAP_MM`
 * below). Quick task 260903-h7t moved the square's own DECISION of where it sits on page 0 into
 * `lib/geometry/template.ts`'s `scaleSquarePlacement` — its corner spot by default (D-07, costs
 * the board no drawing area), or stacked inside the outline under whichever furniture is currently
 * lowest on the page when the curve reaches the corner spot's own footprint (measured on the
 * widest longboard: 5.8mm/11.7mm into the footprint at Letter/A4; on a 100%-nose-fullness
 * longboard: 1.8mm/7.7mm; the plain longboard preset stays clear by 8.4mm/2.5mm). This module only
 * converts that decision into page-local millimetres — see `scaleSquareRect`. */
const SCALE_SQUARE_CAPTION_GAP_MM = 5;
const SCALE_SQUARE_CAPTION_HEIGHT_MM = 3;
/** The caption's own type — bold, at the 9pt it has always printed at. */
const SCALE_SQUARE_CAPTION_FONT_SIZE_PT = 9;
/** A caption wider than the square itself — Metric's `50.8 mm x 50.8 mm — measure before taping`
 * is 67.7mm at 9pt under a 50.8mm square — breaks at its dash onto two lines at this size, each
 * centred under the square and narrower than it (fast task, 2026-10-15). On one line it ran 8.5mm
 * past the page box's right border, over the Longboard's outline on Letter, and over the stringer
 * and the left border on A4, where the Longboard's square moves inside the outline. Kept within
 * the square's own width, the caption stays wherever the square's placement already proves clear —
 * inside the page box, off the curve, off the stringer. Imperial's `2" x 2" — measure before
 * taping` (48.9mm) fits on one line and prints exactly as before. */
const SCALE_SQUARE_CAPTION_WRAPPED_FONT_SIZE_PT = 8;
/** The wrapped caption's two baselines, measured down from the square's bottom edge — both lines
 * sit inside the same `SCALE_SQUARE_CAPTION_GAP_MM + SCALE_SQUARE_CAPTION_HEIGHT_MM` band the
 * one-line caption has always reserved, about 1mm clear of the square above, of each other, and of
 * the how-to box's top border below, so nothing under the square moves. */
const SCALE_SQUARE_CAPTION_WRAPPED_BASELINES_MM = [3.2, 6.4] as const;
/** Helvetica Bold's ascender and descender as fractions of the type size (Adobe's published font
 * metrics, 718 and 207 per 1000) — used only to build a testable rectangle round each caption line
 * (`scaleSquareCaptionRects`), never by the draw call, which places text by its baseline. */
const CAPTION_ASCENT_EM = 0.718;
const CAPTION_DESCENT_EM = 0.207;
/** The square's own full vertical footprint on the page — its own height plus the caption's
 * reserved space below it — named once here rather than repeated at every call site that needs the
 * square's whole reserved band, not just the drawn square itself (quick task 260903-h7t). */
export const SCALE_SQUARE_FOOTPRINT_HEIGHT_MM = SCALE_SQUARE_MM + SCALE_SQUARE_CAPTION_GAP_MM + SCALE_SQUARE_CAPTION_HEIGHT_MM;
const NAME_BOX_LINE_WEIGHT_MM = 0.25;
export const NAME_BOX_PADDING_MM = 3;
/** The name block's own text width budget — Print Artifact Contract #6: a name too long for the
 * box truncates with an ellipsis rather than wrapping into or overlapping the outline curve. */
const NAME_TEXT_WIDTH_LIMIT_MM = NAME_BOX_WIDTH_MM - 2 * NAME_BOX_PADDING_MM;
const NAME_FONT_SIZE_PT = 14;
/** Fallback text for an empty or whitespace-only board name — matches `board-rack-card.tsx` /
 * `continue-board-card.tsx`'s fallback wording, deliberately not `order-form.tsx`'s lower-case
 * "Unnamed board" variant for the same idea (a pre-existing, separately-scoped inconsistency). */
const UNTITLED_BOARD_NAME = "Untitled Board";
const ELLIPSIS = "…";

/** The dims row beneath the board name — every value the order form's own dimensions row carries
 * (post-checkpoint fix, defect 3 refinement). Reserved vertical space for the bold name line
 * (matches the `y + 8` baseline the name is already drawn at), then the wrapped dims text below
 * it at a smaller size, since seven values plus their labels don't fit at the name's own 14pt. */
const NAME_BOX_NAME_LINE_HEIGHT_MM = 8;
const NAME_BOX_DIMS_TOP_GAP_MM = 2;
const NAME_BOX_DIMS_FONT_SIZE_PT = 8;
const NAME_BOX_DIMS_LINE_HEIGHT_MM = 4.2;
/** The dims row's own text width budget, inside the box's border and padding. */
const NAME_BOX_DIMS_WIDTH_LIMIT_MM = NAME_BOX_WIDTH_MM - 2 * NAME_BOX_PADDING_MM;
/** What sits between two figures on the dims row — and on a wing's line (quick 261015-sei, P3). */
const NAME_BOX_DIMS_SEPARATOR = "  ·  ";

/** The five working marks (D-06 base four, plus Tail Block) — solid black, told apart by dash
 * pattern alone so they survive a monochrome printer. */
const MARK_TICK_LINE_WEIGHT_MM = 0.25;
const MARK_STATION_DASH_PATTERN = [5, 4];
const MARK_WIDEPOINT_DASH_PATTERN = [2, 3];
/** The tailblock's own tick is a real cut edge, not a measurement reference — drawn solid, at the
 * outline curve's own line weight, rather than dashed like the other four (round 2 post-checkpoint
 * fix, defect 1: "the tailblock cut line... must print"). */
const MARK_TAILBLOCK_LINE_WEIGHT_MM = OUTLINE_LINE_WEIGHT_MM;
const MARK_LABEL_OFFSET_MM = 2;
/** Extra clearance kept between a mark's label and the outline curve it runs to — post-checkpoint
 * fix, defect 2: the label must never run off the tick's own paper into the curve. */
const MARK_LABEL_SAFETY_MM = 2;
/** Vertical gap between the two stacked lines when a label doesn't fit on one (name, then
 * dimension) before the tick's own curve-side end. */
const MARK_LABEL_LINE_GAP_MM = 4;
/** Approximate printed height (millimetres) of one 9pt label line — used only by `markLabelRect`
 * to build a testable collision rectangle for the CENTER/WIDEPOINT stacking fix (round 4
 * post-checkpoint fix, defect 1), not by the actual `doc.text()` draw call, which needs no height
 * (jsPDF text is drawn from a baseline, not a box). */
const MARK_LABEL_TEXT_HEIGHT_MM = 3.5;
/** How far a station mark's label can reach above its line, as `drawMarks` draws it: 2 mm off the line, a second line 4 mm
 * higher when the first won't fit, 3.5 mm of 9 pt text. */
const MARK_LABEL_REACH_MM = MARK_LABEL_OFFSET_MM + MARK_LABEL_LINE_GAP_MM + MARK_LABEL_TEXT_HEIGHT_MM;

/** The station bands furniture placed inside the outline keeps out of: each mark's line and the label above it, with the
 * furniture's 4 mm of daylight either side — so no mark is ever printed through the One Long Sheet's square (D-25) or the
 * Shaper Assistant mark (quick 261209-keo). Moved here from `build-long-sheet-pdf.ts`, beside `drawMarks`, which it describes. */
export function markKeepOutBands(placements: readonly TemplateMarkPlacement[]): { top: number; bottom: number }[] {
  return placements.map((p) => {
    const labelLine = p.station - p.labelOffsetMm;
    return {
      top: labelLine + MARK_LABEL_REACH_MM + NAME_BOX_CLEARANCE_MM,
      bottom: Math.min(p.station, labelLine) - NAME_BOX_CLEARANCE_MM,
    };
  });
}

/** Every page's own alignment box (D-09, round 2 post-checkpoint fix, defect 2) — a plain thin
 * trim line, matching the how-to box's own weight; the stringer-side edge on a column-0 page is
 * drawn at the stringer's own dashed weight/pattern instead, since that edge IS the stringer. */
const BOX_LINE_WEIGHT_MM = 0.25;

/** The nose-page how-to box — plain-bordered, 9pt regular. Beside the scale square by default
 * (D-10), the same spot it's always occupied; but on a wide-nosed board the rail curve can run
 * straight through that spot, so quick task 260903-fqv moved the DECISION of where it goes into
 * `lib/geometry/template.ts`'s `howToBoxPlacement` — this module only converts that decision into
 * page-local millimetres (`howToBoxRect`, below). When the curve doesn't clear the outboard spot
 * by `NAME_BOX_CLEARANCE_MM`, the box moves inside the outline instead, directly under the board
 * name + dims block. */
const HOWTO_BOX_LINE_WEIGHT_MM = 0.25;
const HOWTO_BOX_WIDTH_MM = 70;
const HOWTO_BOX_PADDING_MM = 3;
const HOWTO_BOX_LINE_HEIGHT_MM = 5;
/** Gap below the scale-check square's own label before the how-to box begins — used only to build
 * the OUTBOARD candidate `howToBoxPlacement` may or may not accept; the box's real position can
 * differ from this when the curve doesn't clear it (quick task 260903-fqv). */
const HOWTO_BOX_TOP_GAP_MM = 8;
/** The how-to box's own text width budget, inside its border and padding — post-checkpoint fix,
 * defect 1: a line too wide for this wraps rather than running past the box's right edge. */
export const HOWTO_BOX_TEXT_WIDTH_LIMIT_MM = HOWTO_BOX_WIDTH_MM - 2 * HOWTO_BOX_PADDING_MM;

/** Converts a page-local station to a page-local y (mm from the page's top edge): the page's own
 * nose-most edge (`stationRange[1]`) sits at the top, and y grows toward the tail — matching how
 * the pages tape together top-to-bottom, nose to tail. */
export function stationToY(station: number, page: TemplatePage, margin: number): number {
  return margin + (page.stationRange[1] - station);
}

/** Converts a page-local half-width to a page-local x (mm from the page's left edge): the
 * stringer (half-width 0) sits at column 0's own left edge, and x grows outward, matching the
 * column reading order. */
export function halfWidthToX(halfWidth: number, page: TemplatePage, margin: number): number {
  return margin + (halfWidth - page.halfWidthRange[0]);
}

/** The run of sampled outline points that cover this page, plus the one sample immediately
 * outside each end of its `stationRange` — so the drawn curve reaches the page edge rather than
 * stopping a fraction of a millimetre short of it (points are ordered by ascending station). */
function pointsForPage(points: OutlineGeometry["points"], page: TemplatePage): OutlineGeometry["points"] {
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

export function drawOutlineCurve(doc: jsPDF, geometry: OutlineGeometry, page: TemplatePage, margin: number): void {
  const pagePoints = pointsForPage(geometry.points, page);
  if (pagePoints.length < 2) return;
  doc.setDrawColor(0);
  doc.setLineWidth(OUTLINE_LINE_WEIGHT_MM);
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

/** Every page's own alignment box (D-05's stringer spine folded into it on column-0 pages;
 * D-09's tiling-registration device everywhere else) — drawn as four independent segments, not a
 * single `doc.rect`, because the stringer-side edge needs its own dashed style while the other
 * three stay solid. The box is NOT a clip boundary: the outline curve and the stringer line both
 * keep drawing past it, all the way to the page's own printable edge, so the strip between the box
 * line and that edge shows the same content the neighbouring page also prints in its own strip —
 * that duplicated content is what confirms correct registration when two sheets are taped
 * together (round 2 post-checkpoint fix, defect 2: match-mark crosshairs replaced by this border,
 * per the iShaper reference template; RESEARCH correction — the tile layout keeps its existing
 * overlap, it is not zero-overlap). */
function drawPageBox(doc: jsPDF, page: TemplatePage, box: TemplatePageBox, margin: number): void {
  const top = stationToY(box.stationRange[1], page, margin);
  const bottom = stationToY(box.stationRange[0], page, margin);
  const left = halfWidthToX(box.halfWidthRange[0], page, margin);
  const right = halfWidthToX(box.halfWidthRange[1], page, margin);

  doc.setDrawColor(0);

  doc.setLineWidth(BOX_LINE_WEIGHT_MM);
  doc.setLineDashPattern([], 0);
  doc.line(left, top, right, top); // top
  doc.line(right, top, right, bottom); // right
  doc.line(left, bottom, right, bottom); // bottom

  if (box.stringerEdge) {
    // The board's own centreline, not a taping seam — dashed, per the user's own instruction to
    // keep the stringer dashed.
    doc.setLineWidth(STRINGER_LINE_WEIGHT_MM);
    doc.setLineDashPattern(STRINGER_DASH_PATTERN, 0);
    doc.line(left, top, left, bottom);
    doc.setLineDashPattern([], 0);
  } else {
    doc.setLineWidth(BOX_LINE_WEIGHT_MM);
    doc.line(left, top, left, bottom);
  }
}

/** Converts one page's own alignment box (`TemplatePageBox`, the board's absolute
 * station/half-width space) into this page's own local millimetre rectangle — the same x/y space
 * `TemplateFurnitureRect` and every `doc.rect`/`doc.text` call already draw into. Round 3
 * post-checkpoint fix, defect 2: every piece of page-0 furniture is now anchored to this
 * rectangle's own edges, not the page's raw printable edge, so a multi-column board's overlap
 * inset never pushes the scale square or how-to box out into the strip a neighbouring sheet gets
 * taped over. */
function pageBoxRect(box: TemplatePageBox, page: TemplatePage, margin: number): TemplateFurnitureRect {
  const left = halfWidthToX(box.halfWidthRange[0], page, margin);
  const right = halfWidthToX(box.halfWidthRange[1], page, margin);
  const top = stationToY(box.stationRange[1], page, margin);
  const bottom = stationToY(box.stationRange[0], page, margin);
  return { name: "alignment-box", x: left, y: top, width: right - left, height: bottom - top };
}

/** The scale square's own rectangle, including its caption's reserved height — converted straight
 * from the square's own resolved placement (`ScaleSquarePlacement`, quick task 260903-h7t) rather
 * than anchored to the page's alignment box. When the square is in its usual "corner" position
 * this is algebraically the same affine map the old `pageBoxRect`-anchored formula used, regrouped
 * — `halfWidthToX`/`stationToY` are both slope-1 maps, so the reproduced x/y agree with the
 * historical rect to floating-point noise (proved by a round-trip test in
 * `build-template-pdf.test.ts`). When the square is "interior" instead, this is the rect stacked
 * under whichever furniture is lowest on the page. Matches `drawScaleSquare`'s placement exactly,
 * so the furniture-avoidance and containment checks below are built from the real drawn area. */
function scaleSquareRect(
  scaleSquare: { placement: ScaleSquarePlacement; squareMm: number; footprintHeightMm: number },
  page: TemplatePage,
  margin: number,
): TemplateFurnitureRect {
  const { placement, squareMm, footprintHeightMm } = scaleSquare;
  return {
    name: "scale-square",
    x: halfWidthToX(placement.halfWidthStart, page, margin),
    y: stationToY(placement.topStation, page, margin),
    width: squareMm,
    height: footprintHeightMm,
  };
}

/** D-07's 2in x 2in scale-check square. In its usual "corner" spot (the alignment box's own
 * top-outward corner) whenever the outline curve doesn't reach into the square's own footprint
 * there; moved "interior" — inside the outline, stacked under whichever furniture is currently
 * lowest on the page — on the boards where it does (quick task 260903-h7t: measured 5.8mm/11.7mm
 * into the corner footprint on the widest longboard at Letter/A4, 1.8mm/7.7mm on a
 * 100%-nose-fullness longboard; every board the app ships as a preset keeps the corner spot on
 * both paper sizes). The DECISION of which lives in `lib/geometry/template.ts`'s
 * `scaleSquarePlacement` — this function only draws on whichever page the resolved placement's own
 * `pageIndex` names (always page 0 today), never a hard-coded page check. */
/** The scale-check square's own caption text (07-01 D-01/D-02) — composed from
 * `formatCalibrationMark` so the printed figure can never disagree with the square it measures.
 * Metric reads `50.8 mm x 50.8 mm — measure before taping`; Imperial reads exactly the string this
 * caption printed before this phase, `2" x 2" — measure before taping`, because
 * `formatCalibrationMark`'s imperial branch is `formatInchesFraction`. Exported for testability
 * without reading the rendered page, mirroring `templateMarkLabelText`'s own pattern. */
export function scaleSquareCaptionText(system: UnitsSystem): string {
  const mark = formatCalibrationMark(SCALE_SQUARE_MM, system);
  return `${mark} x ${mark} — measure before taping`;
}

export function drawScaleSquare(
  doc: jsPDF,
  page: TemplatePage,
  margin: number,
  scaleSquare: { placement: ScaleSquarePlacement; squareMm: number; footprintHeightMm: number },
  system: UnitsSystem,
  // Phase 20: the One Long Sheet's caption ends "measure before cutting"; defaulted to today's so the tiled bytes never move.
  caption: string = scaleSquareCaptionText(system),
): void {
  if (page.index !== scaleSquare.placement.pageIndex) return;
  const { x, y } = scaleSquareRect(scaleSquare, page, margin);
  const { squareMm } = scaleSquare;
  doc.setDrawColor(0);
  doc.setLineWidth(SCALE_SQUARE_LINE_WEIGHT_MM);
  doc.rect(x, y, squareMm, squareMm, "S");
  drawScaleSquareCaption(doc, caption, x, y, squareMm);
}

/** One printed line of the scale square's caption. */
export interface ScaleSquareCaptionLine {
  text: string;
  fontSizePt: number;
  /** The line's baseline, measured down from the square's bottom edge. */
  baselineMm: number;
  /** The line's own printed width, measured with jsPDF's `getTextWidth` at `fontSizePt`. */
  widthMm: number;
}

/** The caption as it prints under a square `squareMm` wide: one 9pt line when it fits within the
 * square's width, otherwise broken at its dash into the size and the instruction, two smaller lines
 * that each do (see `SCALE_SQUARE_CAPTION_WRAPPED_FONT_SIZE_PT`). Shared with the Paper Saver, whose
 * square and caption band are the same size. Leaves the doc's font at the last line's size. */
export function scaleSquareCaptionLines(caption: string, squareMm: number, doc: jsPDF): ScaleSquareCaptionLine[] {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(SCALE_SQUARE_CAPTION_FONT_SIZE_PT);
  const oneLineWidth = doc.getTextWidth(caption);
  const dash = caption.indexOf(" — ");
  if (oneLineWidth <= squareMm || dash < 0) {
    return [
      {
        text: caption,
        fontSizePt: SCALE_SQUARE_CAPTION_FONT_SIZE_PT,
        baselineMm: SCALE_SQUARE_CAPTION_GAP_MM,
        widthMm: oneLineWidth,
      },
    ];
  }
  doc.setFontSize(SCALE_SQUARE_CAPTION_WRAPPED_FONT_SIZE_PT);
  return [caption.slice(0, dash), caption.slice(dash + " — ".length)].map((text, i) => ({
    text,
    fontSizePt: SCALE_SQUARE_CAPTION_WRAPPED_FONT_SIZE_PT,
    baselineMm: SCALE_SQUARE_CAPTION_WRAPPED_BASELINES_MM[i],
    widthMm: doc.getTextWidth(text),
  }));
}

/** Draws the caption under a square whose top-left corner is at (`x`, `y`), each line centred on
 * the square. Shared with the Paper Saver's `drawScaleSquare`. */
export function drawScaleSquareCaption(doc: jsPDF, caption: string, x: number, y: number, squareMm: number): void {
  for (const line of scaleSquareCaptionLines(caption, squareMm, doc)) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(line.fontSizePt);
    doc.setTextColor(0);
    doc.text(line.text, x + squareMm / 2, y + squareMm + line.baselineMm, { align: "center" });
  }
}

/** The page-local rectangle each caption line's ink occupies under a square whose top-left corner
 * is at (`x`, `y`) — its measured width, centred as drawn, from the font's ascender above the
 * baseline to its descender below. Exported so the tests can prove the caption stays inside the
 * page box and inside the square's own reserved footprint, without re-deriving the layout. */
export function scaleSquareCaptionRects(
  doc: jsPDF,
  caption: string,
  x: number,
  y: number,
  squareMm: number,
): TemplateFurnitureRect[] {
  return scaleSquareCaptionLines(caption, squareMm, doc).map((line, i) => {
    doc.setFontSize(line.fontSizePt);
    const em = doc.getTextDimensions(line.text).h;
    return {
      name: `scale-square-caption-${i + 1}`,
      x: x + squareMm / 2 - line.widthMm / 2,
      y: y + squareMm + line.baselineMm - CAPTION_ASCENT_EM * em,
      width: line.widthMm,
      height: (CAPTION_ASCENT_EM + CAPTION_DESCENT_EM) * em,
    };
  });
}

/** The dimension text drawn beside each working mark — the board's own full width (both rails,
 * not just the tick's own half-width extent) at that mark's station, formatted the way a shaper
 * reads a tape measure. A **dims**-family value per D-04 (`Nose 30.5 cm — 40.0 cm`'s trailing
 * figure) — routed through `formatDim`, never `formatMark`. `system` is required, not defaulted:
 * this is the builder side of the channel, where the compiler is the guarantee every call site
 * states which system it is printing for. Exported for testability without reading the rendered
 * page (post-checkpoint fix, defect 2: "the station lines don't have a printed dimension").
 *
 * A wing's mark (quick 261015-sei, D2) is the exception: its figure is its distance from the tail,
 * `7 1/2" from tail` (Metric `19.1 cm from tail`), so the shaper can mark it on the foam. */
export function templateMarkDimensionText(placement: TemplateMarkPlacement, system: UnitsSystem): string {
  if (isWingMark(placement.mark)) return wingMarkDistanceText(placement.station, system);
  return formatDim(mm(placement.halfWidthExtent * 2), system);
}

/** The mark's name plus its dimension, e.g. `Nose 12" — 15 3/4"` (Imperial) or
 * `Nose 30.5 cm — 40.0 cm` (Metric) — the combined text drawn on one line when there's room. A wing
 * reads `Wing 1 — 7 1/2" from tail`. */
export function templateMarkLabelText(placement: TemplateMarkPlacement, system: UnitsSystem): string {
  return `${placement.label} — ${templateMarkDimensionText(placement, system)}`;
}

/** Draws the working marks that fall on this page (D-06 — nose 12in, tail 12in, centre,
 * widepoint; no every-12in station ladder — plus Tail Block when this tail has one). Each mark's
 * line is drawn from `segments` (`markLineSegments`, which no longer carries `tailBlock` — its own
 * true closing edge is drawn separately by `drawTailClosure`, round 4 post-checkpoint fix, defect
 * 2), one clipped call per page it touches — a board wide enough to tile more than one column has
 * its widepoint (and, at the row-overlap band, possibly its other marks too) span more than one
 * page, and every one of those pages draws its own portion of the stringer-to-curve line, never
 * stopping short of the curve just because the curve itself lives on a further column's sheet
 * (round 3 post-checkpoint fix, defect 1: "the center and widepoint lines don't extend to the
 * edge" — the actual bug was the line vanishing partway across a multi-column board, not the line
 * failing to reach the printable edge). The widepoint gets the dotted `2 3` pattern, everything
 * else the dashed `5 4` pattern. The printed dimension label is drawn once per mark, from
 * `placements` (`markPlacements` — CENTER and WIDEPOINT may carry a `labelOffsetMm` nudge when
 * they sit close together, round 4 post-checkpoint fix, defect 1), measured with jsPDF's own
 * `getTextWidth` against the room actually available before the curve — split onto two stacked
 * lines rather than let either run past the tick's own outer end when a narrower station doesn't
 * have room for one (post-checkpoint fix, defects 2 and 4). */
export function drawMarks(
  doc: jsPDF,
  page: TemplatePage,
  margin: number,
  placements: TemplateMarkPlacement[],
  segments: TemplateMarkLineSegment[],
  system: UnitsSystem,
): void {
  const pageSegments = segments.filter((segment) => segment.pageIndex === page.index);
  const pagePlacements = placements.filter((placement) => placement.pageIndex === page.index);
  if (pageSegments.length === 0 && pagePlacements.length === 0) return;

  doc.setDrawColor(0);

  for (const segment of pageSegments) {
    const dash = segment.mark === "widepoint" ? MARK_WIDEPOINT_DASH_PATTERN : MARK_STATION_DASH_PATTERN;
    const y = stationToY(segment.station, page, margin);
    const xStart = halfWidthToX(segment.halfWidthRange[0], page, margin);
    const xEnd = halfWidthToX(segment.halfWidthRange[1], page, margin);

    doc.setLineWidth(MARK_TICK_LINE_WEIGHT_MM);
    doc.setLineDashPattern(dash, 0);
    doc.line(xStart, y, xEnd, y);
    doc.setLineDashPattern([], 0);
  }

  // Labeled on the stringer side, where there is always paper — always the column-0 page, inside
  // the box region, regardless of how many further pages this mark's own line continues across.
  for (const placement of pagePlacements) {
    const y = stationToY(placement.station, page, margin) + placement.labelOffsetMm;
    const xStringer = halfWidthToX(0, page, margin);
    const xOuter = halfWidthToX(placement.halfWidthExtent, page, margin);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(0);

    const combined = templateMarkLabelText(placement, system);
    const availableWidth = Math.max(0, xOuter - xStringer - MARK_LABEL_OFFSET_MM - MARK_LABEL_SAFETY_MM);
    if (doc.getTextWidth(combined) <= availableWidth) {
      doc.text(combined, xStringer + MARK_LABEL_OFFSET_MM, y - MARK_LABEL_OFFSET_MM);
    } else {
      doc.text(placement.label, xStringer + MARK_LABEL_OFFSET_MM, y - MARK_LABEL_OFFSET_MM - MARK_LABEL_LINE_GAP_MM);
      doc.text(
        templateMarkDimensionText(placement, system),
        xStringer + MARK_LABEL_OFFSET_MM,
        y - MARK_LABEL_OFFSET_MM,
      );
    }
  }
}

/** The rectangle one working mark's printed label occupies, in this page's own local millimetre
 * frame — mirrors `drawMarks`' own single-line label placement (name+dimension combined onto one
 * row) exactly, so a test can assert two labels never overlap without re-deriving the drawing
 * math. Covers the common single-line case only — the rarer two-line stacked fallback (when even
 * the combined text doesn't fit before the curve) is a distinct, pre-existing overlap concern this
 * rect does not need to reproduce for the CENTER/WIDEPOINT collision fix (round 4 post-checkpoint
 * fix, defect 1) this function exists to test. Exported for testability. */
export function markLabelRect(
  doc: jsPDF,
  page: TemplatePage,
  margin: number,
  placement: TemplateMarkPlacement,
  system: UnitsSystem,
): TemplateFurnitureRect {
  const y = stationToY(placement.station, page, margin) + placement.labelOffsetMm;
  const xStringer = halfWidthToX(0, page, margin);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const width = doc.getTextWidth(templateMarkLabelText(placement, system));

  return {
    name: `${placement.mark}-label`,
    x: xStringer + MARK_LABEL_OFFSET_MM,
    y: y - MARK_LABEL_OFFSET_MM - MARK_LABEL_TEXT_HEIGHT_MM,
    width,
    height: MARK_LABEL_TEXT_HEIGHT_MM,
  };
}

/** Draws the tail's true closing edge (round 4 post-checkpoint fix, defect 2: "Swallow and
 * diamond tail appears like a squash") — the diagonal cut `computeTailClosure` /
 * `tailClosureSegments` compute from the rail corner to the stringer, following the actual tail
 * shape rather than the old single-station straight tick. Solid, at the outline curve's own line
 * weight, matching the old tick's own weight — it is a real cut edge, not a measurement
 * reference. */
export function drawTailClosure(doc: jsPDF, page: TemplatePage, margin: number, segments: TailClosureSegment[]): void {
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

/** The how-to box's plain-English lines (D-10 / Print Artifact Contract #4), pure data — a small
 * exported helper so its line count (3 vs. 4) is testable without reading the rendered page. The
 * sideways-taping line only applies when the grid actually has more than one column; omitted
 * entirely for the common single-column case rather than printing a caveat that never applies.
 *
 * Line 2 names the 2in x 2in square by its own size, not by where it sits on the page (quick task
 * 260903-h7t) — on the widest longboard and a 100%-nose-fullness longboard the square now prints
 * BELOW the how-to box rather than above it, so "the square above" would be false on exactly the
 * two boards this task moves it on. On Metric (07-01 D-02), line 2 reads a single calibration
 * figure rather than the imperial `x` form — `Measure the 50.8 mm square. It should be exactly
 * 50.8 mm.` — with the number coming from `formatCalibrationMark(SCALE_SQUARE_MM, system)`, never
 * hand-typed. Every other line, and the conditional multi-column line, is unchanged in both
 * systems. `system` is required, not defaulted: this is the builder side of the channel. */
export function templateHowToLines(layout: TemplateLayout, system: UnitsSystem): string[] {
  const mark = formatCalibrationMark(SCALE_SQUARE_MM, system);
  const line2 =
    system === "metric"
      ? `Measure the ${mark} square. It should be exactly ${mark}.`
      : 'Measure the 2" x 2" square. It should be exactly 2" x 2".';
  const lines = [
    'Print at 100% — turn off "Fit to page."',
    line2,
    // Fast task 157 (2026-10-08): neighbouring pages' border lines are now the same line on the
    // board, so the shaper lays border line on border line — not a sheet's edge on a border line.
    "Lay each page's border line on the next page's border line — the curve should match where they overlap — then tape.",
  ];
  if (layout.columns > 1) {
    lines.push("Line up left to right first, then row by row, nose to tail.");
  }
  return lines;
}

/** Word-wraps `text` to `maxWidthMm`, measured with jsPDF's own `getTextWidth` at `doc`'s
 * currently-set font/size — never a guessed character count. Exported for testability. */
export function wrapTextToWidth(text: string, maxWidthMm: number, doc: jsPDF): string[] {
  const words = text.split(" ");
  const wrapped: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current.length > 0 ? `${current} ${word}` : word;
    if (current.length > 0 && doc.getTextWidth(candidate) > maxWidthMm) {
      wrapped.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current.length > 0) wrapped.push(current);
  return wrapped;
}

/** The how-to box's lines, numbered and wrapped to fit inside the box's own inner width (its
 * width less its own padding on both sides) — post-checkpoint fix, defect 1: "the instructions on
 * page 1 overrun the text box." A line too wide for one row wraps onto the next rather than
 * running past the box's printed border; continuation lines carry no number. Exported for
 * testability: every returned line's `getTextWidth` is asserted no wider than `innerWidthMm`. */
export function templateHowToWrappedLines(
  layout: TemplateLayout,
  doc: jsPDF,
  innerWidthMm: number,
  system: UnitsSystem,
): string[] {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const lines = templateHowToLines(layout, system);
  const wrapped: string[] = [];
  lines.forEach((line, i) => {
    wrapped.push(...wrapTextToWidth(`${i + 1}. ${line}`, innerWidthMm, doc));
  });
  return wrapped;
}

/** The how-to box's own placement (`HowToBoxPlacement` — the board's own station/half-width
 * frame, not page-local millimetres) plus its box width, box height and wrapped lines — the ONE
 * computation `howToBoxRect` converts to page-local mm and `templateHowToBoxPlacement` (exported,
 * below) hands straight to a test. Builds the outboard candidate exactly the way the box has
 * always been drawn (right-anchored to the alignment box, `HOWTO_BOX_TOP_GAP_MM` below the scale
 * square), then asks `howToBoxPlacement` whether the curve actually clears it — beside the scale
 * square when it does (D-10), otherwise inside the outline under the board name + dims block
 * (quick task 260903-fqv). */
function computeHowToBoxPlacement(
  doc: jsPDF,
  layout: TemplateLayout,
  geometry: OutlineGeometry,
  box: TemplatePageBox,
  nameBlock: ResolvedNameBlock,
  system: UnitsSystem,
): { placement: HowToBoxPlacement; boxWidthMm: number; boxHeightMm: number; lines: string[] } {
  const lines = templateHowToWrappedLines(layout, doc, HOWTO_BOX_TEXT_WIDTH_LIMIT_MM, system);
  const boxHeightMm = HOWTO_BOX_PADDING_MM * 2 + lines.length * HOWTO_BOX_LINE_HEIGHT_MM;

  // Today's outboard rect, in the board's own station/half-width frame rather than page-local mm
  // — the same affine map regrouped, so converting it back through stationToY/halfWidthToX
  // reproduces the historical x/y to floating-point noise (see the buildTemplatePdf test that
  // proves this round trip).
  const candidate = {
    topStation: box.stationRange[1] - SCALE_SQUARE_MM - HOWTO_BOX_TOP_GAP_MM,
    halfWidthStart: box.halfWidthRange[1] - HOWTO_BOX_WIDTH_MM,
  };

  const placement = howToBoxPlacement(
    layout,
    geometry,
    candidate,
    HOWTO_BOX_WIDTH_MM,
    boxHeightMm,
    nameBlock.placement,
    nameBlock.content.height,
    NAME_BOX_CLEARANCE_MM,
  );

  return { placement, boxWidthMm: HOWTO_BOX_WIDTH_MM, boxHeightMm, lines };
}

/** The nose-page how-to box's own rectangle — converted from the already-resolved
 * `computeHowToBoxPlacement` result (`ResolvedPageZeroFurniture`, quick task 260903-h7t) so the
 * drawing function and the furniture-collision math in `templatePageZeroFurnitureRects` agree on
 * exactly the same box, including its height, which varies with how many lines defect 1's wrapping
 * produced, AND its position, which varies with whether the curve clears the outboard spot (quick
 * task 260903-fqv). Converts the station/half-width answer through `stationToY`/`halfWidthToX`,
 * exactly as `drawNameBlock` already does — no placement arithmetic, and no re-computation, of its
 * own. */
function howToBoxRect(
  howToBox: { placement: HowToBoxPlacement; boxWidthMm: number; boxHeightMm: number; lines: string[] },
  page: TemplatePage,
  margin: number,
): { x: number; y: number; width: number; height: number; lines: string[]; position: HowToBoxPlacement["position"] } {
  const { placement, boxWidthMm, boxHeightMm, lines } = howToBox;
  return {
    x: halfWidthToX(placement.halfWidthStart, page, margin),
    y: stationToY(placement.topStation, page, margin),
    width: boxWidthMm,
    height: boxHeightMm,
    lines,
    position: placement.position,
  };
}

/** Nose page only. Beside the scale square when the curve clears it (D-10, the founder's chosen
 * spot, costing the board no drawing area); inside the outline under the board name + dims block
 * when it doesn't (quick task 260903-fqv — the blank paper outside the curve on this page is a
 * wedge that only narrows toward the tail, so on a wide-nosed board there is no outboard spot a
 * 70mm box fits into at all). Either way, this is the one thing on the template that prevents the
 * failure a wrong print scale causes silently and expensively. */
function drawHowToBox(
  doc: jsPDF,
  page: TemplatePage,
  margin: number,
  howToBox: { placement: HowToBoxPlacement; boxWidthMm: number; boxHeightMm: number; lines: string[] },
): void {
  if (page.index !== 0) return;

  const { x, y, width, height, lines } = howToBoxRect(howToBox, page, margin);

  doc.setDrawColor(0);
  doc.setLineWidth(HOWTO_BOX_LINE_WEIGHT_MM);
  doc.rect(x, y, width, height, "S");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(0);
  lines.forEach((line, i) => {
    doc.text(line, x + HOWTO_BOX_PADDING_MM, y + HOWTO_BOX_PADDING_MM + (i + 1) * HOWTO_BOX_LINE_HEIGHT_MM - 1.5);
  });
}

function drawPageLabel(
  doc: jsPDF,
  page: TemplatePage,
  margin: number,
  paperWidthMm: number,
  paperHeightMm: number,
): void {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(0);
  doc.text(page.label, paperWidthMm / 2, paperHeightMm - margin / 2, { align: "center" });
}

/** Resolves what the name block actually prints for a given `boardName`: the empty-name fallback
 * (Print Artifact Contract #5) and the long-name truncation rule (#6). Truncates with an ellipsis
 * rather than shrinking the type — shrinking risks dropping the name below the project's 9pt
 * print-legibility floor, and a template's name only has to identify which stack of pages belongs
 * to which board, not remain fully legible at any length. Measured with jsPDF's own `getTextWidth`
 * at the name block's own font (bold, `NAME_FONT_SIZE_PT`), so the truncation always reflects the
 * font actually drawn onto the page — sets that font on `doc` as a side effect of measuring, which
 * `drawNameBlock` already re-asserts before drawing. */
export function templateNameBlockText(
  boardName: string,
  widthLimitMm: number,
  doc: jsPDF,
): string {
  const trimmed = boardName.trim();
  const displayName = trimmed.length > 0 ? trimmed : UNTITLED_BOARD_NAME;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(NAME_FONT_SIZE_PT);

  if (doc.getTextWidth(displayName) <= widthLimitMm) {
    return displayName;
  }

  let truncated = displayName;
  while (truncated.length > 0 && doc.getTextWidth(`${truncated}${ELLIPSIS}`) > widthLimitMm) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated}${ELLIPSIS}`;
}

/** The full dims row text, before wrapping — every value the order form's own dimensions row
 * carries (`components/summary/order-form.tsx`'s `DimensionCell` strip: Length, Nose, Widepoint,
 * Offset, Tail, Thickness, Volume), formatted with the same `lib/geometry/measure-display.ts`
 * functions the order form uses. Exported for testability without reading the rendered page
 * (post-checkpoint fix, defect 3 refinement: "add all the station mark dims with the board name").
 *
 * On Imperial every value is byte-identical to what this row printed before this phase. On Metric
 * (07-01 D-06) the row carries `cm` exactly once — on Thickness, the row's own last centimetre
 * value — because this is one line of running text wrapped inside a fixed-width box, and a unit
 * per value would be seven repetitions that could push the block a line taller. Length, Nose,
 * Widepoint and Tail take `formatDimBare`'s bare figure; Offset takes `formatSignedDim` so its
 * sign survives, with Metric's own trailing ` cm` stripped to keep it bare like its neighbours;
 * Length's Imperial branch calls `formatLength(dims.length, system)` rather than reaching for
 * `formatFeetInches` directly (07-05: `formatLength`'s own imperial branch IS `formatFeetInches`,
 * so the printed byte is unchanged) — the same trick `order-form.tsx`'s own identification strip
 * uses, so this file's own source never names a banned formatter directly, per
 * `lib/units-isolation.test.ts`'s conversion ledger. Its Metric branch is the same bare centimetre
 * figure every other bare value uses. Volume takes no units argument — litres read the same in
 * both systems (CLAUDE.md Rule 2) and this is the one number in the row it would be easy to sweep
 * a `system` branch into by habit. */
export function templateNameBlockDimsText(dims: BuildTemplatePdfOptions["dims"], system: UnitsSystem): string {
  const lengthText = system === "metric" ? formatDimBare(dims.length, system) : formatLength(dims.length, system);
  const signedOffset = formatSignedDim(dims.widePointOffset, system);
  const offsetText = system === "metric" ? signedOffset.replace(/ cm$/, "") : signedOffset;
  return [
    `Length ${lengthText}`,
    `Nose ${formatDimBare(dims.noseWidth12in, system)}`,
    `Widepoint ${formatDimBare(dims.widePointWidth, system)}`,
    `Offset ${offsetText}`,
    `Tail ${formatDimBare(dims.tailWidth12in, system)}`,
    `Thickness ${formatDim(dims.centerThickness, system)}`,
    `Volume ${formatLitres(dims.volumeLitres)}`,
  ].join(NAME_BOX_DIMS_SEPARATOR);
}

/** One wing's figures as the name box prints them (quick 261015-sei, P1, P3): the head
 * `Wing 1 · Fin: 3/16" @ 7 1/2"`, then `Run`, `Radius` and — only for a wing locked to a fin —
 * `Offset`, in the dims row's own label-space-value grammar. Each value keeps its own unit: a wing
 * line mixes a centimetre position with millimetre marks in Metric, so CLAUDE.md Rule 2's "a unit
 * is carried once per line" (the all-centimetre dims row's rule) does not apply to it. Exported for
 * testability. */
export function templateNameBlockWingItems(wing: WingFigures): string[] {
  const items = [`${wingPrintName(wing)}: ${wing.depthAtPosition}`, `Run ${wing.run}`, `Radius ${wing.radius}`];
  if (wing.offset !== null) items.push(`Offset ${wing.offset}`);
  return items;
}

/** Wraps a list of figures to `maxWidthMm`, breaking ONLY between figures (quick 261015-sei, P3):
 * greedy — each next item joins the line with `separator` while the joined line still measures
 * within the limit at `doc`'s current font (jsPDF `getTextWidth`, never a character count), else it
 * starts a new line. Word wrapping (`wrapTextToWidth`) would part a number from its unit
 * (`Radius 37` / `mm`), which a shaper could misread. An item wider than the limit on its own — far
 * wider than any real wing figure — falls back to `wrapTextToWidth` for that item. Exported for
 * testability. */
export function wrapItemsToWidth(items: readonly string[], separator: string, maxWidthMm: number, doc: jsPDF): string[] {
  const lines: string[] = [];
  let current = "";
  const flush = () => {
    if (current.length > 0) lines.push(current);
    current = "";
  };
  for (const item of items) {
    if (doc.getTextWidth(item) > maxWidthMm) {
      flush();
      lines.push(...wrapTextToWidth(item, maxWidthMm, doc));
      continue;
    }
    const candidate = current.length > 0 ? `${current}${separator}${item}` : item;
    if (current.length > 0 && doc.getTextWidth(candidate) > maxWidthMm) {
      flush();
      current = item;
    } else {
      current = candidate;
    }
  }
  flush();
  return lines;
}

/** The name block's dims row, wrapped to the box's own inner width, plus the box's total height
 * given how many lines that wrapping produced — one source of truth shared by `drawNameBlock`
 * (which draws it) and `templatePageZeroFurnitureRects` (which needs the box's real footprint for
 * containment and overlap checks). Exported for testability. */
export function nameBlockContent(
  doc: jsPDF,
  dims: BuildTemplatePdfOptions["dims"],
  system: UnitsSystem,
): { dimsLines: string[]; height: number } {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(NAME_BOX_DIMS_FONT_SIZE_PT);
  const dimsLines = wrapTextToWidth(templateNameBlockDimsText(dims, system), NAME_BOX_DIMS_WIDTH_LIMIT_MM, doc);
  // Each wing follows the dims row as its own paragraph (quick 261015-sei, D2, P3), at the same font
  // and pitch, so the box height and every furniture computation that reads it see the extra lines
  // with no further change. A board with no wings adds none (D4).
  for (const wing of dims.wings ?? []) {
    dimsLines.push(
      ...wrapItemsToWidth(templateNameBlockWingItems(wing), NAME_BOX_DIMS_SEPARATOR, NAME_BOX_DIMS_WIDTH_LIMIT_MM, doc),
    );
  }
  const height =
    NAME_BOX_NAME_LINE_HEIGHT_MM +
    NAME_BOX_DIMS_TOP_GAP_MM +
    dimsLines.length * NAME_BOX_DIMS_LINE_HEIGHT_MM +
    NAME_BOX_PADDING_MM;
  return { dimsLines, height };
}

/** Page 0's board name + dims block, resolved ONCE — its content (`nameBlockContent`) and its
 * placement (`nameBlockPlacement`) together — and handed to every drawing path that needs it
 * (quick task 260903-fqv, T-fqv-02). The how-to box now stacks directly under this block, so if
 * the drawing path and a second, independently computed placement ever disagreed, the printed box
 * and the tested box could silently drift apart. `buildTemplatePdf` computes this once per page 0,
 * before its page loop, and passes the same object to both `drawHowToBox` and `drawNameBlock`. */
export interface ResolvedNameBlock {
  placement: NameBlockPlacement;
  content: { dimsLines: string[]; height: number };
}

/** Resolves page 0's name block content and placement together (see `ResolvedNameBlock`'s own doc
 * comment for why). `templateHowToWrappedLines` (called by `computeHowToBoxPlacement`, below) and
 * `nameBlockContent` each set their own font family and size before measuring, so calling this
 * ahead of the how-to box's own computation is safe — neither depends on the other's leftover font
 * state; do not "fix" the order back on the assumption that it matters. */
function resolvePageZeroNameBlock(
  doc: jsPDF,
  layout: TemplateLayout,
  geometry: OutlineGeometry,
  dims: BuildTemplatePdfOptions["dims"],
  system: UnitsSystem,
): ResolvedNameBlock {
  const content = nameBlockContent(doc, dims, system);
  const placement = nameBlockPlacement(layout, geometry, NAME_BOX_WIDTH_MM, content.height, NAME_BOX_CLEARANCE_MM);
  return { placement, content };
}

/** The scale square's own placement (`ScaleSquarePlacement` — the board's own station/half-width
 * frame, not page-local millimetres) plus its size and footprint height (quick task 260903-h7t) —
 * the ONE computation `scaleSquareRect` converts to page-local mm and `templateScaleSquarePlacement`
 * (exported, below) hands straight to a test. Builds the corner candidate exactly the way the
 * square has always been drawn (right-anchored to the alignment box's own top-outward corner), then
 * asks `scaleSquarePlacement` whether the curve actually clears it — its usual corner spot when it
 * does (D-07), otherwise stacked inside the outline under whichever furniture is currently lowest
 * on the page (the how-to box's bottom when the how-to box is interior, otherwise the name block's
 * bottom — `scaleSquarePlacement` itself decides which). Performs no arithmetic beyond building
 * that candidate. */
function computeScaleSquarePlacement(
  layout: TemplateLayout,
  geometry: OutlineGeometry,
  box: TemplatePageBox,
  howToBox: { placement: HowToBoxPlacement; boxWidthMm: number; boxHeightMm: number; lines: string[] },
  nameBlock: ResolvedNameBlock,
): { placement: ScaleSquarePlacement; squareMm: number; footprintHeightMm: number } {
  // Today's corner rect, in the board's own station/half-width frame rather than page-local mm —
  // the same affine map regrouped, so converting it back through stationToY/halfWidthToX
  // reproduces the historical x/y to floating-point noise (see the buildTemplatePdf test that
  // proves this round trip).
  const candidate = {
    topStation: box.stationRange[1],
    halfWidthStart: box.halfWidthRange[1] - SCALE_SQUARE_MM,
  };

  const placement = scaleSquarePlacement(
    layout,
    geometry,
    candidate,
    SCALE_SQUARE_MM,
    SCALE_SQUARE_FOOTPRINT_HEIGHT_MM,
    howToBox.placement,
    howToBox.boxHeightMm,
    nameBlock.placement,
    nameBlock.content.height,
    NAME_BOX_CLEARANCE_MM,
  );

  return { placement, squareMm: SCALE_SQUARE_MM, footprintHeightMm: SCALE_SQUARE_FOOTPRINT_HEIGHT_MM };
}

/** Page 0's three pieces of furniture — the board name + dims block, the how-to box and the 2in
 * scale-check square — resolved ONCE, in that fixed dependency order (quick task 260903-h7t): the
 * square stacks under the how-to box, which stacks under the name block, so a second,
 * independently computed placement anywhere in that chain could put the drawn furniture and the
 * tested furniture in different places — a scale square drawn somewhere the tests never look is
 * exactly the failure this task exists to prevent (extends the `ResolvedNameBlock` /
 * `computeHowToBoxPlacement` pattern quick task 260903-fqv already established, rather than adding
 * a second, parallel resolve path). `buildTemplatePdf` calls this once before its page loop and
 * hands the same object to `drawNameBlock`, `drawHowToBox` and `drawScaleSquare`;
 * `templatePageZeroFurnitureRects` calls it once too, so the furniture a test inspects is exactly
 * the furniture actually drawn. */
interface ResolvedPageZeroFurniture {
  nameBlock: ResolvedNameBlock;
  howToBox: { placement: HowToBoxPlacement; boxWidthMm: number; boxHeightMm: number; lines: string[] };
  scaleSquare: { placement: ScaleSquarePlacement; squareMm: number; footprintHeightMm: number };
}

/** Resolves all three of page 0's furniture pieces together (see `ResolvedPageZeroFurniture`'s own
 * doc comment for why the order is fixed and why nothing may resolve twice). Name block first (it
 * has no dependency on the other two), then the how-to box (depends on the name block), then the
 * scale square (depends on both). */
function resolvePageZeroFurniture(
  doc: jsPDF,
  layout: TemplateLayout,
  geometry: OutlineGeometry,
  box: TemplatePageBox,
  dims: BuildTemplatePdfOptions["dims"],
  system: UnitsSystem,
): ResolvedPageZeroFurniture {
  const nameBlock = resolvePageZeroNameBlock(doc, layout, geometry, dims, system);
  const howToBox = computeHowToBoxPlacement(doc, layout, geometry, box, nameBlock, system);
  const scaleSquare = computeScaleSquarePlacement(layout, geometry, box, howToBox, nameBlock);
  return { nameBlock, howToBox, scaleSquare };
}

/** The Shaper Assistant mark on the Full Sized Template (quick 261209-keo): its block (free or premium, `markBlockFor`) and
 * where it goes — the first spot from the nose, page by page, inside the outline and whole on one page's box, 4 mm clear of
 * the stringer, the curve, every box line, every station and wing mark with its label, the tail closure and page 1's name
 * block, how-to box and scale square (`markBlockPlacement`). Resolved once from the already-resolved page-1 furniture, so
 * the drawn block and the tested block are the same block. */
export interface ResolvedTemplateMark {
  block: MarkBlockLayout;
  placement: MarkBlockPlacement;
}

/** Page 1's furniture as keep-out rectangles in the board's own frame — the name block, the how-to box and the scale square
 * with its caption band, each from its resolved placement and size. */
function pageZeroKeepOutRects(furniture: ResolvedPageZeroFurniture): MarkRect[] {
  const { nameBlock, howToBox, scaleSquare } = furniture;
  const rect = (top: number, left: number, width: number, height: number): MarkRect => ({
    top,
    bottom: top - height,
    left,
    right: left + width,
  });
  return [
    rect(nameBlock.placement.topStation, nameBlock.placement.halfWidthStart, NAME_BOX_WIDTH_MM, nameBlock.content.height),
    rect(howToBox.placement.topStation, howToBox.placement.halfWidthStart, howToBox.boxWidthMm, howToBox.boxHeightMm),
    rect(scaleSquare.placement.topStation, scaleSquare.placement.halfWidthStart, scaleSquare.squareMm, scaleSquare.footprintHeightMm),
  ];
}

function resolveTemplateMark(
  options: BuildTemplatePdfOptions,
  furniture: ResolvedPageZeroFurniture,
  placements: readonly TemplateMarkPlacement[],
): ResolvedTemplateMark {
  const { layout, geometry, brandLogo } = options;
  const block = markBlockFor(brandLogo, "row");
  const bands: MarkBand[] = [...markKeepOutBands(placements)];
  const tail = tailClosureKeepOutBand(geometry);
  if (tail) bands.push(tail);
  const pageZeroRects = pageZeroKeepOutRects(furniture);
  const placement = markBlockPlacement(geometry, tiledMarkWindows(layout), block.widthMm, block.heightMm, (pageIndex) => ({
    bands,
    rects: pageIndex === 0 ? pageZeroRects : [],
  }));
  return { block, placement };
}

/** D-08's board name + dims block: a bordered box on page 1 (the nose page), positioned by
 * `nameBlockPlacement` so it's fully contained inside the outline's own interior there —
 * post-checkpoint fix, defect 3: "the Board Name and dimension box needs to be contained INSIDE
 * the board outline on page 1," not floated wherever the board's centre station happens to fall.
 * The box now carries every value the order form's own dimensions row does, not just three of
 * seven, so its real height (name line plus however many lines the fuller dims row wraps to) is
 * computed first and fed into `nameBlockPlacement` — containment wins over a fixed position, so a
 * board whose nose narrows fastest gets the box moved further down page 1 rather than clipped.
 * Takes the already-`resolvePageZeroNameBlock`-resolved block (quick task 260903-fqv) rather than
 * computing its own — the how-to box shares this exact same computation, so the drawn block and
 * the box stacked beneath it can never silently disagree about where the block's bottom edge is. */
export function drawNameBlock(
  doc: jsPDF,
  page: TemplatePage,
  margin: number,
  nameBlock: ResolvedNameBlock,
  boardName: string,
): void {
  const { dimsLines, height } = nameBlock.content;
  const { placement } = nameBlock;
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

/** Builds the multi-page jsPDF document for one `TemplateLayout`. Iterates data handed to it —
 * every number drawn here comes from `layout`, `geometry` or a fixed drawing constant above;
 * nothing in this function computes tile geometry. */
export function buildTemplatePdf(options: BuildTemplatePdfOptions): jsPDF {
  const { layout, marks, geometry, paper, boardName, dims, system } = options;
  const paperDims = PAPER_MM[paper];
  const margin = layout.margin;

  const doc = new jsPDF({ unit: "mm", format: paper, orientation: "portrait" });
  doc.setDrawColor(0);
  doc.setTextColor(0);

  const placements = markPlacements(layout, marks, geometry, system);
  const segments = markLineSegments(layout, marks, geometry, system);
  const tailClosure = computeTailClosure(geometry);
  const tailClosureSeg = tailClosure ? tailClosureSegments(layout, tailClosure) : [];
  const boxes = templatePageBoxes(layout);
  // Resolved once, before the page loop (quick task 260903-fqv, widened to all three furniture
  // pieces by 260903-h7t): the how-to box stacks under the name block and the scale square stacks
  // under whichever of those two is lowest, so a second, independently computed placement anywhere
  // in that chain could put the drawn furniture and the tested furniture in different places
  // (T-fqv-02). Safe to hoist ahead of the how-to box's own font measurements —
  // templateHowToWrappedLines and nameBlockContent each set their own font family and size before
  // measuring, so neither depends on the other's leftover font state.
  const furniture = resolvePageZeroFurniture(doc, layout, geometry, boxes[0], dims, system);
  const mark = resolveTemplateMark(options, furniture, placements);

  layout.pages.forEach((page, i) => {
    if (i > 0) doc.addPage(paper, "portrait");

    drawOutlineCurve(doc, geometry, page, margin);
    drawPageBox(doc, page, boxes[i], margin);
    drawMarks(doc, page, margin, placements, segments, system);
    drawTailClosure(doc, page, margin, tailClosureSeg);
    drawScaleSquare(doc, page, margin, furniture.scaleSquare, system);
    drawHowToBox(doc, page, margin, furniture.howToBox);
    drawPageLabel(doc, page, margin, paperDims.width, paperDims.height);
    if (page.index === 0) {
      drawNameBlock(doc, page, margin, furniture.nameBlock, boardName);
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

/** A rectangle of drawn page furniture, in one page's own local millimetre frame (the same x/y
 * space `doc.rect`/`doc.text` draw into) — the pure-test half of "furniture never overlaps
 * furniture" (post-checkpoint fix, defect 4). */
export interface TemplateFurnitureRect {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Every piece of fixed furniture the nose page (page 0) draws — scale square, how-to box, and
 * name block — computed exactly the way `buildTemplatePdf` computes them, so a test can assert
 * none of them overlap without re-deriving the drawing math itself. Match marks no longer exist
 * (round 2 post-checkpoint fix, defect 2: replaced by the per-page alignment box), so this list is
 * shorter than it once was. */
export function templatePageZeroFurnitureRects(options: BuildTemplatePdfOptions): TemplateFurnitureRect[] {
  const { layout, geometry, dims, paper, system } = options;
  const margin = layout.margin;
  const page = layout.pages[0];
  const box = templatePageBoxes(layout)[0];
  const doc = new jsPDF({ unit: "mm", format: paper, orientation: "portrait" });

  // The same single resolved bundle buildTemplatePdf uses, so the scale square, the how-to box and
  // the name block this function reports are exactly the ones actually drawn (quick task
  // 260903-fqv, T-fqv-02; widened to all three pieces by 260903-h7t).
  const furniture = resolvePageZeroFurniture(doc, layout, geometry, box, dims, system);

  const rects: TemplateFurnitureRect[] = [];

  rects.push(scaleSquareRect(furniture.scaleSquare, page, margin));

  const howTo = howToBoxRect(furniture.howToBox, page, margin);
  rects.push({ name: "how-to-box", x: howTo.x, y: howTo.y, width: howTo.width, height: howTo.height });

  rects.push({
    name: "name-block",
    x: halfWidthToX(furniture.nameBlock.placement.halfWidthStart, page, margin),
    y: stationToY(furniture.nameBlock.placement.topStation, page, margin),
    width: NAME_BOX_WIDTH_MM,
    height: furniture.nameBlock.content.height,
  });

  return rects;
}

/** The Shaper Assistant mark on the Full Sized Template — its block, its placement in the board's frame, and the page and
 * page-local rectangle it is drawn in — from the same resolved furniture and marks `buildTemplatePdf` draws with. Exported
 * for testability (quick 261209-keo). */
export function templateMarkBlock(
  options: BuildTemplatePdfOptions,
): ResolvedTemplateMark & { pageIndex: number; rect: TemplateFurnitureRect } {
  const { layout, marks, geometry, dims, paper, system } = options;
  const doc = new jsPDF({ unit: "mm", format: paper, orientation: "portrait" });
  const furniture = resolvePageZeroFurniture(doc, layout, geometry, templatePageBoxes(layout)[0], dims, system);
  const mark = resolveTemplateMark(options, furniture, markPlacements(layout, marks, geometry, system));
  const page = layout.pages[mark.placement.pageIndex];
  return {
    ...mark,
    pageIndex: mark.placement.pageIndex,
    rect: {
      name: "shaper-assistant-mark",
      x: halfWidthToX(mark.placement.halfWidthStart, page, layout.margin),
      y: stationToY(mark.placement.topStation, page, layout.margin),
      width: mark.block.widthMm,
      height: mark.block.heightMm,
    },
  };
}

/** The how-to box's placement, box width, box height and wrapped lines, in the board's own
 * station/half-width frame — exported for testability (mirrors `templatePageZeroBoxRect` and
 * `markLabelRect`'s own "exported for testability" pattern) so a test can assert the box clears
 * the curve directly against `sampleOutline` without re-deriving `stationToY`/`halfWidthToX`'s own
 * millimetre conversion. Backed by the exact same single-resolved-bundle computation the drawing
 * path uses (`resolvePageZeroFurniture`). */
export function templateHowToBoxPlacement(
  options: BuildTemplatePdfOptions,
): { placement: HowToBoxPlacement; boxWidthMm: number; boxHeightMm: number; lines: string[] } {
  const { layout, geometry, dims, paper, system } = options;
  const box = templatePageBoxes(layout)[0];
  const doc = new jsPDF({ unit: "mm", format: paper, orientation: "portrait" });
  const furniture = resolvePageZeroFurniture(doc, layout, geometry, box, dims, system);
  return furniture.howToBox;
}

/** The 2in x 2in scale-check square's placement, size and footprint height, in the board's own
 * station/half-width frame — exported for testability (quick task 260903-h7t), mirroring
 * `templateHowToBoxPlacement`'s own pattern, so a test can assert the square clears the curve
 * directly against `sampleOutline` without re-deriving `stationToY`/`halfWidthToX`'s own
 * millimetre conversion. Backed by the exact same single-resolved-bundle computation the drawing
 * path uses (`resolvePageZeroFurniture`). */
export function templateScaleSquarePlacement(
  options: BuildTemplatePdfOptions,
): { placement: ScaleSquarePlacement; squareMm: number; footprintHeightMm: number } {
  const { layout, geometry, dims, paper, system } = options;
  const box = templatePageBoxes(layout)[0];
  const doc = new jsPDF({ unit: "mm", format: paper, orientation: "portrait" });
  const furniture = resolvePageZeroFurniture(doc, layout, geometry, box, dims, system);
  return furniture.scaleSquare;
}

/** Page 0's scale-square caption lines as page-local rectangles (`scaleSquareCaptionRects`), from
 * the same resolved furniture `buildTemplatePdf` draws — so a test can hold them against
 * `templatePageZeroBoxRect` and the square's own footprint in `templatePageZeroFurnitureRects`. */
export function templateScaleSquareCaptionRects(options: BuildTemplatePdfOptions): TemplateFurnitureRect[] {
  const { layout, geometry, dims, paper, system } = options;
  const box = templatePageBoxes(layout)[0];
  const doc = new jsPDF({ unit: "mm", format: paper, orientation: "portrait" });
  const furniture = resolvePageZeroFurniture(doc, layout, geometry, box, dims, system);
  const square = scaleSquareRect(furniture.scaleSquare, layout.pages[0], layout.margin);
  return scaleSquareCaptionRects(doc, scaleSquareCaptionText(system), square.x, square.y, furniture.scaleSquare.squareMm);
}

/** Page 0's own alignment box, converted into the same local millimetre rectangle space
 * `TemplateFurnitureRect` uses — exported so a test can assert every piece of furniture from
 * `templatePageZeroFurnitureRects` is fully contained inside it (round 3 post-checkpoint fix,
 * defect 2: "the 2in box and instructions are not inside the margin/line up lines"), without
 * re-deriving the box's own station/half-width-to-mm conversion. */
export function templatePageZeroBoxRect(layout: TemplateLayout): TemplateFurnitureRect {
  const page = layout.pages[0];
  const box = templatePageBoxes(layout)[0];
  return pageBoxRect(box, page, layout.margin);
}

/** Floating-point slack for `rectContains`' and `rectsOverlap`'s own edge-flush comparisons —
 * furniture anchored flush against another piece's edge (the scale square's bottom edge meeting
 * the how-to box's top edge, or a rect flush with the alignment box's own edge) can land a few
 * ULPs on either side purely from accumulated millimetre arithmetic, not a real containment or
 * overlap. Far smaller than anything a printed page could register. Widened in scope by quick task
 * 260903-fqv: converting the how-to box's outboard position through `howToBoxPlacement`'s
 * station/half-width frame and back is the SAME affine map the old fixed formula used, regrouped —
 * algebraically identical, but two arithmetic paths to the same touching edge can still disagree
 * by a few ULPs (e.g. 68.799999999999997 vs. 68.799999999999954), which used to be enough to trip
 * `rectsOverlap`'s strict inequality even though nothing moved at jsPDF's own 2-decimal-place
 * output precision. */
const RECT_EDGE_EPSILON_MM = 1e-6;

/** True when `inner` is fully contained inside `outer` (within `RECT_EDGE_EPSILON_MM`) — the
 * containment counterpart to `rectsOverlap`'s "these two never touch" check (round 3
 * post-checkpoint fix, defect 2). */
export function rectContains(outer: TemplateFurnitureRect, inner: TemplateFurnitureRect): boolean {
  return (
    inner.x >= outer.x - RECT_EDGE_EPSILON_MM &&
    inner.y >= outer.y - RECT_EDGE_EPSILON_MM &&
    inner.x + inner.width <= outer.x + outer.width + RECT_EDGE_EPSILON_MM &&
    inner.y + inner.height <= outer.y + outer.height + RECT_EDGE_EPSILON_MM
  );
}

/** Axis-aligned rectangle overlap test — exported so the test file can assert on
 * `templatePageZeroFurnitureRects`' output without reimplementing this check itself. Two rects
 * that only TOUCH (edges flush, within `RECT_EDGE_EPSILON_MM`) are never "overlapping" — shrinking
 * each rect inward by that epsilon before comparing keeps a real, many-millimetre overlap reported
 * exactly as before, while a same-edge pair that only disagrees by a few ULPs of floating-point
 * noise (quick task 260903-fqv — see `RECT_EDGE_EPSILON_MM`'s own doc comment) reads as touching,
 * not overlapping. */
export function rectsOverlap(a: TemplateFurnitureRect, b: TemplateFurnitureRect): boolean {
  return (
    a.x < b.x + b.width - RECT_EDGE_EPSILON_MM &&
    a.x + a.width > b.x + RECT_EDGE_EPSILON_MM &&
    a.y < b.y + b.height - RECT_EDGE_EPSILON_MM &&
    a.y + a.height > b.y + RECT_EDGE_EPSILON_MM
  );
}

/** Slugifies a board name into a safe file-name fragment (alphanumerics and hyphens only) — a
 * name containing a path separator or other punctuation can never shape the download path
 * (T-03-02). Falls back to a fixed name when the input is empty or slugifies to nothing. */
export function templateFileName(boardName: string): string {
  const slug = boardName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.length > 0 ? `${slug}-template.pdf` : "board-template.pdf";
}

/** Builds the document then prints it (`print-pdf.ts`; fast task, 2026-10-15, the founder: "print
 * the output rather than force a download ... the user can save to PDF if they want") — the one call
 * site the print window uses. `tab` is the one `openPrintTab` opened for a finger, or `null`. */
export function printTemplatePdf(options: BuildTemplatePdfOptions, tab: Window | null): void {
  printPdf(buildTemplatePdf(options), templateFileName(options.boardName), tab);
}

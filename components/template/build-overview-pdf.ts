/**
 * The Overview Sheet — a single portrait page titled "Surfboard Template Specs": every input
 * parameter down the left in a plain-text list, and the full outline scaled to fit the page on
 * the right, with the same dashed reference stations the outline screen and rail-band calculator
 * already draw. Modeled on the prototype's own "Print Specs" popup
 * (`reference/project/Template.dc.html`'s `onPrintSpecs`, lines 868-936) — ported, not invented —
 * but drawn with jsPDF onto a real PDF page instead of a print-preview HTML window, alongside the
 * full tiled template `build-template-pdf.ts` already builds.
 *
 * This is a "recreate this board" reference, not a cutting template: the outline is scaled to fit
 * one page (`lib/geometry/overview-layout.ts`), never drawn 1:1 the way the tiled template is.
 *
 * Reuses the SAME sampled outline points (`OutlineGeometry.points`) and knot stations
 * (`centreCloseStation`) `components/outline/outline-viewer.tsx`'s own closed-path construction
 * reads — no curve math is duplicated here, only the coordinate transform into this page's own
 * millimetre space differs (jsPDF `unit: "mm"` instead of an SVG viewBox).
 *
 * The Shaper Assistant mark (quick 261209-keo) sits in the page's bottom-left corner, outside the
 * drawing, as one column — the wordmark (or a premium shaper's logo), the line "Designed and printed
 * with www.ShaperAssistant.com", the QR code. The founder's principle (2026-12-09): sheets that get
 * cut out carry the mark inside the outline, because they are kept and others see them; this sheet
 * is never cut out, so its mark sits in the corner — "Logo, line, QR stacked on eachother".
 */

import jsPDF from "jspdf";
import type { OutlineSpec } from "@/lib/geometry/board";
import { MEASURE_STATION_MM, type OutlineGeometry, outlinePlanArea, sampleOutline } from "@/lib/geometry/outline";
import { computeOverviewDrawingBox, computeOverviewOutlineScale } from "@/lib/geometry/overview-layout";
import { PAPER_MM, TEMPLATE_MARGIN_MM, type PaperSize } from "@/lib/geometry/template";
import { formatArea, formatControlNumber, formatDim, formatLength, formatMark, formatSignedDim, stationLabel } from "@/lib/geometry/measure-display";
import { mm, squareMmToSquareInches, type Mm, type UnitsSystem } from "@/lib/geometry/units";
import { wingPrintName, type WingFigures } from "@/lib/geometry/wing-figures";
import { wrapTextToWidth } from "@/components/template/build-template-pdf";
import { printPdf } from "@/components/template/print-pdf";
import type { BrandLogo } from "@/lib/brand-preference";
import { overviewMarkCorner, overviewSpecFloorMm, type MarkBlockLayout } from "@/lib/geometry/print-mark";
import { markBlockFor } from "@/components/print-sheets/drawings/wordmark";
import { drawMarkBlock } from "@/components/template/draw-mark-block";

export interface BuildOverviewPdfOptions {
  geometry: OutlineGeometry;
  outline: OutlineSpec;
  paper: PaperSize;
  boardName: string;
  /** Which units system this sheet's labels read in (07-01) — required, never defaulted, mirroring
   * `BuildTemplatePdfOptions.system`. This plan wires the field through; `buildOverviewPdf` does
   * not yet read it — Plan 03 is its consumer and converts the Overview Sheet's own text. */
  system: UnitsSystem;
  /** Each wing's printed figures, as its card on the WINGS close-up reads them (quick 261015-sei, D1,
   * D3) — the export dialog always passes it, computed once for all three printouts (P8). Absent or
   * empty on a board without wings, so the sheet prints exactly as before (D4). */
  wings?: readonly WingFigures[];
  /** The bottom's cuts in words, one line per cut (Phase 17, D-26: `bottomPrintLines`) — the export dialog passes
   * them, read off the open board. Absent or empty on a board whose bottom is flat, so the sheet prints exactly as
   * before. */
  bottomLines?: readonly string[];
  /** A premium shaper's paper logo for the Shaper Assistant mark, or `null` for our wordmark (quick 261209-keo) — required,
   * never defaulted, mirroring `BuildTemplatePdfOptions.brandLogo`. */
  brandLogo: BrandLogo | null;
}

const TITLE_FONT_SIZE_PT = 18;
const TITLE_TOP_GAP_MM = 7;
const BOARD_NAME_FONT_SIZE_PT = 11;
const BOARD_NAME_GAP_MM = 7;
const CONTENT_TOP_GAP_MM = 8;

export const SPEC_FONT_SIZE_PT = 9;
export const SPEC_LINE_HEIGHT_MM = 5;
/** Narrowed from an original 85mm (round 3 post-checkpoint fix, defect 4: "the board can be
 * larger on the page") — the spec list is only 11 lines of plain text, none of them close to
 * needing 85mm at 9pt courier; `wrapTextToWidth` still wraps anything that doesn't fit, so
 * shrinking this never clips a line, it just reclaims real estate the drawing badly needed. */
const SPEC_COLUMN_WIDTH_MM = 60;
const COLUMN_GAP_MM = 8;
/** The indent on a wing's Run / Radius / Offset rows (quick 261015-sei, P2): two no-break spaces.
 * `wrapTextToWidth` splits on ordinary spaces only, so a no-break indent survives it, and jsPDF's
 * courier draws U+00A0 as blank space of the same width as any other character (F3). */
const WING_ROW_INDENT = "  ";
/** The head line the bottom's cuts are listed under (Phase 17, D-26). */
const BOTTOM_HEAD = "Bottom:";

const OUTLINE_LINE_WEIGHT_MM = 0.5;
const STRINGER_LINE_WEIGHT_MM = 0.35;
const STRINGER_DASH_PATTERN = [10, 3];
const STATION_LINE_WEIGHT_MM = 0.3;
const STATION_DASH_PATTERN = [4, 3];
export const STATION_VALUE_FONT_SIZE_PT = 9;
export const STATION_LABEL_FONT_SIZE_PT = 7;
export const STATION_TEXT_GAP_MM = 2;
/** Vertical gap between a station line's own name label and its second, smaller line (round 3
 * post-checkpoint fix, defect 3: the WIDEPOINT line's own "WP OFFSET — ..." distance label,
 * stacked beneath its name the same way `drawMarks` already stacks a name above a dimension when
 * one line doesn't have room for both). */
export const STATION_SECONDARY_LABEL_GAP_MM = 4;
export const STATION_SECONDARY_LABEL_FONT_SIZE_PT = 6.5;

export const LENGTH_LABEL_FONT_SIZE_PT = 11;
/** Vertical room reserved above the drawn outline for the length label — post-checkpoint addition
 * (03-04): "the length label at the top" (e.g. `6'0" - 72"`), never overlapping the nose tip. */
const LENGTH_LABEL_TOP_RESERVE_MM = 9;
/** Horizontal room reserved either side of the drawn outline itself for the station lines' own
 * dimension value (left) and small-caps name (right) — the outline is scaled to fit inside the
 * space left over, not the full column width, so neither label ever runs off the page. Right
 * reserve widened slightly (36mm to 40mm) to keep room for the new, longer "WP OFFSET — 1/2"
 * back" secondary label (round 3 post-checkpoint fix, defect 3) without running off the page. */
const LABEL_RESERVE_LEFT_MM = 16;
const LABEL_RESERVE_RIGHT_MM = 40;

/**
 * Capitalizes a tail-shape union tag for display — every `TailShape["kind"]` value
 * (`lib/geometry/board.ts`) is a single lower-case word, so a first-letter uppercase is the whole
 * transform; matches `order-form.tsx`'s tail-shape label the same way before that panel was
 * replaced by the calculated outline (see this file's own header comment).
 */
function tailShapeLabel(kind: OutlineSpec["tail"]["kind"]): string {
  return kind.charAt(0).toUpperCase() + kind.slice(1);
}

/**
 * The Overview Sheet's own spec list — every parameter line the prototype's `specLines` (Template.dc.html
 * lines 751-765) prints, ported field-for-field onto this app's design state:
 *
 * - The prototype's single `Rail Length` control is this app's two independent `tailRailLength` /
 *   `noseRailLength` sliders (`outline-controls.tsx`'s "Tail Rail" / "Nose Rail" rows) — printed as
 *   both values rather than guessing which one the prototype's single control corresponded to.
 * - `Swallow Depth` / `Diamond Depth` are still conditional on the tail's own kind, exactly as the
 *   prototype's `...(s.tailType === 'swallow' ? [...] : [])` spread does.
 * - `Diamond Depth` prints the geometry's own `effectiveDiamondDepth` (the depth after the
 *   5in cap the outline engine enforces), not the raw input, matching the prototype's own
 *   `g.diamondDepthEff` — so this sheet never claims a depth the drawn outline doesn't have.
 *
 * Exported for testability without rendering the page (matches `templateHowToLines` /
 * `templateNameBlockDimsText`'s own pattern in `build-template-pdf.ts`). Every line reads in
 * `system` (07-03): sizes through `formatDim`/`formatLength` (cm), depths through `formatMark`
 * (whole mm), the widepoint offset through `formatSignedDim`, and the two `@12"` station names
 * through `stationLabel`. Angles, percentages and the tail-shape name never take a formatter and
 * so are identical in both systems.
 *
 * Each wing (quick 261015-sei, D3, P2) follows the Swallow / Diamond Depth line and precedes Tail
 * Angle: a head line `Wing 1 · Fin: 3/16" @ 7 1/2"` (depth @ distance from the tail, the card's own
 * head), then one indented line per card row — `Run`, `Radius`, and `Offset` only for a locked wing.
 * No wings (the default) adds no lines, so the list is byte-for-byte what it was (D4).
 *
 * The bottom (Phase 17, D-26) closes the list, after Template Area: a head line `Bottom:`, then one indented line per
 * cut — Nose, Center, Tail, Channels — worded by `bottomPrintLines` (`lib/geometry/bottom-print.ts`), each already in
 * `system`. A flat bottom hands over no lines (the default), so nothing is added and the list is byte-for-byte what it
 * was — the wings' own rule.
 */
export function overviewSpecLines(
  outline: OutlineSpec,
  geometry: OutlineGeometry,
  system: UnitsSystem,
  wings: readonly WingFigures[] = [],
  bottomLines: readonly string[] = [],
): string[] {
  const stationText = stationLabel(system);
  const lines = [
    `Length: ${formatLength(outline.length, system)}`,
    `Nose Angle: ${formatControlNumber(outline.noseAngle)}°  ·  Fullness: ${formatControlNumber(outline.noseFullness)}%`,
    `Nose Width @${stationText} (calculated): ${formatDim(geometry.noseWidthAt12in, system)}`,
    `Widepoint Width: ${formatDim(outline.widePointWidth, system)}`,
    `WP Offset: ${formatSignedDim(outline.widePointOffset, system)}`,
    `Rail Length: Tail ${formatControlNumber(outline.tailRailLength)}%  ·  Nose ${formatControlNumber(outline.noseRailLength)}%`,
    `Tail Shape: ${tailShapeLabel(outline.tail.kind)}`,
    `Tail Block: ${formatDim(mm(geometry.halfTailBlockWidth * 2), system)}`,
  ];
  if (outline.tail.kind === "swallow") {
    lines.push(`Swallow Depth: ${formatMark(outline.tail.crotchDepth, system)}`);
  }
  if (outline.tail.kind === "diamond") {
    lines.push(`Diamond Depth: ${formatMark(geometry.effectiveDiamondDepth, system)}`);
  }
  for (const f of wings) {
    lines.push(`${wingPrintName(f)}: ${f.depthAtPosition}`);
    lines.push(`${WING_ROW_INDENT}Run: ${f.run}`);
    lines.push(`${WING_ROW_INDENT}Radius: ${f.radius}`);
    if (f.offset !== null) lines.push(`${WING_ROW_INDENT}Offset: ${f.offset}`);
  }
  lines.push(`Tail Angle: ${formatControlNumber(outline.tailAngle)}°  ·  Fullness: ${formatControlNumber(outline.tailFullness)}%`);
  lines.push(`Tail Width @${stationText} (calculated): ${formatDim(geometry.tailWidthAt12in, system)}`);
  // The outline as drawn, tail cut included (quick 261103-gcm): the same figure as VOLUME's Template Area.
  const planArea = outlinePlanArea(geometry);
  const areaFigure = formatArea(planArea, system);
  const areaLine =
    system === "metric"
      ? `Template Area: ${areaFigure}`
      : `Template Area: ${areaFigure} (${(squareMmToSquareInches(planArea) / 144).toFixed(2)} sq ft)`;
  lines.push(areaLine);
  if (bottomLines.length > 0) {
    lines.push(BOTTOM_HEAD);
    for (const line of bottomLines) lines.push(`${WING_ROW_INDENT}${line}`);
  }
  return lines;
}

/** The space inside one figure — between a whole number and its fraction (`23 1/2"`), or a number and its unit
 * (`59.7 cm`, `6 mm`) — where a wrapped line must not break. */
const INSIDE_A_FIGURE = /(\d) (?=\d+\/\d+"|mm\b|cm\b)/g;

/**
 * One line of the spec list, wrapped to the column. A line that fits is returned exactly as `wrapTextToWidth` gives
 * it — every line the sheet has ever printed. An indented line too long for the column (only the bottom's lines are)
 * wraps inside its indent, so every row of it stands under the `Bottom:` head rather than back at the margin, and
 * never breaks inside a figure: `23 1/2"` and `59.7 cm` each stay on one row. The words come back unchanged — the
 * figure's own space is held with a no-break space only while the line is being wrapped.
 */
export function wrapSpecLine(line: string, doc: jsPDF): string[] {
  const whole = wrapTextToWidth(line, SPEC_COLUMN_WIDTH_MM, doc);
  if (whole.length <= 1 || !line.startsWith(WING_ROW_INDENT)) return whole;
  const room = SPEC_COLUMN_WIDTH_MM - doc.getTextWidth(WING_ROW_INDENT);
  const held = line.slice(WING_ROW_INDENT.length).replace(INSIDE_A_FIGURE, "$1\u00a0");
  return wrapTextToWidth(held, room, doc).map((row) => `${WING_ROW_INDENT}${row.replace(/\u00a0/g, " ")}`);
}

/**
 * How far apart the spec list's rows are drawn: 5 mm, as on every sheet printed so far, for any list that fits above
 * the page's bottom margin at that pitch — every list without a bottom does. Only a list too long for the page (a
 * board with two wings and every section of its bottom cut) is drawn tighter, by exactly as much as it takes for its
 * last row to stand on the margin, so no line of it is ever lost off the foot of the sheet. Since quick 261209-keo the
 * sheet passes the Shaper Assistant mark's floor (`overviewSpecFloorMm`) as `pageHeight` with a zero margin, so the list
 * stops above the mark's corner; the rule itself is unchanged.
 */
export function specLinePitch(rows: number, contentTop: number, pageHeight: number, margin: number): number {
  const room = pageHeight - margin - contentTop;
  return rows * SPEC_LINE_HEIGHT_MM <= room ? SPEC_LINE_HEIGHT_MM : room / rows;
}

/** The length callout printed above the drawn outline, e.g. `6'0" - 72"` on Imperial —
 * feet-and-inches plus the same total in a plain inch fraction, matching the prototype's own
 * `printLengthText` (`${lengthFeet}'${lengthInches}" - ${this.disp(L)}`), byte-identical to
 * before this phase. Metric has no counterpart to that dual form — feet-and-inches is an
 * imperial idea, and printing a centimetre figure twice would be noise — so it returns the
 * single centimetre figure through `formatDim`, matching the discretion note Phase 6 already
 * applied to `outline-viewer.tsx`'s own on-screen length callout. The Imperial dual form is
 * composed from `formatLength`/`formatDim` called with an explicit `"imperial"` argument (07-05)
 * rather than `formatFeetInches`/`formatInchesFraction` directly — both underlying functions are
 * exactly what those two branches call, so the printed bytes are unchanged, but this file's own
 * source never names a banned formatter, matching `outline-viewer.tsx`'s own length-callout
 * pattern (`${formatLength(length, "imperial")} (${formatDim(length, "imperial")})`) and
 * `lib/units-isolation.test.ts`'s conversion ledger. Exported for testability. */
export function overviewLengthLabelText(length: Mm, system: UnitsSystem): string {
  if (system === "metric") return formatDim(length, system);
  return `${formatLength(length, "imperial")} - ${formatDim(length, "imperial")}`;
}

/** The board's own full width at a dashed reference station — the figure printed to the left of
 * each line in the drawing loop. A dim, per D-04 — routed through `formatDim`, never `formatMark`
 * (a Metric sheet printing `400 mm` beside a station named `30.5 cm` would mix two metric
 * families on one line). Extracted so this value is testable without rendering the page, matching
 * this file's own `overviewSpecLines`/`overviewLengthLabelText` idiom. */
export function overviewStationWidthText(halfWidth: number, system: UnitsSystem): string {
  return formatDim(mm(halfWidth * 2), system);
}

interface OverviewStationLine {
  /** Small-caps name printed to the right of the dashed line. */
  label: string;
  station: Mm;
  /** A second, smaller line stacked beneath `label` — currently only the widepoint's own "WP
   * OFFSET — ..." distance from centre (round 3 post-checkpoint fix, defect 3: "the center,
   * widepoint, and offset all should be explicitly labeled"). Omitted for every other line. */
  secondaryLabel?: string;
}

/** The board's own half-length station — where "CENTER" is measured from, independent of where
 * the widepoint actually sits (round 3 post-checkpoint fix, defect 3). */
function centerStation(geometry: OutlineGeometry): Mm {
  return mm(geometry.length / 2);
}

/** The widepoint's own signed distance from centre, in millimetres — positive toward the nose,
 * matching `outline-viewer.tsx`'s own `wpFromCenterIn` sign convention (`wpYIn - lengthIn / 2`),
 * computed from the drawn stations themselves (not the raw `widePointOffset` input) so this label
 * never disagrees with where the two lines are actually drawn even when the input offset gets
 * clamped near a board's own length/margin extremes (`lib/geometry/outline.ts`'s
 * `widePointStation` computation). */
function widePointOffsetFromCenter(geometry: OutlineGeometry): Mm {
  return mm(geometry.widePointStation - centerStation(geometry));
}

/** The explicit "WP OFFSET — 1/2" back" (or "forward") label text for the widepoint's own
 * distance from centre — wording matches `outline-viewer.tsx`'s own `wpOffsetText` convention
 * (round 3 post-checkpoint fix, defect 3: "matching how the app's viewer words it"). Only called
 * when the offset is non-zero; a widepoint dead on centre merges into one "WIDEPOINT / CENTER"
 * line instead (`overviewStationLines`), the same way the on-screen viewer's own chip prints "At
 * center" rather than a directional distance. Exported for testability. */
export function overviewWpOffsetLabelText(offset: Mm, system: UnitsSystem): string {
  // Decide the direction word from what will actually be PRINTED, not the raw float — the same
  // fix `formatSignedInchesFraction` (`lib/geometry/units.ts`) already needed once in this
  // codebase. An offset small enough to round to this system's own zero form (`0"` imperial,
  // `0.0 cm` metric — genuinely different precisions, per D-01/formatDim) has no printable
  // direction to report, so it prints unsigned rather than as "0\" forward".
  const magnitude = formatDim(mm(Math.abs(offset)), system);
  const zeroForm = system === "metric" ? "0.0 cm" : '0"';
  if (magnitude === zeroForm) return `WP OFFSET — ${magnitude}`;
  const direction = offset > 0 ? "forward" : "back";
  return `WP OFFSET — ${magnitude} ${direction}`;
}

/**
 * The dashed reference stations drawn across the outline — nose @ 12" (`@ 30.5 cm` on Metric),
 * tail @ 12", and the board's centre and widepoint. Round 3 post-checkpoint fix, defect 3: "the
 * center, widepoint, and offset all should be explicitly labeled" — centre and widepoint are now
 * two DISTINCT lines, each with its own small-caps label and printed dimension, plus an explicit
 * "WP OFFSET — ..." label stacked beneath the widepoint's own name, EXCEPT when the offset is
 * zero: the two stations coincide, so drawing two dashed lines and two labels on top of each
 * other would be illegible rather than informative — that case merges back into one "WIDEPOINT /
 * CENTER" line, same as before this fix. Exported for testability. `sampleOutline` (not a fixed
 * half-width) is used for every station's drawn width, exactly as `lib/geometry/template.ts`'s
 * own `markPlacements` samples the widepoint the same way rather than trusting
 * `halfWidePointWidth` to always be exactly at that station.
 *
 * The station itself never moves — every returned `station` value is identical between the two
 * systems (07-03) — only the label text and the merge decision below read `system`. `CENTER`,
 * `WIDEPOINT` and the merged `WIDEPOINT / CENTER` are plain English with no unit and are returned
 * unchanged in both systems.
 */
export function overviewStationLines(geometry: OutlineGeometry, system: UnitsSystem): OverviewStationLine[] {
  const noseTwelve: OverviewStationLine = {
    label: `NOSE @ ${stationLabel(system)}`,
    station: mm(geometry.length - MEASURE_STATION_MM),
  };
  const tailTwelve: OverviewStationLine = { label: `TAIL @ ${stationLabel(system)}`, station: MEASURE_STATION_MM };
  const center = centerStation(geometry);
  const offset = widePointOffsetFromCenter(geometry);

  // Merge onto one "WIDEPOINT / CENTER" line whenever the offset rounds to the ACTIVE system's
  // own zero form at the sheet's own print precision — matching the printed magnitude
  // `overviewWpOffsetLabelText` uses for this same system, not a raw-float epsilon and not a
  // threshold pinned to one system. Metric prints to 0.1cm (a 0.5mm zero range) where Imperial
  // prints to 1/16in (a ~0.79mm zero range), so an offset around a millimetre genuinely merges on
  // an Imperial sheet and does not merge on a Metric one — that is the honest outcome of "decide
  // from what is actually printed, in the active system" rather than pinning the threshold to one
  // system, which would make one of the two sheets draw a directional label for an offset it
  // itself prints as zero. Nothing a shaper measures moves either way; only how many dashed lines
  // get drawn.
  const magnitude = formatDim(mm(Math.abs(offset)), system);
  const zeroForm = system === "metric" ? "0.0 cm" : '0"';
  if (magnitude === zeroForm) {
    return [noseTwelve, { label: "WIDEPOINT / CENTER", station: geometry.widePointStation }, tailTwelve];
  }

  return [
    noseTwelve,
    { label: "CENTER", station: center },
    {
      label: "WIDEPOINT",
      station: geometry.widePointStation,
      secondaryLabel: overviewWpOffsetLabelText(offset, system),
    },
    tailTwelve,
  ];
}

/** One page-space point, in this page's own millimetre frame. */
interface PagePoint {
  x: number;
  y: number;
}

/**
 * Draws the full closed outline (both rails) as a run of line segments — the same right-ascending
 * / left-reversed / centre-close construction `outline-viewer.tsx`'s own `outlinePath` uses for
 * its SVG `<path>`, replayed here as individual `doc.line()` calls the way `build-template-pdf.ts`'s
 * `drawOutlineCurve` already draws its own (right-half-only) curve — no new curve math, only a
 * different rendering back end.
 */
function drawClosedOutline(
  doc: jsPDF,
  geometry: OutlineGeometry,
  stationToY: (station: number) => number,
  halfWidthToX: (halfWidth: number, side: 1 | -1) => number,
): void {
  const rightPoints: PagePoint[] = geometry.points.map((p) => ({
    x: halfWidthToX(p.halfWidth, 1),
    y: stationToY(p.station),
  }));
  const leftPoints: PagePoint[] = geometry.points
    .slice()
    .reverse()
    .map((p) => ({ x: halfWidthToX(p.halfWidth, -1), y: stationToY(p.station) }));
  const centreClose: PagePoint = {
    x: halfWidthToX(0, 1),
    y: stationToY(geometry.centreCloseStation),
  };
  const loop = [...rightPoints, ...leftPoints, centreClose, rightPoints[0]];

  doc.setDrawColor(0);
  doc.setLineWidth(OUTLINE_LINE_WEIGHT_MM);
  for (let i = 0; i < loop.length - 1; i++) {
    doc.line(loop[i].x, loop[i].y, loop[i + 1].x, loop[i + 1].y);
  }
}

/**
 * Everything the Overview Sheet's layout decides before it draws (quick 261209-keo): where the content starts, the spec
 * list's wrapped rows and their pitch, the drawing's box, the outline's scale and place, and the station mapping.
 * `buildOverviewPdf` draws from this one frame, and the corner sweep in the tests measures the same frame, so the printed
 * page and the tested page cannot disagree. Leaves `doc`'s font at the spec list's.
 */
export interface OverviewFrame {
  margin: number;
  titleY: number;
  /** The board name as printed (trimmed), or "" when none is set. */
  boardNameText: string;
  contentTop: number;
  specRows: string[];
  specPitch: number;
  drawingTop: number;
  drawingBox: { x0: number; width: number; height: number };
  scale: number;
  boardWidthPage: number;
  boardHeightPage: number;
  outlineLeft: number;
  centerX: number;
  outlineTop: number;
  stationToY: (station: number) => number;
  halfWidthToX: (halfWidth: number, side: 1 | -1) => number;
}

export function overviewFrame(options: BuildOverviewPdfOptions, doc: jsPDF): OverviewFrame {
  const { geometry, outline, paper, boardName, system } = options;
  const paperDims = PAPER_MM[paper];
  const margin = TEMPLATE_MARGIN_MM;
  const titleY = margin + TITLE_TOP_GAP_MM;

  let contentTop = titleY + CONTENT_TOP_GAP_MM;
  const boardNameText = boardName.trim();
  if (boardNameText.length > 0) contentTop += BOARD_NAME_GAP_MM;

  // Spec column — courier, matching the prototype's own monospace <pre> block, so every line's
  // label and value stay column-aligned the way a shaper reads a spec sheet.
  doc.setFont("courier", "normal");
  doc.setFontSize(SPEC_FONT_SIZE_PT);
  const specRows = overviewSpecLines(outline, geometry, system, options.wings ?? [], options.bottomLines ?? []).flatMap(
    (line) => wrapSpecLine(line, doc),
  );
  doc.setFont("courier", "normal");
  doc.setFontSize(SPEC_FONT_SIZE_PT);
  // The list's last row stands no lower than the Shaper Assistant mark's corner allows (quick 261209-keo): its floor is the
  // corner box's top less the 2 mm daylight and the rows' descenders, passed as the page edge with no margin. Every list of
  // up to 40 rows (44 on A4) keeps its 5 mm pitch; only a longer one is drawn tighter.
  const specPitch = specLinePitch(specRows.length, contentTop, overviewSpecFloorMm(paperDims.height, margin, SPEC_FONT_SIZE_PT), 0);

  // Outline drawing region — right of the spec column, filling the rest of the page (round 3
  // post-checkpoint fix, defect 4: "the board can be larger on the page" — the box math itself now
  // lives in `computeOverviewDrawingBox`, kept pure and tested in lib/geometry alongside
  // `computeOverviewOutlineScale`, matching CLAUDE.md Rule 1).
  const drawingTop = contentTop + LENGTH_LABEL_TOP_RESERVE_MM;
  const drawingBox = computeOverviewDrawingBox(
    paperDims.width,
    paperDims.height,
    margin,
    SPEC_COLUMN_WIDTH_MM,
    COLUMN_GAP_MM,
    drawingTop,
    LABEL_RESERVE_LEFT_MM,
    LABEL_RESERVE_RIGHT_MM,
  );

  const scale = computeOverviewOutlineScale(geometry, drawingBox.width, drawingBox.height);
  const boardWidthPage = geometry.halfWidePointWidth * 2 * scale;
  const boardHeightPage = geometry.length * scale;

  // Centered within its own reserved box on whichever axis has slack — one of the two is already
  // flush with its own budget by construction of `computeOverviewOutlineScale`.
  const outlineLeft = drawingBox.x0 + (drawingBox.width - boardWidthPage) / 2;
  const centerX = outlineLeft + boardWidthPage / 2;
  const outlineTop = drawingTop + (drawingBox.height - boardHeightPage) / 2;

  const stationToY = (station: number) => outlineTop + (geometry.length - station) * scale;
  const halfWidthToX = (halfWidth: number, side: 1 | -1) => centerX + side * halfWidth * scale;

  return {
    margin,
    titleY,
    boardNameText,
    contentTop,
    specRows,
    specPitch,
    drawingTop,
    drawingBox,
    scale,
    boardWidthPage,
    boardHeightPage,
    outlineLeft,
    centerX,
    outlineTop,
    stationToY,
    halfWidthToX,
  };
}

/** The Shaper Assistant mark on the Overview Sheet (quick 261209-keo): the column block (logo, line, QR), the corner box it
 * sits in, its drawn rectangle on the page (the QR's quiet zone aside) and its scale. */
export function overviewMarkBlock(options: BuildOverviewPdfOptions): {
  block: MarkBlockLayout;
  box: { x: number; y: number; w: number; h: number };
  rect: { x: number; y: number; w: number; h: number };
  scale: number;
} {
  const paperDims = PAPER_MM[options.paper];
  const block = markBlockFor(options.brandLogo, "column");
  const corner = overviewMarkCorner(paperDims.width, paperDims.height, TEMPLATE_MARGIN_MM, block);
  return {
    block,
    box: corner.box,
    rect: { x: corner.x, y: corner.y, w: block.widthMm * corner.scale, h: block.heightMm * corner.scale },
    scale: corner.scale,
  };
}

/**
 * Builds the one-page Overview Sheet: title, board name (when set), the full spec list, and the
 * scaled outline with its three labeled dashed stations. Every number drawn here comes from
 * `geometry`, `outline`, or a fixed drawing constant above — nothing in this function computes
 * outline geometry of its own, matching `buildTemplatePdf`'s own contract.
 */
export function buildOverviewPdf(options: BuildOverviewPdfOptions): jsPDF {
  const { geometry, paper, system } = options;

  const doc = new jsPDF({ unit: "mm", format: paper, orientation: "portrait" });
  doc.setDrawColor(0);
  doc.setTextColor(0);

  const frame = overviewFrame(options, doc);
  const { margin, titleY, contentTop, specPitch, outlineTop, centerX, boardHeightPage, stationToY, halfWidthToX } = frame;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(TITLE_FONT_SIZE_PT);
  doc.text("Surfboard Template Specs", margin, titleY);

  if (frame.boardNameText.length > 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(BOARD_NAME_FONT_SIZE_PT);
    doc.text(frame.boardNameText, margin, contentTop - BOARD_NAME_GAP_MM);
  }

  doc.setFont("courier", "normal");
  doc.setFontSize(SPEC_FONT_SIZE_PT);
  frame.specRows.forEach((line, i) => {
    doc.text(line, margin, contentTop + (i + 1) * specPitch);
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(LENGTH_LABEL_FONT_SIZE_PT);
  doc.text(overviewLengthLabelText(geometry.length, system), centerX, outlineTop - 3, { align: "center" });

  drawClosedOutline(doc, geometry, stationToY, halfWidthToX);

  // Stringer centreline — dashed, spanning the drawn outline's full length.
  doc.setDrawColor(0);
  doc.setLineWidth(STRINGER_LINE_WEIGHT_MM);
  doc.setLineDashPattern(STRINGER_DASH_PATTERN, 0);
  doc.line(centerX, outlineTop, centerX, outlineTop + boardHeightPage);
  doc.setLineDashPattern([], 0);

  // The dashed reference stations — dimension value on the left, small-caps name on the right
  // (post-checkpoint addition, per the user's own iShaper reference), plus a second, smaller
  // "WP OFFSET — ..." line stacked beneath the widepoint's own name when centre and widepoint are
  // two distinct lines (round 3 post-checkpoint fix, defect 3).
  for (const line of overviewStationLines(geometry, system)) {
    const halfWidth = sampleOutline(geometry, line.station);
    const y = stationToY(line.station);
    const xLeft = halfWidthToX(halfWidth, -1);
    const xRight = halfWidthToX(halfWidth, 1);

    doc.setDrawColor(0);
    doc.setLineWidth(STATION_LINE_WEIGHT_MM);
    doc.setLineDashPattern(STATION_DASH_PATTERN, 0);
    doc.line(xLeft, y, xRight, y);
    doc.setLineDashPattern([], 0);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(STATION_VALUE_FONT_SIZE_PT);
    doc.text(overviewStationWidthText(halfWidth, system), xLeft - STATION_TEXT_GAP_MM, y, {
      align: "right",
      baseline: "middle",
    });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(STATION_LABEL_FONT_SIZE_PT);
    doc.text(line.label, xRight + STATION_TEXT_GAP_MM, y, { baseline: "middle" });

    if (line.secondaryLabel) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(STATION_SECONDARY_LABEL_FONT_SIZE_PT);
      doc.text(line.secondaryLabel, xRight + STATION_TEXT_GAP_MM, y + STATION_SECONDARY_LABEL_GAP_MM, {
        baseline: "middle",
      });
    }
  }

  // The Shaper Assistant mark, last, in the page's bottom-left corner (quick 261209-keo): this sheet is never cut out, so
  // the mark sits outside the drawing, one column — the wordmark or the shaper's logo, the line, the QR.
  const mark = overviewMarkBlock(options);
  drawMarkBlock(doc, { x: mark.rect.x, y: mark.rect.y }, mark.block, { brandLogo: options.brandLogo, scale: mark.scale });

  return doc;
}

/** Slugifies a board name into a safe file-name fragment — identical rule to
 * `build-template-pdf.ts`'s own `templateFileName`, kept as a sibling function rather than an
 * import so this module's download naming doesn't reach into the tiled template's own file for a
 * one-line string transform. */
export function overviewFileName(boardName: string): string {
  const slug = boardName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.length > 0 ? `${slug}-overview.pdf` : "board-overview.pdf";
}

/** Builds the document then prints it (`print-pdf.ts`; fast task, 2026-10-15, the founder: "print
 * the output rather than force a download") — mirrors `printTemplatePdf`'s own one call site, so the
 * print window's Print button calls exactly one function regardless of which artifact the shaper
 * picked. `tab` is the one `openPrintTab` opened for a finger, or `null`. */
export function printOverviewPdf(options: BuildOverviewPdfOptions, tab: Window | null): void {
  printPdf(buildOverviewPdf(options), overviewFileName(options.boardName), tab);
}

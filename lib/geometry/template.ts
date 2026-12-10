/**
 * Template tile-layout math.
 *
 * New project logic layered on top of the existing `OutlineGeometry` data
 * (lib/geometry/outline.ts) — this is not a port of anything in reference/project/, since the
 * prototype never had a printable-template feature. Computes where each sheet of paper sits over
 * the half outline so a shaper can tape sheets together into a full-size cutting template
 * (TMPL-01).
 *
 * Pure — no jsPDF import, no React, no browser API. The one module that draws this layout onto an
 * actual PDF is `components/template/build-template-pdf.ts`; this file only produces the numbers.
 */

import { formatCalibrationMark, formatDim, formatMark, stationLabel } from "./measure-display";
import { MEASURE_STATION_MM, type OutlineGeometry, sampleOutline } from "./outline";
import { type Mm, type UnitsSystem, inchesToMm, mm } from "./units";

/** The board name + dims block's fixed width (D-08) — kept here, next to
 * `nameBlockPlacement`, rather than in the drawing module, so the geometry that decides WHERE the
 * box goes and the size that decides WHETHER it fits stay a single source of truth (post-checkpoint
 * fix, defect 3: the box must be verifiably contained inside the outline, not just placed). Widened
 * from the box's original 45mm to hold the full order-form dimensions row (length, nose,
 * widepoint, offset, tail, thickness, volume) alongside the board name, per the coordinator's
 * refinement to defect 3. */
export const NAME_BOX_WIDTH_MM = 74;
/** The box's height when it holds only the board name and no dims row — a lower bound used as
 * `nameBlockPlacement`'s default; the real drawn box is taller (the drawing module computes its
 * actual height from however many lines the dims row wraps to, and passes that in explicitly). */
export const NAME_BOX_HEIGHT_MM = 20;
/** The 4mm-of-daylight rule for page-0 furniture generally (quick task 260903-18d — "give the 4mm
 * of clearance on both template prints" — broadened by quick task 260903-fqv to also govern the
 * how-to box): a box's inboard edge sits this far out from the stringer (half-width 0), AND the
 * outline curve itself must clear a box's outboard edge by this same distance, so a shaper
 * cutting the template along the curve never slices through it. One constant, one rule, used the
 * same way at every call site — `nameBlockPlacement` and `howToBoxPlacement` (the tiled sheet) and
 * `scanPagesForNameBlock` (the Paper Saver strip). */
export const NAME_BOX_CLEARANCE_MM = 4;

/*
 * The Shaper Assistant mark (quick 261209-keo, the founder, 2026-12-09): the QR code that opens the site, the
 * shaperassistant.com wordmark (or a premium shaper's own logo) and the line "Designed and printed with
 * www.ShaperAssistant.com", printed inside the outline of every template that gets cut out, so it stays on the template
 * after the waste paper is cut away. Where it goes is worked out in `print-mark.ts`; these are its paper and type sizes.
 */

/** How tall the wordmark's tall letters stand (the h, from its top to the baseline) at the mark's DESIGN size: half an inch. Since
 * the founder's second look (2026-12-09) every sheet prints the design-size block shrunk to the Overview corner's size
 * (`markPrintScale`), so the letters print about 6.8 mm. */
export const MARK_LETTER_HEIGHT_MM: Mm = inchesToMm(0.5);
/** One square of the printed QR code. A phone reads a printed square of about half a millimetre from arm's length, so a whole
 * millimetre reads from a shaper standing over a blank and survives pencil, dust and toner spread; it also puts every edge of
 * the code on an exact millimetre, so the squares print crisp. */
export const MARK_QR_MODULE_MM = 1;
/** The credit line's type size, in points — the template sheets' own 12 pt. */
export const MARK_LINE_FONT_SIZE_PT = 12;
/** The credit line, word for word as the founder wrote it. */
export const MARK_CREDIT_LINE = "Designed and printed with www.ShaperAssistant.com";
/** The mark keeps the same 4 mm of daylight every other piece of template furniture keeps — off the stringer, the curve,
 * every line and label, and a page's box lines. */
export const MARK_CLEARANCE_MM = NAME_BOX_CLEARANCE_MM;
/** A premium shaper's logo stands up to an inch tall in the wordmark's place (the founder, 2026-12-09: "Bigger, 1" tall"). */
export const MARK_BRAND_LOGO_MAX_HEIGHT_MM: Mm = inchesToMm(1);
/** The air between a tall logo's foot and the credit line under it. */
export const MARK_LINE_GAP_MM = 2;
/** On the Overview Sheet the mark keeps 2 mm of daylight, in paper millimetres, from the drawing and every label. */
export const OVERVIEW_MARK_CLEARANCE_MM = 2;
/** The Overview Sheet's bottom-left corner the mark sits in, the same on every board: clear of the drawn outline, every dashed
 * station line and its figures, the spec list and the length label by `OVERVIEW_MARK_CLEARANCE_MM`, on Letter and A4, named
 * or not, Imperial and Metric — 18,656 boards, proved by the corner sweep in `build-overview-pdf.test.ts`. The founder's
 * principle (2026-12-09): sheets that get cut out carry the mark inside the outline, because they are kept and seen by others;
 * the Overview is never cut out, so its mark sits in this corner as one column — logo, line, QR. */
export const OVERVIEW_MARK_BOX_MM = { width: 76, height: 30 } as const;
/** The smallest QR square any shrunk mark may print: the Mac's reader read 0.20 mm and missed 0.16 mm. */
export const OVERVIEW_MARK_MIN_QR_MODULE_MM = 0.25;

/** Paper sizes this phase supports — a closed compile-time union, never a validated free string
 * (RESEARCH.md V5). */
export type PaperSize = "letter" | "a4";

/** Physical paper dimensions in millimetres, portrait orientation (height is the long edge on
 * both sizes) — the long edge tiles the station (nose-to-tail) axis, the short edge tiles the
 * half-width (stringer-to-rail) axis, matching `computeTemplateLayout`'s row/column mapping. */
export const PAPER_MM: Record<PaperSize, { width: Mm; height: Mm }> = {
  letter: { width: mm(215.9), height: mm(279.4) },
  a4: { width: mm(210), height: mm(297) },
};

/** Printable margin kept blank on every edge of every page. */
export const TEMPLATE_MARGIN_MM = mm(10);
/** Overlap between adjacent tiles in both directions — D-09 grants the exact size to Claude's
 * discretion; named here so it is never inlined as a magic number at a call site. */
export const TEMPLATE_OVERLAP_MM = inchesToMm(0.5);

/** The roll the One Long Sheet is made for (Phase 20, D-09): a 24-inch plotter or print-shop roll. A
 * paper stock size read with a tape, so it is shown as a mark (`formatMark`: Imperial inches, Metric
 * whole millimetres) on the picker's card and in the sheet's shop line (D-11, Rule 2). */
export const LONG_SHEET_ROLL_WIDTH_MM: Mm = inchesToMm(24);
/** The One Long Sheet's page width (D-09): an inch narrower than the roll, half an inch each side, so
 * a plotter never prints to the roll's own edges. The one width the sheet has — there is no roll
 * chooser (the SPEC's prohibition), and `computeLongSheetLayout` takes no width argument. */
export const LONG_SHEET_WIDTH_MM: Mm = inchesToMm(23);
/** The One Long Sheet's margin on all four sides — the tiled template's own, reused (D-09). */
export const LONG_SHEET_MARGIN_MM: Mm = TEMPLATE_MARGIN_MM;

/** One page of the tile grid — the station and half-width range of the board it covers, in the
 * reading order the shaper tapes them in. */
export interface TemplatePage {
  /** 0-based reading order: nose row first, then stringer-outward within each row. */
  index: number;
  /** 0 = the nose-most station band; rows advance toward the tail. */
  row: number;
  /** 0 = the column touching the stringer (half-width 0); columns advance outward. */
  col: number;
  /** [start, end] in millimetres along the station axis (0 = tail, geometry.length = nose). May
   * run slightly past 0 or `geometry.length` on an end page — that's blank paper past the
   * board's own edge, not a gap in coverage. */
  stationRange: [Mm, Mm];
  /** [start, end] in millimetres along the half-width axis (0 = stringer). */
  halfWidthRange: [Mm, Mm];
  /** "Page {n} of {total} — nose to tail". */
  label: string;
}

/** The complete tile grid for one board at one paper size. */
export interface TemplateLayout {
  pages: TemplatePage[];
  columns: number;
  rows: number;
  paper: PaperSize;
  margin: Mm;
  overlap: Mm;
}

/** The three fields of a layout every page-0 placement reads — its pages, how many rows they make
 * and the overlap between them (Phase 20). `markPlacements`, `markLineSegments`,
 * `nameBlockPlacement`, `howToBoxPlacement` and `scaleSquarePlacement` take this slice rather than
 * the whole `TemplateLayout`, so the One Long Sheet's single page is placed on by the very same
 * functions as the tiled template. None of them reads `paper`; their bodies are unchanged. */
export type PlacementLayout = Pick<TemplateLayout, "pages" | "rows" | "overlap">;

/** The One Long Sheet's layout (Phase 20, D-09): one page, one row, no overlap, and the page's own
 * size in millimetres. */
export interface LongSheetLayout extends PlacementLayout {
  columns: 1;
  rows: 1;
  margin: Mm;
  /** Always `LONG_SHEET_WIDTH_MM`. */
  widthMm: Mm;
  /** The board's length plus a margin at each end. */
  heightMm: Mm;
}

/** The working marks a print draws onto the template (D-09) — computed here because they come
 * from the same `OutlineGeometry` this module already reads. The four measuring stations, the tail
 * block on a squared tail, and — only on a winged board (quick 261015-sei, 2026-10-15, D2, D4) —
 * one mark per wing. */
export interface TemplateMarks {
  noseTwelve: Mm;
  tailTwelve: Mm;
  center: Mm;
  widepoint: Mm;
  /** The squared tail-block cut line's station — the outline curve's own tail knot
   * (`geometry.tailPodStation`), where the rail curve meets the tailblock's own half-width before
   * a real board would close that edge off square to the stringer. Present only when the tail
   * actually has a squared block (`geometry.halfTailBlockWidth > 0`) — a pin or round tail's curve
   * already narrows to meet the stringer at station 0 on its own, so there is no separate block
   * edge to mark (round 2 post-checkpoint fix, defect 1: "the tip of the tail... is not
   * printing"). */
  tailBlock?: Mm;
  /** Each wing's outer corner — its `station`, where the step leaves the curve — so a shaper can
   * mark it on the foam (quick 261015-sei, D2, P4). Present only on a winged board: a board with
   * no wings has neither key, which is what keeps every frozen digest byte-identical (D4). A wing
   * line draws in the station dash (only `widepoint` takes the dotted one). */
  wing1?: Mm;
  wing2?: Mm;
}

/** The two wing marks (quick 261015-sei, P4). */
export type WingMarkName = "wing1" | "wing2";
/** Every mark that is a measuring station or the tail block — the five names `markLabels` holds. */
export type StationMarkName = Exclude<keyof TemplateMarks, WingMarkName>;

/** True for a wing's mark: it labels with its distance from the tail, not the board's width. */
export function isWingMark(mark: keyof TemplateMarks): mark is WingMarkName {
  return mark === "wing1" || mark === "wing2";
}

/** How many fixed-size, constant-step tiles of `usable` millimetres (each overlapping the next by
 * exactly `overlap`) it takes to cover a span of `span` millimetres. A single tile always
 * suffices when `usable` already covers the whole span. */
function tileCount(span: number, usable: number, overlap: number): number {
  if (span <= usable) return 1;
  const step = usable - overlap;
  return Math.ceil((span - usable) / step) + 1;
}

/** Builds `count` fixed-size windows of `usable` millimetres, stepped by `usable - overlap`, so
 * every consecutive pair overlaps by exactly `overlap`. `fromEnd` flips the walk so index 0 sits
 * flush with `span` (used for the station axis, so row 0 is nose-most) instead of flush with 0
 * (used for the half-width axis, so column 0 touches the stringer). The final window in either
 * direction may run past the opposite edge — that is blank paper past the board's own edge, not a
 * gap in coverage. */
function buildWindows(
  span: number,
  usable: number,
  overlap: number,
  count: number,
  fromEnd: boolean,
): [number, number][] {
  const step = usable - overlap;
  const windows: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const start = fromEnd ? span - usable - i * step : i * step;
    windows.push([start, start + usable]);
  }
  return windows;
}

/**
 * Tiles the rectangle spanning station 0..geometry.length by half-width 0..geometry.halfWidePointWidth
 * into a two-dimensional page grid — never a one-column list, because
 * `WIDEPOINT_WIDTH_RANGE_IN.max` (25in, half-width 12.5in) genuinely exceeds one page's usable
 * width on both supported paper sizes — and since quick 261113-si7 a board of 7'0" or longer (8'0" until fast 224) may be 31in
 * wide (half-width 15.5in), which from about 30in takes a third column of pages on both papers
 * (measured: 8'0" x 31in is 30 pages on Letter, 12'0" x 31in is 45 on Letter and 42 on A4). Page order runs nose to tail, row-major: row 0 is the
 * nose-most station band, and within a row, column 0 is the one touching the stringer.
 */
export function computeTemplateLayout(
  geometry: OutlineGeometry,
  paper: PaperSize,
  margin: Mm = TEMPLATE_MARGIN_MM,
  overlap: Mm = TEMPLATE_OVERLAP_MM,
): TemplateLayout {
  const paperSize = PAPER_MM[paper];
  const usableStation = paperSize.height - 2 * margin;
  const usableHalfWidth = paperSize.width - 2 * margin;

  const rows = tileCount(geometry.length, usableStation, overlap);
  const columns = tileCount(geometry.halfWidePointWidth, usableHalfWidth, overlap);

  const stationWindows = buildWindows(geometry.length, usableStation, overlap, rows, true);
  const halfWidthWindows = buildWindows(geometry.halfWidePointWidth, usableHalfWidth, overlap, columns, false);

  const total = rows * columns;
  const pages: TemplatePage[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const index = row * columns + col;
      const [stationStart, stationEnd] = stationWindows[row];
      const [halfStart, halfEnd] = halfWidthWindows[col];
      pages.push({
        index,
        row,
        col,
        stationRange: [mm(stationStart), mm(stationEnd)],
        halfWidthRange: [mm(halfStart), mm(halfEnd)],
        label: `Page ${index + 1} of ${total} — nose to tail`,
      });
    }
  }

  return { pages, columns, rows, paper, margin, overlap };
}

/**
 * The One Long Sheet (Phase 20, D-08, D-09): the whole half template on one page, for a print shop
 * or a plotter on a 24-inch roll. The page is `LONG_SHEET_WIDTH_MM` wide and as long as the board
 * plus `LONG_SHEET_MARGIN_MM` at each end, so the nose tip sits one margin below the top edge and
 * the tail one margin above the bottom.
 *
 * One `TemplatePage` covers the board's whole length, station 0 (the tail) to `geometry.length`
 * (the nose). The drawing module's `stationToY` puts a page's `stationRange[1]` at its top edge, so
 * the nose is at the top of the page — the start of the roll — exactly as the tiled pages read nose
 * to tail. The half-width range is the paper's whole printable width, so the widest board the app
 * allows (31", a 15.5" half) fits with room to spare for the square and the shop line beside the
 * nose. One row and no overlap, so the placements reserve no taping band. Takes the geometry and
 * nothing else: the sheet has one width (D-09).
 */
export function computeLongSheetLayout(geometry: OutlineGeometry): LongSheetLayout {
  const margin = LONG_SHEET_MARGIN_MM;
  const page: TemplatePage = {
    index: 0,
    row: 0,
    col: 0,
    stationRange: [mm(0), geometry.length],
    halfWidthRange: [mm(0), mm(LONG_SHEET_WIDTH_MM - 2 * margin)],
    label: "",
  };
  return {
    pages: [page],
    columns: 1,
    rows: 1,
    overlap: mm(0),
    margin,
    widthMm: LONG_SHEET_WIDTH_MM,
    heightMm: mm(geometry.length + 2 * margin),
  };
}

/** The four measuring-station marks, expressed on this board's own station axis — plus the
 * tailblock mark (round 2 post-checkpoint fix, defect 1) when this tail actually has a squared
 * block to close off, and a `wing1` / `wing2` mark for each wing handed in (quick 261015-sei —
 * the wings as the board draws them, `placedWings`). */
export function computeTemplateMarks(
  geometry: OutlineGeometry,
  wings: readonly { station: Mm }[] = [],
): TemplateMarks {
  const marks: TemplateMarks = {
    tailTwelve: MEASURE_STATION_MM,
    noseTwelve: mm(geometry.length - MEASURE_STATION_MM),
    center: mm(geometry.length / 2),
    widepoint: geometry.widePointStation,
  };
  if (geometry.halfTailBlockWidth > 0) {
    marks.tailBlock = geometry.tailPodStation;
  }
  // A winged board adds one mark per wing, after the station marks (quick 261015-sei, P4); a
  // board with no wings gets exactly the object it always did. MAX_WINGS is 2 — any further entry
  // is ignored.
  if (wings.length > 0) marks.wing1 = wings[0].station;
  if (wings.length > 1) marks.wing2 = wings[1].station;
  return marks;
}

/** The label text printed beside each working mark's tick (D-06 — the four station marks, no
 * every-12in ladder — plus "Tail Block" for tails that have a squared end to close off), for the
 * given `system` (07-01 D-04). Replaces the old fixed `MARK_LABELS` constant: `noseTwelve` and
 * `tailTwelve` are the only two that carry a unit at all, and that unit is the display boundary's
 * own station label (`stationLabel`) rather than a hardcoded `12"` — Metric reads `Nose 30.5 cm`,
 * Imperial reads exactly today's `Nose 12"`. `center`, `widepoint` and `tailBlock` are plain
 * English words with no unit inside them and are unaffected by `system`. Exported for testability
 * — the new describe block below the frozen pins in `template.test.ts` asserts
 * `markLabels("imperial")` reproduces the exact strings those pins hash. */
export function markLabels(system: UnitsSystem): Record<StationMarkName, string> & Partial<Record<WingMarkName, string>> {
  // The record still holds only the five station names (F7) — the intersection type is what lets
  // a caller index it with a wing mark's name without a type error; a wing's label comes from
  // `markLabel`, below.
  return {
    noseTwelve: `Nose ${stationLabel(system)}`,
    tailTwelve: `Tail ${stationLabel(system)}`,
    center: "Center",
    widepoint: "Wide point",
    tailBlock: "Tail Block",
  };
}

/** One mark's printed name (quick 261015-sei): `Wing 1` / `Wing 2` for a wing, `markLabels` for
 * every other mark. */
export function markLabel(mark: keyof TemplateMarks, system: UnitsSystem): string {
  if (mark === "wing1") return "Wing 1";
  if (mark === "wing2") return "Wing 2";
  return markLabels(system)[mark];
}

/** A wing line's figure (quick 261015-sei, D2): its distance from the tail, e.g. `7 1/2" from tail`
 * (Metric `19.1 cm from tail`) — a position, so a dim (`formatDim`). */
export function wingMarkDistanceText(station: Mm, system: UnitsSystem): string {
  return `${formatDim(station, system)} from tail`;
}

/** Where one working mark's tick is drawn, in the drawing module's own coordinate inputs — a page
 * index plus the same absolute-station/half-width values `stationToY`/`halfWidthToX` already
 * consume for the outline curve, so the drawing module still computes no page arithmetic of its
 * own (only jsPDF calls). */
export interface TemplateMarkPlacement {
  mark: keyof TemplateMarks;
  /** Index into `TemplateLayout.pages` whose `stationRange` contains this mark's station. */
  pageIndex: number;
  /** The mark's station, in the board's own absolute station frame (0 = tail). */
  station: Mm;
  /** How far the tick spans out from the stringer (half-width 0) to the outline curve at this
   * station — `sampleOutline(geometry, station)`. */
  halfWidthExtent: Mm;
  label: string;
  /** Extra vertical nudge (millimetres, added on top of the label's normal tick-relative
   * position — positive moves the label toward the tail, negative toward the nose) applied only
   * when this placement's own station sits close enough to another mark's that the two printed
   * labels would otherwise overprint (round 4 post-checkpoint fix, defect 1: "Center and
   * widepoint dims overlap when close to eachother or equal"). Zero for every mark except CENTER
   * and WIDEPOINT when `resolveCenterWidepointLabelCollision` finds them within
   * `MARK_LABEL_COLLISION_THRESHOLD_MM`. */
  labelOffsetMm: Mm;
}

/** How close the CENTER and WIDEPOINT marks' own stations can sit, in millimetres, before their
 * printed dimension labels risk visually overlapping — a shaper's own widepoint-offset input can
 * push these two arbitrarily close together (unlike the fixed 12in stations, which never move),
 * so this pair alone needs collision handling (round 4 post-checkpoint fix, defect 1). Sized
 * comfortably above one printed label line's own height plus its tick offset (9pt text is
 * roughly 3.2mm tall; `MARK_LABEL_OFFSET_MM` in `build-template-pdf.ts` adds another 2mm), so
 * pushing each label half this distance away from the pair's shared station (see
 * `resolveCenterWidepointLabelCollision`) always leaves the two label rows clear of each other. */
export const MARK_LABEL_COLLISION_THRESHOLD_MM = 10;
/** Below this separation, two stations are the same station for print purposes — the widepoint
 * sitting dead-on centre (a zero offset) is the common case, and floating-point arithmetic on an
 * exact zero offset can still leave a few ULPs of "difference" that would otherwise dodge a
 * strict `=== 0` check. */
const MARK_LABEL_COINCIDENT_EPSILON_MM = 1e-6;

/**
 * Places the four working marks (D-06) onto the pages that carry them. Only column-0 pages carry
 * marks — a tick always starts at the stringer (half-width 0), which only column 0 touches. When a
 * mark's station falls inside a row overlap band it belongs to two pages, so it is returned twice
 * (once per page) rather than being lost when the shaper trims one of the overlapping edges.
 *
 * CENTER and WIDEPOINT run through `resolveCenterWidepointLabelCollision` before returning (round
 * 4 post-checkpoint fix, defect 1) — every other mark's placement is unaffected. The last step is
 * `resolveWingLabelCollisions` (quick 261015-sei, P5), which keeps a wing's label off every other
 * label on its page and hands the list back untouched when the board has no wings.
 *
 * `system` (07-01) defaults to `"imperial"` — deliberately, so every existing zero-argument call
 * site, including the frozen characterisation pins in `template.test.ts`, keeps producing a
 * byte-identical result. That default is load-bearing, not a convenience: see the
 * `<discretion_decisions>` note in this phase's plan for why it must never be dropped.
 */
export function markPlacements(
  layout: PlacementLayout,
  marks: TemplateMarks,
  geometry: OutlineGeometry,
  system: UnitsSystem = "imperial",
): TemplateMarkPlacement[] {
  const placements: TemplateMarkPlacement[] = [];
  const markNames = Object.keys(marks) as (keyof TemplateMarks)[];

  for (const markName of markNames) {
    const station = marks[markName];
    if (station === undefined) continue; // tailBlock is absent for a pin/round tail
    const halfWidthExtent = sampleOutline(geometry, station);
    const pages = layout.pages.filter(
      (page) => page.col === 0 && station >= page.stationRange[0] && station <= page.stationRange[1],
    );
    for (const page of pages) {
      placements.push({
        mark: markName,
        pageIndex: page.index,
        station,
        halfWidthExtent,
        label: markLabel(markName, system),
        labelOffsetMm: mm(0),
      });
    }
  }

  return resolveWingLabelCollisions(resolveCenterWidepointLabelCollision(placements));
}

/**
 * Keeps a wing's label off every other label on its page (quick 261015-sei, 2026-10-15, P5).
 * The last step of `markPlacements`. With no wing among the placements it returns the very same
 * array, untouched — the frozen digests hash that list's order (D4).
 *
 * Two steps, page by page, on copies of the placements:
 *
 * 1. **A close neighbour.** A wing and the nearest other mark whose station is within
 *    `MARK_LABEL_COLLISION_THRESHOLD_MM` (10 mm) of it take their labels on OPPOSITE sides of the
 *    pair: the nose-ward one keeps its label above its own line, the tail-ward one draws its label
 *    one threshold UNDER its own line (a `labelOffsetMm` of +threshold; the wing when the two are
 *    level). So the Midlength's wing locked exactly on the 12" line reads under it, with Tail 12"
 *    above. One threshold under a line clears it whether the label prints on one line or two — 9 pt
 *    text plus the 2 mm tick offset is well inside 10 mm.
 * 2. **The guard.** Each wing, nose-most first, then walks its label (its anchor: the station the
 *    label is drawn at, `station - labelOffsetMm`) away from every other label on the page until it
 *    is a full threshold clear — toward the tail when it is already drawn under its line, toward
 *    the nose otherwise — at most 20 rounds.
 *
 * Measured at plan time (F6): 24,640 cases over four presets, both papers, wing 1 every 1/16" from
 * 2" to the top and a second wing absent or 1/2", 1", 2", 3" behind: no label ever prints on
 * another, and no line runs through a wing's label. One accepted residual: a mark caught between
 * two wings that are each within 10 mm of it (24 cases, wing 1 just nose-ward of Tail 12" and wing
 * 2 just tail-ward of it) may have a wing's LINE cross its label — the labels still never touch.
 */
function resolveWingLabelCollisions(placements: TemplateMarkPlacement[]): TemplateMarkPlacement[] {
  if (!placements.some((p) => isWingMark(p.mark))) return placements;

  const copies = placements.map((p) => ({ ...p }));
  const byPage = new Map<number, TemplateMarkPlacement[]>();
  for (const copy of copies) {
    const list = byPage.get(copy.pageIndex);
    if (list) list.push(copy);
    else byPage.set(copy.pageIndex, [copy]);
  }

  const threshold = MARK_LABEL_COLLISION_THRESHOLD_MM;
  const anchorOf = (p: TemplateMarkPlacement) => p.station - p.labelOffsetMm;

  for (const page of byPage.values()) {
    const wings = page.filter((p) => isWingMark(p.mark)).sort((a, b) => b.station - a.station);

    // Step 1: a wing and its nearest close neighbour take opposite sides of the pair.
    for (const wing of wings) {
      const close = page.filter((p) => p !== wing && Math.abs(p.station - wing.station) < threshold);
      if (close.length === 0) continue;
      const nearest = close.reduce((best, p) => {
        const d = Math.abs(p.station - wing.station);
        const bd = Math.abs(best.station - wing.station);
        if (d < bd) return p;
        if (d === bd && isWingMark(best.mark) && !isWingMark(p.mark)) return p; // equal: prefer a non-wing
        return best;
      });
      if (nearest.station < wing.station - MARK_LABEL_COINCIDENT_EPSILON_MM) {
        nearest.labelOffsetMm = mm(threshold); // the tail-ward neighbour draws under its own line
      } else {
        wing.labelOffsetMm = mm(threshold); // level, or the neighbour is nose-ward: the wing does
      }
    }

    // Step 2: the guard — walk each wing's label clear of every other label on the page.
    for (const wing of wings) {
      const towardTail = wing.labelOffsetMm >= threshold;
      let anchor = anchorOf(wing);
      let moved = false;
      for (let round = 0; round < 20; round++) {
        const colliding = page.filter((p) => p !== wing && Math.abs(anchorOf(p) - anchor) < threshold - 1e-9);
        if (colliding.length === 0) break;
        const nearest = colliding.reduce((best, p) =>
          Math.abs(anchorOf(p) - anchor) < Math.abs(anchorOf(best) - anchor) ? p : best,
        );
        anchor = anchorOf(nearest) + (towardTail ? -threshold : threshold);
        moved = true;
      }
      // Written back only when the walk moved it, so an untouched label keeps its exact offset.
      if (moved) wing.labelOffsetMm = mm(wing.station - anchor);
    }
  }

  return copies;
}

/**
 * Merges or stacks the CENTER and WIDEPOINT labels when their stations sit close enough that the
 * printed labels `drawMarks` draws (`components/template/build-template-pdf.ts`) would otherwise
 * overprint each other (round 4 post-checkpoint fix, defect 1: "Center and widepoint dims overlap
 * when close to eachother or equal"). Runs per page, since a mark straddling a row-overlap band
 * produces one placement per page it touches (`markPlacements`, above) and each page's own pair
 * needs its own, independent resolution:
 *
 * - **Coincident** (station difference below `MARK_LABEL_COINCIDENT_EPSILON_MM` — a widepoint
 *   offset of exactly zero is the common case): the two marks are, for print purposes, the same
 *   station, so they merge into one combined placement, labeled `"Widepoint / Center"` — the same
 *   pairing and ordering the Overview Sheet's own coincident case already uses
 *   (`build-overview-pdf.ts`'s `"WIDEPOINT / CENTER"` line), just in this file's own Title Case
 *   label style. The WIDEPOINT placement is dropped entirely; the CENTER placement carries the
 *   merged label forward (an arbitrary but consistent choice — both stations, and therefore both
 *   dimensions, are identical at this point).
 * - **Close** (within `MARK_LABEL_COLLISION_THRESHOLD_MM` but not coincident): both labels stay,
 *   each nudged half the threshold away from the pair's shared station via `labelOffsetMm` — the
 *   more nose-ward mark (the larger station — station 0 is the tail) moves further toward the
 *   nose, the other further toward the tail — so the two rows of text end up separated by exactly
 *   the threshold distance regardless of how small their true station difference is.
 * - **Far apart**: both placements pass through unchanged — their natural tick-relative positions
 *   already have room.
 */
function resolveCenterWidepointLabelCollision(
  placements: TemplateMarkPlacement[],
): TemplateMarkPlacement[] {
  const byPage = new Map<number, TemplateMarkPlacement[]>();
  for (const placement of placements) {
    const list = byPage.get(placement.pageIndex);
    if (list) {
      list.push(placement);
    } else {
      byPage.set(placement.pageIndex, [placement]);
    }
  }

  const result: TemplateMarkPlacement[] = [];
  for (const pagePlacements of byPage.values()) {
    const center = pagePlacements.find((p) => p.mark === "center");
    const widepoint = pagePlacements.find((p) => p.mark === "widepoint");
    for (const placement of pagePlacements) {
      if (placement.mark !== "center" && placement.mark !== "widepoint") result.push(placement);
    }

    if (!center || !widepoint) {
      if (center) result.push(center);
      if (widepoint) result.push(widepoint);
      continue;
    }

    const diff = Math.abs(center.station - widepoint.station);
    if (diff < MARK_LABEL_COINCIDENT_EPSILON_MM) {
      result.push({ ...center, label: "Widepoint / Center" });
      continue;
    }

    if (diff < MARK_LABEL_COLLISION_THRESHOLD_MM) {
      const half = mm(MARK_LABEL_COLLISION_THRESHOLD_MM / 2);
      const centerIsNoseward = center.station >= widepoint.station;
      result.push({ ...center, labelOffsetMm: mm(centerIsNoseward ? -half : half) });
      result.push({ ...widepoint, labelOffsetMm: mm(centerIsNoseward ? half : -half) });
      continue;
    }

    result.push(center, widepoint);
  }

  return result;
}

/** One page's own clipped portion of a working mark's stringer-to-curve line (round 3
 * post-checkpoint fix, defect 1: "the station lines should terminate at the outline curve" — the
 * earlier attempt at extending the dashed lines all the way to the page's own printable edge was
 * the wrong fix; the real bug was that a wide board's line, which needs to keep going from the
 * stringer out to the curve across MORE than one column's page, only ever got drawn on the
 * column-0 page, so it visually stopped at that page's own edge well short of the curve, which
 * lives on the neighbouring column's sheet). */
export interface TemplateMarkLineSegment {
  mark: keyof TemplateMarks;
  /** Which page this segment is drawn on. */
  pageIndex: number;
  /** The mark's station, in the board's own absolute station frame. */
  station: Mm;
  /** [start, end] half-width bounds of THIS page's own portion of the full stringer (0) to curve
   * (`halfWidthExtent`) span, clipped to this page's own printable half-width range — including
   * into the overlap strip it shares with a column neighbour, exactly like the outline curve
   * itself is clipped per page. Never runs past `halfWidthExtent` into blank paper on the last
   * page a mark's line touches. */
  halfWidthRange: [Mm, Mm];
  /** True only for the column-0 page — the one page in a mark's span whose printed dimension
   * label stays inside the box region, never following the line out into a further column's
   * overlap strip. */
  hasLabel: boolean;
  /** The board's own full half-width at this mark's station (`sampleOutline`) — the line's true,
   * unclipped end point; the same value on every segment this mark produces. */
  halfWidthExtent: Mm;
  label: string;
}

/**
 * Splits every working mark's full stringer-to-curve line into the one or more page-local
 * segments needed to draw it in full across a multi-column board — a tick always starts at the
 * stringer (half-width 0, which only column 0 touches) and always ends exactly at the curve
 * (`sampleOutline` at that station), but on a board wide enough to tile more than one column (the
 * widepoint, by definition the board's widest point, routinely is), that span crosses into a
 * second or third column's own page. Each page this span touches gets its own clipped segment
 * here; `hasLabel` marks the single column-0 segment that also carries the printed dimension
 * text. A mark whose station falls inside a row-overlap band produces this same set of segments
 * once per overlapping row, exactly as `markPlacements` already does for the label placement
 * itself.
 *
 * `tailBlock` is deliberately excluded (round 4 post-checkpoint fix, defect 2: "Swallow and
 * diamond tail appears like a squash") — a straight stringer-to-curve tick at a single station is
 * only correct for a squash tail; diamond and swallow need the genuinely diagonal cut
 * `computeTailClosure` / `tailClosureSegments` produce instead. The tailBlock mark's LABEL still
 * comes from `markPlacements`, unaffected — only this line-drawing function skips it.
 *
 * `system` (07-01) defaults to `"imperial"` for the same reason `markPlacements`' own default
 * does — every existing zero-argument call site, including the frozen characterisation pins,
 * must keep producing a byte-identical result.
 */
export function markLineSegments(
  layout: PlacementLayout,
  marks: TemplateMarks,
  geometry: OutlineGeometry,
  system: UnitsSystem = "imperial",
): TemplateMarkLineSegment[] {
  const segments: TemplateMarkLineSegment[] = [];
  const markNames = Object.keys(marks) as (keyof TemplateMarks)[];

  for (const markName of markNames) {
    if (markName === "tailBlock") continue; // drawn separately by tailClosureSegments
    const station = marks[markName];
    if (station === undefined) continue; // tailBlock is absent for a pin/round tail
    const halfWidthExtent = sampleOutline(geometry, station);

    const rows = layout.pages
      .filter((page) => page.col === 0 && station >= page.stationRange[0] && station <= page.stationRange[1])
      .map((page) => page.row);

    for (const row of rows) {
      const rowPages = layout.pages.filter((page) => page.row === row).sort((a, b) => a.col - b.col);

      for (const page of rowPages) {
        const start = Math.max(page.halfWidthRange[0], 0);
        const end = Math.min(page.halfWidthRange[1], halfWidthExtent);
        if (end <= start) {
          if (page.halfWidthRange[0] >= halfWidthExtent) break; // no further column reaches the curve
          continue;
        }
        segments.push({
          mark: markName,
          pageIndex: page.index,
          station,
          halfWidthRange: [mm(start), mm(end)],
          hasLabel: page.col === 0,
          halfWidthExtent,
          label: markLabel(markName, system),
        });
      }
    }
  }

  return segments;
}

/** Guard against dividing by a direction component that is (numerically) zero, when clipping the
 * tail closure line against a page's own rectangle — matches `outline.ts`'s own `EPSILON`. */
const TAIL_CLOSURE_EPSILON = 1e-6;

/** One endpoint of the tail-closure line, in the board's own absolute station/half-width frame. */
export interface TailClosurePoint {
  station: Mm;
  halfWidth: Mm;
}

/** The tail's true closing edge — the actual cut a shaper makes between the rail corner (where
 * the outline curve itself starts, `geometry.tailPodStation`) and the stringer (half-width 0).
 * `undefined` for a pin or round tail (`geometry.halfTailBlockWidth === 0`) — the curve already
 * narrows to meet the stringer at the tail on its own, with no separate closing edge to cut. */
export interface TailClosure {
  /** The rail corner — where the outline curve's own tail knot sits. */
  corner: TailClosurePoint;
  /** The stringer point the corner closes to — half-width 0, at the tip's own station. */
  tip: TailClosurePoint;
}

/**
 * The tail's true closing edge (round 4 post-checkpoint fix, defect 2: "Swallow and diamond tail
 * appears like a squash — it doesn't reflect the depth"). The earlier template drew a single
 * straight tick at `geometry.tailPodStation`, from the stringer to the curve — correct only for a
 * squash tail, whose corner and tip genuinely share one station. A diamond's corner sits FORWARD
 * of its own tip (the point extends aft, past the corners, to the stringer); a swallow's notch
 * point sits forward of ITS corner (the V cuts back toward the nose at the stringer). Using the
 * corner's own station for both ends — what the old tick did — silently erased that depth on
 * both shapes, printing them like a squash.
 *
 * No `TailShape`/`OutlineSpec` import needed here: `OutlineGeometry` already carries the right
 * station in the right field for every tail kind, by construction of `buildOutline`
 * (`lib/geometry/outline.ts`):
 * - `tailPodStation` — the corner's own station. Zero for squash and swallow (the curve's tail
 *   knot sits flush with the tail edge); the diamond's own capped depth for diamond (the P0 knot
 *   `buildOutline` places at `effectiveDiamondDepth`).
 * - `centreCloseStation` — the tip's own station. Zero for squash and diamond (the tip sits at
 *   the tail edge); the swallow's own crotch depth for swallow.
 *
 * A squash tail's corner and tip both resolve to station 0, so this collapses back to the same
 * straight cut the old code drew — no behaviour change there.
 */
export function computeTailClosure(geometry: OutlineGeometry): TailClosure | undefined {
  if (geometry.halfTailBlockWidth <= 0) return undefined; // pin/round — no separate block to close
  return {
    corner: { station: geometry.tailPodStation, halfWidth: geometry.halfTailBlockWidth },
    tip: { station: geometry.centreCloseStation, halfWidth: mm(0) },
  };
}

/** One page's own clipped portion of the tail closure line — mirrors `TemplateMarkLineSegment`'s
 * own per-page splitting, but for a genuinely diagonal line (a wide tail block's corner can sit
 * more than one column out from the stringer) rather than a horizontal tick. */
export interface TailClosureSegment {
  pageIndex: number;
  from: TailClosurePoint;
  to: TailClosurePoint;
}

/** Clips a straight line segment (in station/half-width space) to a page's own printable
 * rectangle — standard Liang-Barsky parametric clipping, since (unlike every other line this
 * module draws) the tail closure line is not axis-aligned. Returns `null` when the segment never
 * crosses the rectangle at all. */
function clipSegmentToPageRect(
  from: TailClosurePoint,
  to: TailClosurePoint,
  stationRange: [Mm, Mm],
  halfWidthRange: [Mm, Mm],
): [TailClosurePoint, TailClosurePoint] | null {
  let t0 = 0;
  let t1 = 1;
  const dStation = to.station - from.station;
  const dHalfWidth = to.halfWidth - from.halfWidth;

  const clip = (p: number, q: number): boolean => {
    if (Math.abs(p) < TAIL_CLOSURE_EPSILON) return q >= 0; // parallel to this boundary
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };

  const accepted =
    clip(-dStation, from.station - stationRange[0]) &&
    clip(dStation, stationRange[1] - from.station) &&
    clip(-dHalfWidth, from.halfWidth - halfWidthRange[0]) &&
    clip(dHalfWidth, halfWidthRange[1] - from.halfWidth);

  if (!accepted || t1 < t0) return null;

  return [
    { station: mm(from.station + t0 * dStation), halfWidth: mm(from.halfWidth + t0 * dHalfWidth) },
    { station: mm(from.station + t1 * dStation), halfWidth: mm(from.halfWidth + t1 * dHalfWidth) },
  ];
}

/**
 * Splits the tail's true closing edge (`computeTailClosure`) into the one or more page-local
 * segments needed to draw it in full — every page whose own printable rectangle the line actually
 * crosses gets its own clipped segment, so a wide tail block's corner (more than one column out
 * from the stringer) still draws its full closing cut across every sheet it touches, the same way
 * `markLineSegments` already does for the other working marks.
 *
 * Reads only each page's index and its two ranges, so the Paper Saver's `StripLayout` is handed
 * in exactly as the tiled `TemplateLayout` is (fast task, 2026-10-15, the founder: "paper save
 * didn't pick up the swallow tail" — the strip still drew a straight tick across the tail).
 */
export function tailClosureSegments(
  layout: { pages: readonly Pick<TemplatePage, "index" | "stationRange" | "halfWidthRange">[] },
  closure: TailClosure,
): TailClosureSegment[] {
  const segments: TailClosureSegment[] = [];
  for (const page of layout.pages) {
    const clipped = clipSegmentToPageRect(closure.corner, closure.tip, page.stationRange, page.halfWidthRange);
    if (!clipped) continue;
    const [from, to] = clipped;
    const degenerate =
      Math.abs(from.station - to.station) < TAIL_CLOSURE_EPSILON &&
      Math.abs(from.halfWidth - to.halfWidth) < TAIL_CLOSURE_EPSILON;
    if (degenerate) continue;
    segments.push({ pageIndex: page.index, from, to });
  }
  return segments;
}

/**
 * One page's own alignment box, in the board's own absolute station/half-width frame — the trim
 * line a shaper lines sheets up against, drawn on every page (round 2 post-checkpoint fix,
 * defect 2: match-mark crosshairs replaced by a border, per the iShaper reference template).
 *
 * The box is NOT a hard clip boundary — the outline curve and the stringer line still draw all
 * the way out to the page's own full printable edge (`TemplatePage.stationRange` /
 * `halfWidthRange`), past the box line, into the overlap strip it shares with a neighbouring
 * page. That strip is the point: taping two sheets together means sliding one under the other
 * until the curve drawn in each sheet's own overlap strip lines up with the neighbour's, which is
 * only possible if the curve keeps drawing past the box line rather than stopping at it.
 *
 * On any edge with a neighbouring page in that direction, the box line sits HALF of
 * `layout.overlap` inset from this page's own printable edge — down the middle of the strip the
 * two pages share — so this page's box line and its neighbour's are the same station (or
 * half-width) on the board. Lay one sheet's border line on the other's and the curve lines up;
 * the curve still runs half the overlap past each line, into the margin, as the check. This is the
 * Paper Saver's own rule (`stripRegistrationLines`). Fast task 157 (2026-10-08, the founder: "the
 * margin boxes should line up ... so that the board's curve also lines up"): the box line used to
 * sit the FULL overlap in, at the far side of the strip, which put two neighbouring pages' box
 * lines 1/2" apart on the board — so lining the boxes up offset the curve by 1/2". On an edge with
 * no neighbour (an outer edge of the whole grid), the box line sits flush with the printable edge
 * itself — nothing to duplicate there.
 */
export interface TemplatePageBox {
  pageIndex: number;
  /** [start, end] station bounds of this page's own alignment box. */
  stationRange: [Mm, Mm];
  /** [start, end] half-width bounds of this page's own alignment box. */
  halfWidthRange: [Mm, Mm];
  /** True only for a column-0 page — its left edge (half-width 0) IS the stringer, the board's
   * own centreline, drawn dashed; every other edge on every page is a plain solid trim line. */
  stringerEdge: boolean;
}

/** Builds every page's own alignment box (see `TemplatePageBox`) from the layout's existing tile
 * grid and overlap — a page's box is inset from its own printable edge by half of `layout.overlap`
 * on any side that borders another page (so it meets the neighbour's box line exactly), and flush
 * with the printable edge on any side that doesn't. */
export function templatePageBoxes(layout: TemplateLayout): TemplatePageBox[] {
  return layout.pages.map((page) => {
    const hasNoseNeighbor = page.row > 0;
    const hasTailNeighbor = page.row < layout.rows - 1;
    const hasInwardNeighbor = page.col > 0;
    const hasOutwardNeighbor = page.col < layout.columns - 1;

    const halfOverlap = layout.overlap / 2;
    const stationTop = page.stationRange[1] - (hasNoseNeighbor ? halfOverlap : 0);
    const stationBottom = page.stationRange[0] + (hasTailNeighbor ? halfOverlap : 0);
    const halfWidthLeft = page.halfWidthRange[0] + (hasInwardNeighbor ? halfOverlap : 0);
    const halfWidthRight = page.halfWidthRange[1] - (hasOutwardNeighbor ? halfOverlap : 0);

    return {
      pageIndex: page.index,
      stationRange: [mm(stationBottom), mm(stationTop)],
      halfWidthRange: [mm(halfWidthLeft), mm(halfWidthRight)],
      stringerEdge: page.col === 0,
    };
  });
}

export const NAME_BLOCK_SEARCH_STEP_MM = 1;
/** Interior samples checked across the box's own height, so a non-monotonic taper can't sneak a
 * narrow point between two endpoint samples. */
const NAME_BLOCK_HEIGHT_SAMPLES = 5;

function minHalfWidthOverStationSpan(geometry: OutlineGeometry, top: number, bottom: number): number {
  let min = Infinity;
  for (let i = 0; i <= NAME_BLOCK_HEIGHT_SAMPLES; i++) {
    const station = bottom + ((top - bottom) * i) / NAME_BLOCK_HEIGHT_SAMPLES;
    min = Math.min(min, sampleOutline(geometry, mm(station)));
  }
  return min;
}

/** Where the board name + dims block's top-left corner goes on page 0 (the nose page) — the
 * station of its nose-most edge, and its left edge's clearance from the stringer. Chosen so every
 * corner of the fixed-size box lands inside the outline (post-checkpoint fix, defect 3: "the Board
 * Name and dimension box needs to be contained INSIDE the board outline on page 1"), scanning down
 * from the nose tip until the outline is wide enough, over the box's whole height, to hold the box
 * AND leave `NAME_BOX_CLEARANCE_MM` of daylight between the box's own right (outboard) edge and
 * the curve — the same clearance the box's left (inboard) edge already keeps off the stringer
 * (quick task 260903-18d — "give the 4mm of clearance on both template prints").
 *
 * Also keeps the box's bottom edge clear of the row-overlap band page 0 shares with the next page
 * down — that band is the shared duplicate-content strip `templatePageBoxes` marks off with its
 * own box line, so the name block's own furniture never sits inside it either.
 */
export interface NameBlockPlacement {
  pageIndex: number;
  /** The box's nose-most (top) edge, in the board's own absolute station frame. */
  topStation: Mm;
  /** The box's left edge, measured out from the stringer (half-width 0). */
  halfWidthStart: Mm;
}

export function nameBlockPlacement(
  layout: PlacementLayout,
  geometry: OutlineGeometry,
  boxWidthMm: number = NAME_BOX_WIDTH_MM,
  boxHeightMm: number = NAME_BOX_HEIGHT_MM,
  clearanceMm: number = NAME_BOX_CLEARANCE_MM,
): NameBlockPlacement {
  const page = layout.pages.find((p) => p.index === 0) ?? layout.pages[0];
  const halfWidthStart = mm(clearanceMm);
  // Reserves clearanceMm on BOTH sides of the box: the existing inboard gap off the stringer
  // (already baked into halfWidthStart, added here again as the left edge's own contribution to
  // the required span) plus a second, outboard clearanceMm the curve itself must clear past the
  // box's own right edge (quick task 260903-18d — "give the 4mm of clearance on both template
  // prints"). The stringer-side clearance itself is unchanged; only this required-half-width total
  // grew, from `clearanceMm + boxWidthMm` to `clearanceMm + boxWidthMm + clearanceMm`.
  const requiredHalfWidth = clearanceMm + boxWidthMm + clearanceMm;

  const overlapReserve = layout.rows > 1 ? layout.overlap : 0;
  const searchFloor = page.stationRange[0] + overlapReserve;
  const searchCeiling = Math.min(page.stationRange[1], geometry.length);

  for (
    let candidate = searchCeiling;
    candidate - boxHeightMm >= searchFloor;
    candidate -= NAME_BLOCK_SEARCH_STEP_MM
  ) {
    const bottom = candidate - boxHeightMm;
    if (minHalfWidthOverStationSpan(geometry, candidate, bottom) >= requiredHalfWidth) {
      return { pageIndex: page.index, topStation: mm(candidate), halfWidthStart };
    }
  }

  // No station band on page 0 clears the box at full width (an unusually narrow-nosed board) —
  // fall back to the widest band searched, deepest into page 0, rather than the narrowest: that's
  // the candidate whose bottom edge sits exactly at searchFloor, i.e. topStation = searchFloor +
  // boxHeightMm (WR-03 fix — this used to be Math.max, which picked searchCeiling instead, the
  // SAME nose-tip-most/narrowest band the loop above had already tried and rejected first).
  //
  // Clamp to searchCeiling (page 0's own nose-most printable edge) for the rarer case where the
  // box is taller than the ENTIRE available band (searchFloor + boxHeightMm > searchCeiling) —
  // unclamped, that candidate would sit partly or fully past the page's own printable range, i.e.
  // off the sheet. Clamping accepts the box may then run a little past searchFloor at the bottom
  // instead, which is the lesser problem: that edge only borders the shared overlap strip with the
  // next page down, not the edge of the printed sheet itself.
  const fallbackTop = Math.min(searchFloor + boxHeightMm, searchCeiling);
  return { pageIndex: page.index, topStation: mm(fallbackTop), halfWidthStart };
}

/** Fine sampling step for `howToBoxPlacement`'s own outboard-clearance and interior-containment
 * checks (quick task 260903-fqv) — a named constant so the step is never inlined as a bare `1`.
 * The existing `NAME_BLOCK_HEIGHT_SAMPLES` (5 samples) is deliberately NOT reused here: five
 * samples across a 46mm-tall how-to box are roughly 9mm apart, which is fine for a MINIMUM (a
 * narrow point missed between two samples only makes the check more conservative than it needs to
 * be) but wrong in the unsafe direction for a MAXIMUM — the curve's true widest point, hiding
 * between two 9mm-apart samples, could sit outside the box while a coarse scan reports the box
 * clear. */
const HOWTO_BOX_FINE_SAMPLE_STEP_MM = 1;

/** The minimum AND maximum outline half-width over a station span, sampled every
 * `HOWTO_BOX_FINE_SAMPLE_STEP_MM` millimetres and folding in both endpoints explicitly — a
 * floating-point `station += step` accumulation can stop a fraction short of `top`, silently
 * skipping the exact sample a maximum check depends on. Used by `howToBoxPlacement` and
 * `scaleSquarePlacement` (quick task 260903-h7t); the existing `minHalfWidthOverStationSpan` above
 * keeps its original 5-sample coarseness for `nameBlockPlacement`, unmodified. */
export function minMaxHalfWidthOverStationSpanFine(
  geometry: OutlineGeometry,
  top: number,
  bottom: number,
): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (let station = bottom; station < top; station += HOWTO_BOX_FINE_SAMPLE_STEP_MM) {
    const halfWidth = sampleOutline(geometry, mm(station));
    min = Math.min(min, halfWidth);
    max = Math.max(max, halfWidth);
  }
  // Fold in both endpoints explicitly, regardless of where the loop above stopped.
  const bottomHalfWidth = sampleOutline(geometry, mm(bottom));
  const topHalfWidth = sampleOutline(geometry, mm(top));
  min = Math.min(min, bottomHalfWidth, topHalfWidth);
  max = Math.max(max, bottomHalfWidth, topHalfWidth);
  return { min, max };
}

/** Where the how-to instruction box goes on page 0 (quick task 260903-fqv) — beside the scale
 * square by default (D-10), or inside the outline under the board name + dims block when the
 * outline curve runs through the outboard spot instead. */
export interface HowToBoxPlacement {
  pageIndex: number;
  /** The box's nose-most (top) edge, in the board's own absolute station frame. */
  topStation: Mm;
  /** The box's left edge, measured out from the stringer (half-width 0). */
  halfWidthStart: Mm;
  /** Which of the two placements this is — kept on the result so a caller (and a test) can name
   * the branch without re-deriving the clearance check. */
  position: "outboard" | "interior";
}

/**
 * Decides where the how-to instruction box goes on page 0 (quick task 260903-fqv — the rail curve
 * was running straight through it on a wide-nosed board). `candidate` is the caller's outboard
 * proposal — today's fixed spot beside the scale square, expressed in the board's own
 * station/half-width frame rather than page-local millimetres.
 *
 * **Outboard is preferred** (D-10 — "beside the scale square" — costs the board no drawing area):
 * kept whenever the outline curve's MAXIMUM half-width anywhere across the candidate's own station
 * span clears the candidate's own curve-side edge by at least `clearanceMm`. The maximum, not the
 * minimum, because clearance is measured from the box's edge inward — the curve's single widest
 * point anywhere in the box's height is the one point that can reach into it.
 *
 * **Interior is the fallback**: on a wide nose there is no outboard position on page 0 that a
 * 70mm box fits into at all — the blank paper outside the curve on that page is a wedge that only
 * narrows toward the tail, so a narrower or taller box only makes it worse. The box instead stacks
 * directly under the board name + dims block (`nameBlockPlacement`'s own result), `clearanceMm`
 * below its bottom edge and `clearanceMm` off the stringer, then scans toward the tail in
 * `NAME_BLOCK_SEARCH_STEP_MM` steps — exactly the way `nameBlockPlacement` itself scans — until a
 * station band clears the curve by `clearanceMm` on both sides over the box's whole height.
 *
 * Last resort (a pathological board no real preset can produce): the deepest band whose bottom
 * sits at page 0's own search floor, clamped so the box's top never rises back above the interior
 * ceiling (the name block's bottom minus the gap) or page 0's own printable range. This branch
 * does not prove containment — only that the box stays on the sheet and below the name block.
 */
export function howToBoxPlacement(
  layout: PlacementLayout,
  geometry: OutlineGeometry,
  candidate: { topStation: number; halfWidthStart: number },
  boxWidthMm: number,
  boxHeightMm: number,
  nameBlock: NameBlockPlacement,
  nameBlockHeightMm: number,
  clearanceMm: number = NAME_BOX_CLEARANCE_MM,
): HowToBoxPlacement {
  const page = layout.pages.find((p) => p.index === 0) ?? layout.pages[0];

  const candidateBottom = candidate.topStation - boxHeightMm;
  const { max: outboardCurveMax } = minMaxHalfWidthOverStationSpanFine(
    geometry,
    candidate.topStation,
    candidateBottom,
  );
  if (candidate.halfWidthStart - outboardCurveMax >= clearanceMm) {
    return {
      pageIndex: page.index,
      topStation: mm(candidate.topStation),
      halfWidthStart: mm(candidate.halfWidthStart),
      position: "outboard",
    };
  }

  // Interior: stacked under the name block, clearanceMm off the stringer.
  const halfWidthStart = clearanceMm;
  const requiredHalfWidth = clearanceMm + boxWidthMm + clearanceMm;
  const interiorCeiling = nameBlock.topStation - nameBlockHeightMm - clearanceMm;

  const overlapReserve = layout.rows > 1 ? layout.overlap : 0;
  const searchFloor = page.stationRange[0] + overlapReserve;
  const pageCeiling = Math.min(page.stationRange[1], geometry.length);
  const searchCeiling = Math.min(interiorCeiling, pageCeiling);

  for (
    let top = searchCeiling;
    top - boxHeightMm >= searchFloor;
    top -= NAME_BLOCK_SEARCH_STEP_MM
  ) {
    const bottom = top - boxHeightMm;
    const { min } = minMaxHalfWidthOverStationSpanFine(geometry, top, bottom);
    if (min >= requiredHalfWidth) {
      return {
        pageIndex: page.index,
        topStation: mm(top),
        halfWidthStart: mm(halfWidthStart),
        position: "interior",
      };
    }
  }

  // No station band under the name block clears the box at full width (a pathological board) —
  // fall back to the deepest band searched, mirroring nameBlockPlacement's own last-resort
  // posture, clamped so the box's top never rises back above the interior ceiling or page 0's own
  // printable range. Does not prove containment — only that the box stays on the sheet and below
  // the name block.
  const fallbackTop = Math.min(searchFloor + boxHeightMm, searchCeiling);
  return {
    pageIndex: page.index,
    topStation: mm(fallbackTop),
    halfWidthStart: mm(halfWidthStart),
    position: "interior",
  };
}

/** The founder's own trigger for keeping the 2in x 2in scale-check square in its top-outward
 * corner spot on page 0 (quick task 260903-h7t — the corner was previously believed to be "a
 * corner the curve never reaches", which measured false on the widest longboard and a
 * 100%-nose-fullness longboard). This is a DECISION, not a formula: the founder chose to keep the
 * corner whenever the curve merely touches the square's own footprint (clearance >= 0), rather
 * than requiring the same `NAME_BOX_CLEARANCE_MM` (4mm) of daylight every other page-0 box
 * requires — specifically so the plain longboard preset keeps its corner square on both paper
 * sizes, where its measured clearance is only 2.5mm at A4. A later tidy-up that folds this into
 * `NAME_BOX_CLEARANCE_MM` would silently move the longboard's square off the corner at A4. Keep
 * this its own named constant. */
export const SCALE_SQUARE_CORNER_CLEARANCE_MM = 0;

/** Where the 2in x 2in scale-check square goes on page 0 (quick task 260903-h7t) — its usual
 * top-outward corner spot by default, or stacked inside the outline under whichever piece of
 * page-0 furniture is currently lowest, on the boards where the curve actually reaches into the
 * corner spot's own footprint. */
export interface ScaleSquarePlacement {
  pageIndex: number;
  /** The square's nose-most (top) edge, in the board's own absolute station frame. */
  topStation: Mm;
  /** The square's left edge, measured out from the stringer (half-width 0). */
  halfWidthStart: Mm;
  /** Which of the two placements this is — kept on the result so a caller (and a test) can name
   * the branch without re-deriving the clearance check. */
  position: "corner" | "interior";
}

/**
 * Decides where the 2in x 2in scale-check square goes on page 0. `candidate` is the caller's
 * corner proposal — today's fixed top-outward-corner spot, expressed in the board's own
 * station/half-width frame rather than page-local millimetres.
 *
 * **The corner is preferred** (it is the founder's chosen spot, D-07, and it costs the board no
 * drawing area): kept whenever the outline curve's MAXIMUM half-width anywhere across the
 * candidate's own footprint span clears the candidate's own curve-side edge by at least
 * `cornerClearanceMm` — the founder's deliberately loose 0mm trigger
 * (`SCALE_SQUARE_CORNER_CLEARANCE_MM`), not the stricter 4mm `NAME_BOX_CLEARANCE_MM` every other
 * page-0 box uses. The maximum, not the minimum, because clearance is measured from the square's
 * own curve-side edge inward — the curve's single widest point anywhere in the footprint's height
 * is the one point that can reach into it.
 *
 * **Interior is the fallback**, on the rare board where the curve genuinely reaches the corner
 * spot: the square stacks under whatever furniture is already lowest on page 0 — the how-to box's
 * bottom edge when the how-to box is interior, otherwise the name block's bottom edge, since on
 * every board that reaches this branch the how-to box is provably interior already (the outline
 * only widens from the tip outward, and the how-to box's own outboard spot is both deeper on the
 * page and further inboard than the square's corner spot, so the curve reaches the box's spot
 * first). The square's top starts `clearanceMm` below that bottom edge and `clearanceMm` off the
 * stringer, then scans toward the tail in `NAME_BLOCK_SEARCH_STEP_MM` steps — exactly the way
 * `howToBoxPlacement`'s own interior branch scans — until a station band clears the curve by
 * `clearanceMm` on both sides over the square's own width.
 *
 * Last resort (a pathological board no real preset can produce): the deepest band whose bottom
 * sits at page 0's own search floor, clamped so the square's top never rises back above the
 * stacking ceiling or page 0's own printable range. This branch does not prove containment — only
 * that the square stays on the sheet and below the furniture already above it.
 */
export function scaleSquarePlacement(
  layout: PlacementLayout,
  geometry: OutlineGeometry,
  candidate: { topStation: number; halfWidthStart: number },
  squareMm: number,
  footprintHeightMm: number,
  howToBox: HowToBoxPlacement,
  howToBoxHeightMm: number,
  nameBlock: NameBlockPlacement,
  nameBlockHeightMm: number,
  clearanceMm: number = NAME_BOX_CLEARANCE_MM,
  cornerClearanceMm: number = SCALE_SQUARE_CORNER_CLEARANCE_MM,
): ScaleSquarePlacement {
  const page = layout.pages.find((p) => p.index === 0) ?? layout.pages[0];

  const candidateBottom = candidate.topStation - footprintHeightMm;
  const { max: cornerCurveMax } = minMaxHalfWidthOverStationSpanFine(
    geometry,
    candidate.topStation,
    candidateBottom,
  );
  if (candidate.halfWidthStart - cornerCurveMax >= cornerClearanceMm) {
    return {
      pageIndex: page.index,
      topStation: mm(candidate.topStation),
      halfWidthStart: mm(candidate.halfWidthStart),
      position: "corner",
    };
  }

  // Interior: stacked under whichever piece of page-0 furniture is currently lowest,
  // clearanceMm off the stringer. Built from squareMm — NEVER from footprintHeightMm, which is
  // numerically equal to this required-half-width total today (58.8mm both) purely by
  // coincidence: the footprint height is the square's own vertical reach including its caption,
  // while this is the square's WIDTH plus a clearance gap on each side. The two must never be
  // conflated even though today's numbers happen to agree.
  const halfWidthStart = clearanceMm;
  const requiredHalfWidth = clearanceMm + squareMm + clearanceMm;
  const stackingBottomEdge =
    howToBox.position === "interior"
      ? howToBox.topStation - howToBoxHeightMm
      : nameBlock.topStation - nameBlockHeightMm;

  const overlapReserve = layout.rows > 1 ? layout.overlap : 0;
  const searchFloor = page.stationRange[0] + overlapReserve;
  const pageCeiling = Math.min(page.stationRange[1], geometry.length);
  const searchCeiling = Math.min(stackingBottomEdge - clearanceMm, pageCeiling);

  for (
    let top = searchCeiling;
    top - footprintHeightMm >= searchFloor;
    top -= NAME_BLOCK_SEARCH_STEP_MM
  ) {
    const bottom = top - footprintHeightMm;
    const { min } = minMaxHalfWidthOverStationSpanFine(geometry, top, bottom);
    if (min >= requiredHalfWidth) {
      return {
        pageIndex: page.index,
        topStation: mm(top),
        halfWidthStart: mm(halfWidthStart),
        position: "interior",
      };
    }
  }

  // No station band under the stacking ceiling clears the square at full width (a pathological
  // board) — fall back to the deepest band searched, mirroring howToBoxPlacement's own
  // last-resort posture, clamped so the square's top never rises back above the stacking ceiling
  // or page 0's own printable range. Does not prove containment — only that the square stays on
  // the sheet and below the furniture already above it.
  const fallbackTop = Math.min(searchFloor + footprintHeightMm, searchCeiling);
  return {
    pageIndex: page.index,
    topStation: mm(fallbackTop),
    halfWidthStart: mm(halfWidthStart),
    position: "interior",
  };
}

/** Where the One Long Sheet's measurement block goes — the two-inch square, its caption and the two
 * shop lines under it, as one box (Phase 20, D-25). */
export interface LongSheetSquareBlockPlacement {
  pageIndex: number;
  /** The block's nose-most (top) edge — the square's own top — in the board's station frame. */
  topStation: Mm;
  /** The block's left edge, out from the stringer: the square and the shop lines both start here. */
  halfWidthStart: Mm;
  /** True when the outline clears the block by `clearanceMm` on both sides over its whole height —
   * false only on the last-resort fallback, which no board the app allows reaches (tested 4'0" to
   * 12'0" x 31"). */
  insideOutline: boolean;
}

/**
 * Places the One Long Sheet's measurement block inside the board's outline (Phase 20, D-25 — the
 * founder, 2026-12-09: "Let's move the measurement square to inside the template"), so it stays with
 * the template when the waste paper is cut away, as the name block already does.
 *
 * The name block is placed first (`nameBlockPlacement`, unchanged); this block stacks under it on the
 * stringer side, `clearanceMm` below the name block's bottom edge and `clearanceMm` off the stringer,
 * then scans toward the tail in the name block's own 1 mm steps until the outline clears the block by
 * `clearanceMm` on both sides over its whole height — the same rule, and the same fine half-width
 * sampler, that keep the tiled template's how-to box and square off the curve. On a narrow nose that
 * walks the block further down the board.
 *
 * `keepOut` lists station bands the block must not cross — the caller passes each station mark's
 * line and the label drawn above it, so a mark is never printed through the square (on a shortboard
 * outline stretched past about 8'10" the first spot under the name block lands on the Nose 12" line;
 * the block steps over it to the next clear spot).
 *
 * Last resort (a board no real size reaches): the deepest band on the page, clamped under the name
 * block, flagged `insideOutline: false`.
 */
export function longSheetSquareBlockPlacement(
  layout: PlacementLayout,
  geometry: OutlineGeometry,
  nameBlock: NameBlockPlacement,
  nameBlockHeightMm: number,
  blockWidthMm: number,
  blockHeightMm: number,
  keepOut: readonly { top: number; bottom: number }[] = [],
  clearanceMm: number = NAME_BOX_CLEARANCE_MM,
): LongSheetSquareBlockPlacement {
  const page = layout.pages.find((p) => p.index === 0) ?? layout.pages[0];
  const halfWidthStart = clearanceMm;
  const requiredHalfWidth = clearanceMm + blockWidthMm + clearanceMm;
  const overlapReserve = layout.rows > 1 ? layout.overlap : 0;
  const searchFloor = page.stationRange[0] + overlapReserve;
  const pageCeiling = Math.min(page.stationRange[1], geometry.length);
  const searchCeiling = Math.min(nameBlock.topStation - nameBlockHeightMm - clearanceMm, pageCeiling);

  for (let top = searchCeiling; top - blockHeightMm >= searchFloor; top -= NAME_BLOCK_SEARCH_STEP_MM) {
    const bottom = top - blockHeightMm;
    if (keepOut.some((band) => band.bottom < top && band.top > bottom)) continue;
    const { min } = minMaxHalfWidthOverStationSpanFine(geometry, top, bottom);
    if (min >= requiredHalfWidth) {
      return { pageIndex: page.index, topStation: mm(top), halfWidthStart: mm(halfWidthStart), insideOutline: true };
    }
  }

  const fallbackTop = Math.min(searchFloor + blockHeightMm, searchCeiling);
  return { pageIndex: page.index, topStation: mm(fallbackTop), halfWidthStart: mm(halfWidthStart), insideOutline: false };
}

/**
 * Paper Saver strip layout math (quick task 260902-cj5).
 *
 * The tiled template above spends a whole second column of paper on the flat middle of a board
 * where nothing is drawn. This is the alternative a shaper can pick instead: one continuous,
 * single-column strip of LANDSCAPE pages, each one slid sideways so only the rail-curve region
 * uses paper, with the two registration lines every page carries labelled so the curve can be
 * faired by hand between any two marks. Nothing here draws anything — `computeStripLayout` and
 * its siblings below hand finished numbers and finished strings to
 * `components/template/build-strip-pdf.ts`, which performs no page arithmetic of its own, exactly
 * the same contract `computeTemplateLayout` already keeps with `build-template-pdf.ts`.
 */

/** How far the anchored end of a page's slid curve sits inside its own printable edge — the
 * mechanism (`computeStripLayout`, below) that both slides the page onto the curve AND decides
 * whether the stringer lands on it, from one shared expression. */
export const STRIP_RAIL_INSET_MM = inchesToMm(0.5);

/** The widest board, in inches, the Paper Saver card says it suits. The founder's own caption figure
 * (commit e5e707a7, 2026-09-02) — a rule of thumb, not page arithmetic. */
export const PAPER_SAVER_SUITS_WIDTH_IN = 20.5;

/**
 * The Paper Saver card's one-line description in the Print Template popup, with the width it suits in
 * the shaper's own system. Imperial keeps the founder's figure as he wrote it, `20.5"` (the house
 * fraction formatter would print `20 1/2"`); Metric is the same width as a dim, `52.1 cm`.
 */
export function paperSaverCaption(system: UnitsSystem): string {
  const width =
    system === "metric"
      ? formatDim(inchesToMm(PAPER_SAVER_SUITS_WIDTH_IN), system)
      : `${PAPER_SAVER_SUITS_WIDTH_IN}"`;
  return `True-size, full-length landscape print. Great for boards ≤${width} wide.`;
}

/** The One Long Sheet card's description in the Print Template popup (Phase 20, D-09, D-12), the
 * roll through `formatMark` — a paper stock size read with a tape, so a mark (Rule 2). */
export function longSheetCaption(system: UnitsSystem): string {
  const roll = formatMark(LONG_SHEET_ROLL_WIDTH_MM, system);
  return `True-size on one page, for a ${roll} roll. Downloads as a PDF for a print shop or plotter.`;
}

/** The One Long Sheet card's description when the shaper has no premium plan (Phase 20, D-15). */
export const LONG_SHEET_LOCKED_CAPTION = "One long sheet for a plotter is a premium feature.";

/** The caption under the long sheet's scale square (Phase 20, D-11): the tiled template's figure —
 * `formatCalibrationMark`, the Rule 2 calibration exception, so `50.8 mm` keeps its decimal — with
 * new last words, because a sheet that is never taped is measured before it is cut. The square's
 * side is the drawing module's `SCALE_SQUARE_MM`, handed in. */
export function longSheetSquareCaption(squareMm: Mm, system: UnitsSystem): string {
  const mark = formatCalibrationMark(squareMm, system);
  return `${mark} x ${mark} — measure before cutting`;
}

/** The long sheet's two-line shop note, in the tiled how-to box's place (Phase 20, D-11, D-17):
 * print at 100% on the roll (a mark), and check the square (the calibration figure). Metric names
 * the square by its single figure, as the tiled how-to's own Metric line does. */
export function longSheetShopLines(squareMm: Mm, system: UnitsSystem): [string, string] {
  const roll = formatMark(LONG_SHEET_ROLL_WIDTH_MM, system);
  const mark = formatCalibrationMark(squareMm, system);
  const square = system === "metric" ? mark : `${mark} x ${mark}`;
  return [`Print at 100% on a ${roll} roll — turn off "Fit to page."`, `Check the ${square} square with a ruler.`];
}

/** The caption under the long sheet's one preview cell in the Print Template popup (Phase 20,
 * UI-SPEC § 14): the page's width as a mark (Rule 2). */
export function longSheetPreviewCaption(system: UnitsSystem): string {
  return `1 page — ${formatMark(LONG_SHEET_WIDTH_MM, system)} wide, as long as the board.`;
}

/** The long sheet's preview cell's spoken name (Phase 20, UI-SPEC § 14). */
export const LONG_SHEET_PREVIEW_NAME = "1 page, as long as the board, nose at the top";

/** Minimum station distance kept between any two printed label rows on one strip page — below
 * this, two rows of text read as one smear rather than two legible lines. Named the same way
 * `MARK_LABEL_COLLISION_THRESHOLD_MM` above already is: a print-legibility constant that belongs
 * in this pure module, not a drawing-module magic number, since the drawing module draws whatever
 * baseline this file hands it with no arithmetic of its own. */
export const STRIP_LABEL_MIN_SEPARATION_MM = 6;

/** Clear space kept between the stringer (half-width 0) and the start of the page-numeral column,
 * on the pages where the stringer actually prints (`stringerOnPage`). Without it, the numeral
 * column sits at the printable left edge on those pages too, and the dashed stringer — drawn at
 * half-width 0, which the sideways slide can put up to `STRIP_RAIL_INSET_MM` to the right of that
 * edge — runs straight through the numeral. A two-digit numeral at 36pt bold is roughly 14mm wide,
 * so 4mm of daylight past the stringer clears the whole glyph without pushing the numeral far
 * enough right to crowd a page's own label column (`STRIP_PAGE_NUMBER_COLUMN_MM` in
 * `build-strip-pdf.ts`, which measures its own width from wherever this places the numeral). This
 * is the same rule's consequence as `stringerOnPage` itself — see `StripPage.pageNumberHalfWidth`
 * below. */
export const STRIP_NUMERAL_STRINGER_GAP_MM = 4;

/** How far inside its own registration line or mark tick a strip label's baseline sits — the
 * fixed "interior gap" every row keeps clear of the line it belongs to, before any de-collision
 * nudge is added on top. */
export const STRIP_LABEL_INTERIOR_GAP_MM = 3;

/** Clear space kept between the board name + dims block and any printed label row's own baseline
 * station, on whichever page the block lands on — the row gap the block's placement scan reserves
 * on top of the shared registration-overlap band it already keeps clear of (`design_decision` §1 of
 * quick task 260902-kon: moving the name block inside the outline). The label column starts to the
 * right of the numeral (`STRIP_PAGE_NUMBER_COLUMN_MM` in `build-strip-pdf.ts`), which is inside the
 * block's own horizontal span, so a working mark's label row — which can land at any station on a
 * fallback page — would otherwise print straight through the box. Named the same size as
 * `STRIP_LABEL_MIN_SEPARATION_MM`, the distance below which two printed rows stop reading as two
 * things. */
export const STRIP_FURNITURE_ROW_GAP_MM = 6;

/** Clear space kept between the board name + dims block's own station band and the big page
 * numeral's own baseline station (`page.pageNumberStation`), on whichever page the block lands on
 * (`design_decision` §2 of quick task 260902-kon). The block's left edge stays hard against the
 * stringer at `NAME_BOX_CLEARANCE_MM` on every page, and the numeral's own placement rule is never
 * touched, so the two always overlap horizontally — this station exclusion is the one rule keeping
 * them from also overlapping vertically. Sized as roughly half the numeral's own cap height (~4.6mm
 * at 36pt bold) plus 5.4mm of daylight, not a full-page-height corridor: reserving the numeral's
 * whole column width — the alternative the plan rejected — would cost the block 22mm of the
 * outline's own half-width, on the one axis it has none to spare. */
export const STRIP_FURNITURE_NUMERAL_GAP_MM = 10;

/** One landscape page of the Paper Saver strip — the station band it covers, the sideways-slid
 * half-width band it prints, and the big page numeral it carries. Reading order runs nose to
 * tail, matching the tiled template's own row order: index 0 is the nose tip. */
export interface StripPage {
  /** 0-based reading order — nose first. */
  index: number;
  /** [start, end] in millimetres along the station axis (0 = tail, geometry.length = nose). May
   * run slightly past 0 on the final page — that's blank paper past the board's own tail tip, not
   * a gap in coverage, exactly like `TemplatePage.stationRange`'s own doc explains. */
  stationRange: [Mm, Mm];
  /** [start, end] in millimetres along the half-width axis, already slid sideways onto the curve
   * (see the module doc comment above) — 0 is the stringer, so a page whose range starts at or
   * below 0 is the one that prints it. */
  halfWidthRange: [Mm, Mm];
  /** The true minimum half-width the outline curve reaches over this page's own station band —
   * exposed so a test can prove the whole curve stays on the paper rather than assuming it. */
  minHalfWidth: Mm;
  /** The true maximum half-width the outline curve reaches over this page's own station band —
   * the value the sideways slide is computed from. */
  maxHalfWidth: Mm;
  /** True when this page's own slid window reaches all the way to the stringer (half-width 0),
   * so the dashed centreline is drawn on it. */
  stringerOnPage: boolean;
  /** Where the page-numeral column begins, in board half-width space: this page's own left
   * printable edge (`halfWidthRange[0]`) when the stringer is NOT on it, or
   * `STRIP_NUMERAL_STRINGER_GAP_MM` to the right of the stringer itself (half-width 0) when it IS
   * — the same rule's consequence as `stringerOnPage` above, so the big numeral can never sit
   * where the dashed centreline runs through it. */
  pageNumberHalfWidth: Mm;
  /** The big printed page numeral's own text — just the number, e.g. `"7"`. */
  pageNumber: string;
  /** The page numeral's own baseline station — the midpoint of the page's own registration
   * band, so the numeral sits centred between whichever of its two lines are actually drawn. */
  pageNumberStation: Mm;
}

/** The complete Paper Saver strip for one board at one paper size. */
export interface StripLayout {
  pages: StripPage[];
  paper: PaperSize;
  margin: Mm;
  overlap: Mm;
  /** The printable span of the station axis, on this paper's own SHORT edge (the vertical extent
   * of a landscape page) — see the module doc comment above for why the axis assignment is
   * reversed from the tiled template's own portrait layout. */
  usableStation: Mm;
  /** The printable span of the half-width axis, on this paper's own LONG edge (the horizontal
   * extent of a landscape page). */
  usableHalfWidth: Mm;
}

/**
 * Tiles the board's own station axis (0..geometry.length) into a single column of landscape
 * pages, then slides each page's half-width window sideways so only the curve's own region uses
 * paper (locked decision: print every page — no straightness rule, no skipping). Reuses the tiled
 * template's own `tileCount`/`buildWindows` helpers (same file, no edit to either) with
 * `fromEnd = true`, so page 0 sits flush with the nose tip exactly the way the tiled template's
 * own row 0 does.
 *
 * The slide is one expression with two readings (`<design_decision>` section 3 of the plan):
 * pin the stringer half an inch inside the left printable edge when the whole board fits across
 * the page at this station (the stringer prints), otherwise pin the outermost rail point half an
 * inch inside the RIGHT printable edge and let the page slide out past the stringer (the stringer
 * does not print). No page ever looks at a neighbour — it is a pure function of its own station
 * band and the paper.
 */
export function computeStripLayout(
  geometry: OutlineGeometry,
  paper: PaperSize,
  margin: Mm = TEMPLATE_MARGIN_MM,
  overlap: Mm = TEMPLATE_OVERLAP_MM,
): StripLayout {
  const paperSize = PAPER_MM[paper];
  // Landscape: the paper's own SHORT edge (its stored portrait `width`) becomes the page's
  // vertical extent, tiling the station axis; the paper's own LONG edge (stored portrait
  // `height`) becomes the page's horizontal extent, tiling the half-width axis.
  const usableStation = paperSize.width - 2 * margin;
  const usableHalfWidth = paperSize.height - 2 * margin;

  const count = tileCount(geometry.length, usableStation, overlap);
  const stationWindows = buildWindows(geometry.length, usableStation, overlap, count, true);

  const pages: StripPage[] = stationWindows.map(([stationStart, stationEnd], index) => {
    const clampedStart = Math.max(stationStart, 0);
    const clampedEnd = Math.min(stationEnd, geometry.length);

    let min = Math.min(
      sampleOutline(geometry, mm(clampedStart)),
      sampleOutline(geometry, mm(clampedEnd)),
    );
    let max = Math.max(
      sampleOutline(geometry, mm(clampedStart)),
      sampleOutline(geometry, mm(clampedEnd)),
    );
    for (const point of geometry.points) {
      if (point.station >= stationStart && point.station <= stationEnd) {
        min = Math.min(min, point.halfWidth);
        max = Math.max(max, point.halfWidth);
      }
    }

    const halfWidthStart = Math.max(-STRIP_RAIL_INSET_MM, max + STRIP_RAIL_INSET_MM - usableHalfWidth);
    const stringerOnPage = halfWidthStart <= 0;

    return {
      index,
      stationRange: [mm(stationStart), mm(stationEnd)],
      halfWidthRange: [mm(halfWidthStart), mm(halfWidthStart + usableHalfWidth)],
      minHalfWidth: mm(min),
      maxHalfWidth: mm(max),
      stringerOnPage,
      pageNumberHalfWidth: mm(stringerOnPage ? STRIP_NUMERAL_STRINGER_GAP_MM : halfWidthStart),
      pageNumber: `${index + 1}`,
      pageNumberStation: mm((stationStart + stationEnd) / 2),
    };
  });

  return {
    pages,
    paper,
    margin,
    overlap,
    usableStation: mm(usableStation),
    usableHalfWidth: mm(usableHalfWidth),
  };
}

/** One page's own printed registration line — the alignment device a shaper marks against the
 * neighbouring sheet, labelled with its own station and the rail's half-width there so the same
 * label can be read off either page it appears on. */
export interface StripRegistrationLine {
  pageIndex: number;
  station: Mm;
  /** Which of this page's two printable edges the line sits near — `"nose"` for the one shared
   * with the previous (more nose-ward) page, `"tail"` for the one shared with the next. */
  edge: "nose" | "tail";
  halfWidth: Mm;
  label: string;
}

/** The registration line's own printed text — station and rail half-width, both **marks**-family
 * per D-03 (07-02): a shaper reading two numbers on one line off a metric tape wants one unit,
 * not a decimal point to shift in their head, exactly the call made for fin placement at Phase 6
 * UAT. Imperial routes through `formatMark`'s own imperial branch (`formatInchesFraction`), which
 * reproduces today's string byte-for-byte, e.g. `36" from tail — rail 10 3/4"`; Metric reads whole
 * millimetres on both sides, e.g. `914 mm from tail — rail 273 mm`. `system` (07-02) defaults to
 * `"imperial"` for the same load-bearing reason every other defaulted `system` parameter in this
 * file does — every existing zero-argument call site, including the frozen characterisation pins,
 * must keep producing a byte-identical result. */
function stripRegistrationLabel(station: Mm, halfWidth: Mm, system: UnitsSystem = "imperial"): string {
  return `${formatMark(station, system)} from tail — rail ${formatMark(halfWidth, system)}`;
}

/**
 * The two registration lines every interior page carries (one each for the nose-ward and
 * tail-ward pages of the strip's own single column), computed ONCE per shared page boundary and
 * handed to both of the pages that border it — so page N's `"tail"` line and page N+1's `"nose"`
 * line are the same station and the same label BY CONSTRUCTION, never by two separate
 * computations that happen to agree. Page 0 gets no `"nose"` line (nothing borders it toward the
 * nose) and the final page gets no `"tail"` line (nothing borders it toward the tail) — a
 * registration line's only job is to align against a neighbouring sheet.
 *
 * `system` (07-02) defaults to `"imperial"` and is passed straight through to
 * `stripRegistrationLabel` — same load-bearing reason as every other defaulted `system` parameter
 * in this file: the frozen characterisation pins call this with no third argument and must keep
 * getting back a byte-identical result. Only each row's `label` differs between systems — every
 * station, half-width, page index and edge is identical.
 */
export function stripRegistrationLines(
  layout: StripLayout,
  geometry: OutlineGeometry,
  system: UnitsSystem = "imperial",
): StripRegistrationLine[] {
  const { pages, overlap } = layout;
  const halfOverlap = overlap / 2;
  const lines: StripRegistrationLine[] = [];

  for (let i = 0; i < pages.length - 1; i++) {
    const noseward = pages[i];
    const tailward = pages[i + 1];
    const station = mm(noseward.stationRange[0] + halfOverlap);
    const halfWidth = sampleOutline(geometry, station);
    const label = stripRegistrationLabel(station, halfWidth, system);

    lines.push({ pageIndex: noseward.index, station, edge: "tail", halfWidth, label });
    lines.push({ pageIndex: tailward.index, station, edge: "nose", halfWidth, label });
  }

  return lines;
}

/** One page's own clipped portion of a working mark's stringer-to-curve tick — mirrors
 * `TemplateMarkLineSegment`'s own per-page splitting for the tiled template, but clipped to the
 * strip page's own SLID half-width window rather than a fixed column. */
export interface StripMarkSegment {
  pageIndex: number;
  mark: keyof TemplateMarks;
  /** The mark's station, in the board's own absolute station frame. */
  station: Mm;
  /** [start, end] half-width bounds of this page's own portion of the mark's full stringer (0) to
   * curve (`halfWidthExtent`) span, clipped to this page's own slid half-width window. */
  halfWidthRange: [Mm, Mm];
  /** The board's own full half-width at this mark's station (`sampleOutline`) — the tick's true,
   * unclipped end point. */
  halfWidthExtent: Mm;
  label: string;
}

/**
 * The working marks (nose 12in, tail 12in, centre, widepoint, and the tail block on a squared
 * tail), clipped to whichever page's own station band and slid half-width window they fall on —
 * a mark inside a shared overlap band appears once per page, matching `markPlacements`'s own
 * behaviour for the tiled template.
 *
 * `system` (07-01) defaults to `"imperial"` for the same reason `markPlacements`' own default
 * does — every existing zero-argument call site, including the frozen characterisation pins,
 * must keep producing a byte-identical result. The trailing width figure is the board's own full
 * width at that station, a **dims**-family value per D-04 — routed through `formatDim`, never
 * `formatMark`, so Metric reads `40.0 cm` and not `400 mm`.
 */
export function stripMarkSegments(
  layout: StripLayout,
  marks: TemplateMarks,
  geometry: OutlineGeometry,
  system: UnitsSystem = "imperial",
): StripMarkSegment[] {
  const segments: StripMarkSegment[] = [];
  const markNames = Object.keys(marks) as (keyof TemplateMarks)[];

  for (const markName of markNames) {
    const station = marks[markName];
    if (station === undefined) continue; // tailBlock is absent for a pin/round tail
    const halfWidthExtent = sampleOutline(geometry, station);
    // A wing's label reads its distance from the tail, not the board's width (quick 261015-sei, D2):
    // `Wing 1 — 7 1/2" from tail`.
    const label = isWingMark(markName)
      ? `${markLabel(markName, system)} — ${wingMarkDistanceText(station, system)}`
      : `${markLabel(markName, system)} — ${formatDim(mm(halfWidthExtent * 2), system)}`;

    for (const page of layout.pages) {
      if (station < page.stationRange[0] || station > page.stationRange[1]) continue;

      const clippedStart = Math.max(0, page.halfWidthRange[0]);
      const clippedEnd = Math.min(halfWidthExtent, page.halfWidthRange[1]);
      if (clippedEnd <= clippedStart) continue; // this page's own slid window never reaches the mark

      segments.push({
        pageIndex: page.index,
        mark: markName,
        station,
        halfWidthRange: [mm(clippedStart), mm(clippedEnd)],
        halfWidthExtent,
        label,
      });
    }
  }

  return segments;
}

/** One printed text row on one strip page — a registration line's label or a working mark's
 * label, already placed at its final baseline station so the drawing module performs no
 * arithmetic of its own converting it to a y coordinate. */
export interface StripLabelRow {
  pageIndex: number;
  kind: "registration" | "mark";
  baselineStation: Mm;
  text: string;
}

/**
 * Every printed text row across the whole strip, de-collided per page. Registration rows are
 * pinned at their line's own station, offset by the fixed `STRIP_LABEL_INTERIOR_GAP_MM` toward
 * the page's own interior — they never move, because the identical label on two neighbouring
 * pages (the whole point of the registration mechanism) must always read at the same distance
 * from its own line. A mark row starts at its own default position (just above its tick, `station
 * + STRIP_LABEL_INTERIOR_GAP_MM`) and is nudged to the opposite side only when that default would
 * sit closer than `STRIP_LABEL_MIN_SEPARATION_MM` to an already-placed row on the same page — or
 * (2026-09-14) when that side would put the baseline past the page's own edge, which a tick inside
 * the half-inch overlap two pages share can do on one of them: then the side that stays on the
 * page wins, the same inward flip registration rows get at every page edge.
 *
 * `system` (07-01, extended 07-02) defaults to `"imperial"` and is passed straight through to both
 * `stripRegistrationLines` and `stripMarkSegments` — same load-bearing reason as every other
 * defaulted `system` parameter in this file: the frozen characterisation pins call this with no
 * fourth argument and must keep getting back a byte-identical result.
 */
export function stripLabelRows(
  layout: StripLayout,
  marks: TemplateMarks,
  geometry: OutlineGeometry,
  system: UnitsSystem = "imperial",
): StripLabelRow[] {
  const lines = stripRegistrationLines(layout, geometry, system);
  const segments = stripMarkSegments(layout, marks, geometry, system);
  const gap = STRIP_LABEL_INTERIOR_GAP_MM;

  const rows: StripLabelRow[] = [];
  const byPage = new Map<number, StripLabelRow[]>();

  const place = (row: StripLabelRow) => {
    rows.push(row);
    const list = byPage.get(row.pageIndex);
    if (list) list.push(row);
    else byPage.set(row.pageIndex, [row]);
  };

  // Registration rows first and pinned — every mark row's de-collision check sees the full set.
  for (const line of lines) {
    const baselineStation = mm(line.edge === "nose" ? line.station - gap : line.station + gap);
    place({ pageIndex: line.pageIndex, kind: "registration", baselineStation, text: line.label });
  }

  for (const segment of segments) {
    const above = segment.station + gap; // the default: "just above its tick"
    const below = segment.station - gap;
    const existing = byPage.get(segment.pageIndex) ?? [];

    // Push a candidate baseline away from every row it currently sits too close to, walking
    // outward (in the given direction) from whichever offending row is nearest, until nothing on
    // the page sits within STRIP_LABEL_MIN_SEPARATION_MM of it. Bounded iteration count: there are
    // only ever a handful of rows on one page (two registration lines plus a few marks), so this
    // settles in well under the cap; the cap itself only guards against a pathological input ever
    // looping forever.
    const settle = (start: number, direction: 1 | -1): number => {
      let candidate = start;
      for (let i = 0; i < 20; i++) {
        const colliding = existing.filter(
          (row) => Math.abs(row.baselineStation - candidate) < STRIP_LABEL_MIN_SEPARATION_MM,
        );
        if (colliding.length === 0) return candidate;
        const nearest = colliding.reduce((closest, row) =>
          Math.abs(row.baselineStation - candidate) < Math.abs(closest.baselineStation - candidate) ? row : closest,
        );
        candidate = nearest.baselineStation + direction * STRIP_LABEL_MIN_SEPARATION_MM;
      }
      return candidate;
    };

    const settledAbove = settle(above, 1);
    const settledBelow = settle(below, -1);
    // A row must print on its own page. A tick within the interior gap of a page's top or bottom
    // edge — a mark inside the half-inch overlap two pages share lands there on one of them — has
    // its default "just above" baseline past the edge, so when exactly one side stays on the page
    // that side wins: the same inward flip registration rows get at every page edge. The epsilon
    // is float slack only, never a placement tolerance.
    const page = layout.pages[segment.pageIndex];
    const onPage = (station: number) =>
      station >= page.stationRange[0] - 1e-6 && station <= page.stationRange[1] + 1e-6;
    const aboveFits = onPage(settledAbove);
    const belowFits = onPage(settledBelow);
    let baselineStation: number;
    if (aboveFits !== belowFits) {
      baselineStation = aboveFits ? settledAbove : settledBelow;
    } else {
      // Both fit (the usual case): keep whichever side needed the smaller total nudge away from
      // the tick's own natural position — the side "further from the row it collides with" per
      // <design_decision>, without travelling further than necessary once it IS clear.
      baselineStation = Math.abs(settledBelow - below) < Math.abs(settledAbove - above) ? settledBelow : settledAbove;
    }

    place({ pageIndex: segment.pageIndex, kind: "mark", baselineStation: mm(baselineStation), text: segment.label });
  }

  return rows;
}

/** Where one piece of strip furniture goes — its own nose-most (top) station edge, its own left
 * edge measured out from the stringer, and which page of the strip carries it. Mirrors
 * `NameBlockPlacement`'s own shape, plus `pageIndex`: the scale square's is always 0 (locked
 * founder decision), but the name block's placement scan (`stripFurniture`, below) can move the
 * block to a later page when a narrow nose won't hold it on page 1, so the field can't be
 * assumed. */
export interface StripFurniturePlacement {
  pageIndex: number;
  topStation: Mm;
  halfWidthStart: Mm;
}

/** The strip's two pieces of fixed furniture. Named for what each one is, not for where it lives —
 * after quick task 260902-kon the name block is no longer guaranteed to be page-0 furniture, and
 * this repo does not leave a name lying about what the thing is. */
export interface StripFurniture {
  /** Anchored to page 1's own printable top-right corner — the blank paper outside the nose taper
   * — by locked founder decision ("the 2in box is good," quick task 260902-kon). `pageIndex` is
   * always 0 and the two lines of arithmetic below are deliberately untouched by that task. */
  scaleSquare: StripFurniturePlacement;
  /** Scanned into the first station band, on the first page, that sits fully inside the outline
   * and clears that page's own registration-overlap band, every label row on it, and the
   * numeral's own station (`stripFurniture`'s own doc comment has the full rule). Supersedes quick
   * task 260902-cj5's decision to anchor this to the same outboard corner as the scale square, on
   * the founder's instruction: the printed template is cut out along the outline curve, so
   * anything outboard of it is offcut, and the board's own name and dims should not be thrown away
   * with the offcut. */
  nameBlock: StripFurniturePlacement;
}

/** True when the station band `[bottom, top]` clears an exclusion zone of `gap` millimetres on
 * either side of `center` — the one shape behind both the label-row and the numeral exclusions
 * `scanPagesForNameBlock` applies to a candidate band. `gap` is a MINIMUM separation, so a band
 * sitting exactly `gap` away (top exactly at `center - gap`, or bottom exactly at `center + gap`)
 * already clears it — the comparisons are inclusive, not strict. */
function bandClearsExclusionZone(top: number, bottom: number, center: number, gap: number): boolean {
  return top <= center - gap || bottom >= center + gap;
}

/**
 * Scans the strip's pages nose-to-tail for the first station band, on the first page, that holds
 * the board name + dims block fully inside the outline — clearing `clearanceMm` of daylight past
 * BOTH the stringer (inboard) and the curve (outboard, quick task 260903-18d — "give the 4mm of
 * clearance on both template prints") — while clearing whichever furniture constraints
 * `requireFurnitureClearance` asks for. One function serves the first two of `stripFurniture`'s
 * three fallback tiers: Tier 1 calls it with `requireFurnitureClearance: true` (containment plus
 * label-row and numeral clearance); Tier 2 calls it again with `false` (containment only), reached
 * only when no page satisfies Tier 1 — unreachable for any board the outline editor can produce.
 *
 * Within a page, the left edge is the greater of zero and the page's own left printable edge, plus
 * `clearanceMm` — on a page whose own slid window still reaches the stringer (the common case),
 * that resolves to exactly `clearanceMm` off the true stringer; on a page that doesn't reach it,
 * the box stays `clearanceMm` off wherever the page's own printable window starts instead, never
 * closer to the true stringer than that (`design_decision` §2 of quick task 260902-kon). The
 * required half-width the box's station band must clear over its whole height is
 * `leftEdge + boxWidthMm + clearanceMm` — the box's own left edge, its width, and a second
 * `clearanceMm` reserved past the box's right (outboard) edge, so the outline curve keeps the same
 * daylight there that the stringer side already gets. That trailing clearance term belongs only to
 * this outline-containment check — the separate paper-fit guard just below, which asks only
 * whether the box's own drawn footprint fits the page at all, is deliberately NOT widened by it
 * (`design_decision` §2 of quick task 260903-18d's plan: folding it in would skip a page for want
 * of 4mm of paper that nothing is ever drawn on). The search floor and ceiling reserve
 * `layout.overlap` on whichever of the page's own station edges border a neighbouring page — the
 * same shared duplicate-content strip a registration line and its label already keep clear of, so
 * furniture never belongs there either (`design_decision` §1 of quick task 260902-kon) — and the
 * ceiling is clamped to the board's own length.
 */
function scanPagesForNameBlock(
  layout: StripLayout,
  geometry: OutlineGeometry,
  labelRows: StripLabelRow[],
  boxWidthMm: number,
  boxHeightMm: number,
  clearanceMm: number,
  requireFurnitureClearance: boolean,
): StripFurniturePlacement | undefined {
  for (const page of layout.pages) {
    const leftEdge = Math.max(0, page.halfWidthRange[0]) + clearanceMm;
    // The box's own drawn footprint — used ONLY by the paper-fit guard immediately below, which
    // compares it against the page's own printable right edge, never against the outline curve.
    // Named separately from `requiredHalfWidth` below so the two quantities can never be merged by
    // accident: the outboard clearance term is a property of the curve-containment check alone
    // (`design_decision` §2 of quick task 260903-18d's plan).
    const boxFootprintRightEdge = leftEdge + boxWidthMm;
    if (boxFootprintRightEdge > page.halfWidthRange[1]) continue; // this page can't hold the box at full width at all

    // The curve-containment requirement: the box's own left edge, its width, and a second
    // clearanceMm past its outboard edge, so the curve keeps the same daylight past the box that
    // the stringer already keeps before it (quick task 260903-18d — "give the 4mm of clearance on
    // both template prints"). Written out from `leftEdge` again (rather than reused from
    // `boxFootprintRightEdge` above) so this expression reads as one rule with
    // `nameBlockPlacement`'s own `clearanceMm + boxWidthMm + clearanceMm`, not as an
    // implementation detail of the paper-fit guard.
    const requiredHalfWidth = leftEdge + boxWidthMm + clearanceMm;

    const hasNosewardNeighbor = page.index > 0;
    const hasTailwardNeighbor = page.index < layout.pages.length - 1;
    const floor = page.stationRange[0] + (hasTailwardNeighbor ? layout.overlap : 0);
    const ceiling = Math.min(page.stationRange[1] - (hasNosewardNeighbor ? layout.overlap : 0), geometry.length);

    const pageRows = requireFurnitureClearance ? labelRows.filter((row) => row.pageIndex === page.index) : [];

    for (let candidate = ceiling; candidate - boxHeightMm >= floor; candidate -= NAME_BLOCK_SEARCH_STEP_MM) {
      const bottom = candidate - boxHeightMm;

      if (requireFurnitureClearance) {
        const clearsRows = pageRows.every((row) =>
          bandClearsExclusionZone(candidate, bottom, row.baselineStation, STRIP_FURNITURE_ROW_GAP_MM),
        );
        if (!clearsRows) continue;

        const clearsNumeral = bandClearsExclusionZone(
          candidate,
          bottom,
          page.pageNumberStation,
          STRIP_FURNITURE_NUMERAL_GAP_MM,
        );
        if (!clearsNumeral) continue;
      }

      if (minHalfWidthOverStationSpan(geometry, candidate, bottom) >= requiredHalfWidth) {
        return { pageIndex: page.index, topStation: mm(candidate), halfWidthStart: mm(leftEdge) };
      }
    }
  }
  return undefined;
}

/**
 * Places the strip's two pieces of fixed furniture (see `StripFurniture`'s own doc comment for
 * what each one is and why).
 *
 * The scale square's two lines of arithmetic are exactly what they were before quick task
 * 260902-kon — anchored to page 1's own printable top-right corner, `pageIndex` fixed at 0 —
 * because the founder reviewed the rendered strip and ruled the 2in box is good exactly where it
 * is.
 *
 * The name block is placed by a three-tier fallback (`design_decision` §3), so the function is
 * total and never throws:
 * - **Tier 1**: `scanPagesForNameBlock` with every constraint — inside the outline over the box's
 *   whole height, clear of the page's own registration-overlap band, clear of every label row on
 *   that page by `STRIP_FURNITURE_ROW_GAP_MM`, and clear of the numeral's own station by
 *   `STRIP_FURNITURE_NUMERAL_GAP_MM`. This tier finds a home for every preset at both paper sizes,
 *   and for a legal needle-nosed board on a later page of the same template.
 * - **Tier 2**: the same scan with the label-row and numeral clearances dropped, keeping the one
 *   constraint that never relaxes — the block still lands fully inside the outline, clear of the
 *   curve by `NAME_BOX_CLEARANCE_MM` on its outboard edge as well as its inboard one (quick task
 *   260903-18d). Unreachable for any board the outline editor can produce: the widepoint's own
 *   minimum half-width (`WIDEPOINT_WIDTH_RANGE_IN.min`, 16in full width, 203.2mm half-width) is
 *   always comfortably clear of the required half-width, which after this task's two-sided
 *   clearance change rises from 78mm to 82mm (`NAME_BOX_CLEARANCE_MM` x2 + `NAME_BOX_WIDTH_MM` =
 *   4 + 74 + 4) — so a fitting band always exists somewhere on the strip.
 * - **Tier 3**: page 0's own deepest searchable band, mirroring `nameBlockPlacement`'s own fallback
 *   posture for the tiled template. Also unreachable for any real board; it exists only so this
 *   function has a defined answer for every input.
 */
export function stripFurniture(
  layout: StripLayout,
  geometry: OutlineGeometry,
  labelRows: StripLabelRow[],
  sizes: {
    scaleSquareMm: number;
    nameBoxWidthMm: number;
    nameBoxHeightMm: number;
  },
  clearanceMm: number = NAME_BOX_CLEARANCE_MM,
): StripFurniture {
  const page0 = layout.pages[0];
  const rightEdge = page0.halfWidthRange[1];
  const topEdge = page0.stationRange[1];

  const scaleSquare: StripFurniturePlacement = {
    pageIndex: 0,
    topStation: mm(topEdge),
    halfWidthStart: mm(rightEdge - sizes.scaleSquareMm),
  };

  let nameBlock = scanPagesForNameBlock(
    layout,
    geometry,
    labelRows,
    sizes.nameBoxWidthMm,
    sizes.nameBoxHeightMm,
    clearanceMm,
    true,
  );
  if (!nameBlock) {
    // Tier 2 — unreachable for any board the outline editor can produce; see this function's own
    // doc comment.
    nameBlock = scanPagesForNameBlock(
      layout,
      geometry,
      labelRows,
      sizes.nameBoxWidthMm,
      sizes.nameBoxHeightMm,
      clearanceMm,
      false,
    );
  }
  if (!nameBlock) {
    // Tier 3 — also unreachable for any real board; mirrors `nameBlockPlacement`'s own deepest-band
    // fallback so this function always returns a defined answer.
    const leftEdge = Math.max(0, page0.halfWidthRange[0]) + clearanceMm;
    const hasTailwardNeighbor = layout.pages.length > 1;
    const floor = page0.stationRange[0] + (hasTailwardNeighbor ? layout.overlap : 0);
    const ceiling = Math.min(page0.stationRange[1], geometry.length);
    const fallbackTop = Math.min(floor + sizes.nameBoxHeightMm, ceiling);
    nameBlock = { pageIndex: 0, topStation: mm(fallbackTop), halfWidthStart: mm(leftEdge) };
  }

  return { scaleSquare, nameBlock };
}

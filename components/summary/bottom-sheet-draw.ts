/**
 * The pure pieces of the Bottom Contours page's two drawings — what `bottom-contours-sheet.tsx` used to work out inside its
 * components, moved here unchanged so the page's printed description (`components/print-sheets/drawings/bottom-top-view.ts`
 * and `bottom-section.ts`) and today's on-screen page read the very same answers: where the board's outline, shade, contour
 * lines, pencil lines and fins fall on the top view, which labels stand on its two rails, and where each gauge's value stands on
 * a cross-section.
 *
 * Everything here is in the pictures' own dots (a 660-dot-wide top view, a 650- or 322-dot-wide section), never millimetres on
 * paper; the page description scales them into its boxes. Every shape is `lib/geometry/bottom-draw.ts`'s and every number goes
 * through `lib/geometry/units.ts` / `measure-display.ts` (CLAUDE.md Rules 1 and 2). Nothing here draws.
 *
 * Pure: no React, no browser.
 */
import { BOTTOM_COPY, bottomDepthCell, layoutMarkColumnName } from "@/components/bottom/bottom-copy";
import type { BottomBoard, BottomDataRow, ResolvedBottom } from "@/lib/geometry/bottom";
import {
  bottomContourLines,
  bottomFinLines,
  bottomPencilLines,
  bottomShadeBands,
  placeRailLabels,
  polylinesPathData,
  shadePathData,
  topViewFrame,
  topViewMarks,
  topViewX,
  topViewY,
  type BoardToDrawing,
  type FinLine,
  type Gauge,
  type PlacedRailLabel,
  type RailMark,
  type SectionDrawing,
  type TopViewFrame,
} from "@/lib/geometry/bottom-draw";
import { BOTTOM_PRINT_CHANNELS, BOTTOM_PRINT_SECTION, type BottomPrintCut } from "@/lib/geometry/bottom-print";
import type { FinPlacementResult } from "@/lib/geometry/fins";
import { columnUnitSuffix, formatDimBare, formatMark, formatMarkBare } from "@/lib/geometry/measure-display";
import type { OutlineGeometry } from "@/lib/geometry/outline";
import { silhouette } from "@/lib/geometry/screen-tiles";
import { mm, type UnitsSystem } from "@/lib/geometry/units";
import {
  BOTTOM_SECTION_BOX,
  BOTTOM_TOP_VIEW,
  bottomSheetStationsLine,
  bottomTopViewBox,
  placeSheetGaugeLabels,
  type BottomSheetLayout,
  type SheetGaugeLabel,
} from "./bottom-sheet-fit";

/** The page's own few words — everything else on it is the BOTTOM screen's wording or the GUIDE's. */
export const BOTTOM_SHEET_COPY = {
  /** Before a section's gauge readings. */
  atTheDeepest: "At the deepest:",
  /** The How to shape box's caption — the GUIDE cards' own heading. */
  howToShape: "How to shape",
  /** The page mark's title for the page, for the tables' own sheet, and for the two sheets of a board too long for one. */
  pageTitle: "Bottom Contours",
  tablesPageTitle: "Bottom Contours · Tables",
  depthsPageTitle: "Bottom Contours · Depths",
  marksPageTitle: "Bottom Contours · Layout Marks",
  /** The page mark's title for the tables' notes when they take the sheet after the tables (quick 261114-l6s). */
  notesPageTitle: "Bottom Contours · Reading the Tables",
} as const;

/**
 * The drawings' words, in the pictures' own dots: a name 10, a value 11.5 — a touch over the BOTTOM screen's 9 and 11,
 * because paper is read at arm's length in a shaping bay and a picture's dots print close to one for one here.
 */
export const BOTTOM_SHEET_LABEL_DOTS = 10;
export const BOTTOM_SHEET_VALUE_DOTS = 11.5;
/** The first line of gauge values sits this many dots under the straightedge (`sectionGauges`' own 2 + 13). */
export const BOTTOM_SHEET_GAUGE_LINE_ONE = 15;
/** Where `HEIGHT ×4` sits on a section, in the picture's own dots: above the slab's break line, which peaks 11 dots
 * down in the shortest box. */
export const BOTTOM_SHEET_HEIGHT_LABEL_BASELINE = 8;
/** The shade's strength per 1/32" level, as on the screen's top view. */
export const BOTTOM_SHEET_SHADE_OPACITY = 0.04;

/**
 * A label's width in dots, for keeping two labels apart (`placeRailLabels`) — the screen's own estimate, 6.4 dots a
 * letter of a spaced capital name at 9 dots and 6.2 a figure at 11, scaled to this page's sizes; never a browser
 * measurement, so every paint and every printer lays the labels out the same way.
 */
export function bottomSheetLabelWidth(name: string, value: string): number {
  return name.length * 6.4 * (BOTTOM_SHEET_LABEL_DOTS / 9) + (value.length + 1) * 6.2 * (BOTTOM_SHEET_VALUE_DOTS / 11);
}

/** A cut's row name under the board. */
export function bottomSheetRowName(cut: BottomPrintCut): string {
  return (cut.key === "channels" ? BOTTOM_PRINT_CHANNELS : BOTTOM_PRINT_SECTION[cut.key]).toUpperCase();
}

/** A gauge reading in the screen's own words: `1/4" at the stringer`, `3/8" in the channel`. */
export function bottomGaugeWords(gauge: Gauge, system: UnitsSystem): string {
  const value = formatMark(gauge.value, system);
  switch (gauge.kind) {
    case "stringer":
      return BOTTOM_COPY.gaugeAtStringer(value);
    case "railLift":
      return BOTTOM_COPY.gaugeRailLift(value);
    case "stringerLeft":
      return BOTTOM_COPY.gaugeStringerLeft(value);
    case "channel":
      return BOTTOM_COPY.gaugeInChannel(value);
    case "trough":
      return BOTTOM_COPY.gaugeInTrough(value);
  }
}

/** One cut's row under the board: the cut, the top view's lower-rail marks for it, where each is ticked and how its labels stand. */
export interface BottomTopViewRow {
  cut: BottomPrintCut;
  lower: NonNullable<ReturnType<typeof topViewMarks>["lower"]>;
  /** Each mark's tick, across the picture in dots. */
  xs: number[];
  /** The marks' name labels placed clear of each other (`placeRailLabels`), a value's room counted in. */
  placed: PlacedRailLabel[];
}

/** Everything the top view draws, worked out once, in the picture's dots. */
export interface BottomTopViewPlan {
  /** The picture's box: the board's room, where the rows start, the part of the picture the page shows. */
  box: ReturnType<typeof bottomTopViewBox>;
  frame: TopViewFrame;
  /** A station's x and a distance across's y, in the picture's dots (the board's gutter at the left). */
  X: (station: number) => number;
  Y: (across: number) => number;
  /** Path data for the board's outline, the shade (one path a 1/32" level), the contour lines (one a 1/16"), and the pencil lines. */
  paths: {
    board: string;
    shade: { index: number; d: string }[];
    contours: { index: number; d: string }[];
    pencil: { key: string; kind: string; d: string }[];
  };
  fins: FinLine[];
  /** The marks above the board (the wide point and the front fins) and their labels placed. */
  upperMarks: RailMark[];
  upper: PlacedRailLabel[];
  /** Where the upper labels' baseline stands. */
  yRail: number;
  rows: BottomTopViewRow[];
  /** The board's half width at a station, in board millimetres. */
  edgeAt: (station: number) => number;
}

/**
 * The bottom from above, worked out in the picture's own dots (the page's `TopView`'s own arithmetic, moved here unchanged):
 * the board's room is the layout's (quick 261125-v2j), the shade and lines are `bottom-draw.ts`'s, every pencil line is drawn
 * alike (no cut is "live" on paper), and each cut gets one lower row taped from its own nearest tip.
 */
export function bottomTopViewPlan(input: {
  board: BottomBoard;
  resolved: ResolvedBottom;
  outlineGeometry: OutlineGeometry;
  finPlacement: Pick<FinPlacementResult, "marks">;
  system: UnitsSystem;
  layout: Pick<BottomSheetLayout, "cuts" | "topViewRoom">;
}): BottomTopViewPlan {
  const { board, resolved, outlineGeometry, finPlacement, system, layout } = input;
  const cuts = layout.cuts;
  // The board's room is the layout's (quick 261125-v2j): the room the fit rule counted, a few dots under the natural
  // room only on a page whose own parts would otherwise run over the sheet.
  const box = bottomTopViewBox(board, cuts.length, layout.topViewRoom);
  const frame = topViewFrame(board, box.boardBoxWidth, box.frameHeight);
  // The board's millimetres to this picture's dots: the screen's own frame, read in dots and set right of the gutter.
  const X = (station: number) => BOTTOM_TOP_VIEW.gutter + topViewX(frame, station) / frame.px;
  const Y = (across: number) => topViewY(frame, across) / frame.px;
  const map: BoardToDrawing = (s, y) => ({
    x: BOTTOM_TOP_VIEW.gutter + topViewX(frame, s) / frame.px,
    y: topViewY(frame, y) / frame.px,
  });
  const edge = silhouette(outlineGeometry).map(({ station: s, w }) => [s, w] as const);
  const paths = {
    board: `${polylinesPathData([edge], map)}Z`,
    shade: bottomShadeBands(resolved, board).map((level) => ({ index: level.index, d: shadePathData(level.rects, map) })),
    contours: bottomContourLines(resolved, board).map((level) => ({ index: level.index, d: polylinesPathData(level.lines, map) })),
    // No cut is "live" on paper: every pencil line is drawn alike.
    pencil: bottomPencilLines(resolved, board, null).map((line) => ({
      key: `${line.column}:${line.kind}`,
      kind: line.kind,
      d: polylinesPathData(line.runs, map),
    })),
  };
  const fins = bottomFinLines(finPlacement);
  const upperMarks = topViewMarks(board, resolved, null, finPlacement, system).upper;
  // Each cut's Start, Deepest and End, taped from its own nearest tip — the screen's lower rail, once per cut.
  const rows: BottomTopViewRow[] = cuts.flatMap((cut) => {
    const lower = topViewMarks(board, resolved, cut.key, finPlacement, system).lower;
    if (!lower) return [];
    const xs = lower.marks.map((m) => X(m.station));
    const placed = placeRailLabels(
      lower.marks.map((m, i) => ({ x: xs[i] - BOTTOM_TOP_VIEW.gutter, text: m.name })),
      box.boardBoxWidth,
      (text) => bottomSheetLabelWidth(text, lower.marks.find((m) => m.name === text)!.value),
    );
    return [{ cut, lower, xs, placed }];
  });
  const yRail = frame.padTop / frame.px - 6;
  const upper = placeRailLabels(
    upperMarks.map((m) => ({ x: X(m.station) - BOTTOM_TOP_VIEW.gutter, text: `${m.name} · ${m.value}` })),
    box.boardBoxWidth,
    (text) => bottomSheetLabelWidth(text, ""),
  );
  return { box, frame, X, Y, paths, fins, upperMarks, upper, yRail, rows, edgeAt: (station) => board.railAt(mm(station)) };
}

/** What stands under and on one cross-section: the stations in words, the readings in words, and each gauge value placed clear. */
export interface BottomSectionLabels {
  stationsLine: string;
  readings: string[];
  /** Each gauge label's value where it stands clear (picture dots), or null when it reads in the words alone. */
  values: SheetGaugeLabel[];
}

/**
 * The words around a cross-section (the page's `SectionFigure`'s own arithmetic, moved here unchanged): the cut's three
 * stations in words, the gauge readings in words (each once), and each gauge value settled where it stands clear in this box
 * (`placeSheetGaugeLabels`): the screen's own place first, else the number alone beside its tick, else the words alone.
 */
export function bottomSectionLabels(input: {
  cut: BottomPrintCut;
  lone: boolean;
  drawing: SectionDrawing;
  gauges: Gauge[];
  resolved: ResolvedBottom;
  board: BottomBoard;
  system: UnitsSystem;
}): BottomSectionLabels {
  const { cut, lone, drawing, gauges, resolved, board, system } = input;
  const box = lone ? BOTTOM_SECTION_BOX.lone : BOTTOM_SECTION_BOX.pair;
  // The drawing is worked out in the screen's units (1000 across); one dot is `px` of them.
  const dot = 1 / drawing.px;
  const spec = cut.key === "channels" ? resolved.channels : resolved[cut.key];
  const stationsLine = bottomSheetStationsLine(cut.key, { start: spec.start, deepest: spec.deepest, end: spec.end }, board, system);
  const readings = [...new Set(gauges.map((gauge) => bottomGaugeWords(gauge, system)))];
  const inputs = gauges.flatMap((gauge) => {
    const bare = formatMark(gauge.value, system);
    return gauge.labels.map((label) => ({
      x: label.x * dot,
      y: label.y * dot,
      anchor: label.anchor,
      text: label.words ? bottomGaugeWords(gauge, system) : bare,
      bare,
      tickX: gauge.lines.reduce((near, line) => (Math.abs(line.x - label.x) < Math.abs(near - label.x) ? line.x : near), gauge.lines[0].x) * dot,
    }));
  });
  const lineOne = drawing.y0 * dot + BOTTOM_SHEET_GAUGE_LINE_ONE;
  const values = placeSheetGaugeLabels(inputs, { width: box.width, height: drawing.height * dot }, lineOne, BOTTOM_SHEET_VALUE_DOTS);
  return { stationsLine, readings, values };
}

/** DATA's own row label (`components/bottom/bottom-data.tsx`); the depth cells are DATA's one function, `bottomDepthCell`. */
export function bottomSheetRowLabel(row: BottomDataRow, system: UnitsSystem): string {
  if (row.label === "tail") return BOTTOM_COPY.rowTail;
  if (row.label === "nose") return BOTTOM_COPY.rowNoseTip;
  return formatDimBare(row.station, system);
}

/** One table of the page as words: its heading words (the station column first) and each row's cells (the station first). */
export interface BottomTableText {
  head: string[];
  rows: {
    cells: string[];
    /** A row a shaper measures from — within reach of the wide point and the front fins — prints in full ink. */
    reference: boolean;
  }[];
}

/** The depths under a straightedge: DATA's first table, every word and number the page prints in it. */
export function bottomDepthsTableText(layout: Pick<BottomSheetLayout, "dataRows">, system: UnitsSystem): BottomTableText {
  const columns = BOTTOM_COPY.depthsColumns;
  return {
    head: [
      `${columns.station}${columnUnitSuffix("dim", system)}`,
      `${columns.width}${columnUnitSuffix("dim", system)}`,
      `${columns.deepest}${columnUnitSuffix("mark", system)}`,
      `${columns.railLift}${columnUnitSuffix("mark", system)}`,
      `${columns.stringerLeft}${columnUnitSuffix("mark", system)}`,
    ],
    rows: layout.dataRows.map((row) => ({
      reference: row.reference !== null,
      cells: [
        bottomSheetRowLabel(row, system),
        row.width === null ? BOTTOM_COPY.emptyCell : formatDimBare(row.width, system),
        bottomDepthCell(row.deepest, system),
        bottomDepthCell(row.railLift, system),
        row.stringerLeft === null ? BOTTOM_COPY.emptyCell : formatMarkBare(row.stringerLeft, system),
      ],
    })),
  };
}

/**
 * The layout marks off the stringer: DATA's second table, a column for each line a shaper rules. Its heading is
 * `Layout marks · off the stringer` (with `(mm)` in Metric): the name is the box's caption, the rest sits opposite it.
 */
export function bottomMarksTableText(
  layout: Pick<BottomSheetLayout, "dataRows" | "marks">,
  system: UnitsSystem,
): BottomTableText & { caption: string; captionRight: string } {
  const [caption, ...rest] = BOTTOM_COPY.marksHeading(system === "metric").split(" · ");
  return {
    caption,
    captionRight: rest.join(" · "),
    head: [`${BOTTOM_COPY.depthsColumns.station}${columnUnitSuffix("dim", system)}`, ...layout.marks.columns.map((column) => layoutMarkColumnName(column))],
    rows: layout.marks.rows.map((markRow, r) => {
      const row = layout.dataRows[r];
      return {
        reference: row.reference !== null,
        cells: [
          bottomSheetRowLabel(row, system),
          ...markRow.cells.map((value) => (value === null ? BOTTOM_COPY.emptyCell : formatMarkBare(value, system))),
        ],
      };
    }),
  };
}

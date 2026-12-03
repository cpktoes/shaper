/**
 * The plan and side reference figure ("Turning Marks Into Rail Bands") as page-description items, placed in a box on the paper.
 *
 * It is the figure the RAILS screen's INSTRUCTIONS tab draws, laid out the way the Rail Band Instructions sheet prints it: a card
 * (a rounded box) holding the drawing at the left — the example board from above (its picture, with the shaper's ticked plan
 * lines over it), the three station labels, the example board from the side (its ticked side lines) and the taper note — and, in
 * the blank paper beside it, a key that names every ticked line with its swatch, in the legend's own order. The drawing is as
 * tall as the card's inside allows, up to the prototype's own size, with its width following from its shape; the key only draws
 * when the card's inside is wide enough for it (below that the drawing is centred alone).
 *
 * Every figure of the drawing's shape (its four columns, the label and note places, the size cap, the key's sizes) is
 * `components/rails/rail-plan-side-frame.ts`, which the screen's figure reads too; the paths, their colours, widths and dashes are
 * `rail-reference-paths.ts`; the card's own sizes are `ORDER_FORM_LAYOUT.instructionsPage.figure`. Nothing here is a second copy.
 *
 * Pure: no React, no browser.
 */
import {
  FIGURE_COLUMNS,
  FIGURE_CONTENT_WIDTH,
  FIGURE_GAP,
  FIGURE_HEIGHT,
  KEY_FONT_SIZE_PX,
  KEY_GAP_PX,
  KEY_LINE_HEIGHT,
  KEY_ROW_MIN_WIDTH_PX,
  LABEL_FONT_CQW,
  NOTE_LINE_HEIGHT,
  NOTE_TOP_PERCENT,
  RAIL_REFERENCE_LEGEND,
  STATION_LABEL_TOP_PERCENT,
  taperNoteLines,
} from "@/components/rails/rail-plan-side-frame";
import {
  PLAN_REF_IMAGE_SRC,
  PLAN_REF_PATHS,
  PLAN_REF_VIEWBOX,
  REF_DASH_PX,
  REF_GROUP_COLORS,
  REF_GROUP_DEFAULT_WIDTH,
  REF_GROUP_WIDTHS,
  SIDE_REF_PATHS,
  SIDE_REF_VIEWBOX,
  type RailReferenceGroup,
  type RailReferencePath,
} from "@/components/rails/rail-reference-paths";
import { stationLabel } from "@/lib/geometry/measure-display";
import type { UnitsSystem } from "@/lib/geometry/units";
import { baselineBelowLineTopMm, lineHeightMm } from "../browser-text-line";
import { DOT_MM, ORDER_FORM_LAYOUT } from "../order-form-layout";
import { boxItem, textItem, type SheetItem } from "../sheet-page";
import { circlePath, parsePath } from "../sheet-path";
import { mmToPoints, wrapAtSpaces } from "../sheet-text";

const L = ORDER_FORM_LAYOUT;
const F = L.instructionsPage.figure;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RailPlanSideDrawing {
  items: SheetItem[];
  /** The drawing's own box (the board from above, the labels, the board from the side and the note), inside the card. */
  drawing: Rect;
  /** The key's box beside the drawing, or null when the key is not drawn (no line ticked, or no room). */
  key: Rect | null;
  /** The ticked lines' names as the key lists them, in the legend's own order. */
  keyNames: string[];
  /** The taper note's three lines, as drawn. */
  note: string[];
}

/** A viewBox string (`"minX minY width height"`) as numbers. */
function viewBox(text: string): { minX: number; minY: number; w: number; h: number } {
  const [minX, minY, w, h] = text.trim().split(/\s+/).map(Number);
  return { minX, minY, w, h };
}

/** What a path's own user units are worth on paper, for a stroke's width and a dash: the mean of the two scales (the figure stretches a view box to its column). */
function unitMm(scaleX: number, scaleY: number): number {
  return (scaleX + scaleY) / 2;
}

/** One ported path array drawn into a column, filtered by the ticked lines (the side view's own board outline is never gated). */
function referencePaths(paths: RailReferencePath[], view: string, column: Rect, visible: ReadonlySet<RailReferenceGroup>, part: string): SheetItem[] {
  const vb = viewBox(view);
  const scaleX = column.w / vb.w;
  const scaleY = column.h / vb.h;
  const placement = { scaleX, scaleY, offsetX: column.x - vb.minX * scaleX, offsetY: column.y - vb.minY * scaleY };
  const unit = unitMm(scaleX, scaleY);
  return paths
    .filter((p) => p.group === "black" || visible.has(p.group))
    .map((p): SheetItem => {
      const dash = REF_DASH_PX[p.dash];
      return {
        kind: "path",
        d: parsePath(p.d, placement),
        stroke: p.group === "black" ? L.palette.ink : REF_GROUP_COLORS[p.group],
        strokeMm: Number(REF_GROUP_WIDTHS[p.group] ?? REF_GROUP_DEFAULT_WIDTH) * unit,
        dash: dash && dash !== "none" ? dash.split(" ").map((n) => Number(n) * unit) : undefined,
        part,
      };
    });
}

/**
 * The figure in `card` (its outer box, border and padding included), drawn for the lines in `visibleGroups` and the shaper's
 * `system`. The legend's order decides the key's order whatever order the lines were ticked in.
 */
export function drawRailPlanSide(card: Rect, visibleGroups: readonly RailReferenceGroup[], system: UnitsSystem): RailPlanSideDrawing {
  const visible = new Set(visibleGroups);
  const chrome = F.cardBorderMm + F.cardPaddingMm;
  const inner: Rect = { x: card.x + chrome, y: card.y + chrome, w: card.w - 2 * chrome, h: card.h - 2 * chrome };

  // The drawing: as tall as the inside, its width following from its shape, never wider than the inside.
  const shape = FIGURE_CONTENT_WIDTH / FIGURE_HEIGHT;
  const drawingH = inner.h;
  const drawingW = Math.min(drawingH * shape, inner.w);
  const keyEntries = RAIL_REFERENCE_LEGEND.filter((entry) => visible.has(entry.key));
  // The key turns on only when the inside is wide enough for the drawing, the gap and a key column (the screen's own container query).
  const keyShown = keyEntries.length > 0 && inner.w / DOT_MM >= KEY_ROW_MIN_WIDTH_PX;
  const keyGapMm = KEY_GAP_PX * DOT_MM;
  // With the key the drawing stands flush left and the key takes the rest; alone, the drawing is centred.
  const drawingX = keyShown ? inner.x : inner.x + (inner.w - drawingW) / 2;
  const drawing: Rect = { x: drawingX, y: inner.y, w: drawingW, h: drawingH };

  const items: SheetItem[] = [
    boxItem({
      x: card.x + F.cardBorderMm / 2,
      y: card.y + F.cardBorderMm / 2,
      w: card.w - F.cardBorderMm,
      h: card.h - F.cardBorderMm,
      strokeMm: F.cardBorderMm,
      stroke: L.palette.ruleFaint,
      fill: L.palette.paper,
      radiusMm: F.cardRadiusMm,
      part: "rail-figure-card",
    }),
  ];

  // The four columns, each a share of the drawing's width; the gaps between them are the same share too.
  const share = (units: number) => (units / FIGURE_CONTENT_WIDTH) * drawing.w;
  const gap = share(FIGURE_GAP);
  const planX = drawing.x;
  const labelX = planX + share(FIGURE_COLUMNS.plan) + gap;
  const sideX = labelX + share(FIGURE_COLUMNS.label) + gap;
  const noteX = sideX + share(FIGURE_COLUMNS.side) + gap;
  const planCol: Rect = { x: planX, y: drawing.y, w: share(FIGURE_COLUMNS.plan), h: drawing.h };
  const labelCol: Rect = { x: labelX, y: drawing.y, w: share(FIGURE_COLUMNS.label), h: drawing.h };
  const sideCol: Rect = { x: sideX, y: drawing.y, w: share(FIGURE_COLUMNS.side), h: drawing.h };

  // The board from above: its picture, then the ticked plan lines over it.
  items.push({ kind: "image", src: PLAN_REF_IMAGE_SRC, ...planCol, part: "rail-figure-plan-image" });
  items.push(...referencePaths(PLAN_REF_PATHS, PLAN_REF_VIEWBOX, planCol, visible, "rail-figure-plan-line"));

  // The labels' type: a share of the drawing's width, held between the floor and ceiling.
  const labelMm = Math.min(F.labelFontMm.max, Math.max(F.labelFontMm.min, drawing.w * (LABEL_FONT_CQW / 100)));
  const labelPt = mmToPoints(labelMm);
  const labelLine = lineHeightMm(labelPt, F.labelLineHeight);
  const labelBaseline = baselineBelowLineTopMm(labelPt, F.labelLineHeight);
  const station = stationLabel(system);
  const labelAt = (percent: number, text: string, part: string) =>
    textItem({
      x: labelCol.x + labelCol.w / 2,
      // Each label is centred on its place down the column.
      y: drawing.y + (percent / 100) * drawing.h - labelLine / 2 + labelBaseline,
      text,
      sizePt: labelPt,
      weight: 400,
      color: L.palette.ink,
      align: "center",
      part,
    });
  items.push(
    labelAt(STATION_LABEL_TOP_PERCENT.upper, station, "rail-figure-station"),
    labelAt(STATION_LABEL_TOP_PERCENT.center, "@Center", "rail-figure-center"),
    labelAt(STATION_LABEL_TOP_PERCENT.lower, station, "rail-figure-station"),
  );

  // The board from the side, and the taper note.
  items.push(...referencePaths(SIDE_REF_PATHS, SIDE_REF_VIEWBOX, sideCol, visible, "rail-figure-side-line"));
  const note = taperNoteLines(system);
  const noteLine = lineHeightMm(labelPt, NOTE_LINE_HEIGHT);
  const noteBaseline = baselineBelowLineTopMm(labelPt, NOTE_LINE_HEIGHT);
  const noteTop = drawing.y + (NOTE_TOP_PERCENT / 100) * drawing.h;
  note.forEach((line, i) => {
    items.push(
      textItem({ x: noteX, y: noteTop + i * noteLine + noteBaseline, text: line, sizePt: labelPt, weight: 400, color: L.palette.ink, part: "rail-figure-note" }),
    );
  });

  // The key beside the drawing: a swatch and the name of each ticked line, in the legend's own order. Not a control: it only names.
  let keyBox: Rect | null = null;
  if (keyShown) {
    const keyX = drawing.x + drawing.w + keyGapMm;
    keyBox = { x: keyX, y: inner.y, w: inner.x + inner.w - keyX, h: 0 };
    const keyMm = KEY_FONT_SIZE_PX * DOT_MM;
    const keyPt = mmToPoints(keyMm);
    const pitch = lineHeightMm(keyPt, KEY_LINE_HEIGHT);
    const baseline = baselineBelowLineTopMm(keyPt, KEY_LINE_HEIGHT);
    const nameX = keyX + F.keySwatchMm + F.keySwatchGapMm;
    let top = inner.y;
    for (const entry of keyEntries) {
      const lines = wrapAtSpaces(entry.label, keyBox.w - F.keySwatchMm - F.keySwatchGapMm, keyPt, 400);
      // The swatch is a round dot standing on the first line's baseline.
      const r = F.keySwatchMm / 2;
      items.push({
        kind: "path",
        d: circlePath(keyX + r, top + baseline - r, r),
        fill: REF_GROUP_COLORS[entry.key],
        part: "rail-figure-key-swatch",
      });
      lines.forEach((line, i) => {
        items.push(
          textItem({ x: nameX, y: top + i * pitch + baseline, text: line, sizePt: keyPt, weight: 400, color: L.palette.ink, part: "rail-figure-key-name" }),
        );
      });
      top += lines.length * pitch;
    }
    keyBox.h = top - inner.y;
  }

  return { items, drawing, key: keyBox, keyNames: keyShown ? keyEntries.map((e) => e.label) : [], note };
}

/**
 * The board seen from above, in the order form's template window, as page-description items placed in a box on the paper.
 *
 * Page 1's Color Design & Logos box prints this twice, side by side: DECK (no fin marks — fins are cut from the bottom) and
 * BOTTOM (with every fin mark). Each is hollow — the outline is its line alone — with the stringer, the mid-length centreline,
 * the 12" stations at the nose and the tail and the widepoint line drawn faint and dashed (the stations in the muted ink raised
 * for paper, the widepoint line in that same ink but its own dots), and no dimensions and no knots: the blank paper around the
 * board is where the colour design and logos are drawn by hand.
 *
 * It draws what the TEMPLATE screen's `OutlineViewer` draws with its callouts hidden, its station lines shown and `fixedFrame`
 * on: the same frame (one window for every board of the editor's range, centred on the stringer), the same scale (the board
 * fitted to the window's height, so deck and bottom are the same size), the same closed outline through the same points, the same
 * stations and the same fin marks — all from `components/outline/outline-frame.ts` and `lib/geometry` — scaled to the box the way
 * the viewer's svg is scaled into its container. A swallow or diamond tail and any wings are part of the outline itself, so they
 * come out exactly as TEMPLATE draws them. Nothing here is a second copy of the viewer's maths.
 *
 * Pure: no React, no browser.
 */
import {
  FIXED_FRAME_HALF_W,
  STRINGER_OVERHANG,
  VIEW_H,
  outlineSilhouettePath,
  outlineStationFigures,
  outlineViewMetrics,
} from "@/components/outline/outline-frame";
import type { FinMark } from "@/lib/geometry/fins";
import type { OutlineGeometry } from "@/lib/geometry/outline";
import { mmToInches } from "@/lib/geometry/units";
import { ORDER_FORM_LAYOUT } from "../order-form-layout";
import { ruleItem, type SheetItem, type SheetPathCommand } from "../sheet-page";
import { circlePath, parsePath } from "../sheet-path";

const L = ORDER_FORM_LAYOUT;
const O = L.page1.outlines;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Which face of the board the drawing is of: the deck carries no fin marks, the bottom carries them all. */
export type OutlinePlanSide = "deck" | "bottom";

export interface OutlinePlanDrawing {
  /** Everything the drawing draws, in the order it draws, inside one group clipped to the box. */
  items: SheetItem[];
  /** Millimetres on the paper per unit of the viewer's own drawing space. */
  mmPerUnit: number;
  /** The part of the box the window fills (the box less the room the fit leaves round it). */
  drawn: Rect;
  /** How many fin marks it draws (none for the deck). */
  finMarkCount: number;
}

/**
 * The deck or the bottom of the board, fitted into `box` (millimetres on the paper) the way the viewer's svg fits its fixed
 * window into its container: the whole window as large as the box allows, centred in it. `finMarks` are the board's calculated
 * fin marks; only the bottom draws them.
 */
export function drawOutlinePlan(
  geometry: OutlineGeometry,
  side: OutlinePlanSide,
  finMarks: readonly FinMark[],
  box: Rect,
  options: { part?: string } = {},
): OutlinePlanDrawing {
  const part = options.part ?? `outline-${side}`;
  const { centerlineX, scale, tailPy, tipPy } = outlineViewMetrics(geometry, true, true);
  const lenToY = (stationIn: number) => tailPy - stationIn * scale;
  const pxX = (halfWidthIn: number) => centerlineX + halfWidthIn * scale;

  // The viewer's own window: the fixed frame, centred on the stringer, the board's full drawing height tall.
  const windowMinX = centerlineX - FIXED_FRAME_HALF_W;
  const windowW = 2 * FIXED_FRAME_HALF_W;
  const k = Math.min(box.w / windowW, box.h / VIEW_H);
  const drawn = { x: box.x + (box.w - windowW * k) / 2, y: box.y + (box.h - VIEW_H * k) / 2, w: windowW * k, h: VIEW_H * k };
  const X = (u: number) => drawn.x + (u - windowMinX) * k;
  const Y = (u: number) => drawn.y + u * k;
  const dash = (units: readonly number[]) => units.map((d) => d * k);

  const items: SheetItem[] = [];

  // The board's outline: one closed line through the viewer's own points, hollow.
  const board: SheetPathCommand[] = parsePath(outlineSilhouettePath(geometry, pxX, lenToY), {
    scaleX: k,
    scaleY: k,
    offsetX: drawn.x - windowMinX * k,
    offsetY: drawn.y,
  });
  items.push({ kind: "path", d: board, stroke: L.palette.ink, strokeMm: O.boardStrokeUnits * k, join: "miter", part: `${part}-board` });

  // The faint lines a shaper marking a blank works from: the stringer, the mid-length centreline, the 12" stations and the widepoint.
  const { wpYIn, wpHalfWidthIn, midHalfWidthIn, noseStationIn, tailStationIn, noseHalfWidthIn, tailHalfWidthIn } = outlineStationFigures(geometry);
  const lengthIn = mmToInches(geometry.length);
  const across = (name: string, halfWidthIn: number, stationIn: number, dashUnits: readonly number[]) =>
    ruleItem({
      x1: X(pxX(-halfWidthIn)),
      y1: Y(lenToY(stationIn)),
      x2: X(pxX(halfWidthIn)),
      y2: Y(lenToY(stationIn)),
      widthMm: O.hairUnits * k,
      color: L.palette.stationLine,
      dash: dash(dashUnits),
      part: `${part}-${name}`,
    });
  items.push(
    ruleItem({
      x1: X(centerlineX),
      y1: Y(tipPy - STRINGER_OVERHANG),
      x2: X(centerlineX),
      y2: Y(tailPy + STRINGER_OVERHANG),
      widthMm: O.hairUnits * k,
      color: L.palette.stationLine,
      dash: dash(O.stringerDashUnits),
      part: `${part}-stringer`,
    }),
    across("centreline", midHalfWidthIn, lengthIn / 2, O.stringerDashUnits),
    across("station", noseHalfWidthIn, noseStationIn, O.stationDashUnits),
    across("station", tailHalfWidthIn, tailStationIn, O.stationDashUnits),
    across("widepoint", wpHalfWidthIn, wpYIn, O.widepointDashUnits),
  );

  // The fin marks, bottom only: a line from each fin's trailing to its leading edge with a dot at each end.
  const marks = side === "bottom" ? finMarks : [];
  for (const m of marks) {
    const x1 = X(pxX(mmToInches(m.lateral)));
    const y1 = Y(lenToY(mmToInches(m.offTail)));
    const x2 = X(pxX(mmToInches(m.leadingLateral)));
    const y2 = Y(lenToY(mmToInches(m.leadingOffTail)));
    const r = O.finDotRadiusUnits * k;
    const dot = (cx: number, cy: number): SheetItem => ({ kind: "path", d: circlePath(cx, cy, r), fill: L.palette.ink, part: `${part}-fin-dot` });
    items.push({
      kind: "group",
      part: "fin-mark",
      items: [
        ruleItem({ x1, y1, x2, y2, widthMm: O.finStrokeUnits * k, color: L.palette.accentInk, part: `${part}-fin-line` }),
        dot(x1, y1),
        dot(x2, y2),
      ],
    });
  }

  return { items: [{ kind: "group", items, clip: { ...box }, part }], mmPerUnit: k, drawn, finMarkCount: marks.length };
}

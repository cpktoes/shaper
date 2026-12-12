/**
 * The bottom seen from below, as paths ready to paint (Phase 17's top view, lifted out of `bottom-top-view.tsx` in Phase 21
 * so the Community Board Shop's preview draws a board's bottom with the very same lines BOTTOM's VIEWER does).
 *
 * Two steps, so the VIEWER keeps its old economy: the lines of the bottom (the shade, a contour at every 1/16", the pencil
 * lines) depend only on the bottom and are worked out once per bottom; the paths depend on the box too, and are worked out
 * again only when the box changes size. Every shape is `bottom-draw.ts`'s (CLAUDE.md Rule 1); this only maps it into the
 * picture.
 */

import {
  bottomContourLines,
  bottomFinLines,
  bottomPencilLines,
  bottomShadeBands,
  polylinesPathData,
  shadePathData,
  DRAWING_WIDTH,
  TOP_VIEW_LENGTH_UNITS,
  TOP_VIEW_ROOM_ABOVE,
  TOP_VIEW_ROOM_BELOW,
  topViewFrame,
  topViewMap,
  type BottomCutKey,
  type TopViewFrame,
} from "@/lib/geometry/bottom-draw";
import { SIDE_VIEW_ROOM_ABOVE, SIDE_VIEW_ROOM_BELOW } from "@/lib/geometry/bottom-side-view";
import type { BottomBoard, ResolvedBottom } from "@/lib/geometry/bottom";
import type { FinPlacementResult } from "@/lib/geometry/fins";
import type { OutlineGeometry } from "@/lib/geometry/outline";
import { silhouette } from "@/lib/geometry/screen-tiles";

/** The bottom's lines, independent of the box: the shade per 1/32" level, a contour at every 1/16", the pencil lines. */
export interface BottomTopViewLines {
  shade: ReturnType<typeof bottomShadeBands>;
  contours: ReturnType<typeof bottomContourLines>;
  pencil: ReturnType<typeof bottomPencilLines>;
}

/** The paths `TopViewDrawing` paints, in the frame's drawing units. */
export interface BottomTopViewPaths {
  board: string;
  shade: { index: number; d: string }[];
  contours: { index: number; d: string }[];
  pencil: { key: string; kind: string; live: boolean; d: string }[];
}

/** The bottom's lines. `live` is the cut drawn in ink; null draws every pencil line alike. */
export function bottomTopViewLines(resolved: ResolvedBottom, board: BottomBoard, live: BottomCutKey | null): BottomTopViewLines {
  return {
    shade: bottomShadeBands(resolved, board),
    contours: bottomContourLines(resolved, board),
    pencil: bottomPencilLines(resolved, board, live),
  };
}

/** The lines mapped into a frame, with the board's own edge (its outline, wings and all) closed round them. */
export function bottomTopViewPaths(frame: TopViewFrame, outlineGeometry: OutlineGeometry, lines: BottomTopViewLines): BottomTopViewPaths {
  const map = topViewMap(frame);
  const edge = silhouette(outlineGeometry).map(({ station: s, w }) => [s, w] as const);
  return {
    board: `${polylinesPathData([edge], map)}Z`,
    shade: lines.shade.map((level) => ({ index: level.index, d: shadePathData(level.rects, map) })),
    contours: lines.contours.map((level) => ({ index: level.index, d: polylinesPathData(level.lines, map) })),
    pencil: lines.pencil.map((line) => ({ key: `${line.column}:${line.kind}`, kind: line.kind, live: line.live, d: polylinesPathData(line.runs, map) })),
  };
}

/** Dots along the board per millimetre when a box `boxWidth` dots wide draws the board from below at its full size: the
 * length takes `TOP_VIEW_LENGTH_UNITS` of the picture's `DRAWING_WIDTH`. The side view shares it, so the two line up. */
export function topViewKDots(length: number, boxWidth: number): number {
  return (boxWidth * TOP_VIEW_LENGTH_UNITS) / DRAWING_WIDTH / length;
}

/** The box height, in dots, that lets a board from below draw at its full length with room for both rails, in a box
 * `boxWidth` dots wide — so a box can be reserved at its picture's own shape before the picture is drawn. */
export function topViewBoxHeight(board: { length: number; widePointWidth: number }, boxWidth: number): number {
  return Math.ceil(board.widePointWidth * topViewKDots(board.length, boxWidth) + TOP_VIEW_ROOM_ABOVE + TOP_VIEW_ROOM_BELOW);
}

/** The box height, in dots, for a side view whose block rises `rise` millimetres at `factor` times true height, at the
 * board from below's scale along the board, with the side view's own room above and below. */
export function sideViewBoxHeight(rise: number, length: number, boxWidth: number, factor: number): number {
  return Math.ceil(rise * topViewKDots(length, boxWidth) * factor + SIDE_VIEW_ROOM_ABOVE + SIDE_VIEW_ROOM_BELOW);
}

/**
 * The whole bottom picture in one call, for a drawing that never moves (the Shop's preview): the frame for a box, the
 * paths in it, and FINS' base lines. Null until the box has been measured, so the server and the first paint agree.
 */
export function bottomTopViewArt(
  input: {
    resolved: ResolvedBottom;
    board: BottomBoard;
    outlineGeometry: OutlineGeometry;
    finPlacement: Pick<FinPlacementResult, "marks">;
    live: BottomCutKey | null;
  },
  box: { width: number; height: number },
): { frame: TopViewFrame; paths: BottomTopViewPaths; fins: ReturnType<typeof bottomFinLines> } | null {
  if (box.width <= 40 || box.height <= 20) return null;
  const frame = topViewFrame(input.board, box.width, box.height);
  const lines = bottomTopViewLines(input.resolved, input.board, input.live);
  return { frame, paths: bottomTopViewPaths(frame, input.outlineGeometry, lines), fins: bottomFinLines(input.finPlacement) };
}

"use client";

import { useId, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { railLineProps } from "@/components/bottom/side-profile-key";
import { TopViewDrawing } from "@/components/bottom/bottom-top-view";
import { bottomTopViewArt, sideViewBoxHeight, topViewBoxHeight, topViewKDots } from "@/components/bottom/top-view-art";
import { useSvgClientSize } from "@/components/viewer/callout-primitives";
import { DEFAULT_BOTTOM, resolveBottom, type BottomBoard, type ResolvedBottom } from "@/lib/geometry/bottom";
import { SIDE_VIEW_ROOM_ABOVE, SIDE_VIEW_ROOM_BELOW, sideProfileRise, sideViewFrame, sideViewPaths } from "@/lib/geometry/bottom-side-view";
import { bottomTileLine } from "@/lib/geometry/bottom-tile-art";
import { designBottomBoard, designFinPlacement, designSideProfile, LIVE_DESIGN_RULES, type DesignSummary } from "@/lib/geometry/design";
import type { FinPlacementResult } from "@/lib/geometry/fins";
import { buildOutline, type OutlineGeometry } from "@/lib/geometry/outline";
import { sideProfileLines, type SideProfileLines } from "@/lib/geometry/side-profile";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { standingViewBox, type PreviewDrawingShape } from "@/lib/shop/preview-fit";

/**
 * The Community Board Shop preview's two flat drawings (Phase 21, D-14; sketch 024, round sixteen), under the 3D wire
 * drawing (`shop-wire-view.tsx`): the bottom with the fins' footprints, and under it the rocker — the side view at twice true
 * height. Every shape is `lib/geometry`'s — the outline, the side profile, the bottom and FINS' placement — and the bottom is
 * painted by BOTTOM's own `TopViewDrawing`; this file only frames and paints (CLAUDE.md Rule 1).
 *
 * Each drawing takes a width to draw at (the preview's fit, `lib/shop/preview-fit.ts`) and says how tall it stands for a
 * width (`shopDrawingShapes`), and each box is reserved at its picture's own shape before the board's full design arrives,
 * so nothing jumps when it does.
 */

/** The rocker drawing's height factor in the preview: fixed, no picker — a shortboard's rocker reads as a curve at ×2 and
 * a longboard's still fits. */
export const SHOP_SIDE_FACTOR = 2;

/**
 * A first guess at the side view's rise — rocker and thickness together — from the card's centre thickness, used only to
 * reserve the box before the full board lands (a 6'0" Shortboard rises about 2.4 times its thickness, a 12'0" Longboard a
 * little less). The board's own rise replaces it the moment the design arrives.
 */
const RISE_GUESS_PER_THICKNESS = 2.4;

/** Everything the bottom and rocker drawings read from a board's full design, worked out once per board. */
export interface ShopBoardFacts {
  outlineGeometry: OutlineGeometry;
  board: BottomBoard;
  resolved: ResolvedBottom;
  placement: FinPlacementResult;
  lines: SideProfileLines;
}

/** The board's facts from its design, through the same `lib/geometry` calls every screen's litres and drawings make. */
export function shopBoardFacts(fields: DesignSnapshotFields): ShopBoardFacts {
  const outlineGeometry = buildOutline(fields.outline);
  const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
  const placement = designFinPlacement(fields);
  const board = designBottomBoard(fields.outline, outlineGeometry, profile, placement);
  const resolved = resolveBottom(fields.bottom ?? DEFAULT_BOTTOM, board);
  return { outlineGeometry, board, resolved, placement, lines: sideProfileLines(resolved, board, profile) };
}

/** The BOTTOM caption's line (`All flat`, `2 cuts · 6 channels`), in BOTTOM's own words. */
export function shopBottomLine(facts: ShopBoardFacts): string {
  return bottomTileLine(facts.resolved);
}

/** The rocker's rise before and after the board lands. */
function rockerRise(summary: DesignSummary, facts: ShopBoardFacts | null): number {
  return facts ? sideProfileRise(facts.lines) : summary.centerThickness * RISE_GUESS_PER_THICKNESS;
}

/** The dots kept round the board in the preview's bottom drawing, above and below. */
const BOTTOM_MARGIN = 6;

/** The bottom drawing's height for a width: the board's widest point at the board from below's scale, and its margin. */
function bottomCropHeight(summary: DesignSummary, width: number): number {
  return Math.ceil(summary.widePointWidth * topViewKDots(summary.length, width)) + 2 * BOTTOM_MARGIN;
}

/**
 * How tall each flat drawing stands for a width, top to bottom — the bottom (BOTTOM's board from below, cut down to the
 * board) and the rocker (the rise at twice true height, with its room) — for the preview's fit.
 */
export function shopDrawingShapes(summary: DesignSummary, facts: ShopBoardFacts | null): PreviewDrawingShape[] {
  const k = topViewKDots(summary.length, 1);
  return [
    { perWidth: summary.widePointWidth * k, fixed: 2 * BOTTOM_MARGIN + 1 },
    { perWidth: rockerRise(summary, facts) * k * SHOP_SIDE_FACTOR, fixed: SIDE_VIEW_ROOM_ABOVE + SIDE_VIEW_ROOM_BELOW + 1 },
  ];
}

/** Measures a drawing's own box: its width in dots, 0 until measured. */
function useBoxWidth() {
  const ref = useRef<SVGSVGElement>(null);
  const box = useSvgClientSize(ref);
  return { ref, width: box.width };
}

/**
 * A drawing's box. Lying (the stack): the fitted width, centred, or the column's whole width, and the drawing's own height.
 * Standing (a computer's row, sketch 024 round seventeen): as tall as the row and as wide as the lying drawing is tall,
 * with the lying picture turned a quarter inside it — nose up — so the standing drawing is never drawn twice.
 */
function drawingBox(
  viewBox: string | undefined,
  height: number,
  fitWidth: number | null,
  standingHeight: number | null,
): { viewBox: string | undefined; style: CSSProperties } {
  if (standingHeight !== null) {
    return { viewBox: viewBox && standingViewBox(viewBox), style: { height: standingHeight, width: height } };
  }
  return { viewBox, style: fitWidth === null ? { height } : { width: fitWidth, height } };
}

/** The picture inside a drawing's box, turned a quarter when the drawing stands. */
function Turned({ standing, children }: { standing: boolean; children: ReactNode }) {
  return standing ? <g transform="rotate(90)">{children}</g> : <>{children}</>;
}

interface ShopDrawingProps {
  /** The card's numbers, to reserve the box before the design lands. */
  summary: DesignSummary;
  /** The board's facts once the design is in hand; null while it is on its way. */
  facts: ShopBoardFacts | null;
  /** The width to draw at, or null for the column's whole width. */
  fitWidth?: number | null;
  /** When set, the drawing stands nose up this many dots tall (a computer's row, sketch 024 round seventeen); the board
   * is then drawn at that length and turned a quarter. Null lies it along the column. */
  standingHeight?: number | null;
}

/**
 * The rocker: the board from the side, nose left, at the board from below's own scale along the board and twice true
 * height — the deck and the bottom at the stringer filled, the bottom at the rail dashed where it parts from it, as BOTTOM
 * draws its side view. No fins (the founder, sketch 024 round sixteen) — they stand on the 3D drawing and on the bottom.
 * No picker, no marks: the preview is for looking.
 */
export function ShopRockerView({ summary, facts, fitWidth = null, standingHeight = null }: ShopDrawingProps) {
  const { ref, width: boxWidth } = useBoxWidth();
  const width = standingHeight ?? boxWidth;
  const height = width > 0 ? sideViewBoxHeight(rockerRise(summary, facts), summary.length, width, SHOP_SIDE_FACTOR) : 0;
  const frame = useMemo(
    () =>
      facts && width > 40 && height > 20
        ? sideViewFrame(facts.lines, { kDots: topViewKDots(facts.board.length, width), length: facts.board.length }, { width, height }, SHOP_SIDE_FACTOR)
        : null,
    [facts, width, height],
  );
  const paths = useMemo(() => (facts && frame ? sideViewPaths(facts.lines, frame) : null), [facts, frame]);
  const box = drawingBox(frame ? `0 0 ${frame.width} ${frame.height}` : undefined, height, fitWidth, standingHeight);
  return (
    <svg
      ref={ref}
      data-shop-drawing="rocker"
      data-shop-standing={standingHeight !== null || undefined}
      aria-hidden="true"
      viewBox={box.viewBox}
      preserveAspectRatio="xMidYMid meet"
      className={standingHeight === null ? "mx-auto block w-full" : "mx-auto block"}
      style={box.style}
    >
      {frame && paths && (
        <Turned standing={standingHeight !== null}>
          <path d={paths.board} fill="var(--outline-board-fill)" stroke="var(--outline-ink)" strokeWidth={1.1 * frame.px} strokeLinejoin="round" />
          {paths.rail && <path data-shop-side-rail d={paths.rail} fill="none" {...railLineProps(frame.px)} />}
        </Turned>
      )}
    </svg>
  );
}

/**
 * The bottom: the board from below in BOTTOM's own grammar — the shade, a contour at every 1/16", the pencil lines and the
 * fins' footprints in ink, trailing dot to leading dot as FINS draws them — with no names on its rails and no cutting line.
 * A flat bottom draws the plain outline under `BOTTOM · ALL FLAT`.
 */
export function ShopBottomView({ summary, facts, fitWidth = null, standingHeight = null }: ShopDrawingProps) {
  const { ref, width: boxWidth } = useBoxWidth();
  const width = standingHeight ?? boxWidth;
  const clipId = useId();
  // BOTTOM's frame keeps room above and below the board for its rail names; the preview names nothing there, so the picture
  // is cut down to the board and a few dots round it.
  const frameHeight = width > 0 ? topViewBoxHeight(summary, width) : 0;
  const height = width > 0 ? bottomCropHeight(summary, width) : 0;
  const art = useMemo(
    () =>
      facts
        ? bottomTopViewArt(
            { resolved: facts.resolved, board: facts.board, outlineGeometry: facts.outlineGeometry, finPlacement: facts.placement, live: null },
            { width, height: frameHeight },
          )
        : null,
    [facts, width, frameHeight],
  );
  const box = drawingBox(
    art ? `0 ${art.frame.cy - (height * art.frame.px) / 2} ${art.frame.width} ${height * art.frame.px}` : undefined,
    height,
    fitWidth,
    standingHeight,
  );
  return (
    <svg
      ref={ref}
      data-shop-drawing="bottom"
      data-shop-standing={standingHeight !== null || undefined}
      aria-hidden="true"
      viewBox={box.viewBox}
      preserveAspectRatio="xMidYMid meet"
      className={standingHeight === null ? "mx-auto block w-full" : "mx-auto block"}
      style={box.style}
    >
      {art && facts && (
        <Turned standing={standingHeight !== null}>
          <TopViewDrawing frame={art.frame} paths={art.paths} clipId={clipId} board={facts.board} marks={null} fins={art.fins} finInk="var(--outline-ink)" />
        </Turned>
      )}
    </svg>
  );
}

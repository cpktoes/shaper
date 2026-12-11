"use client";

import { useId, useMemo, useRef } from "react";
import { railLineProps } from "@/components/bottom/side-profile-key";
import { TopViewDrawing } from "@/components/bottom/bottom-top-view";
import { bottomTopViewArt, sideViewBoxHeight, topViewBoxHeight, topViewKDots } from "@/components/bottom/top-view-art";
import { useSvgClientSize } from "@/components/viewer/callout-primitives";
import type { OutlineSpec } from "@/lib/geometry/board";
import { DEFAULT_BOTTOM, resolveBottom, type BottomBoard, type ResolvedBottom } from "@/lib/geometry/bottom";
import { sideProfileRise, sideViewFrame, sideViewPaths } from "@/lib/geometry/bottom-side-view";
import { bottomTileLine } from "@/lib/geometry/bottom-tile-art";
import { designBottomBoard, designFinPlacement, designSideProfile, LIVE_DESIGN_RULES, type DesignSummary } from "@/lib/geometry/design";
import type { FinPlacementResult } from "@/lib/geometry/fins";
import { buildOutline, type OutlineGeometry } from "@/lib/geometry/outline";
import { outlineTileArt } from "@/lib/geometry/screen-tiles";
import { sideProfileLines, type SideProfileLines } from "@/lib/geometry/side-profile";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";

/**
 * The Community Board Shop preview's three drawings (Phase 21, D-14; UI-SPEC § D): TOP VIEW, SIDE VIEW · 2× HEIGHT and
 * BOTTOM. Every shape is `lib/geometry`'s — the outline, the side profile, the bottom and the fins — and the bottom is
 * painted by BOTTOM's own `TopViewDrawing`; this file only frames and paints (CLAUDE.md Rule 1).
 *
 * Each box is reserved at its picture's own shape before the board's full design arrives, so nothing jumps when it does.
 */

/** The side view's height factor in the preview: fixed, no picker — a shortboard's rocker reads as a curve at ×2 and a
 * longboard's still fits. */
export const SHOP_SIDE_FACTOR = 2;

/**
 * A first guess at the side view's rise — rocker and thickness together — from the card's centre thickness, used only to
 * reserve the box before the full board lands (a 6'0" Shortboard rises about 2.4 times its thickness, a 12'0" Longboard a
 * little less). The board's own rise replaces it the moment the design arrives.
 */
const RISE_GUESS_PER_THICKNESS = 2.4;

/** Everything the side and bottom drawings read from a board's full design, worked out once per board. */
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

/** Measures a drawing's own box: its width in dots, 0 until measured. */
function useBoxWidth() {
  const ref = useRef<SVGSVGElement>(null);
  const box = useSvgClientSize(ref);
  return { ref, width: box.width };
}

interface ShopTopViewProps {
  outline: OutlineSpec;
  /** FINS' own placement, once the full design is in hand; null before. */
  fins?: FinPlacementResult | null;
}

/**
 * TOP VIEW: the board from above, nose left, at the column's full width — the lying outline the card draws, the stringer
 * dashed down its middle and, once the design lands, the fins as short ink lines along their bases. Drawn at once from the
 * card's own outline. The picture's height follows the board's own shape (its viewBox), so the box never jumps.
 */
export function ShopTopView({ outline, fins }: ShopTopViewProps) {
  const geometry = useMemo(() => buildOutline(outline), [outline]);
  const art = useMemo(() => outlineTileArt(geometry, "lying"), [geometry]);
  return (
    <svg data-shop-drawing="top" aria-hidden="true" viewBox={art.viewBox} preserveAspectRatio="xMidYMid meet" className="block h-auto w-full">
      <path
        d={art.board}
        fill="var(--outline-board-fill)"
        stroke="var(--outline-ink)"
        strokeWidth={1.1}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <line
        x1={-geometry.length}
        x2={0}
        y1={0}
        y2={0}
        stroke="var(--outline-station-line)"
        strokeWidth={1}
        strokeDasharray="var(--outline-stringer-dash)"
        vectorEffect="non-scaling-stroke"
      />
      {/* The fins along their bases, tail at the right: a station off the tail is `-station` across the lying board. */}
      {fins && (
        <g data-shop-fins stroke="var(--outline-ink)" strokeWidth={2.5} strokeLinecap="round" vectorEffect="non-scaling-stroke">
          {fins.marks.map((mark, i) => (
            <line
              key={i}
              x1={-mark.offTail}
              y1={mark.lateral}
              x2={-mark.leadingOffTail}
              y2={mark.leadingLateral}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>
      )}
    </svg>
  );
}

interface ShopSideViewProps {
  /** The card's numbers, to reserve the box before the design lands. */
  summary: DesignSummary;
  /** The board's facts once the design is in hand; null while it is on its way. */
  facts: ShopBoardFacts | null;
}

/**
 * SIDE VIEW · 2× HEIGHT: the board from the side, nose left, at the board from below's own scale along the board and twice
 * true height — the deck and the bottom at the stringer filled, the bottom at the rail dashed where it parts from it, as
 * BOTTOM draws its side view. No picker, no marks: the preview is for looking.
 */
export function ShopSideView({ summary, facts }: ShopSideViewProps) {
  const { ref, width } = useBoxWidth();
  const rise = facts ? sideProfileRise(facts.lines) : summary.centerThickness * RISE_GUESS_PER_THICKNESS;
  const height = width > 0 ? sideViewBoxHeight(rise, summary.length, width, SHOP_SIDE_FACTOR) : 0;
  const frame = useMemo(
    () =>
      facts && width > 40 && height > 20
        ? sideViewFrame(facts.lines, { kDots: topViewKDots(facts.board.length, width), length: facts.board.length }, { width, height }, SHOP_SIDE_FACTOR)
        : null,
    [facts, width, height],
  );
  const paths = useMemo(() => (facts && frame ? sideViewPaths(facts.lines, frame) : null), [facts, frame]);
  return (
    <svg
      ref={ref}
      data-shop-drawing="side"
      aria-hidden="true"
      viewBox={frame ? `0 0 ${frame.width} ${frame.height}` : undefined}
      preserveAspectRatio="xMidYMid meet"
      className="block w-full"
      style={{ height }}
    >
      {frame && paths && (
        <>
          <path d={paths.board} fill="var(--outline-board-fill)" stroke="var(--outline-ink)" strokeWidth={1.1 * frame.px} strokeLinejoin="round" />
          {paths.rail && <path data-shop-side-rail d={paths.rail} fill="none" {...railLineProps(frame.px)} />}
        </>
      )}
    </svg>
  );
}

interface ShopBottomViewProps {
  summary: DesignSummary;
  facts: ShopBoardFacts | null;
}

/**
 * BOTTOM: the board from below in BOTTOM's own grammar — the shade, a contour at every 1/16", the pencil lines and the fins
 * in ink — with no names on its rails and no cutting line. A flat bottom draws the plain outline under `BOTTOM · ALL FLAT`.
 */
export function ShopBottomView({ summary, facts }: ShopBottomViewProps) {
  const { ref, width } = useBoxWidth();
  const clipId = useId();
  const height = width > 0 ? topViewBoxHeight(summary, width) : 0;
  const art = useMemo(
    () =>
      facts
        ? bottomTopViewArt(
            { resolved: facts.resolved, board: facts.board, outlineGeometry: facts.outlineGeometry, finPlacement: facts.placement, live: null },
            { width, height },
          )
        : null,
    [facts, width, height],
  );
  return (
    <svg
      ref={ref}
      data-shop-drawing="bottom"
      aria-hidden="true"
      viewBox={art ? `0 0 ${art.frame.width} ${art.frame.height}` : undefined}
      preserveAspectRatio="xMidYMid meet"
      className="block w-full"
      style={{ height }}
    >
      {art && facts && (
        <TopViewDrawing frame={art.frame} paths={art.paths} clipId={clipId} board={facts.board} marks={null} fins={art.fins} finInk="var(--outline-ink)" />
      )}
    </svg>
  );
}

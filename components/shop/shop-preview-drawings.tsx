"use client";

import { useMemo } from "react";
import type { OutlineSpec } from "@/lib/geometry/board";
import { buildOutline } from "@/lib/geometry/outline";
import { outlineTileArt } from "@/lib/geometry/screen-tiles";

/**
 * The Community Board Shop preview's drawings (Phase 21, D-14; UI-SPEC § D). Every shape is `lib/geometry`'s; this file
 * only paints (CLAUDE.md Rule 1).
 */

interface ShopTopViewProps {
  outline: OutlineSpec;
}

/**
 * TOP VIEW: the board from above, nose left, at the column's full width — the lying outline the card draws, with the
 * stringer dashed down its middle. Drawn at once from the card's own outline, before the rest of the board arrives. The
 * picture's height follows the board's own shape (its viewBox), so the box never jumps.
 */
export function ShopTopView({ outline }: ShopTopViewProps) {
  const geometry = useMemo(() => buildOutline(outline), [outline]);
  const art = useMemo(() => outlineTileArt(geometry, "lying"), [geometry]);
  return (
    <svg
      data-shop-drawing="top"
      aria-hidden="true"
      viewBox={art.viewBox}
      preserveAspectRatio="xMidYMid meet"
      className="block h-auto w-full"
    >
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
    </svg>
  );
}

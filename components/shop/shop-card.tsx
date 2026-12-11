"use client";

import { useMemo, type MouseEvent } from "react";
import { useUnits } from "@/components/units-provider";
import { buildOutline } from "@/lib/geometry/outline";
import { outlineTileArt } from "@/lib/geometry/screen-tiles";
import { formatLengthByWidth } from "@/lib/geometry/summary-line";
import { formatLitres } from "@/lib/geometry/units";
import { formatRatingLine } from "@/lib/shop/rating";
import type { ShopCard as ShopCardRecord } from "@/lib/shop/shop-board";
import { cn } from "@/lib/utils";

interface ShopCardProps {
  card: ShopCardRecord;
  /** Opens the board's preview; the pressed card is handed back so focus can return to it when the preview closes. */
  onOpen: (card: ShopCardRecord, button: HTMLButtonElement) => void;
  /** The upright phone's swipe row: a fixed 142-dot card that snaps to the row's start (UI-SPEC § A). */
  className?: string;
}

/**
 * One board on the Community Board Shop's shelf or page (Phase 21, D-15; UI-SPEC § B): the board lying across the top, nose
 * left — the ☰ TEMPLATE tile's pose — then four short lines: its name, its length by width, its litres and its rating. Every
 * line truncates, so a 60-character name never stretches a card; the whole name and all four lines are the button's spoken
 * name and its tooltip.
 *
 * Drawn from the card's record alone (the outline as stored and the numbers the server worked out), so a card fetches
 * nothing. Never says `Start Shaping` — that is the preset cards' word, and pressing a Shop card opens a preview, not a board.
 */
export function ShopCard({ card, onOpen, className }: ShopCardProps) {
  const { system } = useUnits();
  const art = useMemo(() => outlineTileArt(buildOutline(card.outline), "lying"), [card.outline]);
  const dims = formatLengthByWidth(card.summary.length, card.summary.widePointWidth, system);
  const litres = formatLitres(card.summary.volumeLitres);
  const rating = formatRatingLine(card.ratingAverage, card.ratingCount);
  const rated = card.ratingCount > 0 && card.ratingAverage !== null;
  const label = [card.name, dims, litres, rating].join(", ");

  return (
    <button
      type="button"
      data-shop-card
      data-shop-card-id={card.id}
      aria-label={label}
      title={card.name}
      onClick={(event: MouseEvent<HTMLButtonElement>) => onOpen(card, event.currentTarget)}
      className={cn(
        "flex w-full flex-col gap-1 rounded-lg border border-transparent bg-surf-canvas p-2 text-left outline-none transition-colors hover:border-surf-accent-ink hover:ring-2 hover:ring-surf-accent-ink focus-visible:border-surf-accent-ink focus-visible:ring-2 focus-visible:ring-surf-accent-ink",
        className,
      )}
    >
      <svg aria-hidden="true" className="block h-9 w-full" viewBox={art.viewBox} preserveAspectRatio="xMidYMid meet">
        <path
          d={art.board}
          fill="var(--outline-board-fill)"
          stroke="var(--outline-ink)"
          strokeWidth={1.1}
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
      </svg>
      <span aria-hidden="true" className="flex w-full min-w-0 flex-col">
        <span data-shop-card-name className="truncate text-[13px] leading-[1.45] font-semibold text-surf-ink">
          {card.name}
        </span>
        <span className="truncate text-[11px] leading-[1.4] font-semibold text-surf-ink-muted">{dims}</span>
        <span className="truncate text-[11px] leading-[1.4] font-semibold text-surf-ink-muted">{litres}</span>
        <span
          data-shop-card-rating
          className={cn("truncate text-[11px] leading-[1.4] font-semibold", rated ? "text-surf-ink" : "text-surf-ink-muted")}
        >
          {rating}
        </span>
      </span>
    </button>
  );
}

"use client";

import { useMemo, type MouseEvent } from "react";
import { useUnits } from "@/components/units-provider";
import { buildOutline } from "@/lib/geometry/outline";
import { outlineTileArt } from "@/lib/geometry/screen-tiles";
import { formatLengthByWidth } from "@/lib/geometry/summary-line";
import { formatLitres } from "@/lib/geometry/units";
import { formatRatingFigures, formatRatingLine } from "@/lib/shop/rating";
import type { ShopCard as ShopCardRecord } from "@/lib/shop/shop-board";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { cn } from "@/lib/utils";
import { FiveStars } from "./five-stars";

interface ShopCardProps {
  card: ShopCardRecord;
  /** Opens the board's preview; the pressed card is handed back so focus can return to it when the preview closes. */
  onOpen: (card: ShopCardRecord, button: HTMLButtonElement) => void;
  /** The upright phone's swipe row: a fixed 142-dot card that snaps to the row's start (UI-SPEC § A). */
  className?: string;
}

/**
 * One board on the Community Board Shop's shelf or page (Phase 21, D-15; sketch 024's F, the founder's pick of 2026-12-11):
 * the Start a Board card's own stack without its inner inset line — a sand frame holding one panel with a thin border, the
 * board standing nose up in it at 250 dots with its fins — and three lines on the sand beneath: the name, the length by
 * width with the litres, and the rating as five stars with the figure and the count.
 *
 * Every line is one line and truncates, so a 60-character name never stretches a card; the whole name is the tooltip, and
 * the name, the numbers and the rating are the button's spoken name. Nothing here is set in vertical text.
 *
 * Drawn from the card's record alone (the outline as stored, FINS' marks and the numbers the server worked out), so a card
 * fetches nothing. Never says `Start Shaping` — that is the preset cards' word, and pressing a Shop card opens a preview.
 */
export function ShopCard({ card, onOpen, className }: ShopCardProps) {
  const { system } = useUnits();
  const art = useMemo(() => outlineTileArt(buildOutline(card.outline), "standing"), [card.outline]);
  const dims = formatLengthByWidth(card.summary.length, card.summary.widePointWidth, system);
  const litres = formatLitres(card.summary.volumeLitres);
  const figures = formatRatingFigures(card.ratingAverage, card.ratingCount);
  const label = [card.name, dims, litres, formatRatingLine(card.ratingAverage, card.ratingCount)].join(", ");

  return (
    <button
      type="button"
      data-shop-card
      data-shop-card-id={card.id}
      aria-label={label}
      title={card.name}
      onClick={(event: MouseEvent<HTMLButtonElement>) => onOpen(card, event.currentTarget)}
      className={cn(
        "flex w-full min-w-0 flex-col gap-1.5 rounded-xl border border-transparent bg-surf-canvas p-2 text-left outline-none transition-colors hover:border-surf-accent-ink hover:ring-2 hover:ring-surf-accent-ink focus-visible:border-surf-accent-ink focus-visible:ring-2 focus-visible:ring-surf-accent-ink",
        className,
      )}
    >
      {/* The panel: the preset card's window without its inner well. The board stands nose up, fitted to the panel. */}
      <span
        aria-hidden="true"
        data-shop-card-panel
        className="flex h-[250px] w-full min-w-0 items-center justify-center rounded-lg border border-surf-line bg-surf-panel p-1.5"
      >
        <svg data-shop-card-board className="block h-full max-w-full" viewBox={art.viewBox} preserveAspectRatio="xMidYMid meet">
          <path
            d={art.board}
            fill="var(--outline-board-fill)"
            stroke="var(--outline-ink)"
            strokeWidth={1.1}
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
          {/* Each fin as FINS draws it, trailing dot to leading dot; standing, a station off the tail is `-station` up. */}
          <g data-shop-card-fins stroke="var(--outline-ink)" strokeWidth={1.6} strokeLinecap="round" fill="none">
            {card.fins.map((fin, i) => (
              <line
                key={i}
                x1={fin.lateral}
                y1={-fin.offTail}
                x2={fin.leadingLateral}
                y2={-fin.leadingOffTail}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
        </svg>
      </span>
      <span aria-hidden="true" className="flex w-full min-w-0 flex-col gap-px">
        <span data-shop-card-name className="truncate text-[13px] leading-[1.45] font-semibold text-surf-ink">
          {card.name}
        </span>
        <span data-shop-card-dims className="truncate text-[10.5px] leading-[1.4] font-semibold text-surf-ink-muted">
          {dims} · {litres}
        </span>
        <span
          data-shop-card-rating
          className={cn(
            "flex min-w-0 items-center gap-1 text-[11px] leading-[1.4] font-semibold",
            figures !== null ? "text-surf-ink" : "text-surf-ink-muted",
          )}
        >
          <FiveStars average={card.ratingAverage} count={card.ratingCount} starClassName="size-2.5" />
          <span className="truncate">{figures ?? SHOP_COPY.notRatedWords}</span>
        </span>
      </span>
    </button>
  );
}

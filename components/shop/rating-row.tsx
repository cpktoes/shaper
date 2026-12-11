"use client";

import { useRef, type KeyboardEvent } from "react";
import { formatRatingLine } from "@/lib/shop/rating";
import type { ShopCard, ShopViewer } from "@/lib/shop/shop-board";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { cn } from "@/lib/utils";

const STAR_COUNT = 5;
const STARS = [1, 2, 3, 4, 5] as const;

interface RatingStarsProps {
  /** The reader's own stars, or null when they have not rated this board. */
  value: number | null;
  /** Saves a rating. Absent, the stars are drawn but cannot be pressed (signed out, the reader's own board, or before
   * rating arrives in 21-03). */
  onRate?: (stars: number) => void;
}

/**
 * Five drawn stars as a radio group (UI-SPEC § E): ★ for a star given, ☆ for one not, 20-dot glyphs in 32-dot boxes (44 on a
 * finger). One Tab enters the group; the arrow keys move the check. With no `onRate` every star is `aria-disabled` and takes
 * no pointer — a shaper sees the stars before they can give them.
 */
export function RatingStars({ value, onRate }: RatingStarsProps) {
  const groupRef = useRef<HTMLDivElement>(null);
  const pressable = onRate !== undefined;
  // Roving focus: the checked star takes Tab, or the first when none is.
  const tabStar = value ?? 1;

  const focusStar = (n: number) => {
    groupRef.current?.querySelector<HTMLButtonElement>(`[data-shop-star="${n}"]`)?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!pressable) return;
    const step = event.key === "ArrowRight" || event.key === "ArrowUp" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = Math.min(STAR_COUNT, Math.max(1, (value ?? 0) + step));
    onRate(next);
    focusStar(next);
  };

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={SHOP_COPY.rating.group}
      aria-disabled={pressable ? undefined : "true"}
      data-shop-stars
      className="inline-flex items-center"
      onKeyDown={handleKeyDown}
    >
      {STARS.map((n) => {
        const given = value !== null && n <= value;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={SHOP_COPY.rating.star(n)}
            aria-disabled={pressable ? undefined : "true"}
            data-shop-star={n}
            tabIndex={n === tabStar ? 0 : -1}
            onClick={pressable ? () => onRate(n) : undefined}
            className={cn(
              "focus-ring-accent inline-flex size-8 items-center justify-center rounded-sm text-[20px] leading-none coarse:size-11",
              pressable ? (given ? "text-surf-accent-ink" : "text-surf-ink-muted") : "pointer-events-none text-surf-ink-muted",
            )}
          >
            {given ? "★" : "☆"}
          </button>
        );
      })}
    </div>
  );
}

interface RatingRowProps {
  card: ShopCard;
  viewer: ShopViewer;
  /** Saves the reader's rating (21-03). */
  onRate?: (stars: number) => void;
  /** Opens the sign-in dialog over the preview; shown to a signed-out reader as `Sign in to rate`. */
  onSignIn?: () => void;
}

/**
 * The preview's rating row (UI-SPEC § E): the stars, the board's average and count (`★ 4.8 (40)` or `☆ Not rated`), a short
 * muted word after it, and — signed out — `Sign in to rate` last in the row.
 */
export function RatingRow({ card, viewer, onRate, onSignIn }: RatingRowProps) {
  const suffix = card.own
    ? SHOP_COPY.rating.own
    : onRate === undefined
      ? null
      : card.myStars === null
        ? SHOP_COPY.rating.rate
        : SHOP_COPY.rating.yours(card.myStars);
  return (
    <div data-shop-rating-row className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <RatingStars value={card.myStars} onRate={card.own ? undefined : onRate} />
      <p data-shop-rating-line className="text-xs font-semibold text-surf-ink">
        {formatRatingLine(card.ratingAverage, card.ratingCount)}
        {suffix !== null && <span className="font-normal text-surf-ink-muted"> {suffix}</span>}
      </p>
      {!viewer.signedIn && onSignIn && (
        <button
          type="button"
          data-shop-sign-in-to-rate
          data-lock-exempt
          onClick={onSignIn}
          className="focus-ring-accent inline-flex items-center rounded-sm text-xs leading-[1.4] font-semibold tracking-architectural text-surf-accent-ink uppercase coarse:min-h-11"
        >
          {SHOP_COPY.rating.signIn}
        </button>
      )}
    </div>
  );
}

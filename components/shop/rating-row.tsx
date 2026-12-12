"use client";

import { useRef, type KeyboardEvent } from "react";
import { formatRatingFigures } from "@/lib/shop/rating";
import type { ShopCard, ShopViewer } from "@/lib/shop/shop-board";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { cn } from "@/lib/utils";
import { FiveStars } from "./five-stars";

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
 * Five stars as a radio group (UI-SPEC § E; sketch 024, rounds ten to fourteen), standing in the Rate This Board pill: solid
 * 24-dot ★ glyphs in 30-dot boxes (28 on an upright phone) — white with a thin black edge until pressed, black once
 * pressed, on every theme. On a finger each star's hit area reaches 44 dots without growing the pill. One Tab enters the
 * group; the arrow keys move the check. With no `onRate` every star is `aria-disabled` and takes no pointer — a shaper sees
 * the stars before they can give them.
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
              "relative inline-flex size-[30px] items-center justify-center rounded-sm text-[24px] leading-none outline-none focus-visible:outline-2 focus-visible:outline-surf-on-accent max-shell:size-7",
              "coarse:after:absolute coarse:after:-inset-2",
              given ? "text-black" : "text-surf-rate-star [-webkit-text-stroke:1px_#000] [paint-order:stroke_fill]",
              !pressable && "pointer-events-none",
            )}
          >
            ★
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
 * The preview's rating band (UI-SPEC § E as sketch 024's rounds ten to thirteen rule it — the founder wanted Rate This Board
 * to stand out as a clear call to action): one pill in the Open as a Copy button's own colours on every theme, holding
 * `RATE THIS BOARD` and the five big stars; beside it on the same line, wrapping under it on a phone, the board's present
 * rating (`★★★★★ 4.8 (40)`, drawn as the card draws it, or five empty stars and `Not rated`) with a short muted word after
 * it, and — signed out — `Sign in to rate` as an eyebrow link, last. No warning colour: the pill is the app's accent.
 */
export function RatingRow({ card, viewer, onRate, onSignIn }: RatingRowProps) {
  const suffix = card.own
    ? SHOP_COPY.rating.own
    : onRate === undefined
      ? null
      : card.myStars === null
        ? SHOP_COPY.rating.rate
        : SHOP_COPY.rating.yours(card.myStars);
  const figures = formatRatingFigures(card.ratingAverage, card.ratingCount);
  return (
    <div data-shop-rating-row className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <div data-shop-rate-pill className="inline-flex items-center gap-2.5 rounded-full bg-surf-accent px-4 py-1.5 text-surf-rate-label">
        <span
          data-shop-rate-label
          className="text-[13px] leading-[1.3] font-extrabold tracking-architectural whitespace-nowrap uppercase max-shell:text-xs"
        >
          {SHOP_COPY.rating.callToAction}
        </span>
        <RatingStars value={card.myStars} onRate={card.own ? undefined : onRate} />
      </div>
      <p
        data-shop-rating-line
        className={cn("flex items-center gap-1 text-xs font-semibold", figures !== null ? "text-surf-ink" : "text-surf-ink-muted")}
      >
        <FiveStars average={card.ratingAverage} count={card.ratingCount} starClassName="size-3" />
        <span>{figures ?? SHOP_COPY.notRatedWords}</span>
        {suffix !== null && <span className="font-normal text-surf-ink-muted">{suffix}</span>}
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

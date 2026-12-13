"use client";

import { useRef, useState, type KeyboardEvent } from "react";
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
  /** Saves a rating. Absent, the stars are drawn but cannot be pressed (signed out, or the reader's own board). */
  onRate?: (stars: number) => void;
}

/**
 * Five stars as a radio group (UI-SPEC § E, § P; sketch 024, rounds ten to fourteen), standing in the Rate This Board pill:
 * solid 24-dot ★ glyphs in 30-dot boxes (28 on an upright phone) — white with a thin black edge until pressed, black once
 * pressed, on every theme. On a finger each star's hit area reaches 44 dots without growing the pill.
 *
 * One Tab enters the group, on the checked star (or the first); the arrow keys move between the stars and Enter or Space
 * gives the focused one — so stepping across the stars never saves a rating on the way. With a mouse (a fine pointer that
 * can hover), the star under it and those before it show black as a preview, and go back when it leaves. With no `onRate`
 * every star is `aria-disabled` and takes no pointer — a shaper sees the stars before they can give them.
 */
export function RatingStars({ value, onRate }: RatingStarsProps) {
  const groupRef = useRef<HTMLDivElement>(null);
  const pressable = onRate !== undefined;
  // The star the arrow keys last moved to; the roving tab stop follows it, else the checked star, else the first.
  const [active, setActive] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const tabStar = active ?? value ?? 1;

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!pressable) return;
    const step = event.key === "ArrowRight" || event.key === "ArrowUp" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const from = Number((event.target as HTMLElement).getAttribute("data-shop-star")) || tabStar;
    const next = Math.min(STAR_COUNT, Math.max(1, from + step));
    setActive(next);
    groupRef.current?.querySelector<HTMLButtonElement>(`[data-shop-star="${next}"]`)?.focus();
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
      onMouseLeave={() => setHovered(null)}
    >
      {STARS.map((n) => {
        const given = value !== null && n <= value;
        const previewed = pressable && hovered !== null && n <= hovered;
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
            onClick={
              pressable
                ? () => {
                    setActive(n);
                    onRate(n);
                  }
                : undefined
            }
            onMouseEnter={pressable ? () => setHovered(n) : undefined}
            className={cn(
              "relative inline-flex size-[30px] items-center justify-center rounded-sm text-[24px] leading-none outline-none focus-visible:outline-2 focus-visible:outline-surf-on-accent max-shell:size-7",
              "coarse:after:absolute coarse:after:-inset-2",
              given ? "text-black" : "text-surf-rate-star [-webkit-text-stroke:1px_#000] [paint-order:stroke_fill]",
              // The hover preview, on a pointer that can hover only — a tap on a phone never leaves a star looking pressed.
              previewed && !given && "[@media(hover:hover)]:text-black",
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

/** What the rating's save answers: the board's fresh figures, or a failure the row puts right. */
export type RateAnswer = { ok: true; average: number | null; count: number } | { ok: false };

interface RatingRowProps {
  card: ShopCard;
  viewer: ShopViewer;
  /** Saves the reader's rating (21-03); absent, the stars are drawn but not pressable. */
  onRate?: (stars: number) => Promise<RateAnswer>;
  /** Takes the reader's rating back (quick 261213-34o); absent, Remove rating is never drawn. */
  onRemove?: () => Promise<RateAnswer>;
  /** Writes a line in the preview's status slot, or clears it with null (a failed save's words). */
  onStatus?: (text: string | null) => void;
  /** Opens the sign-in dialog over the preview; shown to a signed-out reader as `Sign in to rate`. */
  onSignIn?: () => void;
}

interface Figures {
  mine: number | null;
  average: number | null;
  count: number;
}

function figuresOf(card: ShopCard): Figures {
  return { mine: card.myStars, average: card.ratingAverage, count: card.ratingCount };
}

/**
 * The preview's rating band (UI-SPEC § E as sketch 024's rounds ten to thirteen rule it — the founder wanted Rate This Board
 * to stand out as a clear call to action): one pill in the Open as a Copy button's own colours on every theme, holding
 * `RATE THIS BOARD` and the five big stars; beside it on the same line, wrapping under it on a phone, the board's present
 * rating (`★★★★★ 4.8 (40)`, drawn as the card draws it, or five empty stars and `Not rated`) with a short muted word after
 * it, and — signed out — `Sign in to rate` as an eyebrow link, last. No warning colour: the pill is the app's accent.
 *
 * A press is optimistic (UI-SPEC E07): the star checks at once and the line reads `· Your rating n` while the save goes
 * out — no spinner, nothing disabled. The save's answer replaces the figures; a failed save puts the stars back and says
 * so in the preview's status slot. Of two presses in flight only the last one's answer counts. When the card itself is
 * read again (the page refreshed after the save, or after a sign-in), the row follows it.
 *
 * Once the reader has rated the board, `Remove rating` stands at the end of the line (quick 261213-34o, the founder's ask
 * of 2026-12-13): one press and the stars go white at once while the removal goes out, the line shows the board's figures
 * without their vote, and a removal that fails puts the rating back and says so — the same optimistic grammar as a press.
 */
export function RatingRow({ card, viewer, onRate, onRemove, onStatus, onSignIn }: RatingRowProps) {
  const [figures, setFigures] = useState<Figures>(() => figuresOf(card));
  // What is in flight and not yet answered: undefined for nothing, a number for a star pressed, null for a removal.
  const [pending, setPending] = useState<number | null | undefined>(undefined);
  const latest = useRef(0);
  const rowRef = useRef<HTMLDivElement>(null);
  const [seenCard, setSeenCard] = useState(card);
  if (seenCard !== card) {
    setSeenCard(card);
    setFigures(figuresOf(card));
  }

  const pressable = onRate !== undefined && !card.own;
  const rate = (stars: number) => {
    if (onRate === undefined) return;
    const press = ++latest.current;
    setPending(stars);
    onStatus?.(null);
    const settle = (answer: RateAnswer) => {
      if (press !== latest.current) return;
      setPending(undefined);
      if (answer.ok) setFigures({ mine: stars, average: answer.average, count: answer.count });
      else onStatus?.(SHOP_COPY.rating.failed);
    };
    onRate(stars).then(settle, () => settle({ ok: false }));
  };

  const remove = () => {
    if (onRemove === undefined) return;
    // The same count as a press, so of a star and a removal in flight only the last one's answer counts.
    const press = ++latest.current;
    // The button leaves the line the moment it is pressed, so a keyboard's focus goes back to the stars' own tab stop
    // rather than dropping to the top of the page; on a failed removal the button comes back and focus stays there.
    rowRef.current?.querySelector<HTMLButtonElement>('[data-shop-stars] [tabindex="0"]')?.focus();
    setPending(null);
    onStatus?.(null);
    const settle = (answer: RateAnswer) => {
      if (press !== latest.current) return;
      setPending(undefined);
      if (answer.ok) setFigures({ mine: null, average: answer.average, count: answer.count });
      else onStatus?.(SHOP_COPY.rating.removeFailed);
    };
    onRemove().then(settle, () => settle({ ok: false }));
  };

  // A pending removal reads as no rating, so the check is for undefined alone (a `??` would read it as nothing in flight).
  const mine = pending !== undefined ? pending : figures.mine;
  const suffix = card.own
    ? SHOP_COPY.rating.own
    : !pressable
      ? null
      : mine === null
        ? SHOP_COPY.rating.rate
        : SHOP_COPY.rating.yours(mine);
  const shown = formatRatingFigures(figures.average, figures.count);
  return (
    <div ref={rowRef} data-shop-rating-row className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <div data-shop-rate-pill className="inline-flex items-center gap-2.5 rounded-full bg-surf-accent px-4 py-1.5 text-surf-rate-label">
        <span
          data-shop-rate-label
          className="text-[13px] leading-[1.3] font-extrabold tracking-architectural whitespace-nowrap uppercase max-shell:text-xs"
        >
          {SHOP_COPY.rating.callToAction}
        </span>
        <RatingStars value={mine} onRate={pressable ? rate : undefined} />
      </div>
      <p
        data-shop-rating-line
        className={cn("flex items-center gap-1 text-xs font-semibold", shown !== null ? "text-surf-ink" : "text-surf-ink-muted")}
      >
        <FiveStars average={figures.average} count={figures.count} starClassName="size-3" />
        <span data-shop-rating-figures>{shown ?? SHOP_COPY.notRatedWords}</span>
        {suffix !== null && (
          <span data-shop-rating-suffix className="font-normal whitespace-nowrap text-surf-ink-muted">
            {suffix}
          </span>
        )}
        {pressable && onRemove !== undefined && mine !== null && (
          <>
            <span aria-hidden="true" className="font-normal text-surf-ink-muted">
              ·
            </span>
            <button
              type="button"
              data-shop-rating-remove
              data-lock-exempt
              onClick={remove}
              className="focus-ring-accent inline-flex items-center rounded-sm font-normal whitespace-nowrap text-surf-ink-muted underline underline-offset-2 hover:text-surf-ink coarse:min-h-11"
            >
              {SHOP_COPY.rating.remove}
            </button>
          </>
        )}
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

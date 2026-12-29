"use client";

/**
 * One plan's card on the pricing page (Phase 27, D-03; sketch 029, Colour): a band of colour across the top with the
 * plan's name in it, the price, one line on who it is for, what it adds, and its button.
 *
 * The bands follow whichever theme is on. Each theme says what its three are in `app/globals.css` (`--surf-tier-*`), and
 * this file types no colour of its own. Which bullets a card lists comes from the pricing model, which
 * works them out from the tier table; every word comes from `pricing-copy.ts`.
 *
 * **An early user's card (Phase 30, D-06, D-12).** For a shaper who had an account before launch day, a paid card draws
 * the early user's price in place of the usual one, with a line under it that says it is half price and what the usual
 * price is. While the free month is what they are on, the card of the plan it gives them also says the last day it is
 * free through, and its button offers to start paying now (`plan-button.tsx`). The early user's prices are not in the
 * tier table and are typed nowhere a browser loads: the server works them out for that one account and hands them down
 * as a value (`early`). For everyone else `early` is null and the card is exactly what it was.
 *
 * The free month's last day is written in the shaper's own time zone (D-13), which only their browser knows. So that
 * line's words are drawn once the page is awake in the browser, in room that is already there, and never first with
 * another place's day.
 */

import { CheckIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { PlanButton } from "@/components/pricing/plan-button";
import { lastWholeDayText, type EarlyUserView } from "@/lib/entitlements/founding";
import type { TierId } from "@/lib/entitlements/tier-table";
import { monthOfYearText, priceText } from "@/lib/pricing/price-text";
import { PRICING_COPY, boardsBullet } from "@/lib/pricing/pricing-copy";
import type { PricingBullet, PricingCardModel, PricingInterval } from "@/lib/pricing/pricing-model";
import { cn } from "@/lib/utils";

const BAND: Record<TierId, string> = {
  free: "bg-surf-tier-free-band text-surf-tier-free-ink",
  low: "bg-surf-tier-low-band text-surf-tier-low-ink",
  high: "bg-surf-tier-high-band text-surf-tier-high-ink",
};

const BIG_FIGURE = "text-[40px] leading-none font-extrabold tracking-[-0.03em]";
const SMALL = "text-[13px] leading-normal text-surf-ink-muted";

/**
 * Words with the plotter roll's width in them. The width alone is marked, so it can be read on its own: it follows the
 * shaper's own system, Imperial or Metric.
 */
export function RollWords({ words, roll }: { words: (roll: string) => string; roll: string }) {
  const text = words(roll);
  const at = text.indexOf(roll);
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <span data-pricing-roll className="whitespace-nowrap">
        {roll}
      </span>
      {text.slice(at + roll.length)}
    </>
  );
}

function BulletWords({ bullet, roll }: { bullet: PricingBullet; roll: string }) {
  if (bullet.boards) return boardsBullet(bullet.boards);
  const words = PRICING_COPY.bullets[bullet.key as keyof typeof PRICING_COPY.bullets];
  return typeof words === "function" ? <RollWords words={words} roll={roll} /> : words;
}

function CardPrice({ cents, interval }: { cents: PricingCardModel["cents"]; interval: PricingInterval }) {
  if (!cents) {
    return (
      <div>
        <p data-pricing-price>
          <span className={BIG_FIGURE}>{PRICING_COPY.free}</span>
        </p>
        <p className={cn(SMALL, "mt-1")}>{PRICING_COPY.noCard}</p>
      </div>
    );
  }
  const yearly = interval === "year";
  return (
    <div>
      <p data-pricing-price className="flex flex-wrap items-baseline gap-x-1.5 text-base">
        <span data-pricing-month={yearly ? undefined : ""} className={BIG_FIGURE}>
          {priceText(cents[interval])}
        </span>{" "}
        <span>{yearly ? PRICING_COPY.aYear : PRICING_COPY.aMonth}</span>
      </p>
      {yearly ? (
        <p data-pricing-month-worth className={cn(SMALL, "mt-1")}>
          {PRICING_COPY.aMonthPaidYearly(monthOfYearText(cents.year))}
        </p>
      ) : (
        <p data-pricing-year className={cn(SMALL, "mt-1")}>
          {PRICING_COPY.orAYear(priceText(cents.year))}
        </p>
      )}
    </div>
  );
}

/** Nothing to listen for: a page that is awake stays awake. */
function neverChanges(): () => void {
  return () => {};
}

/** True once the browser has taken the page over. False in the server's draw, and in the browser's first draw to match it. */
function useAwake(): boolean {
  return useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );
}

/**
 * What an early user reads under a paid card's price: that it is half price, with the usual price, and, on the free
 * month's own card, the last day it is free through. `usual` is null where there is no early price to explain.
 */
function EarlyLines({ usual, freeUntil }: { usual: string | null; freeUntil: string | null }) {
  const awake = useAwake();
  const day = awake ? lastWholeDayText(freeUntil) : null;
  return (
    <div className="-mt-2 grid gap-1">
      {usual !== null && (
        <p data-pricing-early-price className="text-[13px] leading-normal font-bold text-surf-ink">
          {PRICING_COPY.early.halfPrice(usual)}
        </p>
      )}
      {/* The line's room is there from the first draw, so nothing moves when its day arrives. */}
      {freeUntil !== null && (
        <p data-pricing-early-free className="min-h-[1.5em] text-[13px] leading-normal text-surf-ink">
          {day !== null && PRICING_COPY.early.freeThrough(day)}
        </p>
      )}
    </div>
  );
}

export function PricingCard({
  card,
  interval,
  roll,
  current,
  early,
}: {
  card: PricingCardModel;
  interval: PricingInterval;
  /** The plotter roll's width, in the shaper's own system. */
  roll: string;
  current: boolean;
  /** What this shaper is owed as an early user, from the server, or null for everyone else. */
  early: EarlyUserView | null;
}) {
  // Only a paid card has an early user's price, and only while the server handed the prices down.
  const earlyCents = card.tier !== "free" && card.cents ? (early?.cents?.[card.tier] ?? null) : null;
  // The free month is said on the card of the plan it gives: the shaper's own.
  const freeMonth = early !== null && early.freeUntil !== null && card.tier !== "free";
  const usual = earlyCents !== null && card.cents ? [priceText(card.cents[interval]), interval === "year" ? PRICING_COPY.aYear : PRICING_COPY.aMonth].join(" ") : null;
  return (
    <li
      data-pricing-card={card.tier}
      data-pricing-tier={card.tier}
      className="flex min-w-0 flex-col overflow-hidden rounded-[10px] border border-surf-line bg-surf-ground text-surf-ink"
    >
      <h2 data-pricing-name className={cn("px-[18px] py-4 text-[22px] leading-[1.15] font-extrabold", BAND[card.tier])}>
        {card.name}
      </h2>
      <div className="flex flex-1 flex-col gap-3 px-[18px] pt-[18px] pb-7">
        <CardPrice cents={earlyCents ?? card.cents} interval={interval} />
        {early !== null && (usual !== null || (freeMonth && current)) && <EarlyLines usual={usual} freeUntil={freeMonth && current ? early.freeUntil : null} />}
        <p className="text-sm leading-normal">{PRICING_COPY.cardLine[card.tier]}</p>
        {card.below && <p className={cn(SMALL, "font-bold")}>{PRICING_COPY.everythingIn(card.below)}</p>}
        <ul className="grid gap-2 text-sm leading-[1.4]">
          {card.bullets.map((bullet) => (
            <li key={bullet.key} data-pricing-bullet={bullet.key} className="flex gap-2">
              <CheckIcon aria-hidden strokeWidth={3} className="mt-0.5 size-4 flex-none text-surf-accent-ink" />
              <span className="min-w-0">
                <BulletWords bullet={bullet} roll={roll} />
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-1">
          <PlanButton tier={card.tier} name={card.name} interval={interval} current={current} freeMonth={freeMonth} />
        </div>
      </div>
    </li>
  );
}

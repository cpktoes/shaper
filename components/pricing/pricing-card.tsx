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
 * free through, and its button keeps that plan at the price on the card (`plan-button.tsx`). The early user's prices are not in the
 * tier table and are typed nowhere a browser loads: the server works them out for that one account and the pricing model
 * puts them on the card, with the usual price beside them (`usual`). For everyone else there is no `usual` and no free
 * month, and the card is exactly what it was.
 *
 * The free month's last day is written in the shaper's own time zone (D-13), which only their browser knows. So that
 * line's words are drawn once the page is awake in the browser, in room that is already there, and never first with
 * another place's day.
 *
 * **Before plans start (Phase 31, D-07).** While the page can only be read, a paid card is handed a start line (the day
 * plans start, or that they start soon) and draws it where its button stands. The plan button is then not drawn at all,
 * so nothing on a paid card can be pressed. The free card keeps its button, whose only form is the Start Designing link.
 */

import { CheckIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { PlanButton } from "@/components/pricing/plan-button";
import { lastWholeDayText } from "@/lib/entitlements/founding";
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
export function useAwake(): boolean {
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
  // Until then the same words stand unseen with their day in one fixed zone, so the line has its full room, one row or two.
  const day = awake ? lastWholeDayText(freeUntil) : lastWholeDayText(freeUntil, "UTC");
  return (
    <div className="-mt-2 flex flex-col gap-1">
      {usual !== null && (
        <p data-pricing-early-price className="text-[13px] leading-normal font-bold text-surf-ink">
          {PRICING_COPY.early.halfPrice(usual)}
        </p>
      )}
      {day !== null && (
        <p data-pricing-early-free className={cn("text-[13px] leading-normal text-surf-ink", !awake && "invisible")}>
          {PRICING_COPY.early.freeThrough(day)}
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
  freeUntil,
  startsLine = null,
}: {
  card: PricingCardModel;
  interval: PricingInterval;
  /** The plotter roll's width, in the shaper's own system. */
  roll: string;
  current: boolean;
  /** The end of an early user's free month, while that is what the shaper is on, or null for everyone else. */
  freeUntil: string | null;
  /** Before plans start: what a paid card says where its button will be. Null on the ordinary page. */
  startsLine?: string | null;
}) {
  const freeMonth = freeUntil !== null && card.tier !== "free";
  // The free month is said on the card of the plan it gives: the shaper's own.
  const freeHere = freeMonth && current ? freeUntil : null;
  // The usual price is there only on a period whose price is an early user's.
  const usualCents = card.usual?.[interval];
  const usual = usualCents === undefined ? null : [priceText(usualCents), interval === "year" ? PRICING_COPY.aYear : PRICING_COPY.aMonth].join(" ");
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
        <CardPrice cents={card.cents} interval={interval} />
        {(usual !== null || freeHere !== null) && <EarlyLines usual={usual} freeUntil={freeHere} />}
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
          {startsLine !== null && card.tier !== "free" ? (
            // As tall as the button it stands for, so the card keeps its shape. Words only: nothing here can be pressed.
            <p data-pricing-starts className="flex min-h-11 items-center justify-center rounded-lg bg-surf-well px-3 py-1 text-center text-sm font-bold text-surf-ink">
              {startsLine}
            </p>
          ) : (
            <PlanButton tier={card.tier} name={card.name} interval={interval} current={current} freeMonth={freeMonth} price={card.cents && priceText(card.cents[interval])} />
          )}
        </div>
      </div>
    </li>
  );
}

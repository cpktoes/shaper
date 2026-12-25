"use client";

/**
 * One plan's card on the pricing page (Phase 27, D-03; sketch 029, Colour): a band of colour across the top with the
 * plan's name in it, the price, one line on who it is for, what it adds, and its button.
 *
 * The bands follow whichever theme is on. Each theme says what its three are in `app/globals.css` (`--surf-tier-*`), and
 * this file types no colour of its own. Which bullets a card lists comes from the pricing model, which
 * works them out from the tier table; every word comes from `pricing-copy.ts`.
 */

import { CheckIcon } from "lucide-react";
import { PlanButton } from "@/components/pricing/plan-button";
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

export function PricingCard({
  card,
  interval,
  roll,
  current,
}: {
  card: PricingCardModel;
  interval: PricingInterval;
  /** The plotter roll's width, in the shaper's own system. */
  roll: string;
  current: boolean;
}) {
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
          <PlanButton tier={card.tier} name={card.name} interval={interval} current={current} />
        </div>
      </div>
    </li>
  );
}

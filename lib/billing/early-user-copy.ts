/**
 * The early user's words outside the pricing page and the agreement window (Phase 30, plan 30-07; D-12, D-13, D-15,
 * D-20): what Your plan says to a shaper who had an account before launch day, and the thin strip in the last week of
 * their free month. On a screen they are an "early user", never a founder. This is the page to mark up.
 *
 * **Two kinds of day.** A sentence that promises something "through" or "by" a day names the last day that is the
 * shaper's from its first minute to its last (`lastWholeDayText`). The one sentence about something already over names
 * the day it stopped (`planDayText`), which is the day after. Both are written by the page, in the shaper's own time
 * zone, and are handed in here already written out.
 *
 * Loaded by the browser: it types no price and imports no price list. The early user's price on the strip arrives as a
 * number from the server, for that one account. Nothing here says a price never changes (D-16), and the sentence that
 * says a plan or a free month is over is followed by the app's own words that every board is kept.
 */

import { FREE_MONTH_STRIP_DAYS, HALF_PRICE_DAYS, foundingDates, lastWholeDayText } from "@/lib/entitlements/founding";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { BILLING_COPY, KEPT_BOARDS_WORDS } from "./billing-copy";
import { planDayText, type PlanView } from "./plan-view";

const { low: LOWER, high: HIGHER } = TIER_NAMES;

export const EARLY_USER_COPY = {
  /** Your plan's sentences. */
  yourPlan: {
    /** In the free month, under the plan's name. `day` is the free month's last whole day. */
    freeThrough: (day: string): string => `Free for you through ${day}, as an early user. No card needed.`,
    /** Wherever a plan can still be started at half price. `day` is the last whole day it can. */
    startBy: (day: string): string => `Start the ${LOWER} or ${HIGHER} plan by ${day} and it is half price for as long as your plan keeps running.`,
    /** After the free month, with nothing paid for. `day` is the day it stopped. */
    freeMonthEnded: (day: string): string => `Your free month ended on ${day}.`,
    /** Straight after it: the app's own words, read and never typed again. */
    keptBoards: KEPT_BOARDS_WORDS,
    /** Under the price of a plan at the early user's price. */
    halfPrice: "That is the early user's price. It stays half price for as long as your plan keeps running.",
  },
  /** The strip above the rack and on the design pages, in the free month's last week. */
  strip: {
    /** `day` is the free month's last whole day; `monthCents` is what the plan costs this early user by the month. */
    sentence: (day: string, monthCents: number): string =>
      `Your free month of the ${LOWER} plan runs through ${day}. Keep the plan for ${priceText(monthCents)} ${PRICING_COPY.aMonth}.`,
    /** Its link, by the name Your plan's own button has. */
    seePlans: BILLING_COPY.yourPlan.buttons.seePlans,
    /** Its cross, heard by a screen reader. */
    dismiss: BILLING_COPY.cardFailedStrip.dismiss,
  },
} as const;

/** What the strip is handed: a moment and a price. Its names are its own, never those of the failed card's notice. */
export interface EarlyStripNotice {
  /** The instant the free month ends, as text. The strip writes its last whole day in the shaper's own time zone. */
  freeMonthEnds: string;
  /** What the lower paid plan costs this early user by the month, in US cents. */
  monthCents: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const HALF_PRICE_MS = HALF_PRICE_DAYS * DAY_MS;
/** How long before the free month's end the strip is first shown. */
export const FREE_MONTH_STRIP_MS = FREE_MONTH_STRIP_DAYS * DAY_MS;

/**
 * When an early user's free month ended, worked out from the end of their 60 days. Your plan's view of an account with
 * no plan carries that one moment, and both are counted from the same launch moment by the same rule (`foundingDates`),
 * so nothing more need be sent. Null for nothing and for a text that is not a time.
 */
export function freeMonthEndedAt(halfPriceUntil: string | null): Date | null {
  if (halfPriceUntil === null) return null;
  return foundingDates(new Date(new Date(halfPriceUntil).getTime() - HALF_PRICE_MS))?.freeUntil ?? null;
}

/** By which day a plan can still be started at half price, or null once it can't. */
function startByLine(halfPriceUntil: string | null, timeZone?: string): string | null {
  const by = lastWholeDayText(halfPriceUntil, timeZone);
  return by === null ? null : EARLY_USER_COPY.yourPlan.startBy(by);
}

/** Your plan's sentences in the free month, with their days in a time zone (the browser's own when none is given). */
export function freeMonthLines(view: Pick<PlanView, "freeUntil" | "halfPriceUntil">, timeZone?: string): string[] {
  const through = lastWholeDayText(view.freeUntil, timeZone);
  return [through === null ? null : EARLY_USER_COPY.yourPlan.freeThrough(through), startByLine(view.halfPriceUntil, timeZone)].filter((line) => line !== null);
}

/**
 * Your plan's sentences for an account with no paid plan. `usual` is what anyone in that place reads, and for everybody
 * but an early user inside the 60 days it is all there is. For them, a plan that ended keeps its own words with the
 * half-price sentence after them (D-20), and an account that never had one is told its free month is over instead.
 */
export function noPlanLines(usual: string, view: Pick<PlanView, "ended" | "halfPriceUntil">, timeZone?: string): string[] {
  const startBy = startByLine(view.halfPriceUntil, timeZone);
  if (startBy === null) return [usual];
  if (view.ended) return [usual, startBy];
  const day = planDayText(freeMonthEndedAt(view.halfPriceUntil), timeZone);
  if (day === null) return [usual];
  const { freeMonthEnded, keptBoards } = EARLY_USER_COPY.yourPlan;
  return [freeMonthEnded(day), keptBoards, startBy];
}

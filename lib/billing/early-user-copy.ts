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
 * **Before the first payment (plan 30-12, D-24).** A lower plan bought in the free month and not yet charged can
 * change to the top plan: above the button Your plan says they pay today and the top plan opens right away (plan
 * 32-10, 32-CONTEXT D-14: the top plan is paid for the day it is bought, never later). And a plan cancelled before its first payment is told it won't be charged, with the last whole day it is
 * theirs, but only when it stops no later than that payment's moment.
 *
 * **A plan bought in the free month (plan 30-11, D-24).** Its first payment is taken the day the free month ends. That
 * day is the day the month stops (`planDayText`), the same day the agreement window named. Your plan says it where it
 * would have said when the plan renews. The note on the way back from Stripe's page says, for the plan the free month
 * already gives, that it starts then. Only that plan can be bought this way: the plan above it is paid for the day it
 * is bought, in the free month too (plan 32-10, 32-CONTEXT D-14), and reads the note every buyer reads.
 *
 * Loaded by the browser: it types no price and imports no price list. The early user's price on the strip arrives as a
 * number from the server, for that one account. Nothing here says a price never changes (D-16), and the sentence that
 * says a plan or a free month is over is followed by the app's own words that every board is kept.
 */

import { FREE_MONTH_STRIP_DAYS, FREE_MONTH_TIER, HALF_PRICE_DAYS, foundingDates, lastWholeDayText } from "@/lib/entitlements/founding";
import { TIER_NAMES, type PaidTierId } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { BILLING_COPY, KEPT_BOARDS_WORDS } from "./billing-copy";
import { planDayText, type PlanView } from "./plan-view";

const { free: FREE, low: LOWER, high: HIGHER } = TIER_NAMES;

export const EARLY_USER_COPY = {
  /** Your plan's sentences. */
  yourPlan: {
    /** In the free month, under the plan's name: the pricing card's own sentence. `day` is the free month's last whole day. */
    freeThrough: PRICING_COPY.early.freeThrough,
    /** Wherever a plan can still be started at half price. `day` is the last whole day it can. */
    startBy: (day: string): string => `Start the ${LOWER} or ${HIGHER} plan by ${day} for half price.`,
    /** After the free month, with nothing paid for. `day` is the day it stopped. */
    freeMonthEnded: (day: string): string => `Your free month ended on ${day}.`,
    /** Straight after it: the app's own words, read and never typed again. */
    keptBoards: KEPT_BOARDS_WORDS,
    /** Under the price of a plan at the early user's price. */
    halfPrice: "Half price for as long as your plan keeps running.",
    /**
     * For a plan bought in the free month and not yet charged, where a plan that renews says its renewal's day (D-24).
     * `day` is the day the free month ends.
     */
    firstPayment: (day: string): string => `First payment on ${day}, when your free month ends.`,
    /**
     * Above the button that moves up, for the lower plan bought in the free month and not yet charged, in place of the
     * sentence about paying the difference: nothing has been paid, so there is no difference (plan 30-12, D-24). The
     * higher plan is paid for that day, and opens on that payment (plan 32-10, 32-CONTEXT D-14). `name` is the higher
     * plan's, from the tier table.
     */
    moveUpPaysToday: (name: string): string => `Move up to the ${name} plan and you pay today. It opens right away.`,
    /**
     * For a plan bought in the free month and cancelled before its first payment, in place of the sentence every
     * cancelled plan reads: the same sentence, with the promise that nothing will be charged (plan 30-12, D-24).
     * `day` is the last whole day the plan is theirs. The app's own words that every board is kept end it.
     */
    cancelledNotCharged: (day: string): string => `Your plan is cancelled, and you won't be charged. Its last day is ${day}, then you're on the ${FREE} plan. ${KEPT_BOARDS_WORDS}`,
  },
  /**
   * The note on the way back from Stripe's page, for the plan the free month already gives, bought in the free month
   * (D-24). The plan above it has none of its own: it was paid for on Stripe's page, so it reads the note every buyer
   * reads (plan 32-10, 32-CONTEXT D-14).
   */
  note: {
    /** `name` is the plan's, from the tier table; `day` is the day the free month ends. */
    startsOn: (name: string, day: string): string => `Your ${name} plan starts ${day}. You pay nothing until then.`,
  },
  /** The strip above the rack and on the design pages, in the free month's last week. */
  strip: {
    /** `day` is the free month's last whole day; `monthCents` is what the plan costs this early user by the month. */
    sentence: (day: string, monthCents: number): string =>
      `Your free ${LOWER} plan runs through ${day}. Keep it for ${priceText(monthCents)} ${PRICING_COPY.aMonth}.`,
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

/**
 * Your plan's line for a plan bought in the free month and not yet charged: the day of its first payment, in a time
 * zone (the browser's own when none is given). Null for every other view, and then the page says what it always did.
 */
export function firstPaymentLine(view: Pick<PlanView, "kind" | "firstPaymentAt">, timeZone?: string): string | null {
  if (view.kind !== "paid") return null;
  const day = planDayText(view.firstPaymentAt, timeZone);
  return day === null ? null : EARLY_USER_COPY.yourPlan.firstPayment(day);
}

/** An instant as a number, or null for nothing and for a text that is not a time. */
function instantOf(text: string | null): number | null {
  if (text === null) return null;
  const time = new Date(text).getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * Your plan's sentence for a plan bought in the free month and cancelled before its first payment, with the last
 * whole day the plan is theirs, in a time zone (the browser's own when none is given). It is said only when the plan
 * stops no later than the moment of its first payment: then nothing is ever charged for it. A plan that stops later
 * than that, and every other view, gets null, and the page says the sentence every cancelled plan reads, which
 * promises nothing about a charge.
 */
export function cancelledNotChargedLine(view: Pick<PlanView, "kind" | "day" | "firstPaymentAt">, timeZone?: string): string | null {
  if (view.kind !== "ending") return null;
  const stops = instantOf(view.day);
  const firstPayment = instantOf(view.firstPaymentAt);
  if (stops === null || firstPayment === null || stops > firstPayment) return null;
  const day = lastWholeDayText(view.day, timeZone);
  return day === null ? null : EARLY_USER_COPY.yourPlan.cancelledNotCharged(day);
}

/**
 * Your plan's sentence above the button that moves up, for a plan bought in the free month and not yet charged: they
 * pay for the higher plan today, and it opens right away. It names no day, so the time zone changes nothing; it is
 * taken so that every line of Your plan is asked for the same way. Null for every other view, and then the page says
 * what it always did above that button.
 */
export function moveUpHowLine(view: Pick<PlanView, "kind" | "canMoveUp" | "firstPaymentAt">, timeZone?: string): string | null {
  if (view.kind !== "paid" || !view.canMoveUp) return null;
  return planDayText(view.firstPaymentAt, timeZone) === null ? null : EARLY_USER_COPY.yourPlan.moveUpPaysToday(HIGHER);
}

/**
 * The note on the way back from Stripe's page for the plan the free month already gives, bought in the free month: it
 * starts the day its first payment is taken. The day is written for a time zone (the browser's own when none is
 * given). Null when there is no such moment, and for the plan above it, which is paid for the day it is bought and
 * never waits (plan 32-10, 32-CONTEXT D-14): then the note is the one every buyer reads.
 */
export function planStartsNote(tier: PaidTierId, firstPaymentAt: string | null | undefined, timeZone?: string): string | null {
  if (tier !== FREE_MONTH_TIER) return null;
  const day = planDayText(firstPaymentAt ?? null, timeZone);
  return day === null ? null : EARLY_USER_COPY.note.startsOn(TIER_NAMES[tier], day);
}

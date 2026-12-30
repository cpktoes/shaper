/**
 * When a plan bought during the free month is first paid for (Phase 30, plan 30-11, the founder's ruling D-24; and
 * Phase 32, plan 32-10, his ruling 32-CONTEXT D-14).
 *
 * **Only the plan the free month already gives waits.** An early user who buys the GOOD plan while their free month is
 * open gives a card that day and is charged nothing. The first payment is taken at the moment the free month ends, so
 * nobody loses a free day by paying early. Stripe is told that moment with the checkout, and this file is the one
 * place it is worked out. **The EPIC plan never waits** (D-14): it is charged the day it is bought, opens when that
 * payment goes through, and its month or year counts from that day. `firstPaymentLaterAt` takes the plan, so no
 * caller decides that for itself.
 *
 * - **The lead.** Stripe takes a first payment set for a moment ahead. Two hours ahead is the only lead its sandbox was
 *   seen to accept (2026-12-29); a shorter one was not tried. So inside the free month's last two hours no moment is
 *   sent: the plan starts, and is charged, right then, in the words the window had before this ruling. A plan started
 *   then still starts on the day the free month ends. `freeMonthEndAhead` is that question alone, whatever the plan:
 *   it is also what says a GOOD plan that waits is still far enough from its payment for the EPIC plan to be bought
 *   in its place.
 * - **Never before the free month's end.** Stripe counts in whole seconds. The moment is rounded UP to the second, so
 *   Stripe can never be told a moment before the free month's end.
 * - **The browser and the server decide alike.** The window works out whether to say "you pay nothing today" with the
 *   same function the server uses, each with its own clock. The server's answer is the one that counts: the moment sent
 *   to Stripe is worked out on the server from the account's own record, and nothing the browser sends can set it.
 *
 * - **A date Stripe would refuse.** Stripe takes a first payment's moment only when it falls inside the plan's first
 *   billing period, counted from the moment the plan is made. By the year that is always so. By the month it is not on
 *   a few days of the year: an account launched on the 28th, 29th or 30th of a month whose next month is shorter has a
 *   free month that ends on that shorter month's last day, and a plan made on a later day of the launch month, before
 *   the launch's own hour, would have a first period that ends a few hours sooner. `anchorFitsFirstPeriod` answers it,
 *   and the checkout turns such a press away before anything is agreed to or asked of Stripe. Had Stripe been asked,
 *   it would have refused, and nothing would have been charged either way. It can only happen to the plan that waits.
 *
 * Pure, and loaded by the browser: it imports no price list and nothing from the server.
 */

import { FREE_MONTH_TIER, monthsOnUtc } from "@/lib/entitlements/founding";

/** How far ahead the free month's end must be for the first payment to wait for it: two hours. See the header. */
export const FIRST_PAYMENT_LEAD_MS = 2 * 60 * 60 * 1000;

/** A moment as a number, or null: a Date or a text instant that is a real time, and nothing else. */
function timeOf(value: Date | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const time = value instanceof Date ? value.getTime() : typeof value === "string" ? new Date(value).getTime() : Number.NaN;
  return Number.isNaN(time) ? null : time;
}

/**
 * The free month's end, while it is at least the lead away from `nowMs`, whatever the plan. Null otherwise: no free
 * month open, its end less than the lead away or already past, or a value that is not a time.
 *
 * `freeMonthEnds` is the free month's end for as long as the month is open by the calendar: the reader's own answer
 * for the account's record on the server, and the same instant as text in what a page is handed.
 */
export function freeMonthEndAhead(freeMonthEnds: Date | string | null | undefined, nowMs: number): Date | null {
  const ends = timeOf(freeMonthEnds);
  if (ends === null || typeof nowMs !== "number" || Number.isNaN(nowMs)) return null;
  return ends - nowMs >= FIRST_PAYMENT_LEAD_MS ? new Date(ends) : null;
}

/**
 * The moment a plan of `tier` bought at `nowMs` is first paid for, when that is later than the purchase: the free
 * month's end, for the plan the free month already gives (`FREE_MONTH_TIER`) and only while that end is at least the
 * lead away. Null for every other plan, at any moment (D-14), and null where `freeMonthEndAhead` is: then the plan is
 * charged at the purchase.
 */
export function firstPaymentLaterAt(tier: unknown, freeMonthEnds: Date | string | null | undefined, nowMs: number): Date | null {
  return tier === FREE_MONTH_TIER ? freeMonthEndAhead(freeMonthEnds, nowMs) : null;
}

/** A moment in the whole seconds Stripe counts in, rounded UP: never a second before the moment itself. */
export function firstPaymentSeconds(moment: Date): number {
  return Math.ceil(moment.getTime() / 1000);
}

/** The longest a payment page's open time is ever taken to be here: a week. Anything longer is not a page's open time. */
const LONGEST_OPEN_MS = 7 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Would Stripe take `firstPaymentAt` as the first payment's moment of a plan billed by `interval`, for a plan made at
 * any moment from `fromMs` to `openMs` later? Stripe takes it only when it is no later than the end of the plan's first
 * billing period, which runs one month or one year from the moment the plan is made (`monthsOnUtc`, in whole seconds).
 *
 * A plan is made when the buyer finishes on Stripe's page, which can be any moment the page stands open, so every one
 * of them has to fit. The first period's end only ever moves later as the start moves later within one UTC day, and
 * can step back at a UTC midnight (the 29th's last day of February is the 28th's too). So it is enough to ask at the
 * start, at the end and at every UTC midnight between.
 *
 * What is judged is the moment as Stripe is told it: `firstPaymentAt` rounded up to the whole second
 * (`firstPaymentSeconds`). A moment exactly at the first period's end fits.
 *
 * False for anything that can't be judged (a moment or a time that is not one, a period that is neither a month nor a
 * year, an open time below nothing or longer than a week), so a caller that turns a false away sells nothing on a
 * guess. It never throws.
 */
export function anchorFitsFirstPeriod(firstPaymentAt: Date, interval: "month" | "year", fromMs: number, openMs: number): boolean {
  if (!(firstPaymentAt instanceof Date) || Number.isNaN(firstPaymentAt.getTime())) return false;
  if (typeof fromMs !== "number" || !Number.isFinite(fromMs)) return false;
  if (typeof openMs !== "number" || !Number.isFinite(openMs) || openMs < 0 || openMs > LONGEST_OPEN_MS) return false;
  const months = interval === "month" ? 1 : interval === "year" ? 12 : null;
  if (months === null) return false;

  const anchorMs = firstPaymentSeconds(firstPaymentAt) * 1000;
  const lastMs = fromMs + openMs;
  const starts = [fromMs, lastMs];
  for (let midnight = Math.floor(fromMs / DAY_MS) * DAY_MS + DAY_MS; midnight <= lastMs; midnight += DAY_MS) starts.push(midnight);
  return starts.every((start) => {
    // Stripe counts a plan's start in whole seconds, and a start can only be read as earlier than it was, never later.
    const periodEnd = monthsOnUtc(Math.floor(start / 1000) * 1000, months);
    return !Number.isNaN(periodEnd) && periodEnd >= anchorMs;
  });
}

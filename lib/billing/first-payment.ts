/**
 * When a plan bought during the free month is first paid for (Phase 30, plan 30-11; the founder's ruling D-24).
 *
 * An early user who buys a plan while their free month is open gives a card that day and is charged nothing. The first
 * payment is taken at the moment the free month ends, so nobody loses a free day by paying early. Stripe is told that
 * moment with the checkout, and this file is the one place it is worked out.
 *
 * - **The lead.** Stripe takes a first payment set for a moment ahead. Two hours ahead is the only lead its sandbox was
 *   seen to accept (2026-12-29); a shorter one was not tried. So inside the free month's last two hours no moment is
 *   sent: the plan starts, and is charged, right then, in the words the window had before this ruling. A plan started
 *   then still starts on the day the free month ends.
 * - **Never before the free month's end.** Stripe counts in whole seconds. The moment is rounded UP to the second, so
 *   Stripe can never be told a moment before the free month's end.
 * - **The browser and the server decide alike.** The window works out whether to say "you pay nothing today" with the
 *   same function the server uses, each with its own clock. The server's answer is the one that counts: the moment sent
 *   to Stripe is worked out on the server from the account's own record, and nothing the browser sends can set it.
 *
 * Pure, and loaded by the browser: it imports no price list and nothing from the server.
 */

/** How far ahead the free month's end must be for the first payment to wait for it: two hours. See the header. */
export const FIRST_PAYMENT_LEAD_MS = 2 * 60 * 60 * 1000;

/** A moment as a number, or null: a Date or a text instant that is a real time, and nothing else. */
function timeOf(value: Date | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const time = value instanceof Date ? value.getTime() : typeof value === "string" ? new Date(value).getTime() : Number.NaN;
  return Number.isNaN(time) ? null : time;
}

/**
 * The moment a plan bought at `nowMs` is first paid for, when that is later than the purchase: the free month's end,
 * while it is at least the lead away. Null otherwise (no free month open, its end less than the lead away or already
 * past, or a value that is not a time), and then the plan is charged at the purchase.
 *
 * `freeMonthEnds` is the free month's end for as long as the month is open by the calendar: the reader's own answer
 * for the account's record on the server, and the same instant as text in what a page is handed.
 */
export function firstPaymentLaterAt(freeMonthEnds: Date | string | null | undefined, nowMs: number): Date | null {
  const ends = timeOf(freeMonthEnds);
  if (ends === null || typeof nowMs !== "number" || Number.isNaN(nowMs)) return null;
  return ends - nowMs >= FIRST_PAYMENT_LEAD_MS ? new Date(ends) : null;
}

/** A moment in the whole seconds Stripe counts in, rounded UP: never a second before the moment itself. */
export function firstPaymentSeconds(moment: Date): number {
  return Math.ceil(moment.getTime() / 1000);
}

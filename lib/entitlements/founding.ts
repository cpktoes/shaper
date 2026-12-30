/**
 * The one rule for an early user's dates (Phase 30, D-01, D-02, D-13).
 *
 * Everyone with an account before launch day is an early user. What makes an account one is a single stored moment on
 * its record, the launch moment, and every date an early user is ever shown or held to is worked out from that moment
 * here and nowhere else:
 *
 * - the free month ends one calendar month after the launch moment (D-01);
 * - a plan can be started at half price until 60 days after it (D-02).
 *
 * No screen, action or script works a date out for itself: they ask this file. Nothing is stored but the moment, so a
 * date can never disagree with another, and a window opens and closes at the moment a page asks, with no job to run.
 *
 * A wrong value gives nobody anything. A moment that is missing, that is not a time, or that is still to come opens
 * neither window: the account is then simply not an early user yet, never an error.
 *
 * Both windows end the way a grant's end and a paid plan's end do in `reader.ts`: one second before the end the
 * window is open, and at the end moment itself it is closed.
 *
 * Pure on purpose, and the fourth file of this folder that imports nothing (`purity.test.ts`): it never reaches a
 * database, Clerk, React, Next or Stripe, so the browser may load it as well as the server.
 */

/**
 * The tier an early user is on for nothing during the free month (D-01): the lower paid plan. The reader gives it, and
 * the words for a plan bought in the free month turn on it: that plan starts when the free month ends, where the plan
 * above it opens the day it is bought (plan 30-11, D-24).
 */
export const FREE_MONTH_TIER = "low" as const;

/** How many calendar months the free month lasts, counted from the launch moment (D-01). */
export const FREE_MONTHS = 1;

/** For how many days of 24 hours after the launch moment a plan can be started at half price (D-02). */
export const HALF_PRICE_DAYS = 60;

/** In how many of the free month's last days the strip that says it is ending is shown (D-12). */
export const FREE_MONTH_STRIP_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

/** An early user's three moments. Every one is a real time: a set of dates is never handed out with a bad one in it. */
export interface FoundingDates {
  /** The launch moment itself: when the free month and the 60 days both start. */
  launchAt: Date;
  /** When the free month ends. At this moment it is over. */
  freeUntil: Date;
  /** Until when a plan can be started at half price. At this moment the 60 days are over. */
  halfPriceUntil: Date;
}

/** Where an early user stands at a moment. */
export interface FoundingWindow {
  /** True when the record holds a launch moment that is a real time. It says nothing of whether that moment has come. */
  early: boolean;
  /** True from the launch moment up to, but not at, the free month's end. */
  freeMonthOpen: boolean;
  /** True from the launch moment up to, but not at, the end of the 60 days. */
  halfPriceOpen: boolean;
  /** The three moments, or null for an account that is not an early user. */
  dates: FoundingDates | null;
}

/**
 * What a page is handed about an early user, as plain values it can be sent as they are: the two ends as text instants,
 * each null once it no longer applies, what each paid plan costs an early user in cents, by the month and by the
 * year, or null when half price is not on offer, and the two moments a plan bought in the free month is worded by.
 * The prices are put in by the server, and only for an account it found to be an early user; this file types none.
 */
export interface EarlyUserView {
  /** The free month's end, while the free month is what the shaper is on. */
  freeUntil: string | null;
  /** The end of the 60 days, while a plan can still be started at half price. */
  halfPriceUntil: string | null;
  /** The early user's price of each paid plan, in cents. */
  cents: { low: { month: number; year: number }; high: { month: number; year: number } } | null;
  /**
   * The free month's end for as long as the month is open by the calendar, whatever the account holds (plan 30-11,
   * D-24): a plan bought before it is first paid for at it. Left out or null where there is none.
   */
  freeMonthEnds?: string | null;
  /** When a plan bought in the free month is first paid for, while that is still ahead. Left out or null where there is none. */
  firstPaymentAt?: string | null;
  /**
   * Which of the two paid plans that first payment is for (plan 30-12): the window says the top plan takes the lower
   * one's place only for an account whose lower plan was bought and not yet charged. Left out where there is none.
   */
  firstPaymentTier?: "low" | "high" | null;
}

/** A time that can be compared, or null: only a real Date that is a real time counts. */
function timeOf(value: unknown): number | null {
  if (!(value instanceof Date)) return null;
  const time = value.getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * The same day number and the same time of day, in UTC, a number of calendar months on. A day the later month does not
 * have becomes that month's last day: a month on from Jan 31 is the last day of February.
 *
 * This is also how a plan's billing period is counted, so `lib/billing/first-payment.ts` asks it whether a first
 * payment's moment falls inside a plan's first period (plan 30-11, D-24). Because of the last-day rule a later start
 * can have an earlier end: a month on from the morning of Jan 29 is before a month on from the evening of Jan 28.
 * A time that is not one gives a time that is not one.
 */
export function monthsOnUtc(time: number, months: number): number {
  const from = new Date(time);
  const firstOfThatMonth = new Date(0);
  firstOfThatMonth.setUTCFullYear(from.getUTCFullYear(), from.getUTCMonth() + months, 1);
  const lastDay = new Date(0);
  lastDay.setUTCFullYear(firstOfThatMonth.getUTCFullYear(), firstOfThatMonth.getUTCMonth() + 1, 0);
  const on = new Date(0);
  on.setUTCFullYear(firstOfThatMonth.getUTCFullYear(), firstOfThatMonth.getUTCMonth(), Math.min(from.getUTCDate(), lastDay.getUTCDate()));
  on.setUTCHours(from.getUTCHours(), from.getUTCMinutes(), from.getUTCSeconds(), from.getUTCMilliseconds());
  return on.getTime();
}

/**
 * An early user's three moments, from the launch moment alone: the free month ends `FREE_MONTHS` calendar months after
 * it (the same day number and time of day in UTC; a day the next month does not have becomes that month's last day),
 * and half price can be started until `HALF_PRICE_DAYS` days of 24 hours after it.
 *
 * Null for anything that is not a real Date holding a real time, and for a moment so far off that one of its dates
 * could not be a time: no dates are ever made up.
 */
export function foundingDates(launchAt: Date | null | undefined): FoundingDates | null {
  const launch = timeOf(launchAt);
  if (launch === null) return null;
  const freeUntil = monthsOnUtc(launch, FREE_MONTHS);
  const halfPriceUntil = launch + HALF_PRICE_DAYS * DAY_MS;
  if (Number.isNaN(freeUntil) || Number.isNaN(new Date(halfPriceUntil).getTime())) return null;
  return { launchAt: new Date(launch), freeUntil: new Date(freeUntil), halfPriceUntil: new Date(halfPriceUntil) };
}

/**
 * The month rule backwards (plan 30-12): the launch moment whose free month ends exactly at `freeMonthEnds`, or null
 * when no launch moment has that end.
 *
 * The answer is the same day number and time of day one month before. Some moments are the end of no free month: the
 * 29th, 30th or 31st of a month whose month before is shorter and has no such day (Mar 30 after a 28-day February,
 * Dec 31 after November). A launch on the shorter month's last day ends on that same day number, never later, so
 * nothing ends on those days. A short month's last day is the end of several launches (Jan 28 to 31 all end on
 * Feb 28); the answer is then the one with the same day number.
 *
 * It exists for the founder's test sitting, where a free month's end has to fall a few hours ahead: a shell's own
 * month arithmetic goes wrong at a month's end, and on those days there is no answer to find. Whatever it answers is
 * proved by running the month rule forwards on it. Null for anything that is not a real time.
 */
export function launchForFreeMonthEnd(freeMonthEnds: Date | null | undefined): Date | null {
  const end = timeOf(freeMonthEnds);
  if (end === null) return null;
  const launch = monthsOnUtc(end, -FREE_MONTHS);
  if (Number.isNaN(launch) || monthsOnUtc(launch, FREE_MONTHS) !== end) return null;
  return new Date(launch);
}

/**
 * Where a launch moment puts an account at `now`. Each window is open from the launch moment up to, but not at, its
 * end; before the launch moment both are closed. A launch moment that is not a valid time is not an early user's and
 * has no dates, and a `now` that is not a time opens nothing.
 */
export function foundingWindow(launchAt: Date | null | undefined, now: Date): FoundingWindow {
  const dates = foundingDates(launchAt);
  if (dates === null) return { early: false, freeMonthOpen: false, halfPriceOpen: false, dates: null };
  const at = timeOf(now);
  const started = at !== null && at >= dates.launchAt.getTime();
  return {
    early: true,
    freeMonthOpen: started && at < dates.freeUntil.getTime(),
    halfPriceOpen: started && at < dates.halfPriceUntil.getTime(),
    dates,
  };
}

/** The written form of a day: `Jan 20, 2027`, the form a plan's renewal day is written in. */
const DAY_FORM = { month: "short", day: "numeric", year: "numeric" } as const;

/** The year, month and day number an instant falls on in a time zone (the browser's own when none is given or known). */
function dayIn(time: number, timeZone: string | undefined): { year: number; month: number; day: number } {
  const how = { year: "numeric", month: "numeric", day: "numeric" } as const;
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat("en-US", { ...how, timeZone });
  } catch {
    // A time zone this browser does not know: its own.
    format = new Intl.DateTimeFormat("en-US", how);
  }
  const parts = format.formatToParts(new Date(time));
  const part = (type: "year" | "month" | "day") => Number(parts.find((found) => found.type === type)?.value);
  return { year: part("year"), month: part("month"), day: part("day") };
}

/**
 * The last day that is an early user's whole, when something of theirs stops at `instant`: the calendar day before the
 * day the instant falls on, in that time zone (the browser's own when none is given), written as `Jan 20, 2027`.
 *
 * The launch moment is a time of day, so the free month and the 60 days each stop part-way through a day. A sentence
 * that promises something "through" a day or "by" a day must name a day that is theirs from its first minute to its
 * last, and the day before the one it stops on is the last such day, in every time zone. The day it stops on is not
 * that day: part of it is already gone.
 *
 * Null for nothing and for a text that is not a time.
 */
export function lastWholeDayText(instant: string | Date | null, timeZone?: string): string | null {
  if (instant === null) return null;
  const time = timeOf(instant instanceof Date ? instant : new Date(instant));
  if (time === null) return null;
  const { year, month, day } = dayIn(time, timeZone);
  if (![year, month, day].every(Number.isFinite)) return null;
  // The day before, as a calendar day: noon UTC of that day number, written in UTC, so no clock change can move it.
  const dayBefore = new Date(0);
  dayBefore.setUTCFullYear(year, month - 1, day - 1);
  dayBefore.setUTCHours(12, 0, 0, 0);
  return new Intl.DateTimeFormat("en-US", { ...DAY_FORM, timeZone: "UTC" }).format(dayBefore);
}

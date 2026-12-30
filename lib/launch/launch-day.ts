/**
 * The launch day's one rule (Phase 31, D-07, D-11): from the day plans start, and from nothing else, every other day the
 * site and the thank-you email name, and what the site may say about it at a moment.
 *
 * **The days are never typed twice.** `launchDatesOf` works out the last free day and the last half-price day with the
 * same rule the account records use (`lib/entitlements/founding.ts`), so a page can never promise a day the app does not
 * keep. How long the free month and the half-price days are is that file's to say, not this one's.
 *
 * **One calendar day for every reader.** The notice is written before anyone's own launch moment exists, so the days are
 * worked out at noon UTC of the launch day and written in UTC. Once plans are on, each shaper's own pages show their own
 * days in their own time zone.
 *
 * **What the site may say** (`launchNoticeAt`) is one of three:
 *
 * - `none`: nothing. Plans are on, or there is no launch day, or what was typed is not a day.
 * - `dated`: the launch day is today or still to come in California, and the words carry the days.
 * - `soon`: the launch day has passed in California and plans are still off. The words name no day, and this answer holds
 *   no written day a caller could print, so the site can never say plans have started when they have not.
 *
 * Pure: it is handed the day, the switch's answer and the moment, and reads no setting, cookie or clock of its own. An
 * answer is plain values, so a page may hand it to the browser as it is.
 */

import { foundingDates, lastWholeDayText } from "@/lib/entitlements/founding";
import { noonUtc, pacificDayAt, parseCalendarDay, shortDayText } from "./calendar-day";

/** The three days a sentence may name, each already written out (`Jan 12, 2027`). */
export interface LaunchDates {
  /** The day plans start. */
  launchDay: string;
  /** The last whole day of the free month. */
  lastFreeDay: string;
  /** The last whole day a plan can be started at half price. */
  halfPriceDay: string;
}

/** What the site says about the launch day at a moment. `day` is the launch day itself, as `YYYY-MM-DD`. */
export type LaunchNotice =
  | { readonly kind: "none" }
  | { readonly kind: "dated"; readonly day: string; readonly dates: LaunchDates }
  | { readonly kind: "soon"; readonly day: string };

/** Nothing to say. */
export const NO_LAUNCH_NOTICE: LaunchNotice = Object.freeze({ kind: "none" });

/** The three written days for a launch day, or null for anything that is not exactly one real day. */
export function launchDatesOf(day: unknown): LaunchDates | null {
  const launch = parseCalendarDay(day);
  if (launch === null) return null;
  const dates = foundingDates(noonUtc(launch));
  if (dates === null) return null;
  const lastFreeDay = lastWholeDayText(dates.freeUntil, "UTC");
  const halfPriceDay = lastWholeDayText(dates.halfPriceUntil, "UTC");
  if (lastFreeDay === null || halfPriceDay === null) return null;
  return { launchDay: shortDayText(launch), lastFreeDay, halfPriceDay };
}

/**
 * What the site may say at `now`, from the launch day as it was typed and whether plans are on. Plans on wins over
 * everything: the notice is then gone by itself, whatever the setting still holds.
 */
export function launchNoticeAt(setting: unknown, plansOn: boolean, now: Date): LaunchNotice {
  if (plansOn) return NO_LAUNCH_NOTICE;
  const day = parseCalendarDay(setting);
  const dates = launchDatesOf(day);
  if (day === null || dates === null) return NO_LAUNCH_NOTICE;
  // Days are texts that sort as days: launch day itself, to its last second in California, is still ahead.
  return pacificDayAt(now) <= day ? { kind: "dated", day, dates } : { kind: "soon", day };
}

/**
 * The browser suite's stand-in: the cookie a test sets to play a launch day for its own browser. The server opens it
 * only where the dev picker is on, which is never in a production build (`lib/launch-day-server.ts`).
 */
export const LAUNCH_DAY_COOKIE = "shaper-launch-day-stand-in";

/** The day that cookie names, or null for no cookie or anything that is not exactly a day. */
export function launchDayChoice(raw: string | undefined): string | null {
  return parseCalendarDay(raw);
}

/**
 * The one place the launch day is read (Phase 31, D-07, D-11).
 *
 * The setting is `SHAPER_LAUNCH_DAY`, on the server only. It holds the day plans start, written exactly `YYYY-MM-DD`, a
 * real calendar day (`2027-01-12`). No other file reads it, and it has no twin a browser could read
 * (`lib/launch/launch-day-source.test.ts` holds both).
 *
 * What it does:
 *
 * - **Missing or mistyped** (`2027-1-12`, `2027-02-30`, a space or a time after it): no notice. The pricing page and the
 *   FAQ stay "not found" while plans are off, and there is no strip. Nothing is trimmed and nothing is guessed, so a
 *   typing slip shows nothing rather than a wrong day. A mistyped one leaves one fixed line in the server's log, without
 *   what was typed.
 * - **A day that is today or still to come in California, plans off or at interim:** the dated notice. The words carry
 *   the launch day, the last free day and the half-price day.
 * - **A day that has passed in California, plans still off or at interim:** the "soon" notice. The same pages are open
 *   and no line names a day.
 * - **Plans on:** no notice, whatever the setting still holds. The pricing page is the ordinary one and the strip is
 *   gone, with nothing to remember on the day.
 * - **On a Vercel Preview** plans are always off, so a Preview that has the setting shows the notice, to be looked at
 *   before the live site has it.
 *
 * **It decides words, never what can be bought or what a shaper holds.** Whether a plan can be bought is the go-live
 * switch's alone, and no billing action and nothing under `lib/billing` or `lib/entitlements` asks this file.
 *
 * **The browser suite.** Neither suite config sets a launch day, so the suite as a whole proves the site with none. A
 * test that needs one sets the stand-in's cookie for its own browser (`e2e/helpers/launch-day.ts`). The cookie is
 * opened only where the dev picker is on. `process.env.NODE_ENV` and the settings are read as literal property
 * accesses, because that literal form is what Next writes in as "production" when it builds: in a real build the cookie
 * is never opened, so nothing a visitor sends can set a day.
 *
 * **The day the new terms apply** (`resolveNewTermsDay`, plan 31-07) is here too, because the note on the site names it
 * beside the launch day. It is not a setting: it is read from the live terms page's own dated line, so the note can never
 * name a day that page does not carry.
 */

import { cookies } from "next/headers";
import { cache } from "react";
import { resolveEntitlements } from "./entitlements-server";
import { tierViewEnabled } from "./entitlements/reader";
import { parseCalendarDay, shortDayText } from "./launch/calendar-day";
import { LAUNCH_DAY_COOKIE, NO_LAUNCH_NOTICE, launchDayChoice, launchNoticeAt, type LaunchNotice } from "./launch/launch-day";
import { newTermsDayOf } from "./legal/fill-days";
import { readLegalDocument } from "./legal/read-document";

/** The launch day a browser test plays, or null. Never in a production build. */
async function standInDay(): Promise<string | null> {
  if (!tierViewEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_TIER_PICKER })) return null;
  return launchDayChoice((await cookies()).get(LAUNCH_DAY_COOKIE)?.value);
}

/** Said in the server's log when the setting is there but is not a day. One fixed sentence: nothing of what was typed. */
const NOT_A_DAY = "launch: the launch day's setting is there but is not a day written YYYY-MM-DD, so the site shows no launch day";

/** This request's answer, worked out. `resolveLaunchNotice` is the same thing remembered for the request. */
export async function resolveLaunchNoticeNow(): Promise<LaunchNotice> {
  if ((await resolveEntitlements()).entitlements.live) return NO_LAUNCH_NOTICE;
  const day = (await standInDay()) ?? process.env.SHAPER_LAUNCH_DAY;
  if (day && parseCalendarDay(day) === null) console.error(NOT_A_DAY);
  return launchNoticeAt(day, false, new Date());
}

/** What the site may say about the launch day on this request. Remembered for the request: asking again costs nothing. */
export const resolveLaunchNotice = cache(resolveLaunchNoticeNow);

/** Said in the server's log when the terms page could not be read. One fixed sentence: no path, no error text. */
const NO_TERMS_PAGE = "launch: the Terms of Service could not be read, so the note on the site leaves out the day the new terms apply";

/** Reads the live terms page and takes the new-terms day from its dated line. `resolveNewTermsDay` is this, remembered. */
async function resolveNewTermsDayNow(): Promise<string | null> {
  try {
    const day = newTermsDayOf(await readLegalDocument("terms"));
    return day === null ? null : shortDayText(day);
  } catch {
    console.error(NO_TERMS_PAGE);
    return null;
  }
}

/**
 * The day the new terms reach an account that already exists, as the screens write a day (`Jan 20, 2027`), or null: while
 * the terms page carries no such day, or when it can't be read. The note then has no line about it. Remembered for the
 * request.
 */
export const resolveNewTermsDay = cache(resolveNewTermsDayNow);

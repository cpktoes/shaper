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
 *   typing slip shows nothing rather than a wrong day.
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
 */

import { cookies } from "next/headers";
import { cache } from "react";
import { resolveEntitlements } from "./entitlements-server";
import { tierViewEnabled } from "./entitlements/reader";
import { LAUNCH_DAY_COOKIE, NO_LAUNCH_NOTICE, launchDayChoice, launchNoticeAt, type LaunchNotice } from "./launch/launch-day";

/** The launch day a browser test plays, or null. Never in a production build. */
async function standInDay(): Promise<string | null> {
  if (!tierViewEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_TIER_PICKER })) return null;
  return launchDayChoice((await cookies()).get(LAUNCH_DAY_COOKIE)?.value);
}

/** This request's answer, worked out. `resolveLaunchNotice` is the same thing remembered for the request. */
export async function resolveLaunchNoticeNow(): Promise<LaunchNotice> {
  if ((await resolveEntitlements()).entitlements.live) return NO_LAUNCH_NOTICE;
  const day = (await standInDay()) ?? process.env.SHAPER_LAUNCH_DAY;
  return launchNoticeAt(day, false, new Date());
}

/** What the site may say about the launch day on this request. Remembered for the request: asking again costs nothing. */
export const resolveLaunchNotice = cache(resolveLaunchNoticeNow);

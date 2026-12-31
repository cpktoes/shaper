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
 * name a day that page does not carry. The day a new privacy policy takes effect (`resolveNewPrivacyDay`) is read the same
 * way, from the live privacy page's own dated line.
 *
 * **The notice of the new terms** (`resolveTermsNotice`, Phase 32, D-10) reads that same line for its two days. It has
 * nothing to do with the launch day or the go-live switch: it is for every real signed-in session until the new terms
 * apply. The suite's stand-in shaper has no real session and so never sees it by accident. A test, or the founder at a
 * look, plays it with a cookie of its own, opened only where the dev picker is on.
 */

import { cookies } from "next/headers";
import { cache } from "react";
import { resolveEntitlements } from "./entitlements-server";
import { tierViewEnabled } from "./entitlements/reader";
import { pacificDayAt, parseCalendarDay, shortDayText } from "./launch/calendar-day";
import { LAUNCH_DAY_COOKIE, NO_LAUNCH_NOTICE, launchDayChoice, launchNoticeAt, type LaunchNotice } from "./launch/launch-day";
import { TERMS_NOTICE_COOKIE, termsNoticeAt, termsNoticeChoice, type TermsNotice, type TermsPageDays } from "./launch/terms-notice";
import { effectiveDayOf, newPolicyDayOf, newTermsDayOf } from "./legal/fill-days";
import { readLegalDocument } from "./legal/read-document";

/** One of the stand-in's cookies, or undefined. Never opened in a production build. */
async function standInCookie(name: string): Promise<string | undefined> {
  if (!tierViewEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_TIER_PICKER })) return undefined;
  return (await cookies()).get(name)?.value;
}

/** Said in the server's log when the setting is there but is not a day. One fixed sentence: nothing of what was typed. */
const NOT_A_DAY = "launch: the launch day's setting is there but is not a day written YYYY-MM-DD, so the site shows no launch day";

/** This request's answer, worked out. `resolveLaunchNotice` is the same thing remembered for the request. */
export async function resolveLaunchNoticeNow(): Promise<LaunchNotice> {
  if ((await resolveEntitlements()).entitlements.live) return NO_LAUNCH_NOTICE;
  const day = launchDayChoice(await standInCookie(LAUNCH_DAY_COOKIE)) ?? process.env.SHAPER_LAUNCH_DAY;
  if (day && parseCalendarDay(day) === null) console.error(NOT_A_DAY);
  return launchNoticeAt(day, false, new Date());
}

/** What the site may say about the launch day on this request. Remembered for the request: asking again costs nothing. */
export const resolveLaunchNotice = cache(resolveLaunchNoticeNow);

/** Said in the server's log when the terms page could not be read. One fixed sentence: no path, no error text. */
const NO_TERMS_PAGE = "launch: the Terms of Service could not be read, so the site does not say when the new terms apply";

/** The two days on the live terms page's own dated line, or null when the page can't be read. Read once for a request. */
const readTermsPageDays = cache(async (): Promise<TermsPageDays | null> => {
  try {
    const page = await readLegalDocument("terms");
    return { noticeDay: effectiveDayOf(page), newTermsDay: newTermsDayOf(page) };
  } catch {
    console.error(NO_TERMS_PAGE);
    return null;
  }
});

/**
 * The day the new terms reach an account that already exists, as the screens write a day (`Jan 20, 2027`), or null: while
 * the terms page carries no such day, or when it can't be read. The note then has no line about it.
 */
export async function resolveNewTermsDay(): Promise<string | null> {
  const day = (await readTermsPageDays())?.newTermsDay ?? null;
  return day === null ? null : shortDayText(day);
}

/** Said in the server's log when the privacy page could not be read. One fixed sentence: no path, no error text. */
const NO_PRIVACY_PAGE = "launch: the Privacy Policy could not be read, so the site does not say that there is a new one";

/** The day a new policy takes effect, from the live privacy page's own dated line, or null. Read once for a request. */
const readPrivacyPageDay = cache(async (): Promise<string | null> => {
  try {
    return newPolicyDayOf(await readLegalDocument("privacy"));
  } catch {
    console.error(NO_PRIVACY_PAGE);
    return null;
  }
});

/**
 * The day the new privacy policy takes effect, as the screens write a day (`Jan 2, 2027`), or null: while the privacy page
 * doesn't say that an older policy applies until then, or when it can't be read. The note then has no line about it.
 */
export async function resolveNewPrivacyDay(): Promise<string | null> {
  const day = await readPrivacyPageDay();
  return day === null ? null : shortDayText(day);
}

/** This request's notice, worked out. `resolveTermsNotice` is the same thing remembered for the request. */
async function resolveTermsNoticeNow(): Promise<TermsNotice | null> {
  const today = pacificDayAt(new Date());
  const played = termsNoticeChoice(await standInCookie(TERMS_NOTICE_COOKIE));
  if (played !== null) return termsNoticeAt(played, today);
  // `userId` is a real session or nothing: `signedIn` is also true for the suite's stand-in shaper.
  if ((await resolveEntitlements()).userId === null) return null;
  return termsNoticeAt(await readTermsPageDays(), today);
}

/**
 * The notice of the new terms for this request, or null for nothing to say: nobody signed in, a terms page that carries
 * no new-terms day or can't be read, or that day come. Remembered for the request.
 */
export const resolveTermsNotice = cache(resolveTermsNoticeNow);

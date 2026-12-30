/**
 * The browser suite's stand-in for Stripe (Phase 29, plan 29-11; the brand stand-in's pattern,
 * `lib/brand/brand-stand-in.ts`).
 *
 * The suite runs signed out, with no Stripe key, and must never send Stripe a request. So that a purchase can still be
 * walked in a browser (the window, the tick, the press, the page Stripe would show, the landing), a test picks with one
 * cookie what Stripe would say about its pretend shaper, and the billing actions answer a caller with no session from
 * that. Nothing is ever written and nothing is ever charged: every answer is worked out from the cookie's name alone.
 *
 * It is honoured only outside a production build AND with `SHAPER_BILLING_STAND_IN` exactly "1". That flag is set only
 * in `playwright.config.ts`'s `webServer.env`, which `playwright.prod.config.ts` strips, and never in Vercel or any env
 * file. The two files that ask (`lib/billing-stand-in-server.ts` and `app/test-stripe/page.tsx`) pass the literal
 * `process.env.NODE_ENV`, never through a variable, because that literal form is what Next writes in as "production"
 * when it builds. That is what makes the stand-in provably dead on the live site (`e2e/prod/billing-stand-in.spec.ts`).
 * On top of that, the server's glue answers nothing for a caller who is signed in, so a real account can never be
 * answered from a cookie.
 *
 * **The choices.** Each is a small set of paid facts, the same ones the account record keeps, and the reader's own
 * rule (`paidStanding` in `lib/entitlements/reader.ts`) turns them into a plan. Nothing here decides what a plan is
 * worth: a choice only says what Stripe holds.
 *
 * - `none`: Stripe holds no plan.
 * - `good-month`, `good-year`, `epic-month`: the lower paid plan by the month, the lower by the year, the higher by
 *   the month, each paid up and renewing.
 * - `cancelling`: the lower plan by the month, cancelled, still in force until a day to come.
 * - `card-failed`: the lower plan by the month whose card failed two days ago, kept until the day to fix it by.
 * - `stopped` (plan 29-05): the same plan whose card failed twenty days ago and was never fixed. Stripe has not yet
 *   cancelled it, and nothing is in force.
 * - `unfinished` (29-REVIEW WR-02): a first payment that was never finished, which Stripe has not closed yet. Stripe's
 *   word for it is `incomplete`, nothing is in force, and a press on Continue to Payment is told so.
 * - `no-key`: a server with no Stripe key, where payment is not open.
 *
 * **Ten early users (Phase 30).** Each of these also says when the pretend shaper's launch moment was
 * (`billingStandInLaunch`), which is what makes an account an early user; every choice above has none. What a launch
 * moment is worth (a free month, 60 days of half price) is never decided here: the reader's own `earlyStanding` decides
 * it, as for a real account.
 *
 * - `early-free`: launched ten days ago, no plan at Stripe. The free month has most of its days left.
 * - `early-last-week`: no plan at Stripe, and a launch moment that leaves three days of the free month.
 * - `early-after-free`: launched forty days ago, no plan at Stripe. The free month is over; the 60 days are open.
 * - `early-after-60`: launched seventy days ago, no plan at Stripe. The free month and the 60 days are both over.
 * - `early-good-month`: launched forty days ago, and pays for the lower plan by the month, paid up and renewing. (Ten
 *   days ago until plan 30-11: a plan whose paid time ends inside the free month now reads as one bought in it and not
 *   yet charged, and this choice is a plan that has been paid for.)
 * - `early-good-late`: launched seventy days ago, and pays for the lower plan by the month, paid up and renewing.
 * - `early-waiting-good` (plan 30-11, D-24): a launch moment that leaves three days of the free month, and the lower
 *   plan by the month bought in it and not yet charged. Stripe's word for it is `active`, and its paid time ends at
 *   the moment the free month ends, which is when its first payment is taken.
 * - `early-paid-epic` (plan 32-10, 32-CONTEXT D-14; it was `early-waiting-epic` while the top plan could be bought
 *   with nothing paid): the same launch moment, and the higher plan by the year bought in the free month and paid
 *   for that day, at half price. It is open because it is paid for, and its year counts from the day it was bought.
 * - `early-waiting-cancelled` (plan 30-13): the same launch moment, and the lower plan by the month bought in the free
 *   month and cancelled before its first payment. It stops at the moment that payment would have been taken, so
 *   nothing is ever charged for it.
 * - `early-last-hours` (plan 30-13): no plan at Stripe, and under two hours of the free month left. See
 *   `billingStandInLastHoursEnd` for how that is kept true at every moment, and for the few days of a year on which
 *   no launch moment gives it.
 *
 * The dates are counted from the start of today (by the world clock), so a choice reads the same all day and never
 * runs out, however long the suite is kept. `early-last-hours` alone is counted from the top of this hour, and reads
 * the same all hour.
 *
 * Pure: no React, browser, database, request or Stripe. It is loaded by the stand-in's page, so it imports nothing
 * that knows Stripe's SDK or its price list (`lib/billing/stripe-isolation.test.ts`).
 */

import { launchForFreeMonthEnd } from "@/lib/entitlements/founding";
import { earlyStanding, paidStanding, type PaidStanding } from "@/lib/entitlements/reader";
import { TIER_PRICE_CENTS, type PaidTierId } from "@/lib/entitlements/tier-table";
import { offeredPlanOf, type PlanInterval } from "./billing-copy";
import { PLAN_MARK_CHANGED, PLAN_MARK_WELCOME, safeReturnPath, withPlanMark, type ReturnPath } from "./return-path";

export const BILLING_STAND_IN_ENV = "SHAPER_BILLING_STAND_IN";

export const BILLING_STAND_IN_COOKIE = "shaper-billing-stand-in";

/** The page the suite sees where Stripe's own would be. Not found in a production build. */
export const BILLING_STAND_IN_ROUTE = "/test-stripe";

/** The name, in that page's address, of the page to go back to. */
export const BILLING_STAND_IN_TO = "to";

/**
 * True only when BOTH are true: `nodeEnv` is not the literal `"production"` string, and `flag` is exactly `"1"`. Every
 * other combination, a real production build with the flag somehow set among them, is false.
 */
export function billingStandInEnabled(input: { nodeEnv: string | undefined; flag: string | undefined }): boolean {
  return input.nodeEnv !== "production" && input.flag === "1";
}

/** A plan Stripe holds, as a choice names it. */
interface StandInPlan {
  tier: PaidTierId;
  interval: PlanInterval;
  /**
   * Paid up and renewing, cancelled and running out, kept while its card is failing, stopped because it was never
   * fixed, bought in the free month and waiting for its first payment, bought in the free month and cancelled
   * before that payment, or bought in the free month and paid for that day (the top plan, which never waits).
   */
  state: "renewing" | "cancelling" | "card-failed" | "stopped" | "waiting" | "waiting-cancelled" | "paid-in-free-month";
}

/** Every answer a test can ask for, by cookie value. See the header for what each stands for. */
export const BILLING_STAND_IN_CHOICES = {
  none: null,
  "good-month": { tier: "low", interval: "month", state: "renewing" },
  "good-year": { tier: "low", interval: "year", state: "renewing" },
  "epic-month": { tier: "high", interval: "month", state: "renewing" },
  cancelling: { tier: "low", interval: "month", state: "cancelling" },
  "card-failed": { tier: "low", interval: "month", state: "card-failed" },
  stopped: { tier: "low", interval: "month", state: "stopped" },
  unfinished: "unfinished",
  "no-key": "no-key",
  // Phase 30: ten early users. What Stripe holds for each is here; when each one's launch moment was is
  // `billingStandInLaunch`.
  "early-free": null,
  "early-last-week": null,
  "early-after-free": null,
  "early-after-60": null,
  "early-good-month": { tier: "low", interval: "month", state: "renewing" },
  "early-good-late": { tier: "low", interval: "month", state: "renewing" },
  "early-waiting-good": { tier: "low", interval: "month", state: "waiting" },
  "early-paid-epic": { tier: "high", interval: "year", state: "paid-in-free-month" },
  "early-waiting-cancelled": { tier: "low", interval: "month", state: "waiting-cancelled" },
  "early-last-hours": null,
} as const satisfies Record<string, StandInPlan | "unfinished" | "no-key" | null>;

export type BillingStandInChoice = keyof typeof BILLING_STAND_IN_CHOICES;

/** The choice a cookie names, or `null` for no cookie or anything that is not exactly a choice's name. */
export function billingStandInChoice(raw: string | undefined): BillingStandInChoice | null {
  if (raw === undefined) return null;
  return Object.hasOwn(BILLING_STAND_IN_CHOICES, raw) ? (raw as BillingStandInChoice) : null;
}

/** False for `no-key` alone: the server that choice plays has no Stripe key, so payment is not open there. */
export function billingStandInPaymentOpen(choice: BillingStandInChoice): boolean {
  return BILLING_STAND_IN_CHOICES[choice] !== "no-key";
}

/**
 * What the account record would hold about a paid plan, under the record's own names (`paidTier`, `paidStatus` and
 * the rest), so it can be handed to the reader's rule or to anything else that reads the record.
 */
export interface BillingStandInFacts {
  paidTier: PaidTierId | null;
  paidInterval: PlanInterval | null;
  /** Stripe's own word for the plan's state. */
  paidStatus: string | null;
  paidPeriodEnd: Date | null;
  paidCancelAt: Date | null;
  pastDueSince: Date | null;
  /** What the plan charges, in cents. Given only for a plan bought in the free month: that is known by its half price. */
  paidAmountCents?: number | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** How many days of its paid time a renewing plan has left: most of a month, or most of a year. */
const DAYS_LEFT: Record<PlanInterval, number> = { month: 20, year: 200 };
/** How many days from today a cancelled plan stops. */
const CANCELLING_DAYS_LEFT = 10;
/** How many days ago the failing card first failed. */
const CARD_FAILED_DAYS_AGO = 2;
/** How many days ago the card of a stopped plan first failed: well past the days a plan is kept for. */
const STOPPED_DAYS_AGO = 20;

const NO_FACTS: BillingStandInFacts = Object.freeze({
  paidTier: null,
  paidInterval: null,
  paidStatus: null,
  paidPeriodEnd: null,
  paidCancelAt: null,
  pastDueSince: null,
});

/**
 * The paid facts a choice stands for at `now`. Every date is a whole number of days from the start of today, so two
 * reads on the same day agree to the millisecond.
 */
export function billingStandInFacts(choice: BillingStandInChoice, now: Date): BillingStandInFacts {
  const plan = BILLING_STAND_IN_CHOICES[choice];
  if (plan === null || plan === "no-key") return { ...NO_FACTS };
  // Stripe's own word for a plan whose first payment never went through. No tier was ever paid for, so none is held.
  if (plan === "unfinished") return { ...NO_FACTS, paidStatus: "incomplete" };

  const today = Math.floor(now.getTime() / DAY_MS) * DAY_MS;
  const daysFromToday = (days: number) => new Date(today + days * DAY_MS);
  const facts: BillingStandInFacts = { ...NO_FACTS, paidTier: plan.tier, paidInterval: plan.interval };

  if (plan.state === "renewing") {
    return { ...facts, paidStatus: "active", paidPeriodEnd: daysFromToday(DAYS_LEFT[plan.interval]) };
  }
  if (plan.state === "waiting" || plan.state === "waiting-cancelled") {
    // Bought in the free month and not yet charged: in force, and paid up to the moment the free month ends. That
    // moment is asked of the reader's own rule, for a shaper with this launch moment and nothing else.
    const launch = billingStandInLaunch(choice, now);
    const ends = earlyStanding({ grantTier: null, grantEndsAt: null, foundingLaunchAt: launch }, now)?.freeMonthEnds ?? null;
    // Cancelled before that first payment: Stripe stops the plan at the moment the payment would have been taken.
    return {
      ...facts,
      paidStatus: "active",
      paidPeriodEnd: ends,
      paidCancelAt: plan.state === "waiting-cancelled" ? ends : null,
      paidAmountCents: TIER_PRICE_CENTS[plan.tier][plan.interval] / 2,
    };
  }
  if (plan.state === "paid-in-free-month") {
    // Bought today, in the free month, and paid for today at the early user's half price: in force, and paid up to a
    // month or a year from today, which is always past the free month's end.
    return {
      ...facts,
      paidStatus: "active",
      paidPeriodEnd: daysFromToday(plan.interval === "year" ? 365 : 30),
      paidAmountCents: TIER_PRICE_CENTS[plan.tier][plan.interval] / 2,
    };
  }
  if (plan.state === "cancelling") {
    const stops = daysFromToday(CANCELLING_DAYS_LEFT);
    return { ...facts, paidStatus: "active", paidPeriodEnd: stops, paidCancelAt: stops };
  }
  // The paid time ran out when the renewal's charge failed, and nothing has been paid since.
  const failed = daysFromToday(-(plan.state === "stopped" ? STOPPED_DAYS_AGO : CARD_FAILED_DAYS_AGO));
  return { ...facts, paidStatus: "past_due", paidPeriodEnd: failed, pastDueSince: failed };
}

/** How many days before today each early choice's launch moment was. The four with three days of the free month left, and the one with under two hours, are worked out, below. */
const LAUNCHED_DAYS_AGO: Partial<Record<BillingStandInChoice, number>> = {
  "early-free": 10,
  // Past the free month: a plan paid up to a day inside the free month would read as one not yet charged (D-24).
  "early-good-month": 40,
  "early-after-free": 40,
  "early-after-60": 70,
  "early-good-late": 70,
};

/** How many days of the free month `early-last-week` and the three choices with a plan bought in it have left. */
const LAST_WEEK_DAYS_LEFT = 3;
/** The choices whose launch moment leaves that many days: one with no plan, and three with a plan bought in the free month. */
const LEAVES_LAST_WEEK_DAYS: readonly BillingStandInChoice[] = ["early-last-week", "early-waiting-good", "early-paid-epic", "early-waiting-cancelled"];

const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

/**
 * The moment `early-last-hours`'s free month ends at `now`: 59 minutes past the next whole hour.
 *
 * That is always between 59 and 119 minutes ahead, so the pretend shaper is always inside the free month's last two
 * hours and never at the two hours themselves, which is where a first payment starts to be set later
 * (`FIRST_PAYMENT_LEAD_MS`): a plan bought now is charged now. The end moves only at the top of an hour, and the
 * state it gives is the same just before and just after, so two reads a moment apart agree on everything but, across
 * the top of an hour, the moment itself.
 */
export function billingStandInLastHoursEnd(now: Date): Date {
  return new Date((Math.floor(now.getTime() / HOUR_MS) + 1) * HOUR_MS + 59 * MINUTE_MS);
}

/**
 * The launch moment whose free month ends at that moment, by the month rule run backwards (`launchForFreeMonthEnd`),
 * or null when no launch moment has that end.
 *
 * A free month is a calendar month, so no launch's month ends on Mar 29, 30 or 31, nor on the 31st that follows a
 * month of thirty days (May 31, Jul 31, Oct 31 and Dec 31), each by the world clock. While the end above falls on one
 * of those days, no shaper anywhere is in the last two hours of a free month, and this answers null. A browser test
 * asks this first and is skipped then, with `billingStandInLastHoursNext` for when it can run.
 */
export function billingStandInLastHoursLaunch(now: Date): Date | null {
  return launchForFreeMonthEnd(billingStandInLastHoursEnd(now));
}

/** The first whole hour, from the top of `now`'s own hour on, in which the last two hours can be played. */
export function billingStandInLastHoursNext(now: Date): Date {
  let hour = Math.floor(now.getTime() / HOUR_MS) * HOUR_MS;
  // The longest run of days no free month ends on is three (Mar 29 to 31): five days of hours is always enough.
  for (let tries = 0; tries < 5 * 24 && billingStandInLastHoursLaunch(new Date(hour)) === null; tries += 1) hour += HOUR_MS;
  return new Date(hour);
}

/**
 * The start of the day whose free month ends `daysLeft` days after the start of today, asked of the reader's own rule
 * for an early user. A free month is a calendar month, so on a few days of a year no launch day's month ends exactly
 * then (nothing ends on Mar 29, 30 or 31, since a launch on Feb 28 ends on Mar 28 and one on Mar 1 ends on Apr 1; and
 * nothing ends on the 31st that follows a month of thirty days). On those days this is the launch day whose month ends
 * soonest after: a day or a few more, and still inside its last week. It is never a day whose free month is already
 * over.
 */
function launchLeavingDays(today: number, daysLeft: number): Date {
  const wanted = today + daysLeft * DAY_MS;
  // Twenty days ago is always early enough: its free month has at least eight days left. Each day further back leaves
  // one day fewer, or the same; the last one that still reaches the wanted day is the answer.
  let launch = today - 20 * DAY_MS;
  for (let ago = 21; ago <= 31; ago += 1) {
    const earlier = today - ago * DAY_MS;
    // The free month's end for a shaper with that launch moment and nothing else: null once it is over.
    const ends = earlyStanding({ grantTier: null, grantEndsAt: null, foundingLaunchAt: new Date(earlier) }, new Date(today))?.freeUntil?.getTime();
    if (ends === undefined || ends < wanted) break;
    launch = earlier;
  }
  return new Date(launch);
}

/**
 * The launch moment a choice's pretend shaper carries on their record at `now`, or null for every choice that is not
 * an early user (Phase 30). It is the start of a day by the world clock, as the paid facts' dates are, so two reads on
 * the same day agree to the millisecond and a day read off one page is the day read off the next.
 *
 * `early-last-hours` alone is not a day's start: its free month must end within two hours, so its launch moment is the
 * one whose month ends 59 minutes past the next whole hour, and two reads in the same hour agree. On the few days of a
 * year when no launch moment gives that end (`billingStandInLastHoursLaunch`), it falls back to the launch moment of
 * `early-last-week`: still an early user in the free month with no plan, with days left in place of hours.
 */
export function billingStandInLaunch(choice: BillingStandInChoice, now: Date): Date | null {
  const today = Math.floor(now.getTime() / DAY_MS) * DAY_MS;
  if (choice === "early-last-hours") return billingStandInLastHoursLaunch(now) ?? launchLeavingDays(today, LAST_WEEK_DAYS_LEFT);
  if (LEAVES_LAST_WEEK_DAYS.includes(choice)) return launchLeavingDays(today, LAST_WEEK_DAYS_LEFT);
  const ago = LAUNCHED_DAYS_AGO[choice];
  return ago === undefined ? null : new Date(today - ago * DAY_MS);
}

/**
 * What a choice's facts are worth at `now`, asked of the reader's own rule: the plan in force, until when, and the
 * day to fix a failing card by. Null for no plan.
 */
export function billingStandInStanding(choice: BillingStandInChoice, now: Date): PaidStanding | null {
  return paidStanding({ grantTier: null, grantEndsAt: null, ...billingStandInFacts(choice, now) }, now);
}

/** What the stand-in says about a press on the agreement window's button. */
export type BillingStandInCheckout = "unknown-plan" | "not-agreed" | "words-changed" | "unfinished" | "go";

/**
 * The checks a real press must pass before Stripe is asked for anything, in the real order (`startCheckoutFor`'s first
 * lines): the plan is one of the four on offer, the box is ticked, the words are the ones the server would show this
 * shaper now. `billing-stand-in.test.ts` asks the real code the same questions and holds the answers equal.
 *
 * `offerVersion` is the version of the words the server worked out for the pretend shaper's own offer (Phase 30: an
 * early user inside the 60 days is shown the early user's words, and their version is another; and every version is
 * worked out with the day the Terms of Service are dated). The action hands it in from the real road's own rule; this
 * file knows no price and reads no Terms, so it works none out. With no version handed in there are no words the
 * server stands behind, and no press agrees to them.
 *
 * Then, as on the real road, what Stripe holds: with the `unfinished` choice the press is told the last payment was
 * never finished, and goes nowhere. Every other choice goes on.
 */
export function billingStandInCheckout(input: {
  lookupKey: unknown;
  agreed: unknown;
  wordsVersion: unknown;
  choice?: BillingStandInChoice;
  offerVersion: string | null | undefined;
}): BillingStandInCheckout {
  if (offeredPlanOf(input.lookupKey) === null) return "unknown-plan";
  if (input.agreed !== true) return "not-agreed";
  if (typeof input.offerVersion !== "string" || input.wordsVersion !== input.offerVersion) return "words-changed";
  if (input.choice === "unfinished") return "unfinished";
  return "go";
}

/**
 * The address the stand-in sends a browser to where the real code would send it to Stripe's page: the stand-in's own
 * page on the same site, carrying the page to come back to. Both parts have already been matched against their fixed
 * lists (`allowedOrigin`, `safeReturnPath`), and nothing else rides along.
 */
export function billingStandInAddress(origin: string, returnPath: ReturnPath): string {
  return `${origin}${BILLING_STAND_IN_ROUTE}?${BILLING_STAND_IN_TO}=${encodeURIComponent(returnPath)}`;
}

/**
 * The address the stand-in sends a browser to where the real code would send it to one of Stripe's own pages from Your
 * plan (plan 29-05): the same stand-in page, carrying the page to come back to with the mark Stripe's page adds on the
 * way back from there. Both parts have already been matched against their fixed lists.
 */
export function billingStandInPortalAddress(origin: string, returnPath: ReturnPath): string {
  return `${origin}${BILLING_STAND_IN_ROUTE}?${BILLING_STAND_IN_TO}=${encodeURIComponent(withPlanMark(returnPath, PLAN_MARK_CHANGED))}`;
}

/**
 * The two ways out of the stand-in's page, as Stripe's own page has them: paid (back to the page with the mark that
 * makes it ask the server what the shaper's plan is) and back (the page alone). `to` is whatever the address said, and
 * is matched against the app's own pages again here: anything else is the home page.
 *
 * A visit from Your plan (plan 29-05) has one way back, as Stripe's own page does: the page it came from with the
 * changed mark, whatever was done there. So when `to` is exactly one of the app's own pages followed by that mark and
 * nothing more, both ways out lead there. Anything else after a page is dropped, as it always was.
 */
export function billingStandInLinks(to: unknown): { paid: string; back: string } {
  const path = safeReturnPath(to);
  const changed = withPlanMark(path, PLAN_MARK_CHANGED);
  if (to === changed) return { paid: changed, back: changed };
  return { paid: withPlanMark(path, PLAN_MARK_WELCOME), back: path };
}

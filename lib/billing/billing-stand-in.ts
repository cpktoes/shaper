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
 * The dates are counted from the start of today (by the world clock), so a choice reads the same all day and never
 * runs out, however long the suite is kept.
 *
 * Pure: no React, browser, database, request or Stripe. It is loaded by the stand-in's page, so it imports nothing
 * that knows Stripe's SDK or its price list (`lib/billing/stripe-isolation.test.ts`).
 */

import { paidStanding, type PaidStanding } from "@/lib/entitlements/reader";
import type { PaidTierId } from "@/lib/entitlements/tier-table";
import { AGREEMENT_WORDS_VERSION, offeredPlanOf, type PlanInterval } from "./billing-copy";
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
  /** Paid up and renewing, cancelled and running out, kept while its card is failing, or stopped because it was never fixed. */
  state: "renewing" | "cancelling" | "card-failed" | "stopped";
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
  if (plan.state === "cancelling") {
    const stops = daysFromToday(CANCELLING_DAYS_LEFT);
    return { ...facts, paidStatus: "active", paidPeriodEnd: stops, paidCancelAt: stops };
  }
  // The paid time ran out when the renewal's charge failed, and nothing has been paid since.
  const failed = daysFromToday(-(plan.state === "stopped" ? STOPPED_DAYS_AGO : CARD_FAILED_DAYS_AGO));
  return { ...facts, paidStatus: "past_due", paidPeriodEnd: failed, pastDueSince: failed };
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
 * three lines): the plan is one of the four on offer, the box is ticked, the words are this build's.
 * `billing-stand-in.test.ts` asks the real code the same questions and holds the answers equal.
 *
 * Then, as on the real road, what Stripe holds: with the `unfinished` choice the press is told the last payment was
 * never finished, and goes nowhere. Every other choice goes on.
 */
export function billingStandInCheckout(input: { lookupKey: unknown; agreed: unknown; wordsVersion: unknown; choice?: BillingStandInChoice }): BillingStandInCheckout {
  if (offeredPlanOf(input.lookupKey) === null) return "unknown-plan";
  if (input.agreed !== true) return "not-agreed";
  if (input.wordsVersion !== AGREEMENT_WORDS_VERSION) return "words-changed";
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

/**
 * What the shaper looking at this page is owed as an early user (Phase 30, D-03, D-12): what the pricing page and the
 * agreement window are handed, so they can show the free month's last day and the early user's own prices.
 *
 * **Who, and from where.** The caller's own account, from the session, and where that account's own record stands,
 * which the server's one reader already worked out for this request (`resolveEntitlements().early`: the free month's
 * end while the free month is what the shaper is on, and the end of the 60 days while a plan can still be started at
 * half price). Nothing the browser sends is read, and the record is not read a second time.
 *
 * **What the page is handed** is an `EarlyUserView`: the two ends as text instants, the free month's end for as long as
 * the month is open by the calendar and the moment a plan bought in it is first paid for (plan 30-11, D-24), and, only
 * while half price is on offer, what each paid plan costs this early user in cents, by the month and by the year. Those four figures are the
 * founders' prices. They are typed once, in Stripe's price list, and they leave the server only here, inside the view
 * of an account the server itself found to be an early user. No other account's page is ever handed them.
 *
 * **Everyone else gets nothing:** a visitor, an account that is not an early user, an early user past both the free
 * month and the 60 days (who then sees exactly what any shaper sees), a plan that can't be read, and everybody while
 * the go-live switch is off or at interim.
 *
 * **An account held for good gets nothing either (D-21).** The site owner's own account, and any account given a plan
 * with no end date, holds the top tier by a grant with no end date. Such an account is never sold a plan, so no page
 * draws it an early price, a free-month line or a button that pays, with the 60 days open or not: for it the pricing
 * page is exactly what it is for any shaper on the top plan. The reader's own `heldForGood` says which accounts they
 * are. A shaper whose top plan came from the old Pro tag is no such account from launch day: that grant ends at the
 * launch moment, and they are an early user like everyone else (D-22).
 *
 * **What it costs.** The answer is remembered for the request, as the plan reader's is, so the root layout and the
 * pricing page asking in the same request ask once. Nothing is asked of Stripe and nothing is written.
 *
 * **What a paying shaper's own plan charges (plan 30-07).** `resolvePaidPrice` answers the plan, the period and the
 * cents, and whether that is the early user's price, so the pricing page can show a shaper their own price and can
 * promise half price on the higher plan only to somebody a move up would really sell it to. It takes nothing: it asks
 * the session who is looking. Only for a shaper with a paid plan in force does it make one small read, of their own
 * row. A row that can't be read is answered `unknown`, and the page then promises no half price at all.
 *
 * **The strip in the free month's last week (plan 30-07).** `resolveEarlyStripNotice` is made from the same view: when
 * the free month ends and what keeping the plan costs, only while it is within its last days, and null for everyone
 * else. It costs no read of its own.
 *
 * **The browser suite.** With no session, only the suite's own stand-in is ever answered
 * (`lib/billing-stand-in-server.ts`: never in a production build), through `standInEarlyStanding`. That builds a
 * pretend record from the launch moment and the paid facts the stand-in's cookie names and asks the reader's own rule,
 * so the suite sees what a real account with that record would. A pretend shaper held on the top tier stands for an
 * account held for good (the site owner's own, or a plan given with no end date): its grant is the top tier with no
 * end date, so it shows no free month (D-21). Any other pretend shaper has no grant at all, so beside a free month it
 * is on the free month. One pretend shaper is on the top tier because they bought it: the early user whose own plan,
 * bought in the free month, is the top one (plan 30-13). That one is drawn on the top tier and has no grant, as the
 * real account would have none (`standInGrantTier`).
 *
 * **What the stand-in hands Your plan (plan 30-04).** `standInPlanFacts` answers the three things the plan's view is
 * made from for one of the stand-in's choices: the stored plan, the grant, and where the pretend shaper stands as an
 * early user. For the choices that are not early users they are exactly what the stand-in has always handed. For an
 * early user the grant is the top tier with no end date only when the pretend shaper is held on the top tier, and none
 * otherwise, so a free month reads as a free month and never as a plan given for nothing; and the two early choices
 * that pay carry the founders' price of their own plan, read from the price list through the guard here, because the
 * stand-in's own file may not know a price.
 *
 * **Where this file sits, and who may import it.** At the root of `lib/`, beside `lib/entitlements-server.ts`, and not
 * in the billing folder: the pricing page's server file may import no file from that folder
 * (`components/pricing/pricing-source.test.ts`). It reaches the price list, so no file marked for the browser and
 * nothing under `components/` may import it (`lib/billing/stripe-isolation.test.ts` follows every import and holds
 * that). A page's server file, the root layout and the billing actions are its callers.
 */

import { auth } from "@clerk/nextjs/server";
import { cache } from "react";
import { billingStandInForRequest } from "@/lib/billing-stand-in-server";
import { billingStandInFacts, billingStandInLaunch, type BillingStandInChoice } from "@/lib/billing/billing-stand-in";
import { foundersCents, foundersOfferAt } from "@/lib/billing/founders-guard";
import { FREE_MONTH_STRIP_MS, type EarlyStripNotice } from "@/lib/billing/early-user-copy";
import type { GrantFacts, PlanFacts } from "@/lib/billing/plan-view";
import { readPaidPlanFacts } from "@/lib/db/queries";
import { resolveEntitlements } from "@/lib/entitlements-server";
import type { EarlyUserView } from "@/lib/entitlements/founding";
import { earlyStanding, heldForGood, paidStanding, type AccountRecord, type EarlyStanding } from "@/lib/entitlements/reader";
import { TIER_IDS, TIER_PRICE_CENTS, type TierId } from "@/lib/entitlements/tier-table";
import type { PaidPrice } from "@/lib/pricing/pricing-model";

/** The top tier: the one a pretend shaper must be held on to stand for an account held for good. */
const TOP_TIER: TierId = TIER_IDS[TIER_IDS.length - 1];

/**
 * The grant on the suite's pretend record: the top tier with no end date when the pretend shaper is held on the top
 * tier, and none otherwise.
 *
 * One pretend shaper is drawn on the top tier and has no grant (plan 30-13): an early user whose own plan at Stripe is
 * the top one. The suite draws a pretend shaper on the tier its record opens, and that record opens the top tier
 * because the plan was bought, exactly as the real account's would. Read as a grant, it would be an account held for
 * good, which is sold nothing and shown nothing early, and the plan it bought could never be looked at. Every choice
 * that is not an early user's keeps the rule as it was, the one that pays for the top plan among them.
 */
function standInGrantTier(choice: BillingStandInChoice, heldTier: TierId, now: Date): TierId | null {
  if (heldTier !== TOP_TIER) return null;
  const boughtAsEarlyUser = billingStandInLaunch(choice, now) !== null && billingStandInFacts(choice, now).paidTier === TOP_TIER;
  return boughtAsEarlyUser ? null : TOP_TIER;
}

/**
 * The record the suite's pretend shaper stands for at `now`: the launch moment and the paid facts the stand-in's choice
 * names, and, as its grant, the top tier with no end date when the pretend shaper is held on the top tier
 * (`standInGrantTier`) and no grant at all otherwise. Never stored.
 */
export function standInEarlyRecord(choice: BillingStandInChoice, heldTier: TierId, now: Date): AccountRecord {
  return {
    grantTier: standInGrantTier(choice, heldTier, now),
    grantEndsAt: null,
    ...billingStandInFacts(choice, now),
    foundingLaunchAt: billingStandInLaunch(choice, now),
  };
}

/**
 * Where the suite's pretend shaper stands as an early user at `now`, by the reader's own rule over the record above.
 * Null for every choice that carries no launch moment.
 */
export function standInEarlyStanding(choice: BillingStandInChoice, heldTier: TierId, now: Date): EarlyStanding | null {
  return earlyStanding(standInEarlyRecord(choice, heldTier, now), now);
}

/**
 * Is the suite's pretend shaper held on the top tier for good? By the reader's own rule over the same pretend record:
 * true exactly when the pretend shaper is held on the top tier, whatever Stripe is said to hold, but for the one early
 * user who is there because they bought the top plan (`standInGrantTier`).
 */
export function standInHeldForGood(choice: BillingStandInChoice, heldTier: TierId, now: Date): boolean {
  return heldForGood(standInEarlyRecord(choice, heldTier, now), now);
}

/** What the stand-in hands Your plan for one choice: the three things the plan's view is made from. */
export interface StandInPlanFacts {
  /** The stored plan, as the account record would hold it. An early user's paid plan carries the price it really pays. */
  row: PlanFacts;
  /** The grant on the pretend record, or null for none. */
  grant: GrantFacts | null;
  /** Where the pretend shaper stands as an early user, or null for a choice that is not one. */
  early: EarlyStanding | null;
}

/**
 * What the suite's stand-in hands the plan's view (`planViewOf`) for a choice at `now` (plan 30-04). Never stored.
 *
 * A choice with no launch moment is not an early user: its row is the choice's paid facts and its grant is the tier
 * the pretend shaper is drawn on, exactly as the stand-in has always handed them, with no standing.
 *
 * An early user's standing is the reader's own answer for the pretend record (`standInEarlyStanding`). Its grant is the
 * top tier with no end date when the pretend shaper is held on the top tier (an account held for good: D-21), and none
 * otherwise, so every other early choice shows what its record says; the early user who bought the top plan has none
 * either (`standInGrantTier`). And its paid plan, where it has one, is at the founders' price for its own tier and
 * period, as a plan an early user started at half price is.
 */
export function standInPlanFacts(choice: BillingStandInChoice, heldTier: TierId, now: Date): StandInPlanFacts {
  const facts = billingStandInFacts(choice, now);
  if (billingStandInLaunch(choice, now) === null) return { row: facts, grant: { grantTier: heldTier, grantEndsAt: null }, early: null };

  const paysFor = facts.paidStatus === null ? null : foundersCents(facts.paidTier, facts.paidInterval);
  return {
    row: paysFor === null ? facts : { ...facts, paidAmountCents: paysFor },
    grant: standInGrantTier(choice, heldTier, now) === null ? null : { grantTier: TOP_TIER, grantEndsAt: null },
    early: standInEarlyStanding(choice, heldTier, now),
  };
}

/** The four founders' prices in cents, or null when the price list does not hold all four. */
function earlyCents(): EarlyUserView["cents"] {
  const of = (tier: "low" | "high") => {
    const month = foundersCents(tier, "month");
    const year = foundersCents(tier, "year");
    return month === null || year === null ? null : { month, year };
  };
  const low = of("low");
  const high = of("high");
  return low === null || high === null ? null : { low, high };
}

/**
 * The view a standing is worth: null when neither the free month nor the 60 days is open, so an early user past both
 * is handed nothing and sees what any shaper sees. The prices ride along only while half price is on offer, by the one
 * rule for that (`foundersOfferAt`).
 */
export function earlyUserViewOf(standing: EarlyStanding | null): EarlyUserView | null {
  if (standing === null) return null;
  if (standing.freeUntil === null && standing.halfPriceUntil === null) return null;
  return {
    freeUntil: standing.freeUntil === null ? null : standing.freeUntil.toISOString(),
    halfPriceUntil: standing.halfPriceUntil === null ? null : standing.halfPriceUntil.toISOString(),
    cents: foundersOfferAt(standing) === "none" ? null : earlyCents(),
    // The two moments a plan bought in the free month is worded by (D-24). A window only words a purchase with them:
    // whether a first payment really waits is decided on the server at the press, from the account's own record.
    freeMonthEnds: instantOf(standing.freeMonthEnds),
    firstPaymentAt: instantOf(standing.firstPaymentAt),
    // Which plan that first payment is for (plan 30-12), named only where there is one. Words only: the server builds
    // its own offer from the account's record at the press.
    ...(standing.firstPaymentTier === null || standing.firstPaymentTier === undefined ? {} : { firstPaymentTier: standing.firstPaymentTier }),
  };
}

/** A moment as a text instant, or null for none and for a date that is not a time. */
function instantOf(moment: Date | null | undefined): string | null {
  return moment instanceof Date && !Number.isNaN(moment.getTime()) ? moment.toISOString() : null;
}

/** Works out this request's answer. `resolveEarlyUser` below is the same thing remembered for the request. */
export async function resolveEarlyUserNow(): Promise<EarlyUserView | null> {
  const { userId, unreadable, entitlements, early, heldForGood: held } = await resolveEntitlements();
  if (!entitlements.live || unreadable) return null;

  if (userId === null) {
    const choice = await billingStandInForRequest();
    if (choice === null) return null;
    const now = new Date();
    // A pretend shaper held on the top tier stands for an account held for good: shown nothing, as a real one is.
    if (standInHeldForGood(choice, entitlements.tier, now)) return null;
    return earlyUserViewOf(standInEarlyStanding(choice, entitlements.tier, now));
  }

  // Held on the top tier for good: never sold a plan, so nothing of this is drawn for them (D-21).
  if (held === true) return null;
  // The server's reader answered this for the one record it read, at the same moment as the plan.
  return earlyUserViewOf(early ?? null);
}

/** What the caller is owed as an early user. Worked out once per request, however many places ask. */
export const resolveEarlyUser = cache(resolveEarlyUserNow);

/**
 * What the strip above the rack and the drawing says at `now`, or null for nothing to say: only while the free month is
 * what the shaper is on, only within its last seven days (`FREE_MONTH_STRIP_DAYS`), and gone at the moment it ends.
 */
export function earlyStripNoticeOf(view: EarlyUserView | null, now: Date): EarlyStripNotice | null {
  if (view === null || view.freeUntil === null || view.cents === null) return null;
  const left = new Date(view.freeUntil).getTime() - now.getTime();
  // Written so that a date that is not a time is no notice.
  if (!(left > 0 && left <= FREE_MONTH_STRIP_MS)) return null;
  return { freeMonthEnds: view.freeUntil, monthCents: view.cents.low.month };
}

/** What the strip is handed for the caller. Worked out once per request, from the answer above. */
export const resolveEarlyStripNotice = cache(async (): Promise<EarlyStripNotice | null> => earlyStripNoticeOf(await resolveEarlyUser(), new Date()));

/** What a shaper's own plan charges: null for nobody and nothing paid for, `unknown` when it could not be told just now. */
export type PaidPriceAnswer = PaidPrice | null | "unknown";

/**
 * One stored plan's price at `now`. Null when no paid plan is in force, by the reader's own rule (`paidStanding`).
 * `earlyUser` says whether the account is an early user's at all: half price on any other account is only its price.
 * A row from before the amount was stored has none, and reads as the plan's usual price.
 */
function paidPriceOf(row: PlanFacts, earlyUser: boolean, now: Date): PaidPriceAnswer {
  const standing = paidStanding({ grantTier: null, grantEndsAt: null, ...row }, now);
  if (standing === null) return null;
  const { tier } = standing;
  const interval = row.paidInterval;
  if (interval !== "month" && interval !== "year") return "unknown";
  const cents = row.paidAmountCents ?? TIER_PRICE_CENTS[tier][interval];
  return { tier, interval, cents, early: earlyUser && cents === foundersCents(tier, interval) };
}

/** Works out this request's answer. `resolvePaidPrice` below is the same thing remembered for the request. */
export async function resolvePaidPriceNow(): Promise<PaidPriceAnswer> {
  const { unreadable, entitlements, early, heldForGood: held } = await resolveEntitlements();
  if (!entitlements.live || unreadable) return null;
  const now = new Date();

  const { userId } = await auth();
  if (userId === null) {
    const choice = await billingStandInForRequest();
    if (choice === null || standInHeldForGood(choice, entitlements.tier, now)) return null;
    const facts = standInPlanFacts(choice, entitlements.tier, now);
    return paidPriceOf(facts.row, facts.early !== null, now);
  }

  // Nothing is paid for: held for good, on the free plan, or in the free month. No row is read for any of them.
  if (held === true || entitlements.tier === "free" || (early ?? null)?.freeUntil) return null;
  let row: PlanFacts | null;
  try {
    row = await readPaidPlanFacts(userId);
  } catch {
    // The error itself can carry the account's id, so it is not written down.
    console.error("The pricing page could not read what a shaper's own plan charges.");
    return "unknown";
  }
  return row === null ? null : paidPriceOf(row, (early ?? null) !== null, now);
}

/** What the caller's own paid plan charges. Worked out once per request, however many places ask. */
export const resolvePaidPrice = cache(resolvePaidPriceNow);

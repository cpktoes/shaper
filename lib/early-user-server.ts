/**
 * What the shaper looking at this page is owed as an early user (Phase 30, D-03, D-12): what the pricing page and the
 * agreement window are handed, so they can show the free month's last day and the early user's own prices.
 *
 * **Who, and from where.** The caller's own account, from the session, and where that account's own record stands,
 * which the server's one reader already worked out for this request (`resolveEntitlements().early`: the free month's
 * end while the free month is what the shaper is on, and the end of the 60 days while a plan can still be started at
 * half price). Nothing the browser sends is read, and the record is not read a second time.
 *
 * **What the page is handed** is an `EarlyUserView`: the two ends as text instants, and, only while half price is on
 * offer, what each paid plan costs this early user in cents, by the month and by the year. Those four figures are the
 * founders' prices. They are typed once, in Stripe's price list, and they leave the server only here, inside the view
 * of an account the server itself found to be an early user. No other account's page is ever handed them.
 *
 * **Everyone else gets nothing:** a visitor, an account that is not an early user, an early user past both the free
 * month and the 60 days (who then sees exactly what any shaper sees), a plan that can't be read, and everybody while
 * the go-live switch is off or at interim.
 *
 * **An account held for good gets nothing either (D-21).** The site owner's own account and the accounts marked by
 * hand hold the top tier by a grant with no end date. They are never sold a plan, so no page draws them an early
 * price, a free-month line or a button that pays, with the 60 days open or not: for them the pricing page is exactly
 * what it is for any shaper on the top plan. The reader's own `heldForGood` says who they are.
 *
 * **What it costs.** The answer is remembered for the request, as the plan reader's is, so the root layout and the
 * pricing page asking in the same request ask once. Nothing is asked of Stripe and nothing is written.
 *
 * **The browser suite.** With no session, only the suite's own stand-in is ever answered
 * (`lib/billing-stand-in-server.ts`: never in a production build), through `standInEarlyStanding`. That builds a
 * pretend record from the launch moment and the paid facts the stand-in's cookie names and asks the reader's own rule,
 * so the suite sees what a real account with that record would. A pretend shaper held on the top tier plays an account
 * marked by hand: its grant is the top tier with no end date, so it shows no free month (D-08). Any other pretend
 * shaper has no grant at all, so beside a free month it is on the free month.
 *
 * **Where this file sits, and who may import it.** At the root of `lib/`, beside `lib/entitlements-server.ts`, and not
 * in the billing folder: the pricing page's server file may import no file from that folder
 * (`components/pricing/pricing-source.test.ts`). It reaches the price list, so no file marked for the browser and
 * nothing under `components/` may import it (`lib/billing/stripe-isolation.test.ts` follows every import and holds
 * that). A page's server file, the root layout and the billing actions are its callers.
 */

import { cache } from "react";
import { billingStandInForRequest } from "@/lib/billing-stand-in-server";
import { billingStandInFacts, billingStandInLaunch, type BillingStandInChoice } from "@/lib/billing/billing-stand-in";
import { foundersCents, foundersOfferAt } from "@/lib/billing/founders-guard";
import { resolveEntitlements } from "@/lib/entitlements-server";
import type { EarlyUserView } from "@/lib/entitlements/founding";
import { earlyStanding, heldForGood, type AccountRecord, type EarlyStanding } from "@/lib/entitlements/reader";
import { TIER_IDS, type TierId } from "@/lib/entitlements/tier-table";

/** The top tier: the one a pretend shaper must be held on to play an account marked by hand. */
const TOP_TIER: TierId = TIER_IDS[TIER_IDS.length - 1];

/**
 * The record the suite's pretend shaper stands for at `now`: the launch moment and the paid facts the stand-in's choice
 * names, and, as its grant, the top tier with no end date when the pretend shaper is held on the top tier and no grant
 * at all otherwise. Never stored.
 */
export function standInEarlyRecord(choice: BillingStandInChoice, heldTier: TierId, now: Date): AccountRecord {
  return {
    grantTier: heldTier === TOP_TIER ? TOP_TIER : null,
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
 * true exactly when the pretend shaper is held on the top tier, whatever Stripe is said to hold.
 */
export function standInHeldForGood(choice: BillingStandInChoice, heldTier: TierId, now: Date): boolean {
  return heldForGood(standInEarlyRecord(choice, heldTier, now), now);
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
  };
}

/** Works out this request's answer. `resolveEarlyUser` below is the same thing remembered for the request. */
export async function resolveEarlyUserNow(): Promise<EarlyUserView | null> {
  const { userId, unreadable, entitlements, early, heldForGood: held } = await resolveEntitlements();
  if (!entitlements.live || unreadable) return null;

  if (userId === null) {
    const choice = await billingStandInForRequest();
    if (choice === null) return null;
    const now = new Date();
    // A pretend shaper held on the top tier plays an account marked by hand: shown nothing, as a real one is.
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

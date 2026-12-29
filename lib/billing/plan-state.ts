/**
 * Stripe's answer about a customer's plans, turned into the few facts the app keeps (Phase 29). Stripe is where the
 * truth about a plan lives; the account record holds a copy, and this file is the one place that copy is worked out.
 *
 * The rules, each of them here so each can be tested with no Stripe account and no network:
 *
 * - **Which plan counts.** A customer should have one plan. When Stripe lists more than one, the one that governs is
 *   the one in the strongest standing, then the higher tier, then the newest (`governingSubscription`). Standing comes
 *   first so that a plan a shaper is paying for always governs over one that gives them nothing (29-REVIEW WR-03):
 *   paid up (`active`, `trialing`), then a failed card still within its days (`past_due`), then any other plan that
 *   still exists (`incomplete`, `unpaid`), then an ended one.
 * - **Two plans on one account** is a mistake the founder is told about. A first payment that was never finished
 *   (`incomplete`) beside a plan that got further is not a second plan: nobody was charged for it and Stripe drops it
 *   within a day, so it is left out of the count (`countedPlans`).
 * - **A plan's tier comes from its product**, never from the price's lookup key alone: a price that is replaced hands
 *   its lookup key to the new price and leaves old plans on a price with no key (24-REVIEW WR-02). The two products'
 *   ids never change.
 * - **A tier only goes up on a paid invoice.** When Stripe's plan is on a higher tier than the stored one, the higher
 *   tier is written only if the plan's latest invoice is paid. Otherwise the stored tier stays. This is what stops a
 *   declined card from handing out a plan, on a first purchase and on a move up alike.
 * - **A stored plan that has ended is no plan.** A stored tier counts only while the stored status is one of
 *   `LIVE_STATUSES`. So buying again after a plan ended is a first purchase, and an unpaid one unlocks nothing.
 * - **A stored tier belongs to the stored plan.** It counts only when the plan Stripe is being read for is that same
 *   plan, by its id (29-REVIEW IN-05). With two plans on one account, the tier one of them was paid up to is never
 *   lent to the other: another plan's tier is written only on its own paid invoice.
 * - **When a plan ends is read from either of Stripe's two ways of saying so**: `cancel_at`, or `cancel_at_period_end`
 *   with the period's end. A plan cancelled in Stripe's portal sets the first and leaves the second false.
 * - **The first failed charge is remembered once.** While a plan is past due, the time its card first failed is the
 *   stored one if there is one, else the unpaid invoice's own time. A later failure never moves it, and it is cleared
 *   as soon as the plan is no longer past due (D-06). A plan that is past due always gets a time: the reader gives no
 *   paid access to a past-due plan without one, so that state is never written.
 * - **An ended plan is stored as Stripe gives it**: its status and when it ended. What that means for a shaper is the
 *   reader's decision (`paidStanding` in `lib/entitlements/reader.ts`), and for an ended plan the answer is no paid
 *   access.
 * - **What a plan charges is read from the price on the plan** (Phase 30, D-15): the first item's own price at Stripe,
 *   in cents, never the tier table's figure. An early user's plan is on a price of its own at half, and this is how
 *   the record comes to hold what they really pay. Only a whole number of cents above zero that the record's column
 *   can hold is a figure; anything else is stored as none (threat T-30-20). It is read afresh at every sync, so a
 *   renewal, a failed card and a cancellation each leave it exactly as Stripe has it: nothing here ever decides that
 *   a price has lapsed.
 * - **The price stored belongs to the tier stored.** Where a tier is held back because the higher plan's bill is not
 *   paid, the price the record held for that plan is held with it, and a plan that stores no tier (a first payment
 *   never finished, a product that is not ours) stores no price. So a shaper is never shown one plan at another
 *   plan's price.
 *
 * Every time here is one of Stripe's own, in seconds, turned into a date. Nothing reads a clock.
 *
 * Pure on purpose: no Stripe SDK, no database, no framework. It imports only the price list, for the two products
 * (`lib/billing/stripe-isolation.test.ts` holds that).
 */

import { PRODUCTS, type BillingInterval, type Tier } from "./stripe-catalog";

/**
 * Stripe's statuses for a plan that still exists and may yet be paid for. A customer with a plan in any of them is
 * never sold a second. (`canceled`, `incomplete_expired` and `paused` are the ones left out.)
 */
export const LIVE_STATUSES = ["active", "past_due", "trialing", "incomplete", "unpaid"] as const;

/** An invoice as far as this file reads one: whether it is paid, and when it was made (seconds). */
export interface StripeInvoiceLike {
  status: string | null;
  created: number;
}

/**
 * A subscription as far as the app reads one. Every name is Stripe's own, so the server's client can hand Stripe's
 * object over field for field. Times are in seconds, as Stripe gives them.
 */
export interface StripeSubscriptionLike {
  id: string;
  status: string;
  created: number;
  cancel_at: number | null;
  cancel_at_period_end: boolean;
  canceled_at: number | null;
  ended_at: number | null;
  items: {
    data: readonly {
      current_period_start: number;
      current_period_end: number;
      /**
       * The price the item is on. `id` and `unit_amount` are Stripe's own: the price's id and what it charges each
       * period, in cents (null for a price with no single figure). Both are optional here so a plan built by hand
       * with neither still reads, as a plan with no figure.
       */
      price: { id?: string; unit_amount?: number | null; product: string | { id: string }; recurring: { interval: string } | null };
    }[];
  };
  /** The latest invoice when Stripe was asked to send it along; its id alone, or nothing, when it was not. */
  latest_invoice: string | StripeInvoiceLike | null;
}

/** The facts the account record keeps about a paid plan. All null means Stripe holds no plan for the customer. */
export interface PaidFacts {
  subscriptionId: string | null;
  tier: Tier | null;
  interval: BillingInterval | null;
  /** Stripe's own word for the plan's state, stored as given. */
  status: string | null;
  periodEnd: Date | null;
  /** When a cancelled plan stops, or when an ended one stopped. Null for a plan that renews. */
  cancelAt: Date | null;
  /** When the card first failed. Set exactly while the plan is past due. */
  pastDueSince: Date | null;
  /** What the plan really charges each period, in cents, from the price on the plan at Stripe. Null where there is no such figure. */
  amountCents: number | null;
}

/** What the account record held before this read of Stripe, as far as the rules above need it. */
export interface StoredPlan {
  subscriptionId: string | null;
  paidTier: string | null;
  paidStatus: string | null;
  pastDueSince: Date | null;
  /** What the record held as the plan's price. Read only where the tier is held back, to hold its price back with it. */
  amountCents?: number | null;
}

/** The facts of an account with no plan at Stripe. */
export const NO_PAID_FACTS: PaidFacts = Object.freeze({
  subscriptionId: null,
  tier: null,
  interval: null,
  status: null,
  periodEnd: null,
  cancelAt: null,
  pastDueSince: null,
  amountCents: null,
});

const TIERS: readonly Tier[] = ["low", "high"];
const INTERVALS: readonly BillingInterval[] = ["month", "year"];

/** How high a tier stands: none is 0, then the tiers in the table's order. */
function rank(tier: Tier | null): number {
  return tier === null ? 0 : TIERS.indexOf(tier) + 1;
}

/** True for one of Stripe's statuses for a plan that still exists. Any other value of any type is not one. */
export function isLiveStatus(status: unknown): boolean {
  return LIVE_STATUSES.some((live) => live === status);
}

/** The tier a Stripe product stands for, or null for any product that is not one of the catalogue's two. */
export function tierOfProduct(productId: unknown): Tier | null {
  return PRODUCTS.find((product) => product.id === productId)?.tier ?? null;
}

/** The tier of the plan's first item, or null when it has no item or the item is on some other product. */
function tierOfSubscription(subscription: StripeSubscriptionLike): Tier | null {
  const product = subscription.items.data[0]?.price.product;
  return tierOfProduct(typeof product === "string" ? product : product?.id);
}

/** How many of a customer's plans are live. One is right; more than one is a mistake the founder is told about. */
export function liveCount(subscriptions: readonly StripeSubscriptionLike[]): number {
  return subscriptions.filter((subscription) => isLiveStatus(subscription.status)).length;
}

/**
 * How many plans count toward the founder's "two plans on one account" note. Every live plan, except that a first
 * payment never finished (`incomplete`) is left out beside a plan that got further than that: it charged nobody, and
 * Stripe drops it by itself within a day. Where every live plan is unfinished, they are all counted, as before.
 */
export function countedPlans(subscriptions: readonly StripeSubscriptionLike[]): number {
  const live = subscriptions.filter((subscription) => isLiveStatus(subscription.status));
  const finished = live.filter((subscription) => subscription.status !== "incomplete");
  return finished.length > 0 ? finished.length : live.length;
}

/** True when the customer has any live plan, on any product: nobody with one is sold a second. */
export function hasLivePlan(subscriptions: readonly StripeSubscriptionLike[]): boolean {
  return liveCount(subscriptions) > 0;
}

/**
 * How strong a plan's standing is, for choosing the one that governs: paid up and in force (3), a card that failed
 * and may yet be fixed (2), any other plan that still exists and gives no access (1), ended (0).
 */
function strength(status: string): number {
  if (status === "active" || status === "trialing") return 3;
  if (status === "past_due") return 2;
  return isLiveStatus(status) ? 1 : 0;
}

/**
 * The plan that governs, or null when Stripe lists none: the strongest standing first (see `strength`), then the
 * higher tier, then the newest. The list is not changed.
 */
export function governingSubscription(subscriptions: readonly StripeSubscriptionLike[]): StripeSubscriptionLike | null {
  const ordered = [...subscriptions].sort((a, b) => {
    const standing = strength(b.status) - strength(a.status);
    if (standing !== 0) return standing;
    const tier = rank(tierOfSubscription(b)) - rank(tierOfSubscription(a));
    if (tier !== 0) return tier;
    return b.created - a.created;
  });
  return ordered[0] ?? null;
}

/**
 * The tier the record held that still counts for the plan `subscriptionId`: only `low` or `high`, only while the
 * stored plan is live, and only when the stored plan is that very plan. A tier stored for another plan is no tier.
 */
export function storedTier(stored: StoredPlan | null, subscriptionId: string | null): Tier | null {
  if (stored === null || !isLiveStatus(stored.paidStatus)) return null;
  if (subscriptionId === null || stored.subscriptionId !== subscriptionId) return null;
  return TIERS.find((tier) => tier === stored.paidTier) ?? null;
}

const dateOf = (seconds: number | null | undefined): Date | null =>
  typeof seconds === "number" && Number.isFinite(seconds) ? new Date(seconds * 1000) : null;

/** The largest figure the record's own column can hold (a Postgres `integer`). */
const MOST_CENTS = 2_147_483_647;

/**
 * A price in cents, or null: only a whole number above zero that the record can hold is one. Stripe sends none for a
 * price charged by tiers, and anything that is not a plain figure is treated the same way, so a bad value is stored as
 * no price and can never stop the plan's other facts from being written.
 */
export function centsOf(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= MOST_CENTS ? value : null;
}

/**
 * The facts to store for the plan that governs, given what the record held before. `subscription` is null when Stripe
 * lists no plan at all, and the facts are then all null. See the header for each rule.
 */
export function paidFactsFrom(subscription: StripeSubscriptionLike | null, stored: StoredPlan | null): PaidFacts {
  if (subscription === null) return { ...NO_PAID_FACTS };

  const item = subscription.items.data[0];
  const invoice = typeof subscription.latest_invoice === "object" ? subscription.latest_invoice : null;
  const live = isLiveStatus(subscription.status);

  // A tier only goes up on a paid invoice. At or below the stored tier it is written as Stripe has it.
  const held = storedTier(stored, subscription.id);
  const atStripe = tierOfSubscription(subscription);
  const tier = rank(atStripe) > rank(held) && invoice?.status !== "paid" ? held : atStripe;
  // The price belongs to the tier. With no tier stored there is no price to store. Where the tier is held back, so is
  // the price the record held for this plan. Otherwise it is the figure on the plan's own price at Stripe.
  const heldBack = tier !== atStripe;
  const amountCents = tier === null ? null : centsOf(heldBack ? stored?.amountCents : item?.price.unit_amount);

  const periodEnd = item?.current_period_end ?? null;
  const ending = subscription.cancel_at ?? (subscription.cancel_at_period_end ? periodEnd : null);
  const cancelAt = live ? ending : (subscription.ended_at ?? ending ?? subscription.canceled_at);

  let pastDueSince: Date | null = null;
  if (subscription.status === "past_due") {
    const kept = stored !== null && stored.subscriptionId === subscription.id && stored.paidStatus === "past_due" ? stored.pastDueSince : null;
    // The unpaid invoice's own time; failing that, when the unpaid period began; failing that, when the plan was made.
    pastDueSince = kept ?? dateOf(invoice?.created) ?? dateOf(item?.current_period_start) ?? dateOf(subscription.created);
  }

  return {
    subscriptionId: subscription.id,
    tier,
    interval: INTERVALS.find((interval) => interval === item?.price.recurring?.interval) ?? null,
    status: subscription.status,
    periodEnd: dateOf(periodEnd),
    cancelAt: dateOf(cancelAt),
    pastDueSince,
    amountCents,
  };
}

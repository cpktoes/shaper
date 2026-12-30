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
 * - **One exception: the GOOD plan an early user bought in their free month** (Phase 30, plan 30-11; the founder's
 *   ruling D-24). Its card was taken and nothing is charged until the free month ends, so there is no paid bill to wait
 *   for. It is the plan the free month already gives, so storing it opens nothing new. **The EPIC plan is never such a
 *   plan** (Phase 32, plan 32-10; 32-CONTEXT D-14): it is paid for the day it is bought and opens on that paid bill,
 *   like any plan. `opensBeforeFirstCharge` is the one rule that says a plan is such a plan. `paidFactsFrom` calls it here; three
 *   doors each call it once more (plan 30-12): the checkout's look at the one live plan (`checkout.ts`), the read's
 *   ending of the plan that gives way (`sync.ts`) and the move up's standing (`move-up.ts`). A test names all four.
 *   Where it holds, the tier Stripe has is written though no bill is paid, and the paid time is written as ending at
 *   the first payment's own moment, whatever period Stripe reports before it. The rule holds only while that moment
 *   is still ahead: from then on the plan is read like any other.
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
 * Every time here is one of Stripe's own, in seconds, turned into a date. Nothing reads a clock: the one rule that
 * needs the time of the read is handed it.
 *
 * Pure on purpose: no Stripe SDK, no database, no framework. It imports only the price list, for the two products and
 * the early users' prices (`lib/billing/stripe-isolation.test.ts` holds that).
 */

import { PRICES, PRODUCTS, type BillingInterval, type Tier } from "./stripe-catalog";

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
  /**
   * The moment the plan's billing is counted from, in seconds. For a plan bought in the free month it is the moment of
   * the first payment (plan 30-11, D-24). Optional, so a plan built by hand without one still reads, as a plan with none.
   */
  billing_cycle_anchor?: number | null;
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

/**
 * The one plan that can wait for its first payment: the plan an early user's free month already gives (D-24, D-14).
 * This file may read nothing but the price list, so it is typed here; `FREE_MONTH_TIER` in
 * `lib/entitlements/founding.ts` is the rule, and a test holds this to it.
 */
export const WAITING_TIER: Tier = "low";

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

/**
 * True only when a figure in cents is the early user's price for one plan and billing period, by the price list: the
 * one place those four figures are typed. The plan must be exactly one of the two tiers, the period exactly one of the
 * two the app sells, and the figure a whole number of cents. No figure, no plan, no period, the usual price, another
 * plan's early price and the other period's are each false, so what cannot be judged is never taken for half price.
 *
 * It is the one rule for that question wherever the price list may be read. `opensBeforeFirstCharge` asks it of a
 * plan at Stripe. `storedFirstPayment` in `plan-change.ts` asks it of the stored copy (30-REVIEW WR-01), because a
 * plan paid for before the launch moment renews inside the free month and looks, by its dates alone, like one bought
 * in it. The reader (`lib/entitlements/reader.ts`) has the same question and may not read the price list, because a
 * browser loads it: it holds the stored figure against half the tier table's price instead, and a test holds its
 * answer to this rule's for every price in the list.
 */
export function isEarlyPrice(tier: unknown, interval: unknown, cents: unknown): boolean {
  const figure = centsOf(cents);
  if (figure === null) return false;
  const early = PRICES.find((price) => price.set === "founders" && price.tier === tier && price.interval === interval);
  return early !== undefined && figure === early.cents;
}

/**
 * A plan as far as the rule for one bought in the free month reads it (`opensBeforeFirstCharge`): Stripe's word for
 * its state, the moment its billing is counted from, and each item's price with its product, its period and its
 * figure. A plan as a sync reads one fits, and so does a plan cut down for moving up (`MoveUpPlanLike`).
 */
export interface FirstChargePlanLike {
  status: string;
  billing_cycle_anchor?: number | null;
  items: {
    data: readonly { price: { unit_amount?: number | null; product: string | { id: string }; recurring: { interval: string } | null } }[];
  };
}

/** The tier of the plan's first item, or null when it has no item or the item is on some other product. */
export function tierOfSubscription(subscription: Pick<FirstChargePlanLike, "items">): Tier | null {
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
 * What the rule for a plan bought in the free month is told about the account and the moment of the read. All three
 * come from the server: the account's own launch moment, the free month's end worked out from it, and the clock.
 */
export interface FirstChargeContext {
  /** The moment the account became an early user. Null for an account that is not one. */
  launchAt: Date | null;
  /** The moment that account's free month ends. Null for an account that is not an early user. */
  freeMonthEnds: Date | null;
  /** The time of this read of Stripe. */
  now: Date;
}

/** A Date's time, or null for anything that is not a real Date holding a real time. */
function timeOfDate(value: unknown): number | null {
  if (!(value instanceof Date)) return null;
  const time = value.getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * True for the GOOD plan an early user bought in their free month whose first payment is still ahead (plan 30-11,
 * D-24; plan 32-10, D-14): the one plan that is stored before any bill is paid. True only when ALL of these hold:
 *
 * - the plan is on the plan the free month already gives, and on no other: the EPIC plan is paid for when it is
 *   bought, so one with no paid bill opens nothing, whatever moment its first payment is set for;
 * - the context carries the account's launch moment, its free month's end and the time of the read;
 * - Stripe's word for the plan is `active` or `trialing`;
 * - the plan's first payment moment (Stripe's `billing_cycle_anchor`) is a whole number of seconds, later than the
 *   time of the read;
 * - that moment is later than the launch moment and no later than the free month's end, rounded up to the whole
 *   second Stripe was told;
 * - the plan has exactly one item, and what it charges is the early user's price for that plan and interval, from
 *   the price list.
 *
 * Anything else is false, and the plan is then read by the paid-invoice rule like any other. So a plan at the normal
 * price, a plan of an account that is not an early user, a first payment set for after the free month, and a plan
 * whose first payment's moment has come all wait for a paid bill.
 *
 * Nothing here rests on what Stripe reports for the plan's period or its bill before the first payment: neither is
 * read.
 */
export function opensBeforeFirstCharge(subscription: FirstChargePlanLike | null, context: FirstChargeContext | null | undefined): boolean {
  if (subscription === null || context === null || context === undefined) return false;
  const launch = timeOfDate(context.launchAt);
  const freeMonthEnds = timeOfDate(context.freeMonthEnds);
  const now = timeOfDate(context.now);
  if (launch === null || freeMonthEnds === null || now === null) return false;
  if (subscription.status !== "active" && subscription.status !== "trialing") return false;

  const anchor = subscription.billing_cycle_anchor;
  if (typeof anchor !== "number" || !Number.isInteger(anchor)) return false;
  const firstPayment = anchor * 1000;
  if (!(firstPayment > now)) return false;
  if (!(firstPayment > launch) || !(firstPayment <= Math.ceil(freeMonthEnds / 1000) * 1000)) return false;

  if (subscription.items.data.length !== 1) return false;
  const [item] = subscription.items.data;
  const tier = tierOfSubscription(subscription);
  const interval = INTERVALS.find((each) => each === item.price.recurring?.interval) ?? null;
  if (tier !== WAITING_TIER || interval === null) return false;
  return isEarlyPrice(tier, interval, item.price.unit_amount);
}

/**
 * True when nothing has been paid on a plan's latest bill: Stripe sent no bill at all, or a bill that is not paid.
 * A bill named only by its id was not read, so it is taken for paid: a plan is only ever treated as one nobody was
 * charged for when that is known (plan 30-12).
 */
export function hasNoPaidBill(subscription: Pick<StripeSubscriptionLike, "latest_invoice">): boolean {
  const bill = subscription.latest_invoice;
  if (bill === null) return true;
  return typeof bill === "object" && bill.status !== "paid";
}

/**
 * True only when a plan's latest bill is known to be paid: Stripe sent the bill itself, and its word for it is `paid`.
 * No bill, an unpaid one and one named only by its id are each not known to be paid. It is the other side of
 * `hasNoPaidBill`, and the two are never each other's opposite: a bill that was not read is neither (plan 32-10).
 */
export function hasPaidBill(subscription: Pick<StripeSubscriptionLike, "latest_invoice">): boolean {
  const bill = subscription.latest_invoice;
  return typeof bill === "object" && bill !== null && bill.status === "paid";
}

/**
 * The facts to store for the plan that governs, given what the record held before. `subscription` is null when Stripe
 * lists no plan at all, and the facts are then all null. See the header for each rule.
 *
 * `firstCharge` is what `opensBeforeFirstCharge` needs to know of the account. Left out, no plan is ever taken for one
 * bought in the free month, and every tier waits for a paid bill.
 */
export function paidFactsFrom(subscription: StripeSubscriptionLike | null, stored: StoredPlan | null, firstCharge?: FirstChargeContext | null): PaidFacts {
  if (subscription === null) return { ...NO_PAID_FACTS };

  const item = subscription.items.data[0];
  const invoice = typeof subscription.latest_invoice === "object" ? subscription.latest_invoice : null;
  const live = isLiveStatus(subscription.status);

  // A tier only goes up on a paid invoice, or for the GOOD plan bought in the free month whose first payment is still ahead.
  // At or below the stored tier it is written as Stripe has it.
  const held = storedTier(stored, subscription.id);
  const atStripe = tierOfSubscription(subscription);
  const waiting = opensBeforeFirstCharge(subscription, firstCharge);
  const tier = rank(atStripe) > rank(held) && invoice?.status !== "paid" && !waiting ? held : atStripe;
  // The price belongs to the tier. With no tier stored there is no price to store. Where the tier is held back, so is
  // the price the record held for this plan. Otherwise it is the figure on the plan's own price at Stripe.
  const heldBack = tier !== atStripe;
  const amountCents = tier === null ? null : centsOf(heldBack ? stored?.amountCents : item?.price.unit_amount);

  // A plan waiting for its first payment is paid up to that payment's own moment, whatever period Stripe reports.
  const periodEnd = waiting ? (subscription.billing_cycle_anchor ?? null) : (item?.current_period_end ?? null);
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

/**
 * Reading a customer's plan from Stripe and writing the copy the app keeps (Phase 29). One function, used by every
 * road a plan's news can arrive by: the way back from Stripe's page, a press on Choose, and (plan 29-03) Stripe's own
 * messages.
 *
 * It never trusts what it was told. Whatever set it off, it asks Stripe what the customer's plans are right now and
 * writes that:
 *
 * 1. Read the account's record, then note the time. The time is noted after the record is read and just before
 *    Stripe is asked (29-REVIEW WR-04), so the stamp says as nearly as it can when Stripe was asked, and a read that
 *    was slow to find its record is not stamped older than the answer it holds.
 * 2. Ask Stripe for every plan the customer has ever had, each with its latest invoice.
 * 3. Pick the plan that governs, and turn it into the facts to store (`plan-state.ts` holds both rules). What the plan
 *    really charges is one of them (Phase 30): the figure on the plan's own price at Stripe, written beside the rest in
 *    the one guarded write of step 4, so an early user's half price is stored as it is charged. The GOOD plan an
 *    early user bought in their free month is the one plan stored before any bill is paid (plan 30-11, D-24): the rule
 *    for it is `opensBeforeFirstCharge`, and it is handed the account's own launch moment and this read's stamp.
 *
 *    **The GOOD plan gives way to an EPIC plan that is PAID (plan 30-12; plan 32-10, 32-CONTEXT D-14).** An early user
 *    who bought the GOOD plan in the free month, was charged nothing, and then bought the EPIC plan and paid for it
 *    holds two plans for a moment. Before step 3, when Stripe lists exactly two plans that got further than an
 *    unfinished first payment, one of them the GOOD plan bought in the free month whose first payment is still ahead
 *    by that same rule and whose latest bill is not paid, and the other an EPIC plan in force (`active`) whose latest
 *    bill is known to be paid (`hasPaidBill`), the GOOD plan is ended (`deps.ending`) and the list is asked for again.
 *    Nothing was charged for it, so nothing is refunded and no bill is voided. A plan Stripe had already ended is no
 *    failure. **The order is the point: EPIC paid first, then GOOD ended.** An EPIC plan that is unfinished, refused,
 *    unpaid, or whose bill was not read ends nothing, so a payment that fails or is left half done leaves the GOOD plan
 *    as it was. An unfinished first payment (`incomplete`) beside the two is not counted: nobody was charged for it and
 *    Stripe drops it within a day, and it must not keep a GOOD plan alive to be charged beside a paid EPIC. No other
 *    shape of plans is ever ended by a read: not a plan with a paid bill, not one at the usual price, not one whose
 *    first payment's moment has come, not three plans that got further.
 *
 *    **When the lower plan could not be ended (30-REVIEW CR-01).** Whether it was ended is judged by the list asked
 *    for after the attempt, never by the request's own answer or error: gone from that list or no longer live, all is
 *    well; still live there, it was not ended, whatever the request said. The read then goes on as it always did:
 *    what Stripe holds is stored (the top plan governs and two are counted) and the founder is told what changed.
 *    Three things are added. One fixed line is logged. The answer says so (`lowerPlanNotEnded`), which is how Stripe's
 *    message comes to be answered 500 and sent again (`webhook.ts`): the retry matters because once the first
 *    payment's moment has come no read ends that plan, and both would be charged for good. And the founder's
 *    two-plans note carries the moment the lower plan will be charged too, its own first payment, so it can name
 *    the day and say to end that plan in Stripe. That note is sent with the two plans, once, however many reads try
 *    again. Every other caller of this function reads nothing new and does exactly what it did.
 * 4. Write them, only where the record was last written from an earlier read (`lib/db/billing-writes.ts`). So two
 *    reads that cross can only end with the newer one stored.
 * 5. Tell the founder what that write changed (plan 29-04, D-09): a new plan, a move up, a cancellation, a second
 *    plan on one account, and (Phase 30) a plan found at the early user's price on an account that is not an early
 *    user's. A new plan, a move up and a cancellation carry the price the plan really charges. For a plan bought in
 *    the free month (plan 30-12, D-24) a new plan and a move up also carry the moment of the first payment, a
 *    cancellation says it came before that payment, and a first payment that fails is a note of its own, told once.
 *    Only a GOOD plan has such a first payment (D-14): a move up to EPIC is paid for that day and carries none.
 *    A second plan found because the lower plan could not be ended carries the day both will be charged (step 3).
 *    The write itself answers the plan as it was and as it is, `plan-change.ts` says what the
 *    difference is worth telling, and `deps.notify` is called once for each. Because every road runs this same
 *    function, the note is sent by whichever read makes the change: the shaper coming back from Stripe's page, a
 *    press on Choose, or Stripe's own message. The others find nothing changed and send nothing.
 *
 * A note never holds up or fails a plan change. Each one is tried in its own guard, what it answers is never read, and
 * a note that throws changes neither what was written nor what this function answers.
 *
 * **A customer Stripe does not know reads as a customer with no plan only where the record holds no live plan**
 * (29-SECURITY UF-10; Phase 32, plan 32-02). "No such customer" is what Stripe says of a customer that was deleted, and
 * it is also exactly what it says to a key of the wrong kind or of another Stripe account. So when the first list comes
 * back empty and the record holds a live plan, Stripe is asked whether it knows the customer at all, and when it does
 * not, the read stops there: one fixed line is logged and one fixed sentence is thrown, with nothing written, nobody
 * told and no plan ended. A customer the founder really deleted at Stripe while the record held a live plan is refused
 * too, on purpose, because the read cannot tell that from a wrong key. The stored plan then runs out by itself at its
 * paid-for time, by the reader's own rule.
 *
 * What the stored facts mean for a shaper is not decided here: `paidStanding` in `lib/entitlements/reader.ts` is the
 * one rule, and the answer carries what it says so a caller can tell a plan in force from one waiting on a payment.
 *
 * Stripe and the database are handed in (`SyncDeps`), so every test runs with stand-ins and no network. This file
 * imports neither Stripe's SDK nor a database connection, and it never reads the go-live switch.
 */

import type { BillingRow, BillingStore, PlanCopy } from "@/lib/db/billing-writes";
import { FREE_MONTH_TIER, foundingDates } from "@/lib/entitlements/founding";
import { paidStanding, type PaidStanding } from "@/lib/entitlements/reader";
import type { PlanEndingStripe } from "./end-plan";
import { planChangesOf, storedFirstPayment, type FirstPaymentFacts, type PlanChange, type PlanSnapshot } from "./plan-change";
import {
  countedPlans,
  governingSubscription,
  hasNoPaidBill,
  hasPaidBill,
  isLiveStatus,
  opensBeforeFirstCharge,
  paidFactsFrom,
  tierOfSubscription,
  type FirstChargeContext,
  type PaidFacts,
  type StripeSubscriptionLike,
} from "./plan-state";

/** A price as far as the app reads one. Every name is Stripe's own. */
export interface StripePriceLike {
  id: string;
  active: boolean;
  currency: string;
  unit_amount: number | null;
  product: string;
  /** How often it is charged, or null for a price charged once. */
  interval: string | null;
}

/** One of Stripe's checkouts as far as the app reads one. */
export interface CheckoutSessionLike {
  id: string;
  /** The address of Stripe's page for it. */
  url: string | null;
  /** When it was made, in seconds. */
  created: number;
}

/** What the app sends Stripe to make a checkout. Every name is one of Stripe's own parameter names. */
export interface CheckoutParams {
  mode: "subscription";
  managed_payments: { enabled: true };
  customer: string;
  client_reference_id: string;
  line_items: [{ price: string; quantity: 1 }];
  metadata: Record<string, string>;
  /**
   * The last two are sent only for a plan an early user buys in their free month (plan 30-11, D-24): the moment of
   * the first payment, in whole seconds, and no part-charge for the time before it. Never a trial.
   */
  subscription_data: { metadata: Record<string, string>; billing_cycle_anchor?: number; proration_behavior?: "none" };
  success_url: string;
  cancel_url: string;
  /** In seconds. */
  expires_at: number;
}

/**
 * Everything billing asks of Stripe, as plain functions over plain values. The real one is made in
 * `lib/billing/stripe-client.ts`, the only file that holds the key; tests hand in a stand-in.
 */
export interface BillingStripe {
  /** Every plan the customer has ever had, each with its latest invoice. An empty list for a customer Stripe no longer has. */
  listSubscriptions(customerId: string): Promise<StripeSubscriptionLike[]>;
  /** False for a customer Stripe has deleted or never had. */
  customerExists(customerId: string): Promise<boolean>;
  /** Makes a customer for an account and answers its id. The same idempotency key always answers the same customer. */
  createCustomer(clerkUserId: string, idempotencyKey: string): Promise<string>;
  /** The active prices that go by a lookup key. One is right. */
  activePrices(lookupKey: string): Promise<StripePriceLike[]>;
  createCheckoutSession(params: CheckoutParams, idempotencyKey: string): Promise<CheckoutSessionLike>;
  /** The customer's checkouts that are still open. */
  openCheckoutSessions(customerId: string): Promise<CheckoutSessionLike[]>;
  expireCheckoutSession(sessionId: string): Promise<void>;
}

/** What a sync or a checkout is handed: Stripe, the database, the clock and the founder's note. */
export interface SyncDeps {
  stripe: BillingStripe;
  store: BillingStore;
  now: () => Date;
  /**
   * Tells the founder of one change to a customer's plan (D-09). Required, so no caller of the sync can leave it out:
   * the real one is built once, in `server-deps.ts`. It should come back at once and do its sending afterwards. What
   * it answers is never read, and nothing it throws reaches the caller.
   */
  notify: (change: PlanChange, stripeCustomerId: string) => void | Promise<void>;
  /**
   * The one request that ends a plan at once, with no refund and no last bill (plan 30-12). A read uses it for one
   * thing only: the lower plan that gives way to the top one, when neither has been charged (see the header). The
   * server's own dependencies always carry it (`server-deps.ts`). Left out, a read ends nothing.
   */
  ending?: Pick<PlanEndingStripe, "cancelSubscriptionNow">;
}

export type SyncOutcome =
  /** The account has no Stripe customer, so it has never started a checkout: there is nothing to read. */
  | { kind: "no-customer" }
  /** No account's record holds this customer. Nothing was written. */
  | { kind: "no-record" }
  | {
      kind: "synced";
      clerkUserId: string;
      /** False when a newer read of Stripe had already been written, and this one was left out. */
      written: boolean;
      /** The facts now stored: this read's, or the newer read's when this one was left out. */
      facts: PaidFacts;
      /**
       * How many live plans Stripe listed, as the "two plans" note counts them (`countedPlans`): a first payment never
       * finished is left out beside a plan that got further. One is right.
       */
      liveCount: number;
      /** What the stored facts are worth at this moment, by the reader's own rule. Null: no paid plan in force. */
      standing: PaidStanding | null;
      /** What this read's own write changed that the founder was told of. Empty when it changed nothing, or was left out. */
      changes: PlanChange[];
      /**
       * True only when this read tried to end the lower plan that gives way to the top one and that plan is still live
       * in the list Stripe gave after the attempt (30-REVIEW CR-01). Left out on every other read. Stripe's message is
       * then answered 500 so it is sent again; no other caller reads it.
       */
      lowerPlanNotEnded?: true;
      /**
       * True only when Stripe also lists a live plan above the one in force whose payment is unfinished or not known to
       * be paid (Phase 32, 32-REVIEW WR-01). A shaper just back from paying for it would be told of the lower plan. Left
       * out on every other read. Only `refreshMyPlan` reads it; nothing stored and nothing opened depends on it.
       */
      higherPlanUnpaid?: true;
    };

/** The stored facts of a record, in the shape `plan-state.ts` works in. */
function factsOfRow(row: BillingRow): PaidFacts {
  return {
    subscriptionId: row.stripeSubscriptionId,
    tier: row.paidTier === "low" || row.paidTier === "high" ? row.paidTier : null,
    interval: row.paidInterval === "month" || row.paidInterval === "year" ? row.paidInterval : null,
    status: row.paidStatus,
    periodEnd: row.paidPeriodEnd,
    cancelAt: row.paidCancelAt,
    pastDueSince: row.pastDueSince,
    amountCents: row.paidAmountCents,
  };
}

/**
 * A stored copy of a plan, as far as a change to it is judged by. Since Phase 30 that includes what the plan really
 * charges and whether the account is an early user: the record holding a launch moment is what makes it one.
 */
function snapshotOf(copy: PlanCopy): PlanSnapshot {
  return {
    tier: copy.tier,
    interval: copy.interval,
    status: copy.status,
    cancelAt: copy.cancelAt,
    liveCount: copy.liveCount,
    amountCents: copy.amountCents,
    early: copy.foundingLaunchAt !== null,
    // A plan bought in the free month and not yet charged: the moment of its first payment, from the record's own
    // launch moment and paid time (plan 30-12). And the failed-card time, by which a failed first payment is told.
    firstPaymentAt: storedFirstPayment(copy, foundingDates(copy.foundingLaunchAt)),
    pastDueSince: copy.pastDueSince,
  };
}

/** Stripe's word for a plan whose first payment was never finished. Nobody was charged for it. */
const UNFINISHED_STATUS = "incomplete";

/**
 * The GOOD plan that gives way to a paid EPIC plan (plan 30-12; plan 32-10, D-14), or null. Only this exact shape,
 * among the live plans that got further than an unfinished first payment: exactly two; one on the plan the free month
 * gives, bought in the free month with its first payment still ahead by the one rule for that and nothing paid on its
 * latest bill; the other on a plan above it, in force, with a latest bill that is known to be paid.
 */
function planThatGivesWay(subscriptions: readonly StripeSubscriptionLike[], firstCharge: FirstChargeContext): StripeSubscriptionLike | null {
  const live = subscriptions.filter((subscription) => isLiveStatus(subscription.status) && subscription.status !== UNFINISHED_STATUS);
  if (live.length !== 2) return null;
  const lower = live.find((subscription) => tierOfSubscription(subscription) === FREE_MONTH_TIER);
  const top = live.find((subscription) => {
    const tier = tierOfSubscription(subscription);
    return tier !== null && tier !== FREE_MONTH_TIER;
  });
  if (lower === undefined || top === undefined) return null;
  // The EPIC plan first: in force, and paid for. Anything less, and the GOOD plan stays exactly as it is.
  if (top.status !== "active" || !hasPaidBill(top)) return null;
  return opensBeforeFirstCharge(lower, firstCharge) && hasNoPaidBill(lower) ? lower : null;
}

/** A live top plan whose payment is unfinished, or whose latest bill is not known to be paid. */
function unpaidTopPlan(subscription: StripeSubscriptionLike): boolean {
  return tierOfSubscription(subscription) === "high" && isLiveStatus(subscription.status) && (subscription.status === UNFINISHED_STATUS || !hasPaidBill(subscription));
}

/** What a set of facts is worth at a moment, asked of the reader's own rule. */
export function standingOf(facts: PaidFacts, now: Date): PaidStanding | null {
  return paidStanding(
    {
      grantTier: null,
      grantEndsAt: null,
      paidTier: facts.tier,
      paidStatus: facts.status,
      paidPeriodEnd: facts.periodEnd,
      paidCancelAt: facts.cancelAt,
      pastDueSince: facts.pastDueSince,
    },
    now,
  );
}

/**
 * Reads one customer's plans from Stripe, writes the copy and tells the founder what changed. See the header for the
 * five steps. Throws what Stripe or the database throws: a caller decides what a failure means for its own road.
 */
export async function syncFromStripe(deps: SyncDeps, stripeCustomerId: string): Promise<SyncOutcome> {
  const before = await deps.store.rowOfCustomer(stripeCustomerId);
  if (before === null) return { kind: "no-record" };

  // The stamp, taken with nothing between it and the question to Stripe. It is still taken BEFORE Stripe is asked,
  // never after it answers: an answer can only be as old as its question, so a stamp from before the question never
  // claims to be fresher than it is.
  const fetchedAt = deps.now();
  let subscriptions = await deps.stripe.listSubscriptions(stripeCustomerId);
  // An empty list over a live record: is there no plan, or does this key not see the customer? See the header.
  if (subscriptions.length === 0 && isLiveStatus(before.paidStatus) && !(await deps.stripe.customerExists(stripeCustomerId))) {
    console.error("billing: a plan was not read, because Stripe does not know this customer and the record holds a live plan; nothing was changed");
    throw new Error("plan not read: Stripe does not know this customer, and the record holds a live plan");
  }
  // What the rule for a plan bought in the free month needs: the account's own launch moment, its free month's end,
  // and the stamp above as the time of the read.
  const dates = foundingDates(before.foundingLaunchAt);
  const firstCharge: FirstChargeContext = { launchAt: dates?.launchAt ?? null, freeMonthEnds: dates?.freeUntil ?? null, now: fetchedAt };

  // The GOOD plan nobody was charged for gives way to an EPIC plan that is paid. Ended before anything is written, and
  // the list asked for again, so what is stored is what Stripe holds after it.
  const givesWay = deps.ending === undefined ? null : planThatGivesWay(subscriptions, firstCharge);
  // The moment the lower plan will be charged, only where this read tried to end it and it is still live.
  let lowerPlanChargesAt: Date | null = null;
  let lowerPlanNotEnded = false;
  if (deps.ending !== undefined && givesWay !== null) {
    try {
      // False for a plan Stripe had already ended: another read got there first, and that is fine.
      await deps.ending.cancelSubscriptionNow(givesWay.id);
    } catch {
      // Nothing is decided here, and nothing of what Stripe said is kept: it could name the customer. Whether the
      // plan was ended is judged below, by the list.
    }
    subscriptions = await deps.stripe.listSubscriptions(stripeCustomerId);
    // Judged by the list asked for after the attempt (30-REVIEW CR-01): a request that failed after Stripe had ended
    // the plan is fine, and a request that seemed to work while the plan is still live is not.
    const lowerId = givesWay.id;
    lowerPlanNotEnded = subscriptions.some((subscription) => subscription.id === lowerId && isLiveStatus(subscription.status));
    if (lowerPlanNotEnded) {
      // One fixed line. The read goes on with both plans, and the next read tries again.
      console.error("billing: the lower plan that gives way to the top plan could not be ended; the next read tries again");
      // The lower plan's own first payment: the rule that picked it has already held this to be a whole number of
      // seconds, ahead of this read. It is the day that plan is charged too, on top of the EPIC plan already paid for.
      const anchor = givesWay.billing_cycle_anchor;
      lowerPlanChargesAt = typeof anchor === "number" && Number.isFinite(anchor) ? new Date(anchor * 1000) : null;
    }
  }

  const governing = governingSubscription(subscriptions);
  const facts = paidFactsFrom(
    governing,
    {
      subscriptionId: before.stripeSubscriptionId,
      paidTier: before.paidTier,
      paidStatus: before.paidStatus,
      pastDueSince: before.pastDueSince,
      amountCents: before.paidAmountCents,
    },
    firstCharge,
  );
  const live = countedPlans(subscriptions);

  const wrote = await deps.store.writePaidFacts(stripeCustomerId, { ...facts, liveCount: live }, fetchedAt);
  const written = wrote !== null;
  // Left out because a newer read was already stored: what is stored is that newer read, so answer with it.
  const after = written ? null : await deps.store.rowOfCustomer(stripeCustomerId);
  const stored = after === null ? facts : factsOfRow(after);

  // What this write changed, judged by the copy the write itself found under its lock, never by the read above: two
  // reads that began at the same moment both saw the same record then, and only one of them changed it.
  // A failed first payment is judged by the account's own free month and by when Stripe made the plan that governs.
  const firstPayment: FirstPaymentFacts = {
    launchAt: firstCharge.launchAt,
    freeMonthEnds: firstCharge.freeMonthEnds,
    planStartedAt: governing === null || !Number.isFinite(governing.created) ? null : new Date(governing.created * 1000),
    lowerPlanChargesAt,
  };
  const changes = wrote === null ? [] : planChangesOf(snapshotOf(wrote.before), snapshotOf(wrote.after), firstPayment);
  for (const change of changes) {
    try {
      await deps.notify(change, stripeCustomerId);
    } catch {
      // A note that cannot be sent never holds up or fails a plan change (D-09). Nothing about it is logged here:
      // an error from the mail or the account lookup could carry a shaper's email.
    }
  }

  const standing = standingOf(stored, fetchedAt);
  return {
    kind: "synced",
    clerkUserId: before.clerkUserId,
    written,
    facts: stored,
    liveCount: live,
    standing,
    changes,
    // Left off altogether on every read that ended what it tried to end, or tried nothing.
    ...(lowerPlanNotEnded ? { lowerPlanNotEnded: true as const } : {}),
    ...(standing?.tier === "low" && subscriptions.some(unpaidTopPlan) ? { higherPlanUnpaid: true as const } : {}),
  };
}

/** The same for an account: finds the account's own stored customer and syncs it. */
export async function syncForOwner(deps: SyncDeps, clerkUserId: string): Promise<SyncOutcome> {
  const row = await deps.store.rowOfOwner(clerkUserId);
  if (row === null || row.stripeCustomerId === null) return { kind: "no-customer" };
  return syncFromStripe(deps, row.stripeCustomerId);
}

/**
 * Does Stripe hold a live plan for a customer? For Stripe's own messages about a customer no account here holds (Phase
 * 32, plan 32-02): it reads, and writes nothing. False for a customer Stripe does not know.
 */
export async function customerHasLivePlan(deps: { stripe: Pick<BillingStripe, "listSubscriptions"> }, stripeCustomerId: string): Promise<boolean> {
  return (await deps.stripe.listSubscriptions(stripeCustomerId)).some((subscription) => isLiveStatus(subscription.status));
}

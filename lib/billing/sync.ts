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
 *    the one guarded write of step 4, so an early user's half price is stored as it is charged. A plan an early user
 *    bought in their free month is the one plan stored before any bill is paid (plan 30-11, D-24): the rule for it is
 *    `opensBeforeFirstCharge`, and it is handed the account's own launch moment and this read's stamp.
 * 4. Write them, only where the record was last written from an earlier read (`lib/db/billing-writes.ts`). So two
 *    reads that cross can only end with the newer one stored.
 * 5. Tell the founder what that write changed (plan 29-04, D-09): a new plan, a move up, a cancellation, a second
 *    plan on one account, and (Phase 30) a plan found at the early user's price on an account that is not an early
 *    user's. A new plan, a move up and a cancellation carry the price the plan really charges. The write itself answers the plan as it was and as it is, `plan-change.ts` says what the
 *    difference is worth telling, and `deps.notify` is called once for each. Because every road runs this same
 *    function, the note is sent by whichever read makes the change: the shaper coming back from Stripe's page, a
 *    press on Choose, or Stripe's own message. The others find nothing changed and send nothing.
 *
 * A note never holds up or fails a plan change. Each one is tried in its own guard, what it answers is never read, and
 * a note that throws changes neither what was written nor what this function answers.
 *
 * A customer Stripe no longer has reads as a customer with no plan.
 *
 * What the stored facts mean for a shaper is not decided here: `paidStanding` in `lib/entitlements/reader.ts` is the
 * one rule, and the answer carries what it says so a caller can tell a plan in force from one waiting on a payment.
 *
 * Stripe and the database are handed in (`SyncDeps`), so every test runs with stand-ins and no network. This file
 * imports neither Stripe's SDK nor a database connection, and it never reads the go-live switch.
 */

import type { BillingRow, BillingStore, PlanCopy } from "@/lib/db/billing-writes";
import { foundingDates } from "@/lib/entitlements/founding";
import { paidStanding, type PaidStanding } from "@/lib/entitlements/reader";
import { planChangesOf, type PlanChange, type PlanSnapshot } from "./plan-change";
import { countedPlans, governingSubscription, paidFactsFrom, type PaidFacts, type StripeSubscriptionLike } from "./plan-state";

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
  };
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
  const subscriptions = await deps.stripe.listSubscriptions(stripeCustomerId);
  // What the rule for a plan bought in the free month needs: the account's own launch moment, its free month's end,
  // and the stamp above as the time of the read.
  const dates = foundingDates(before.foundingLaunchAt);
  const facts = paidFactsFrom(
    governingSubscription(subscriptions),
    {
      subscriptionId: before.stripeSubscriptionId,
      paidTier: before.paidTier,
      paidStatus: before.paidStatus,
      pastDueSince: before.pastDueSince,
      amountCents: before.paidAmountCents,
    },
    { launchAt: dates?.launchAt ?? null, freeMonthEnds: dates?.freeUntil ?? null, now: fetchedAt },
  );
  const live = countedPlans(subscriptions);

  const wrote = await deps.store.writePaidFacts(stripeCustomerId, { ...facts, liveCount: live }, fetchedAt);
  const written = wrote !== null;
  // Left out because a newer read was already stored: what is stored is that newer read, so answer with it.
  const after = written ? null : await deps.store.rowOfCustomer(stripeCustomerId);
  const stored = after === null ? facts : factsOfRow(after);

  // What this write changed, judged by the copy the write itself found under its lock, never by the read above: two
  // reads that began at the same moment both saw the same record then, and only one of them changed it.
  const changes = wrote === null ? [] : planChangesOf(snapshotOf(wrote.before), snapshotOf(wrote.after));
  for (const change of changes) {
    try {
      await deps.notify(change, stripeCustomerId);
    } catch {
      // A note that cannot be sent never holds up or fails a plan change (D-09). Nothing about it is logged here:
      // an error from the mail or the account lookup could carry a shaper's email.
    }
  }

  return { kind: "synced", clerkUserId: before.clerkUserId, written, facts: stored, liveCount: live, standing: standingOf(stored, fetchedAt), changes };
}

/** The same for an account: finds the account's own stored customer and syncs it. */
export async function syncForOwner(deps: SyncDeps, clerkUserId: string): Promise<SyncOutcome> {
  const row = await deps.store.rowOfOwner(clerkUserId);
  if (row === null || row.stripeCustomerId === null) return { kind: "no-customer" };
  return syncFromStripe(deps, row.stripeCustomerId);
}

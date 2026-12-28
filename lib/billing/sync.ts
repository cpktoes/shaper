/**
 * Reading a customer's plan from Stripe and writing the copy the app keeps (Phase 29). One function, used by every
 * road a plan's news can arrive by: the way back from Stripe's page, a press on Choose, and (plan 29-03) Stripe's own
 * messages.
 *
 * It never trusts what it was told. Whatever set it off, it asks Stripe what the customer's plans are right now and
 * writes that:
 *
 * 1. Note the time.
 * 2. Ask Stripe for every plan the customer has ever had, each with its latest invoice.
 * 3. Pick the plan that governs, and turn it into the facts to store (`plan-state.ts` holds both rules).
 * 4. Write them, only where the record was last written from an earlier read (`lib/db/billing-writes.ts`). So two
 *    reads that cross can only end with the newer one stored.
 *
 * A customer Stripe no longer has reads as a customer with no plan.
 *
 * What the stored facts mean for a shaper is not decided here: `paidStanding` in `lib/entitlements/reader.ts` is the
 * one rule, and the answer carries what it says so a caller can tell a plan in force from one waiting on a payment.
 *
 * Stripe and the database are handed in (`SyncDeps`), so every test runs with stand-ins and no network. This file
 * imports neither Stripe's SDK nor a database connection, and it never reads the go-live switch.
 */

import type { BillingRow, BillingStore } from "@/lib/db/billing-writes";
import { paidStanding, type PaidStanding } from "@/lib/entitlements/reader";
import { governingSubscription, liveCount, paidFactsFrom, type PaidFacts, type StripeSubscriptionLike } from "./plan-state";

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
  subscription_data: { metadata: Record<string, string> };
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

/** What a sync or a checkout is handed: Stripe, the database and the clock. */
export interface SyncDeps {
  stripe: BillingStripe;
  store: BillingStore;
  now: () => Date;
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
      /** How many live plans Stripe listed. One is right. */
      liveCount: number;
      /** What the stored facts are worth at this moment, by the reader's own rule. Null: no paid plan in force. */
      standing: PaidStanding | null;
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
 * Reads one customer's plans from Stripe and writes the copy. See the header for the four steps. Throws what Stripe or
 * the database throws: a caller decides what a failure means for its own road.
 */
export async function syncFromStripe(deps: SyncDeps, stripeCustomerId: string): Promise<SyncOutcome> {
  const fetchedAt = deps.now();
  const before = await deps.store.rowOfCustomer(stripeCustomerId);
  if (before === null) return { kind: "no-record" };

  const subscriptions = await deps.stripe.listSubscriptions(stripeCustomerId);
  const facts = paidFactsFrom(governingSubscription(subscriptions), {
    subscriptionId: before.stripeSubscriptionId,
    paidTier: before.paidTier,
    paidStatus: before.paidStatus,
    pastDueSince: before.pastDueSince,
  });
  const live = liveCount(subscriptions);

  const written = await deps.store.writePaidFacts(stripeCustomerId, { ...facts, liveCount: live }, fetchedAt);
  // Left out because a newer read was already stored: what is stored is that newer read, so answer with it.
  const after = written ? null : await deps.store.rowOfCustomer(stripeCustomerId);
  const stored = after === null ? facts : factsOfRow(after);

  return { kind: "synced", clerkUserId: before.clerkUserId, written, facts: stored, liveCount: live, standing: standingOf(stored, fetchedAt) };
}

/** The same for an account: finds the account's own stored customer and syncs it. */
export async function syncForOwner(deps: SyncDeps, clerkUserId: string): Promise<SyncOutcome> {
  const row = await deps.store.rowOfOwner(clerkUserId);
  if (row === null || row.stripeCustomerId === null) return { kind: "no-customer" };
  return syncFromStripe(deps, row.stripeCustomerId);
}

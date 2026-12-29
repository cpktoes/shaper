/**
 * Ending a plan at once (Phase 29, plan 29-04, D-07; T-29-49).
 *
 * **A charge refunded in full, or disputed with the buyer's bank, ends the plan that charge paid for, and only that
 * one.** `endPlanOfCharge` follows Stripe's own record from the charge to the bill it paid and from the bill to its
 * plan, and cancels that plan at once, with no part bill and no final bill. Nothing about which plan is taken from
 * Stripe's message: an account holding two plans keeps the one the charge did not pay for, and the next read of Stripe
 * stores whichever plan is left.
 *
 * **An account that is going away ends everything it has.** `endPlanForOwner` closes the account's open checkouts and
 * cancels every plan of its customer that has not already ended. It is here for the account-deletion plan to call.
 *
 * **Done twice is done once.** A plan that has already ended, a plan or a customer Stripe no longer has, and a charge
 * that was no plan's bill all count as nothing left to end, so Stripe's message can arrive twice. Any other failure
 * from Stripe is thrown, so the caller can ask for the message again.
 *
 * **Nothing to end is not one thing** (29-REVIEW CR-01). A plan that was found and had already ended is settled. A
 * charge whose plan could not be found at all is not: a plan may still be running. `EndedPlan.planFound` tells the two
 * apart, so the founder's note never says a plan was ended when none was.
 *
 * This file decides nothing about whether a refund was due. That rule is the founder's, applied by hand in Stripe's
 * dashboard (D-07). By the time a message reaches here the money has already gone back.
 *
 * No Stripe SDK and no database connection: the requests arrive in `deps`. The real ones are made in
 * `lib/billing/stripe-client.ts`; tests hand in the stand-ins of `__fixtures__/fake-billing.ts`.
 */

import type { BillingStore } from "@/lib/db/billing-writes";
import { tierOfProduct, type StripeSubscriptionLike } from "./plan-state";
import type { BillingInterval, Tier } from "./stripe-catalog";
import type { BillingStripe } from "./sync";

/** One of Stripe's charges, cut down to what the app reads. */
export interface ChargeLike {
  id: string;
  /** The customer the charge was made to, or null when Stripe names none. */
  customer: string | null;
  /** The payment behind the charge, by which its bill is found. Null for a charge with none. */
  paymentIntent: string | null;
  /** Stripe's own mark that the whole charge has been refunded. False for a part refund. */
  refunded: boolean;
}

/** The four requests that end a plan. Everything this file asks of Stripe beyond what a sync asks. */
export interface PlanEndingStripe {
  /** A charge by its id. Null for a charge Stripe does not have. */
  chargeOf(chargeId: string): Promise<ChargeLike | null>;
  /** The plan whose bill a payment paid. Null when the payment paid no plan's bill. */
  subscriptionOfCharge(paymentIntentId: string): Promise<string | null>;
  /** A plan by its id. Null for a plan Stripe does not have. */
  planOf(subscriptionId: string): Promise<StripeSubscriptionLike | null>;
  /** Cancels a plan now, with no part bill and no final bill. False when Stripe no longer has a plan to cancel. */
  cancelSubscriptionNow(subscriptionId: string): Promise<boolean>;
}

/** What became of the plan a charge paid for. */
export interface EndedPlan {
  /** "ended": this call cancelled it. "nothing-to-end": there was no plan, or it had already ended. */
  outcome: "ended" | "nothing-to-end";
  /**
   * False when the road from the charge to its plan found no plan: a charge with no payment Stripe names, a payment
   * that paid no plan's bill, or a plan Stripe cannot show. Nothing was ended then, and a plan may still be running.
   * True with "nothing-to-end" means the plan was found and had already ended.
   */
  planFound: boolean;
  /** The plan the charge paid for, where Stripe names one. */
  subscriptionId: string | null;
  /** That plan's own tier and how often it is paid, where Stripe still has it. For the founder's note. */
  tier: Tier | null;
  interval: BillingInterval | null;
}

/** What an account's ending came to. */
export type OwnerEnding = { kind: "no-customer" } | { kind: "done"; plansEnded: number; checkoutsExpired: number };

/** The statuses of a plan that has already ended. Every other status is a plan that can still be cancelled. */
const ENDED_STATUSES: readonly string[] = ["canceled", "incomplete_expired"];

const INTERVALS: readonly BillingInterval[] = ["month", "year"];

/** Ends the plan a charge paid for. See the header. */
export async function endPlanOfCharge(deps: { ending: PlanEndingStripe }, charge: ChargeLike): Promise<EndedPlan> {
  const nothing: EndedPlan = { outcome: "nothing-to-end", planFound: false, subscriptionId: null, tier: null, interval: null };
  if (charge.paymentIntent === null) return nothing;

  const subscriptionId = await deps.ending.subscriptionOfCharge(charge.paymentIntent);
  if (subscriptionId === null) return nothing;

  const plan = await deps.ending.planOf(subscriptionId);
  if (plan === null) return { ...nothing, subscriptionId };

  const item = plan.items.data[0];
  const named: EndedPlan = {
    outcome: "nothing-to-end",
    planFound: true,
    subscriptionId,
    tier: tierOfProduct(item?.price.product),
    interval: INTERVALS.find((interval) => interval === item?.price.recurring?.interval) ?? null,
  };
  if (ENDED_STATUSES.includes(plan.status)) return named;

  const cancelled = await deps.ending.cancelSubscriptionNow(subscriptionId);
  return cancelled ? { ...named, outcome: "ended" } : named;
}

/**
 * Ends everything an account has at Stripe: its open checkouts first, so nothing more can be paid for, and then every
 * plan that has not already ended. A plan paid for a moment before its checkout was closed is found by the list that
 * follows and ended with the rest.
 */
export async function endPlanForOwner(
  deps: {
    stripe: Pick<BillingStripe, "customerExists" | "openCheckoutSessions" | "expireCheckoutSession" | "listSubscriptions">;
    store: Pick<BillingStore, "rowOfOwner">;
    ending: Pick<PlanEndingStripe, "cancelSubscriptionNow">;
  },
  clerkUserId: string,
): Promise<OwnerEnding> {
  const row = await deps.store.rowOfOwner(clerkUserId);
  const customerId = row?.stripeCustomerId ?? null;
  if (customerId === null) return { kind: "no-customer" };

  // A customer Stripe no longer has holds no plan and no checkout.
  if (!(await deps.stripe.customerExists(customerId))) return { kind: "done", plansEnded: 0, checkoutsExpired: 0 };

  let checkoutsExpired = 0;
  for (const session of await deps.stripe.openCheckoutSessions(customerId)) {
    // One that was paid or closed a moment ago can't be closed again, and that is fine.
    const closed = await deps.stripe.expireCheckoutSession(session.id).then(
      () => true,
      () => false,
    );
    if (closed) checkoutsExpired += 1;
  }

  let plansEnded = 0;
  for (const plan of await deps.stripe.listSubscriptions(customerId)) {
    if (ENDED_STATUSES.includes(plan.status)) continue;
    if (await deps.ending.cancelSubscriptionNow(plan.id)) plansEnded += 1;
  }

  return { kind: "done", plansEnded, checkoutsExpired };
}

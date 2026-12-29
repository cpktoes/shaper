/**
 * What one write of a plan's copy changed, as the founder would want to hear it (Phase 29, plan 29-04, D-09). Beside
 * the plan's other rules in `plan-state.ts`, and pure like them: the stored copy as it was and as it is go in, a list
 * of changes comes out.
 *
 * The founder gets a note for each new plan, each move up and each cancellation, and one when an account is found
 * holding two plans. This file is what decides there is something to tell. It is asked by the sync, with the two
 * copies its one guarded write returned (`lib/db/billing-writes.ts`), so the answer is about what that write changed
 * and nothing else. A second read of Stripe that finds the same plan stored changes nothing and tells nobody.
 *
 * The rules:
 *
 * - **A new plan**: no paid tier in force before, one after. A stored plan that is no longer live counts as none, the
 *   same rule as `storedTier` in `plan-state.ts`. So a plan that ended and is bought again is one new plan, and an
 *   ended lower plan followed by a bought higher one is a new plan, never a move up.
 * - **A move up**: the lower tier before, the higher after. The sync raises a stored tier only on a paid bill, so a
 *   move up is told once it is paid for.
 * - **A cancellation**: the plan in force now has a time it stops, and the plan in force before had none. The plan
 *   then running to its end is not told again.
 * - **Two plans**: the count of live plans rises above one. Still two on the next read is not told again.
 * - **A price the account is not owed** (Phase 30, T-30-22): the plan in force charges less than the tier table's
 *   price, and the account is not an early user's (its record holds no launch moment). Half price is sold by the
 *   server alone and only to an early user, so the app never makes such a plan. But a buyer can reach Stripe's own
 *   Link page without the app, and what can be changed there was never seen (24-STRIPE-ANSWERS section 11). So if one
 *   is ever found, the founder is told. It is told once: when the plan is first found that way, and not on the reads
 *   after it, through a move up, a failed card or a cancellation. A plan that ends and is bought again that way is a
 *   new plan, and is told again. Nothing is changed by it: the app does not end or reprice a plan on its own.
 *   The rule asks only whether the record holds a launch moment. An early user past the 60 days whose plan lapsed is
 *   not owed half price either, but that takes a clock, which this file does not have: the server's own guard
 *   (`lib/billing/founders-guard.ts`) is what refuses to sell it.
 *
 * **The price rides on what is told** (Phase 30, D-15). A new plan, a move up and a cancellation carry what the plan
 * really charges, as stored beside it by the same write, so the founder's note can say an early user's half price
 * instead of leaving him to guess the normal one. A plan stored with no price carries none, and its note is word for
 * word what it was before prices were kept.
 *
 * Not told: a renewal, a failed card, a payment that restores a plan, a plan ending, a move down, and a write that
 * changed nothing.
 *
 * A refund and a disputed charge are told too, but they are not found here: Stripe's own message says so, and the
 * webhook sends those two notes itself (`lib/billing/webhook.ts`). `PlanChange` carries every kind so the note has
 * one shape to put into words. Those two also carry what became of the plan the charge paid for (`ChargePlanFate`),
 * because the note must never say a plan was ended when none was (29-REVIEW CR-01).
 *
 * No Stripe SDK, no database, no clock. The normal prices are read from the tier table, the one place they are typed.
 */

import { TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { isLiveStatus } from "./plan-state";
import type { BillingInterval, Tier } from "./stripe-catalog";

/** What happened to a plan that the founder is told about. */
export type PlanChangeKind = "new-plan" | "moved-up" | "cancelled" | "two-plans" | "refunded" | "disputed" | "unearned-price";

/**
 * What became of the plan a refunded or disputed charge paid for. "ended": this message ended it. "already-ended": the
 * plan was found and had ended before. "not-found": no plan could be found for the charge, so NOTHING was ended and a
 * plan may still be running and charging.
 */
export type ChargePlanFate = "ended" | "already-ended" | "not-found";

/** One thing to tell the founder. The tier and how often it is paid are the plan's own, or null where they are not known. */
export interface PlanChange {
  kind: PlanChangeKind;
  tier: Tier | null;
  interval: BillingInterval | null;
  /** For a cancellation: when the plan stops. */
  endsAt?: Date | null;
  /** For a refund: true when a refund had been noticed on this account before this one. */
  refundedBefore?: boolean;
  /** For a refund or a dispute: what became of the plan the charge paid for. Left out, a note reads it as "not-found". */
  planFate?: ChargePlanFate;
  /**
   * What the plan really charges each period, in cents: on a new plan, a move up, a cancellation and a price the
   * account is not owed. Left out where no price is stored, and the note then says none.
   */
  amountCents?: number;
}

/** The stored copy of a plan, as far as a change is judged by. Every value is as the record holds it. */
export interface PlanSnapshot {
  tier: string | null;
  interval: string | null;
  status: string | null;
  cancelAt: Date | null;
  /** How many live plans Stripe held at that read. Null on a record that has never been read from Stripe. */
  liveCount: number | null;
  /** What the plan really charges each period, in cents, as stored. Null where none is stored. */
  amountCents: number | null;
  /** Whether the record holds a launch moment, which is what makes an account an early user. */
  early: boolean;
}

const TIERS: readonly Tier[] = ["low", "high"];
const INTERVALS: readonly BillingInterval[] = ["month", "year"];

/** The paid tier in force in a copy: one of the two tiers, and only while the stored plan is live. */
function tierInForce(copy: PlanSnapshot): Tier | null {
  if (!isLiveStatus(copy.status)) return null;
  return TIERS.find((tier) => tier === copy.tier) ?? null;
}

/** How often a copy's plan is paid, where it is one of the two the app knows. */
function intervalOf(copy: PlanSnapshot): BillingInterval | null {
  return INTERVALS.find((one) => one === copy.interval) ?? null;
}

/** The price stored with a copy's plan in force: a whole number of cents above zero, or none. */
function amountInForce(copy: PlanSnapshot): number | null {
  if (tierInForce(copy) === null) return null;
  const amount = copy.amountCents;
  return typeof amount === "number" && Number.isInteger(amount) && amount > 0 ? amount : null;
}

/**
 * True when a copy's plan in force charges less than the tier table's price and the account is not an early user's.
 * A plan whose tier, period or price is not known cannot be judged, and is never called this.
 */
function atUnearnedPrice(copy: PlanSnapshot): boolean {
  if (copy.early === true) return false;
  const tier = tierInForce(copy);
  const interval = intervalOf(copy);
  const amount = amountInForce(copy);
  if (tier === null || interval === null || amount === null) return false;
  return amount < TIER_PRICE_CENTS[tier][interval];
}

/** What one write changed, in the order the founder would read it. Empty when there is nothing to tell. */
export function planChangesOf(before: PlanSnapshot, after: PlanSnapshot): PlanChange[] {
  const was = tierInForce(before);
  const is = tierInForce(after);
  const interval = intervalOf(after);
  const amount = amountInForce(after);
  // Left off altogether where no price is stored, so a change with none is exactly the change it always was.
  const priced = amount === null ? {} : { amountCents: amount };
  const changes: PlanChange[] = [];

  if (was === null && is !== null) changes.push({ kind: "new-plan", tier: is, interval, ...priced });
  else if (was === "low" && is === "high") changes.push({ kind: "moved-up", tier: is, interval, ...priced });

  const stopsNow = is !== null && after.cancelAt !== null;
  const stoppedBefore = was !== null && before.cancelAt !== null;
  if (stopsNow && !stoppedBefore) changes.push({ kind: "cancelled", tier: is, interval, endsAt: after.cancelAt, ...priced });

  if ((after.liveCount ?? 0) > 1 && (before.liveCount ?? 0) <= 1) changes.push({ kind: "two-plans", tier: is, interval });

  if (atUnearnedPrice(after) && !atUnearnedPrice(before)) changes.push({ kind: "unearned-price", tier: is, interval, ...priced });

  return changes;
}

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
 *
 * Not told: a renewal, a failed card, a payment that restores a plan, a plan ending, a move down, and a write that
 * changed nothing.
 *
 * A refund and a disputed charge are told too, but they are not found here: Stripe's own message says so, and the
 * webhook sends those two notes itself (`lib/billing/webhook.ts`). `PlanChange` carries all six kinds so the note has
 * one shape to put into words. Those two also carry what became of the plan the charge paid for (`ChargePlanFate`),
 * because the note must never say a plan was ended when none was (29-REVIEW CR-01).
 *
 * No Stripe SDK, no database, no clock.
 */

import { isLiveStatus } from "./plan-state";
import type { BillingInterval, Tier } from "./stripe-catalog";

/** What happened to a plan that the founder is told about. */
export type PlanChangeKind = "new-plan" | "moved-up" | "cancelled" | "two-plans" | "refunded" | "disputed";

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
}

/** The stored copy of a plan, as far as a change is judged by. Every value is as the record holds it. */
export interface PlanSnapshot {
  tier: string | null;
  interval: string | null;
  status: string | null;
  cancelAt: Date | null;
  /** How many live plans Stripe held at that read. Null on a record that has never been read from Stripe. */
  liveCount: number | null;
}

const TIERS: readonly Tier[] = ["low", "high"];
const INTERVALS: readonly BillingInterval[] = ["month", "year"];

/** The paid tier in force in a copy: one of the two tiers, and only while the stored plan is live. */
function tierInForce(copy: PlanSnapshot): Tier | null {
  if (!isLiveStatus(copy.status)) return null;
  return TIERS.find((tier) => tier === copy.tier) ?? null;
}

/** What one write changed, in the order the founder would read it. Empty when there is nothing to tell. */
export function planChangesOf(before: PlanSnapshot, after: PlanSnapshot): PlanChange[] {
  const was = tierInForce(before);
  const is = tierInForce(after);
  const interval = INTERVALS.find((one) => one === after.interval) ?? null;
  const changes: PlanChange[] = [];

  if (was === null && is !== null) changes.push({ kind: "new-plan", tier: is, interval });
  else if (was === "low" && is === "high") changes.push({ kind: "moved-up", tier: is, interval });

  const stopsNow = is !== null && after.cancelAt !== null;
  const stoppedBefore = was !== null && before.cancelAt !== null;
  if (stopsNow && !stoppedBefore) changes.push({ kind: "cancelled", tier: is, interval, endsAt: after.cancelAt });

  if ((after.liveCount ?? 0) > 1 && (before.liveCount ?? 0) <= 1) changes.push({ kind: "two-plans", tier: is, interval });

  return changes;
}

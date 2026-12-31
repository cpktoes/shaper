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
 *   One case of it says more (30-REVIEW CR-01). An early user who bought the top plan in the free month has the lower
 *   plan ended by the read (plan 30-12). When that read could not end it, both plans are still live and both would be
 *   charged at the first payment's moment, against the words the shaper agreed to. The sync hands in that moment
 *   (`lowerPlanChargesAt` in `FirstPaymentFacts`) and the two-plans change carries it, so the note can name the day
 *   and say what to do. It rides on the two-plans change alone, so it is told once, however often the ending is
 *   tried again.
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
 * **A plan bought in the free month** (Phase 30, plan 30-12; the founder's ruling D-24). Such a plan opens the day it
 * is bought and is first charged when the free month ends. Three things follow for what the founder is told:
 *
 * - A new plan and a move up carry the moment of that first payment while it is still ahead, so the note can say
 *   nothing is charged until then. An early user who changes from the lower plan to the top one before either was
 *   charged is told as one move up: the lower plan the read ended is not also a cancellation, because the plan in
 *   force after the read is not set to stop.
 * - A cancellation is marked as coming before the first payment when the plan in force waits for one and stops no
 *   later than that payment's moment. A plan set to stop later is not marked: nothing is promised about a charge.
 * - **A first payment that fails** is a kind of its own. It is told once, on the write that first puts a failed-card
 *   time on the record. Whether the failure is a FIRST payment is decided from that time alone, against the account's
 *   own free month's end: at or after it, and less than a week after it (`FIRST_PAYMENT_FAILED_WITHIN_DAYS`), on a
 *   plan Stripe made at or after the account's launch moment. It never asks whether the copy before still showed the
 *   plan as waiting: a read can land between the free month's end and the failed bill, and the note must not be lost
 *   to it. The sync hands in those three moments (`FirstPaymentFacts`); with none handed in, this kind is never told.
 *
 * Not told: a renewal, a failed card at a renewal, a first payment that arrives, a payment that restores a plan, a
 * plan ending, a move down, and a write that changed nothing.
 *
 * A refund and a disputed charge are told too, but they are not found here: Stripe's own message says so, and the
 * webhook sends those two notes itself (`lib/billing/webhook.ts`). `PlanChange` carries every kind so the note has
 * one shape to put into words. Those two also carry what became of the plan the charge paid for (`ChargePlanFate`),
 * because the note must never say a plan was ended when none was (29-REVIEW CR-01). So does the ninth kind, a payment
 * for a plan from a customer no account here holds (29-REVIEW IN-06; Phase 32): there is no stored copy to compare.
 *
 * No Stripe SDK, no database, no clock. The normal prices are read from the tier table, the one place they are typed.
 * Whether a first payment is still to come is read from the stored copy's own shape and its price
 * (`storedFirstPayment`): no clock is needed for that either.
 */

import { TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { WAITING_TIER, isEarlyPrice, isLiveStatus } from "./plan-state";
import type { BillingInterval, Tier } from "./stripe-catalog";

/** What happened to a plan that the founder is told about. */
export type PlanChangeKind = "new-plan" | "moved-up" | "cancelled" | "two-plans" | "refunded" | "disputed" | "unearned-price" | "first-payment-failed" | "unknown-customer";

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
   * What the plan really charges each period, in cents: on a new plan, a move up, a cancellation, a price the
   * account is not owed and a first payment that failed. Left out where no price is stored, and the note then says none.
   */
  amountCents?: number;
  /**
   * For a new plan and a move up: the moment of the plan's first payment, when the plan was bought in the free month
   * and that payment is still to come (D-24). Left out for every other plan.
   */
  firstPaymentAt?: Date;
  /** For a cancellation: true when the plan was bought in the free month and stops no later than its first payment. Left out otherwise. */
  beforeFirstPayment?: true;
  /**
   * For two plans, in one case only (30-REVIEW CR-01): the top plan was bought in the free month, the lower plan it
   * takes the place of could not be ended, and this is the moment both will be charged. Left out for every other two
   * plans.
   */
  lowerPlanChargesAt?: Date;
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
  /**
   * The moment of the plan's first payment, while the stored copy is of a plan bought in the free month and not yet
   * charged (`storedFirstPayment`). Null, or left out, for every other copy.
   */
  firstPaymentAt?: Date | null;
  /** When the card first failed, as stored. Null, or left out, for a plan with no payment owed. */
  pastDueSince?: Date | null;
}

/**
 * What the rule for a failed first payment is told beside the two copies. All three come from the sync: the account's
 * own launch moment, the free month's end worked out from it, and Stripe's own start for the plan that governs.
 */
export interface FirstPaymentFacts {
  /** The moment the account became an early user. Null for an account that is not one. */
  launchAt: Date | null;
  /** The moment that account's free month ends. Null for an account that is not an early user. */
  freeMonthEnds: Date | null;
  /** When Stripe made the plan now stored. Null where there is none. */
  planStartedAt: Date | null;
  /**
   * Not about a failed payment, but handed in beside the rest (30-REVIEW CR-01): the moment the lower plan will be
   * charged, when this read tried to end it for the top plan bought in the free month and it is still live. Null, or
   * left out, on every other read.
   */
  lowerPlanChargesAt?: Date | null;
}

/**
 * How long after the free month's end a failed bill is still taken for a first payment: seven days. Any bill of an
 * early user's in that week can only be a first payment set for the free month's end. A plan charged when it was
 * bought (in the free month's last two hours, or after it) fails as unfinished, never as a failed card, and its first
 * renewal is a month away. Stripe's own tries at a failed card all carry the time of the first failure.
 */
export const FIRST_PAYMENT_FAILED_WITHIN_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

/** A Date's time, or null for anything that is not a real Date holding a real time. */
function timeOf(value: unknown): number | null {
  if (!(value instanceof Date)) return null;
  const time = value.getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * The moment a stored plan's first payment is set for, read from the record alone: the plan renews (Stripe's word is
 * `active` or `trialing`), is paid up to a moment after the account's launch and no later than its free month's
 * end, counted in the whole seconds Stripe is told that end in, and charges the early user's price for its plan and
 * period, by the price list (`isEarlyPrice`). Null for every other copy. A plan that was charged when it was bought
 * in the free month is paid up to a month after that, which is always later than the free month's end.
 *
 * **The price is part of the rule (30-REVIEW WR-01).** The dates alone are not enough. An account that paid for a
 * plan before the launch moment keeps it, and it renews inside the free month: in force, and paid up to a moment
 * after the launch and before the free month's end. That plan was charged, at the usual price, and it was once read
 * here as one waiting for its first payment, so its cancellation was told as "nothing was charged". A plan charged
 * before launch can never be on the early user's price, and a plan bought in the free month always is. A copy with no
 * price stored, or no plan or period to hold it against, is not a first payment ahead: what cannot be judged promises
 * nothing about a charge.
 *
 * It asks no clock: a copy that has this shape is of a plan that was bought in the free month and whose first payment
 * had not been taken when the copy was written. `dates` are the account's own, from the one rule for them.
 */
export function storedFirstPayment(
  copy: { status: string | null; periodEnd: Date | null; tier: string | null; interval: string | null; amountCents: number | null },
  dates: { launchAt: Date; freeUntil: Date } | null,
): Date | null {
  if (dates === null) return null;
  // Only the plan the free month already gives waits for its first payment: EPIC is paid for the day it is bought
  // (Phase 32, plan 32-10; 32-CONTEXT D-14).
  if (copy.tier !== WAITING_TIER) return null;
  if (copy.status !== "active" && copy.status !== "trialing") return null;
  if (!isEarlyPrice(copy.tier, copy.interval, copy.amountCents)) return null;
  const paidUntil = timeOf(copy.periodEnd);
  const launch = timeOf(dates.launchAt);
  const freeMonthEnds = timeOf(dates.freeUntil);
  if (paidUntil === null || launch === null || freeMonthEnds === null) return null;
  const latest = Math.ceil(freeMonthEnds / 1000) * 1000;
  return paidUntil > launch && paidUntil <= latest ? new Date(paidUntil) : null;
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

/** The moment of the first payment of a copy's plan in force, while that payment is still to come. Null otherwise. */
function firstPaymentInForce(copy: PlanSnapshot): Date | null {
  if (tierInForce(copy) === null) return null;
  const time = timeOf(copy.firstPaymentAt);
  return time === null ? null : new Date(time);
}

/** When a copy's plan in force first failed to be paid: only for a plan Stripe calls past due, with a time stored. */
function failedAt(copy: PlanSnapshot): number | null {
  if (tierInForce(copy) === null || copy.status !== "past_due") return null;
  return timeOf(copy.pastDueSince);
}

/**
 * True when this write is the one that first put a failed-card time on the record, and that failure is the first
 * payment of a plan bought in the free month. See the header for the rule.
 */
function firstPaymentFailed(before: PlanSnapshot, after: PlanSnapshot, facts: FirstPaymentFacts | null | undefined): boolean {
  if (after.early !== true || facts === null || facts === undefined) return false;
  const failed = failedAt(after);
  if (failed === null || failedAt(before) !== null) return false;
  const launch = timeOf(facts.launchAt);
  const freeMonthEnds = timeOf(facts.freeMonthEnds);
  const started = timeOf(facts.planStartedAt);
  if (launch === null || freeMonthEnds === null || started === null) return false;
  if (!(started >= launch)) return false;
  return failed >= freeMonthEnds && failed < freeMonthEnds + FIRST_PAYMENT_FAILED_WITHIN_DAYS * DAY_MS;
}

/**
 * What one write changed, in the order the founder would read it. Empty when there is nothing to tell. `firstPayment`
 * is what a failed first payment is judged by; left out, that one kind is never told. It also carries the day a lower
 * plan that could not be ended will be charged, which rides on the two-plans change and on nothing else.
 */
export function planChangesOf(before: PlanSnapshot, after: PlanSnapshot, firstPayment?: FirstPaymentFacts | null): PlanChange[] {
  const was = tierInForce(before);
  const is = tierInForce(after);
  const interval = intervalOf(after);
  const amount = amountInForce(after);
  // Left off altogether where no price is stored, so a change with none is exactly the change it always was.
  const priced = amount === null ? {} : { amountCents: amount };
  // The same for the first payment of a plan bought in the free month: left off for every other plan.
  const waitsUntil = firstPaymentInForce(after);
  const waits = waitsUntil === null ? {} : { firstPaymentAt: waitsUntil };
  const changes: PlanChange[] = [];

  if (was === null && is !== null) changes.push({ kind: "new-plan", tier: is, interval, ...priced, ...waits });
  else if (was === "low" && is === "high") changes.push({ kind: "moved-up", tier: is, interval, ...priced, ...waits });

  const stopsNow = is !== null && after.cancelAt !== null;
  const stoppedBefore = was !== null && before.cancelAt !== null;
  if (stopsNow && !stoppedBefore) {
    // Before its first payment: the plan waits for one, and stops no later than that payment's moment.
    const stops = timeOf(after.cancelAt);
    const neverCharged = waitsUntil !== null && stops !== null && stops <= waitsUntil.getTime();
    changes.push({ kind: "cancelled", tier: is, interval, endsAt: after.cancelAt, ...priced, ...(neverCharged ? { beforeFirstPayment: true as const } : {}) });
  }

  if ((after.liveCount ?? 0) > 1 && (before.liveCount ?? 0) <= 1) {
    // Only a real time is carried: anything else leaves the change the two plans it always was.
    const charged = timeOf(firstPayment?.lowerPlanChargesAt);
    changes.push({ kind: "two-plans", tier: is, interval, ...(charged === null ? {} : { lowerPlanChargesAt: new Date(charged) }) });
  }

  if (atUnearnedPrice(after) && !atUnearnedPrice(before)) changes.push({ kind: "unearned-price", tier: is, interval, ...priced });

  if (firstPaymentFailed(before, after, firstPayment)) changes.push({ kind: "first-payment-failed", tier: is, interval, ...priced });

  return changes;
}

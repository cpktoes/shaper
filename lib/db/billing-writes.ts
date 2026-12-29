/**
 * Everything billing reads from and writes to the database (Phase 29). The only file that does.
 *
 * Two places are touched and no other:
 *
 * - **The account record's billing columns** (`account_entitlements`): the shaper's Stripe customer, and the copy of
 *   what Stripe says about their plan. The grant columns beside them (`grant_tier`, `grant_source`, `grant_ends_at`)
 *   are never written here, so a plan that is paid for and a plan that was granted can never overwrite each other.
 * - **The consent record** (`billing_consents`): one row each time a shaper ticks the agreement window's box, written
 *   before Stripe is asked for anything (D-01).
 *
 * Five rules, each pinned as SQL in `billing-writes.test.ts`:
 *
 * - **One customer per account.** `rememberCustomer` is one statement that keeps a customer id already stored and
 *   answers the one that is stored, so two tabs pressing Choose at once end up with the same customer.
 * - **The latest read of Stripe wins.** `writePaidFacts` writes only where the record was last written from an
 *   earlier read (`billing_synced_at` is empty or before this read began). Stripe's messages can arrive late, twice
 *   and out of order; an older read can never overwrite a newer one.
 * - **One statement says what it changed** (plan 29-04). `writePaidFacts` locks the record, reads the plan as it was,
 *   writes the new one and answers both, all in the one statement. The founder's note is decided from that answer, so
 *   two reads of Stripe at the same moment can never both find "no plan before" and send two notes: the second one
 *   waits for the first, and then finds the plan already there.
 * - **A refund's time is written in one place** (plan 29-04, D-07). `noteRefund` is the only statement in the app that
 *   writes it. It keeps the latest refund's time, and answers the time that stood there before, so the founder's note
 *   can say whether this account was refunded before and the same message arriving twice writes nothing the second
 *   time. No plan column is read or written by it, and the plan's own write never touches the refund's time.
 * - **Nothing here writes a board.** A plan starting, ending or failing changes what a shaper may do next, and never
 *   a board they have (`lib/db/board-limits-source.test.ts` follows this file's imports and holds that).
 *
 * Phase 30 added two things, and a sixth rule with them:
 *
 * - **What a plan really charges** (`paid_amount_cents`) is one more of the plan's facts. The plan's one guarded write
 *   sets it beside the others, from the price on the plan at Stripe, and it is emptied with them when a customer is
 *   swapped. So an early user's half price is stored as it is charged.
 * - **The launch moment is read here and never written.** `founding_launch_at` is the mark that makes an account an
 *   early user, and only the early users' script the founder runs writes it. Billing selects it beside a plan's facts,
 *   so the founder can be told of a half-price plan on an account that is not owed one, and no statement in this file
 *   sets it: not the write of a plan, not the swap of a customer, not the making of a record
 *   (`billing-writes.test.ts` holds each, threat T-30-21).
 *
 * Every function takes the database as a parameter, so the statements are tested with a database that is never
 * dialled and the callers are tested with a stand-in (`lib/billing/__fixtures__/fake-billing.ts`).
 */

import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import type { NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";
import { accountEntitlements, billingConsents } from "./schema";

export type BillingDatabase = NeonHttpDatabase<typeof schema>;

/** What the account record holds for billing. */
export interface BillingRow {
  clerkUserId: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  paidTier: string | null;
  paidInterval: string | null;
  paidStatus: string | null;
  paidPeriodEnd: Date | null;
  paidCancelAt: Date | null;
  pastDueSince: Date | null;
  billingSyncedAt: Date | null;
  paidPlanCount: number | null;
  /** What the plan really charges each period, in cents, as last read from Stripe. Null on a record synced before Phase 30, and with no plan. */
  paidAmountCents: number | null;
  /** The launch moment: set only on an early user's record, and only by the early users' script. Read here, never written. */
  foundingLaunchAt: Date | null;
}

/**
 * The copy of a plan to write: Stripe's facts, and how many live plans the customer has (one is right). The count is
 * the sync's (`countedPlans` in `lib/billing/plan-state.ts`): a first payment never finished is not a second plan.
 */
export interface PaidFactsToWrite {
  subscriptionId: string | null;
  tier: string | null;
  interval: string | null;
  status: string | null;
  periodEnd: Date | null;
  cancelAt: Date | null;
  pastDueSince: Date | null;
  liveCount: number;
  /** What the plan really charges each period, in cents. Null with no plan, or where the price carries no figure. */
  amountCents: number | null;
}

/**
 * The copy of a plan as the record holds it. Every value is as stored; null where the record holds none. The launch
 * moment rides along with it: it is the row's own and no write of a plan changes it, so it is the same on the copy as
 * it was and the copy as it is.
 */
export interface PlanCopy {
  subscriptionId: string | null;
  tier: string | null;
  interval: string | null;
  status: string | null;
  periodEnd: Date | null;
  cancelAt: Date | null;
  pastDueSince: Date | null;
  liveCount: number | null;
  amountCents: number | null;
  foundingLaunchAt: Date | null;
}

/** What one write of a plan's copy changed: the copy as it stood under the lock, and as it is now. */
export interface PaidFactsWritten {
  before: PlanCopy;
  after: PlanCopy;
}

/** One yes: who agreed, to which plan and price, and the words they were shown. */
export interface ConsentToRecord {
  clerkUserId: string;
  /** `new` for a first purchase. */
  kind: string;
  tier: string;
  interval: string;
  amountCents: number;
  currency: string;
  wordsVersion: string;
  /** The words themselves, as shown. */
  words: string;
}

/** The kind of a consent given for a first purchase. */
export const CONSENT_KIND_NEW = "new";

/** How far back `recentConsentCount` looks. */
export const CONSENT_WINDOW_MS = 60 * 60 * 1000;

const BILLING_COLUMNS = {
  clerkUserId: accountEntitlements.clerkUserId,
  stripeCustomerId: accountEntitlements.stripeCustomerId,
  stripeSubscriptionId: accountEntitlements.stripeSubscriptionId,
  paidTier: accountEntitlements.paidTier,
  paidInterval: accountEntitlements.paidInterval,
  paidStatus: accountEntitlements.paidStatus,
  paidPeriodEnd: accountEntitlements.paidPeriodEnd,
  paidCancelAt: accountEntitlements.paidCancelAt,
  pastDueSince: accountEntitlements.pastDueSince,
  billingSyncedAt: accountEntitlements.billingSyncedAt,
  paidPlanCount: accountEntitlements.paidPlanCount,
  paidAmountCents: accountEntitlements.paidAmountCents,
  // Selected, and never set: no statement in this file writes the launch moment (see the header).
  foundingLaunchAt: accountEntitlements.foundingLaunchAt,
} as const;

/** The billing columns of one account's record. */
export function billingRowStatement(database: BillingDatabase, clerkUserId: string) {
  return database.select(BILLING_COLUMNS).from(accountEntitlements).where(eq(accountEntitlements.clerkUserId, clerkUserId)).limit(1);
}

/** The billing columns of the record that holds a Stripe customer. At most one does: the column is unique. */
export function customerRowStatement(database: BillingDatabase, stripeCustomerId: string) {
  return database.select(BILLING_COLUMNS).from(accountEntitlements).where(eq(accountEntitlements.stripeCustomerId, stripeCustomerId)).limit(1);
}

/**
 * Stores a Stripe customer on an account, making the record if the account has none. A customer already stored is
 * kept, and whichever is stored after the statement is what it answers.
 */
export function rememberCustomerStatement(database: BillingDatabase, clerkUserId: string, stripeCustomerId: string) {
  return database
    .insert(accountEntitlements)
    .values({ clerkUserId, stripeCustomerId })
    .onConflictDoUpdate({
      target: accountEntitlements.clerkUserId,
      set: { stripeCustomerId: sql`coalesce(${accountEntitlements.stripeCustomerId}, excluded.stripe_customer_id)` },
    })
    .returning({ stripeCustomerId: accountEntitlements.stripeCustomerId });
}

/**
 * Swaps a customer Stripe no longer has for a new one, and empties the copy of the old customer's plan with it. Only
 * where the record still holds the old customer, so two tabs doing this at once cannot undo each other.
 */
export function replaceCustomerStatement(database: BillingDatabase, clerkUserId: string, goneCustomerId: string, stripeCustomerId: string, at: Date) {
  return database
    .update(accountEntitlements)
    .set({
      stripeCustomerId,
      stripeSubscriptionId: null,
      paidTier: null,
      paidInterval: null,
      paidStatus: null,
      paidPeriodEnd: null,
      paidCancelAt: null,
      pastDueSince: null,
      paidPlanCount: 0,
      paidAmountCents: null,
      billingSyncedAt: at,
    })
    .where(and(eq(accountEntitlements.clerkUserId, clerkUserId), eq(accountEntitlements.stripeCustomerId, goneCustomerId)))
    .returning({ stripeCustomerId: accountEntitlements.stripeCustomerId });
}

/** One row for one yes. Answers the row's id, which rides along to Stripe with the checkout it allows. */
export function recordConsentStatement(database: BillingDatabase, consent: ConsentToRecord) {
  return database
    .insert(billingConsents)
    .values({
      clerkUserId: consent.clerkUserId,
      kind: consent.kind,
      tier: consent.tier,
      interval: consent.interval,
      amountCents: consent.amountCents,
      currency: consent.currency,
      wordsVersion: consent.wordsVersion,
      words: consent.words,
    })
    .returning({ id: billingConsents.id });
}

/** Notes on a consent row which of Stripe's checkouts it allowed. Written once: a row that has one keeps it. */
export function attachCheckoutSessionStatement(database: BillingDatabase, consentId: string, checkoutSessionId: string) {
  return database
    .update(billingConsents)
    .set({ checkoutSessionId })
    .where(and(eq(billingConsents.id, consentId), isNull(billingConsents.checkoutSessionId)))
    .returning({ id: billingConsents.id });
}

/** How many consent rows an account has written since a moment. */
export function recentConsentCountStatement(database: BillingDatabase, clerkUserId: string, since: Date) {
  return database
    .select({ count: sql<number>`count(*)::int` })
    .from(billingConsents)
    .where(and(eq(billingConsents.clerkUserId, clerkUserId), gt(billingConsents.createdAt, since)));
}

/**
 * Writes the copy of a customer's plan and answers what it changed, in one statement (see the header).
 *
 * The record is read inside the statement and locked there (`for update`), so a second write for the same customer
 * waits for this one and then reads what this one wrote. The write lands only where the record, as it stood under the
 * lock, was last written from an earlier read of Stripe; where it does not land, no row comes back.
 *
 * Only the billing columns are set: the grant, the customer id, the refund's time and the record's own dates are left
 * as they are, and none of them is read or returned either. The launch moment is returned and never set: it is read
 * from the row as written, and is the same before and after.
 */
export function writePaidFactsStatement(database: BillingDatabase, stripeCustomerId: string, facts: PaidFactsToWrite, fetchedAt: Date) {
  const was = database
    .select({
      clerkUserId: accountEntitlements.clerkUserId,
      billingSyncedAt: accountEntitlements.billingSyncedAt,
      stripeSubscriptionId: accountEntitlements.stripeSubscriptionId,
      paidTier: accountEntitlements.paidTier,
      paidInterval: accountEntitlements.paidInterval,
      paidStatus: accountEntitlements.paidStatus,
      paidPeriodEnd: accountEntitlements.paidPeriodEnd,
      paidCancelAt: accountEntitlements.paidCancelAt,
      pastDueSince: accountEntitlements.pastDueSince,
      paidPlanCount: accountEntitlements.paidPlanCount,
      paidAmountCents: accountEntitlements.paidAmountCents,
    })
    .from(accountEntitlements)
    .where(eq(accountEntitlements.stripeCustomerId, stripeCustomerId))
    .for("update")
    .as("was");

  return database
    .update(accountEntitlements)
    .set({
      stripeSubscriptionId: facts.subscriptionId,
      paidTier: facts.tier,
      paidInterval: facts.interval,
      paidStatus: facts.status,
      paidPeriodEnd: facts.periodEnd,
      paidCancelAt: facts.cancelAt,
      pastDueSince: facts.pastDueSince,
      paidPlanCount: facts.liveCount,
      paidAmountCents: facts.amountCents,
      billingSyncedAt: fetchedAt,
    })
    .from(was)
    .where(and(eq(accountEntitlements.clerkUserId, was.clerkUserId), or(isNull(was.billingSyncedAt), lt(was.billingSyncedAt, fetchedAt))))
    .returning({
      clerkUserId: accountEntitlements.clerkUserId,
      // As it is now.
      subscriptionId: accountEntitlements.stripeSubscriptionId,
      tier: accountEntitlements.paidTier,
      interval: accountEntitlements.paidInterval,
      status: accountEntitlements.paidStatus,
      periodEnd: accountEntitlements.paidPeriodEnd,
      cancelAt: accountEntitlements.paidCancelAt,
      pastDueSince: accountEntitlements.pastDueSince,
      liveCount: accountEntitlements.paidPlanCount,
      amountCents: accountEntitlements.paidAmountCents,
      // As it was, under the lock.
      wasSubscriptionId: was.stripeSubscriptionId,
      wasTier: was.paidTier,
      wasInterval: was.paidInterval,
      wasStatus: was.paidStatus,
      wasPeriodEnd: was.paidPeriodEnd,
      wasCancelAt: was.paidCancelAt,
      wasPastDueSince: was.pastDueSince,
      wasLiveCount: was.paidPlanCount,
      wasAmountCents: was.paidAmountCents,
      // The row's own launch moment, which this statement never sets.
      foundingLaunchAt: accountEntitlements.foundingLaunchAt,
    });
}

/**
 * Notes the time of a refund on the record that holds a customer, and answers the time that stood there before, in
 * one statement. The record is locked where it is read, as in `writePaidFactsStatement`. It writes only where no
 * refund is stored or the stored one is earlier; where it does not write, no row comes back.
 */
export function noteRefundStatement(database: BillingDatabase, stripeCustomerId: string, refundedAt: Date) {
  const was = database
    .select({ clerkUserId: accountEntitlements.clerkUserId, refundedAt: accountEntitlements.refundedAt })
    .from(accountEntitlements)
    .where(eq(accountEntitlements.stripeCustomerId, stripeCustomerId))
    .for("update")
    .as("was");

  return database
    .update(accountEntitlements)
    .set({ refundedAt })
    .from(was)
    .where(and(eq(accountEntitlements.clerkUserId, was.clerkUserId), or(isNull(was.refundedAt), lt(was.refundedAt, refundedAt))))
    .returning({ clerkUserId: accountEntitlements.clerkUserId, before: was.refundedAt });
}

/** The billing columns of an account's record, or null when the account has no record. */
export async function billingRowOf(database: BillingDatabase, clerkUserId: string): Promise<BillingRow | null> {
  const [row] = await billingRowStatement(database, clerkUserId);
  return row ?? null;
}

/** The billing columns of the record that holds a Stripe customer, or null when none does. */
export async function ownerOfCustomer(database: BillingDatabase, stripeCustomerId: string): Promise<BillingRow | null> {
  const [row] = await customerRowStatement(database, stripeCustomerId);
  return row ?? null;
}

/** Stores a customer on an account unless it has one, and answers the customer that is stored. */
export async function rememberCustomer(database: BillingDatabase, clerkUserId: string, stripeCustomerId: string): Promise<string> {
  const [row] = await rememberCustomerStatement(database, clerkUserId, stripeCustomerId);
  return row?.stripeCustomerId ?? stripeCustomerId;
}

/**
 * Swaps a customer Stripe no longer has for a new one. Answers the customer that is stored afterwards: the new one,
 * or whatever another tab put there first.
 */
export async function replaceCustomer(
  database: BillingDatabase,
  clerkUserId: string,
  goneCustomerId: string,
  stripeCustomerId: string,
  at: Date,
): Promise<string | null> {
  const [swapped] = await replaceCustomerStatement(database, clerkUserId, goneCustomerId, stripeCustomerId, at);
  if (swapped?.stripeCustomerId) return swapped.stripeCustomerId;
  return (await billingRowOf(database, clerkUserId))?.stripeCustomerId ?? null;
}

/** Writes one consent row and answers its id. Throws when the database wrote nothing: no id, no checkout. */
export async function recordConsent(database: BillingDatabase, consent: ConsentToRecord): Promise<string> {
  const [row] = await recordConsentStatement(database, consent);
  if (!row?.id) throw new Error("billing: the consent row was not written");
  return row.id;
}

/** Notes which of Stripe's checkouts a consent row allowed. */
export async function attachCheckoutSession(database: BillingDatabase, consentId: string, checkoutSessionId: string): Promise<void> {
  await attachCheckoutSessionStatement(database, consentId, checkoutSessionId);
}

/** How many consent rows an account has written in the hour before `now`. */
export async function recentConsentCount(database: BillingDatabase, clerkUserId: string, now: Date): Promise<number> {
  const [row] = await recentConsentCountStatement(database, clerkUserId, new Date(now.getTime() - CONSENT_WINDOW_MS));
  return Number(row?.count ?? 0);
}

/**
 * Writes the copy of a customer's plan. Answers the copy as it was and as it is, or null when nothing was written: a
 * newer read of Stripe had already been stored, or no record holds the customer.
 */
export async function writePaidFacts(
  database: BillingDatabase,
  stripeCustomerId: string,
  facts: PaidFactsToWrite,
  fetchedAt: Date,
): Promise<PaidFactsWritten | null> {
  const [row] = await writePaidFactsStatement(database, stripeCustomerId, facts, fetchedAt);
  if (!row) return null;
  return {
    before: {
      subscriptionId: row.wasSubscriptionId,
      tier: row.wasTier,
      interval: row.wasInterval,
      status: row.wasStatus,
      periodEnd: row.wasPeriodEnd,
      cancelAt: row.wasCancelAt,
      pastDueSince: row.wasPastDueSince,
      liveCount: row.wasLiveCount,
      amountCents: row.wasAmountCents,
      foundingLaunchAt: row.foundingLaunchAt,
    },
    after: {
      subscriptionId: row.subscriptionId,
      tier: row.tier,
      interval: row.interval,
      status: row.status,
      periodEnd: row.periodEnd,
      cancelAt: row.cancelAt,
      pastDueSince: row.pastDueSince,
      liveCount: row.liveCount,
      amountCents: row.amountCents,
      foundingLaunchAt: row.foundingLaunchAt,
    },
  };
}

/**
 * Notes the time of a refund on a customer's record. Answers the time of the refund that stood there before (null for
 * a first refund), or null when nothing was written: that refund or a later one is already noted, or no record holds
 * the customer.
 */
export async function noteRefund(database: BillingDatabase, stripeCustomerId: string, refundedAt: Date): Promise<{ before: Date | null } | null> {
  const [row] = await noteRefundStatement(database, stripeCustomerId, refundedAt);
  return row ? { before: row.before } : null;
}

/**
 * What billing's callers ask of the database, as plain functions. The real one is `billingStoreOn(database)`; the
 * tests hand in a stand-in that keeps a row in memory and guards its write the same way.
 */
export interface BillingStore {
  rowOfOwner(clerkUserId: string): Promise<BillingRow | null>;
  rowOfCustomer(stripeCustomerId: string): Promise<BillingRow | null>;
  rememberCustomer(clerkUserId: string, stripeCustomerId: string): Promise<string>;
  replaceCustomer(clerkUserId: string, goneCustomerId: string, stripeCustomerId: string, at: Date): Promise<string | null>;
  recordConsent(consent: ConsentToRecord): Promise<string>;
  attachCheckoutSession(consentId: string, checkoutSessionId: string): Promise<void>;
  recentConsentCount(clerkUserId: string, now: Date): Promise<number>;
  /** Null when nothing was written. Otherwise the plan's copy as it was and as it is, from the one statement. */
  writePaidFacts(stripeCustomerId: string, facts: PaidFactsToWrite, fetchedAt: Date): Promise<PaidFactsWritten | null>;
  /** Null when nothing was written. Otherwise the time of the refund noted before this one, or null for a first refund. */
  noteRefund(stripeCustomerId: string, refundedAt: Date): Promise<{ before: Date | null } | null>;
}

/** The functions above, bound to one database. */
export function billingStoreOn(database: BillingDatabase): BillingStore {
  return {
    rowOfOwner: (clerkUserId) => billingRowOf(database, clerkUserId),
    rowOfCustomer: (stripeCustomerId) => ownerOfCustomer(database, stripeCustomerId),
    rememberCustomer: (clerkUserId, stripeCustomerId) => rememberCustomer(database, clerkUserId, stripeCustomerId),
    replaceCustomer: (clerkUserId, goneCustomerId, stripeCustomerId, at) => replaceCustomer(database, clerkUserId, goneCustomerId, stripeCustomerId, at),
    recordConsent: (consent) => recordConsent(database, consent),
    attachCheckoutSession: (consentId, checkoutSessionId) => attachCheckoutSession(database, consentId, checkoutSessionId),
    recentConsentCount: (clerkUserId, now) => recentConsentCount(database, clerkUserId, now),
    writePaidFacts: (stripeCustomerId, facts, fetchedAt) => writePaidFacts(database, stripeCustomerId, facts, fetchedAt),
    noteRefund: (stripeCustomerId, refundedAt) => noteRefund(database, stripeCustomerId, refundedAt),
  };
}

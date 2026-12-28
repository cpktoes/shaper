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
 * Three rules, each pinned as SQL in `billing-writes.test.ts`:
 *
 * - **One customer per account.** `rememberCustomer` is one statement that keeps a customer id already stored and
 *   answers the one that is stored, so two tabs pressing Choose at once end up with the same customer.
 * - **The latest read of Stripe wins.** `writePaidFacts` writes only where the record was last written from an
 *   earlier read (`billing_synced_at` is empty or before this read began). Stripe's messages can arrive late, twice
 *   and out of order; an older read can never overwrite a newer one.
 * - **Nothing here writes a board.** A plan starting, ending or failing changes what a shaper may do next, and never
 *   a board they have (`lib/db/board-limits-source.test.ts` follows this file's imports and holds that).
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
}

/** The copy of a plan to write: Stripe's facts, and how many live plans the customer has (one is right). */
export interface PaidFactsToWrite {
  subscriptionId: string | null;
  tier: string | null;
  interval: string | null;
  status: string | null;
  periodEnd: Date | null;
  cancelAt: Date | null;
  pastDueSince: Date | null;
  liveCount: number;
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
 * Writes the copy of a customer's plan, only where the record was last written from an earlier read of Stripe. Only
 * the billing columns are set: the grant, the customer id and the record's own dates are left as they are.
 */
export function writePaidFactsStatement(database: BillingDatabase, stripeCustomerId: string, facts: PaidFactsToWrite, fetchedAt: Date) {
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
      billingSyncedAt: fetchedAt,
    })
    .where(
      and(
        eq(accountEntitlements.stripeCustomerId, stripeCustomerId),
        or(isNull(accountEntitlements.billingSyncedAt), lt(accountEntitlements.billingSyncedAt, fetchedAt)),
      ),
    )
    .returning({ clerkUserId: accountEntitlements.clerkUserId });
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

/** Writes the copy of a customer's plan. True when a row was written, false when a newer read had already been. */
export async function writePaidFacts(database: BillingDatabase, stripeCustomerId: string, facts: PaidFactsToWrite, fetchedAt: Date): Promise<boolean> {
  const written = await writePaidFactsStatement(database, stripeCustomerId, facts, fetchedAt);
  return written.length > 0;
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
  writePaidFacts(stripeCustomerId: string, facts: PaidFactsToWrite, fetchedAt: Date): Promise<boolean>;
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
  };
}

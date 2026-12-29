/**
 * The Shop preview's logo reads (Phase 21, D-30 to D-33): a public board's owner, their `Show my logo in the Shop` switch,
 * whether they have a paper logo and their own account record — then, only once the one reader has said that record
 * includes the Shop logo, the logo itself.
 *
 * The owner's tier comes from the app's own record (Phase 25, SRV-02), read in the SAME statement that finds the owner:
 * a left join on `account_entitlements` by the owner's id brings back the grant's tier text and its end date and
 * (Phase 29) the five facts of the owner's paid plan the reader needs, and (Phase 30) the launch moment that makes the
 * owner an early user, and nothing else of the record: never the owner's Stripe customer or plan id, and never what
 * their plan charges. Without the paid facts a shaper who pays for the tier that has the Shop logo would lose their
 * logo in the Shop; the launch moment rides along so the owner is read here exactly as they are read on their own pages. Clerk is not asked about anyone. An owner with no record comes back with every
 * one null, which `lib/entitlements/reader.ts` reads as a free account; what the texts mean is the reader's decision,
 * not this file's.
 *
 * This is the one Shop read that selects an owner's id (`ownerId`, in `shopLogoOwnerOf` alone). It never leaves the
 * server: the only importer is `lib/shop-logo-server.ts`, which answers a picture or nothing
 * (`lib/db/shop-logo-queries.test.ts` pins both). It sits outside `lib/db/ownership.test.ts`'s walk on purpose, as
 * `lib/db/shop-queries.ts` does: a by-id read of someone else's public board can't be scoped to the session.
 *
 * Phase 19's D-05 holds here too: a free or lapsed account's brand columns are never read. The first statement tests the
 * logo column with `is not null` and never fetches it (a logo may be 500 KB); the second, the only statement that
 * selects the three logo columns, runs only after the reader answered yes for the owner's record.
 *
 * Read-only: selects only. Both statements carry `eq(models.isPublic, true)` and `isNull(models.hiddenAt)`, so a private
 * or hidden board's owner is never read. Every value reaches SQL as a bound parameter through Drizzle.
 */

import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "./client";
import { accountEntitlements, models, userPreferences } from "./schema";

/**
 * A public board's owner, their switch (null = never set, reads as on), whether they have a paper logo, and their own
 * account record as the one reader takes it (`AccountRecord` in `lib/entitlements/reader.ts`): the grant's tier text
 * and its end date, the paid plan's five facts and the early user's launch moment, every one null for an owner with no
 * record.
 */
export async function shopLogoOwnerOf(boardId: string): Promise<{
  ownerId: string;
  brandInShop: boolean | null;
  hasLogo: boolean;
  record: {
    grantTier: string | null;
    grantEndsAt: Date | null;
    paidTier: string | null;
    paidStatus: string | null;
    paidPeriodEnd: Date | null;
    paidCancelAt: Date | null;
    pastDueSince: Date | null;
    foundingLaunchAt: Date | null;
  };
} | null> {
  const [row] = await db
    .select({
      ownerId: models.clerkUserId,
      brandInShop: userPreferences.brandInShop,
      hasLogo: sql<boolean>`(${userPreferences.brandLogo} is not null)`,
      grantTier: accountEntitlements.grantTier,
      grantEndsAt: accountEntitlements.grantEndsAt,
      paidTier: accountEntitlements.paidTier,
      paidStatus: accountEntitlements.paidStatus,
      paidPeriodEnd: accountEntitlements.paidPeriodEnd,
      paidCancelAt: accountEntitlements.paidCancelAt,
      pastDueSince: accountEntitlements.pastDueSince,
      foundingLaunchAt: accountEntitlements.foundingLaunchAt,
    })
    .from(models)
    .leftJoin(userPreferences, eq(userPreferences.clerkUserId, models.clerkUserId))
    .leftJoin(accountEntitlements, eq(accountEntitlements.clerkUserId, models.clerkUserId))
    .where(and(eq(models.id, boardId), eq(models.isPublic, true), isNull(models.hiddenAt)))
    .limit(1);
  if (!row) return null;
  return {
    ownerId: row.ownerId,
    brandInShop: row.brandInShop ?? null,
    hasLogo: row.hasLogo === true,
    record: {
      grantTier: row.grantTier ?? null,
      grantEndsAt: row.grantEndsAt ?? null,
      paidTier: row.paidTier ?? null,
      paidStatus: row.paidStatus ?? null,
      paidPeriodEnd: row.paidPeriodEnd ?? null,
      paidCancelAt: row.paidCancelAt ?? null,
      pastDueSince: row.pastDueSince ?? null,
      foundingLaunchAt: row.foundingLaunchAt ?? null,
    },
  };
}

/** A public board's owner's paper logo as stored, or null — read only after the reader said the owner's record includes it. */
export async function shopLogoColumnsOf(
  boardId: string,
): Promise<{ src: string | null; width: number | null; height: number | null } | null> {
  const [row] = await db
    .select({
      src: userPreferences.brandLogo,
      width: userPreferences.brandLogoWidth,
      height: userPreferences.brandLogoHeight,
    })
    .from(models)
    .leftJoin(userPreferences, eq(userPreferences.clerkUserId, models.clerkUserId))
    .where(and(eq(models.id, boardId), eq(models.isPublic, true), isNull(models.hiddenAt)))
    .limit(1);
  if (!row) return null;
  return { src: row.src ?? null, width: row.width ?? null, height: row.height ?? null };
}

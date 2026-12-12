/**
 * The Shop preview's logo reads (Phase 21, D-30 to D-33): a public board's owner, their `Show my logo in the Shop` switch
 * and whether they have a paper logo — then, only once Clerk has said that owner is premium, the logo itself.
 *
 * This is the one Shop read that selects an owner's id (`ownerId`, in `shopLogoOwnerOf` alone). It never leaves the
 * server: the only importer is `lib/shop-logo-server.ts`, which uses the id for one Clerk call and answers a picture or
 * nothing (`lib/db/shop-logo-queries.test.ts` pins both). It sits outside `lib/db/ownership.test.ts`'s walk on purpose,
 * as `lib/db/shop-queries.ts` does: a by-id read of someone else's public board can't be scoped to the session.
 *
 * Phase 19's D-05 holds here too: a free or lapsed account's brand columns are never read. The first statement tests the
 * logo column with `is not null` and never fetches it (a logo may be 500 KB); the second, the only statement that
 * selects the three logo columns, runs only after Clerk answered premium.
 *
 * Read-only: selects only. Both statements carry `eq(models.isPublic, true)` and `isNull(models.hiddenAt)`, so a private
 * or hidden board's owner is never read. Every value reaches SQL as a bound parameter through Drizzle.
 */

import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "./client";
import { models, userPreferences } from "./schema";

/** A public board's owner, their switch (null = never set, reads as on) and whether they have a paper logo. */
export async function shopLogoOwnerOf(
  boardId: string,
): Promise<{ ownerId: string; brandInShop: boolean | null; hasLogo: boolean } | null> {
  const [row] = await db
    .select({
      ownerId: models.clerkUserId,
      brandInShop: userPreferences.brandInShop,
      hasLogo: sql<boolean>`(${userPreferences.brandLogo} is not null)`,
    })
    .from(models)
    .leftJoin(userPreferences, eq(userPreferences.clerkUserId, models.clerkUserId))
    .where(and(eq(models.id, boardId), eq(models.isPublic, true), isNull(models.hiddenAt)))
    .limit(1);
  if (!row) return null;
  return { ownerId: row.ownerId, brandInShop: row.brandInShop ?? null, hasLogo: row.hasLogo === true };
}

/** A public board's owner's paper logo as stored, or null — read only after Clerk said the owner is premium. */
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

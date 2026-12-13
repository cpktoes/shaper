/**
 * The Community Board Shop's writes (Phase 21, 21-03): a rating and its removal, the facts a report names, and the
 * founder's hide and its Unhide (quick 261213-363) — every statement `app/actions/shop.ts` runs, and nothing else. The
 * action itself holds no `db.` call.
 *
 * Why these live outside `lib/db/ownership.test.ts`'s walk (21-RESEARCH.md Pattern 2): that test proves every statement is
 * scoped to its caller's own rows, and these cannot be. A rating is written on someone else's board, by the board's id;
 * a report reads someone else's board; the founder's hide and Unhide update a board he does not own. Instead
 * `lib/db/shop-writes.test.ts` pins what they may do, from the source:
 *
 * - every select names its columns and none carries the owner's id — the owner appears only inside the `own` comparison,
 *   which leaves as one boolean (T-21-01);
 * - the rating is one upsert on the table's own composite key, so an account holds one rating per board (D-06, D-08);
 * - a removal deletes only the reader's own row, by both columns of the table's key — the board's id and the reader's
 *   (quick 261213-34o), held to the owner walk's own rule there;
 * - the hide sets `hidden_at` and blanks the copies' `started_from_name`, and nothing else — no delete, no design or
 *   name touched (D-27);
 * - the founder's Unhide (quick 261213-363) empties `hidden_at` on a hidden board and nothing else — the copies' blanked
 *   names stay blank, and the board's public setting, ratings and copy count are never written.
 *
 * Every id and the reader's id reach SQL as bound parameters through Drizzle. The caller has already checked the session
 * (`await auth()`), the arguments (zod) and, for the hide and the Unhide, the founder's claim.
 */

import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "./client";
import { modelRatings, models, userPreferences } from "./schema";

/** The board a write would land on: its id, and whether the reader owns it. */
export type ShopWriteTarget = { id: string; own: boolean };

/** A board's plain mean and count of ratings. */
export type RatingSummary = { average: number | null; count: number };

/** Public and not hidden: the only boards a rating may land on. */
function inTheShop() {
  return and(eq(models.isPublic, true), isNull(models.hiddenAt));
}

/**
 * The board a rating would land on, or null when it is not in the Shop (private, hidden or gone). `own` says whether the
 * reader owns it, compared inside SQL so the owner's id never leaves the database.
 */
export async function shopWriteTargetOf(id: string, viewerId: string): Promise<ShopWriteTarget | null> {
  const [row] = await db
    .select({ id: models.id, own: sql<boolean>`(${models.clerkUserId} = ${viewerId})` })
    .from(models)
    .where(and(eq(models.id, id), inTheShop()))
    .limit(1);
  return row ? { id: row.id, own: row.own === true } : null;
}

/**
 * The reader's stars on a board: one row per account per board — a second press replaces the first, and of two presses
 * in flight the last one written wins.
 */
export async function upsertRating({ modelId, userId, stars }: { modelId: string; userId: string; stars: number }): Promise<void> {
  await db
    .insert(modelRatings)
    .values({ modelId, clerkUserId: userId, stars })
    .onConflictDoUpdate({
      target: [modelRatings.modelId, modelRatings.clerkUserId],
      set: { stars, updatedAt: new Date() },
    });
}

/**
 * Takes back the reader's rating of one board (quick 261213-34o): the reader's own row on that board and nothing else —
 * never a board, never another shaper's rating. A board the reader never rated deletes nothing, and that is a quiet ok.
 */
export async function deleteRating({ modelId, userId }: { modelId: string; userId: string }): Promise<void> {
  await db.delete(modelRatings).where(and(eq(modelRatings.modelId, modelId), eq(modelRatings.clerkUserId, userId)));
}

/** A board's plain mean and count of ratings, or a null mean when nobody has rated it. */
export async function ratingSummaryOf(modelId: string): Promise<RatingSummary> {
  const [row] = await db
    .select({
      average: sql<number | null>`avg(${modelRatings.stars})::float`,
      count: sql<number>`count(*)::int`,
    })
    .from(modelRatings)
    .where(eq(modelRatings.modelId, modelId));
  const count = Number(row?.count ?? 0) || 0;
  return { average: count > 0 && row?.average !== null && row?.average !== undefined ? Number(row.average) : null, count };
}

/** What a report names: the board's id and name and its shaper's display name — never the owner's id. */
export type ReportTarget = { id: string; name: string; displayName: string | null };

/**
 * The board a report names, or null when it is not in the Shop. The shaper's display name comes through the settings
 * join, as the Shop's own reads take it (`shop-queries.ts`); the owner's id is only the join's key.
 */
export async function reportTargetOf(id: string): Promise<ReportTarget | null> {
  const [row] = await db
    .select({ id: models.id, name: models.name, displayName: userPreferences.displayName })
    .from(models)
    .leftJoin(userPreferences, eq(userPreferences.clerkUserId, models.clerkUserId))
    .where(and(eq(models.id, id), inTheShop()))
    .limit(1);
  return row ? { id: row.id, name: row.name, displayName: row.displayName ?? null } : null;
}

/**
 * The founder's hide (D-26, D-27): the board leaves the Shop — `hidden_at` is set once, and a second hide changes nothing —
 * and every copy that started from it stops naming it (`started_from_name` blanked). One `batch`, which Neon's HTTP driver
 * sends as one request. Nothing else changes: the board's design and name stay its owner's, it is not deleted, and the
 * copies, their link to it and its copy count stay. The founder can take the hide back with `unhideModelById` — all but
 * the copies' blanked names, which stay blank.
 */
export async function hideModelById(id: string): Promise<void> {
  await db.batch([
    db.update(models).set({ hiddenAt: new Date() }).where(and(eq(models.id, id), isNull(models.hiddenAt))),
    db.update(models).set({ startedFromName: null }).where(eq(models.startedFromId, id)),
  ]);
}

/**
 * The founder's Unhide (quick 261213-363, the founder's ruling of 2026-12-13): the board stands in the Shop again exactly
 * as it stood before the hide. It writes the hidden mark alone, and only on a board that carries one. It never sets the
 * board public — the hide never cleared that, so a board its owner made private stays private. It never brings back the
 * copies' `Started from` names: D-27 blanked them for good, on purpose. The board's ratings and copy count were never
 * touched by the hide, and are not touched now.
 */
export async function unhideModelById(id: string): Promise<void> {
  await db.update(models).set({ hiddenAt: null }).where(and(eq(models.id, id), isNotNull(models.hiddenAt)));
}

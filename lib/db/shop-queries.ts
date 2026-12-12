/**
 * The Community Board Shop's public reads (Phase 21, D-21, D-22) — the one place the app reads other shapers' boards.
 *
 * Plain async read functions, never Server Actions, and never imported by anything under `components/`. They live
 * outside `lib/db/ownership.test.ts`'s walk on purpose (21-RESEARCH.md Pitfall 1): a public read cannot be scoped to
 * its reader. Instead `lib/db/shop-queries.test.ts` pins what they may do, from the source:
 *
 * - every statement carries `eq(models.isPublic, true)` and `isNull(models.hiddenAt)` — only public, unhidden boards
 *   ever leave (T-21-02);
 * - every select names its columns, and no select shape names the owner's id — the owner column appears only inside
 *   a join predicate and inside the `own` flag, which reaches the page as one boolean (T-21-01);
 * - the order is the weighted score of `lib/shop/rating.ts`, written here once in SQL from the same two constants
 *   (`SHOP_PRIOR_VOTES`, `SHOP_PRIOR_MEAN_FALLBACK`), with the same tie-break, so fifty-a-page paging slices one
 *   total order (Pitfall 3). The Shop's mean is the mean of every rating on a public, unhidden board, or the
 *   fallback when there are none.
 *
 * Read-only: selects only. Every value reaches SQL as a bound parameter through Drizzle.
 */

import { and, desc, eq, isNull, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { SHOP_PRIOR_MEAN_FALLBACK, SHOP_PRIOR_VOTES } from "@/lib/shop/rating";
import { db } from "./client";
import { modelRatings, models, userPreferences } from "./schema";

/** One public board as the Shop reads it: its design, its figures and nothing about its owner but a display name. */
export interface ShopRow {
  id: string;
  name: string;
  snapshot: unknown;
  updatedAt: Date;
  copyCount: number;
  startedFromName: string | null;
  displayName: string | null;
  /** The mean of its ratings, or null when nobody has rated it. */
  ratingAverage: number | null;
  ratingCount: number;
  /** The reader's own stars on it, or null (signed out, or not rated by them). */
  myStars: number | null;
  /** Whether the reader owns it — the only fact about the owner that leaves, as a boolean. */
  own: boolean;
}

/** The by-id read's row: the same shape, one board. */
export type ShopBoardRow = ShopRow;

/** Every rating of a public, unhidden board, summed per board. */
function publicRatings() {
  return db
    .select({
      modelId: modelRatings.modelId,
      average: sql<number>`avg(${modelRatings.stars})::float`.as("rating_average"),
      count: sql<number>`count(*)::int`.as("rating_count"),
    })
    .from(modelRatings)
    .innerJoin(models, eq(models.id, modelRatings.modelId))
    .where(and(eq(models.isPublic, true), isNull(models.hiddenAt)))
    .groupBy(modelRatings.modelId)
    .as("ratings");
}

/** The Shop's mean over every rating of a public, unhidden board, or the fallback when there are none. */
function shopMean(): SQL<number> {
  const mean = db
    .select({ mean: sql<number>`coalesce(avg(${modelRatings.stars})::float, ${SHOP_PRIOR_MEAN_FALLBACK})` })
    .from(modelRatings)
    .innerJoin(models, eq(models.id, modelRatings.modelId))
    .where(and(eq(models.isPublic, true), isNull(models.hiddenAt)));
  return sql<number>`(${mean})`;
}

/**
 * The public boards, read with their figures, filtered by `extra` on top of the two public predicates, in the Shop's
 * order. `viewerId` is the reader's own id from the session (never from the browser), or null when signed out.
 */
function publicBoards(viewerId: string | null, extra?: SQL) {
  const ratings = publicRatings();
  const mine = alias(modelRatings, "mine");
  const count = sql<number>`coalesce(${ratings.count}, 0)`;
  const average = sql<number>`coalesce(${ratings.average}, 0)`;
  const mean = shopMean();
  // (v / (v + m)) · R + (m / (v + m)) · C — lib/shop/rating.ts's weightedRating.
  const score = sql<number>`((${count})::float / ((${count}) + ${SHOP_PRIOR_VOTES})) * ${average}
    + (${SHOP_PRIOR_VOTES}::float / ((${count}) + ${SHOP_PRIOR_VOTES})) * ${mean}`;
  return db
    .select({
      id: models.id,
      name: models.name,
      snapshot: models.snapshot,
      updatedAt: models.updatedAt,
      copyCount: models.copyCount,
      startedFromName: models.startedFromName,
      displayName: userPreferences.displayName,
      ratingAverage: ratings.average,
      ratingCount: count,
      myStars: mine.stars,
      own: viewerId === null ? sql<boolean>`false` : sql<boolean>`(${models.clerkUserId} = ${viewerId})`,
    })
    .from(models)
    .leftJoin(ratings, eq(ratings.modelId, models.id))
    .leftJoin(userPreferences, eq(userPreferences.clerkUserId, models.clerkUserId))
    .leftJoin(mine, and(eq(mine.modelId, models.id), eq(mine.clerkUserId, viewerId ?? "")))
    .where(and(eq(models.isPublic, true), isNull(models.hiddenAt), extra))
    .orderBy(
      sql`(${count} > 0) desc`,
      sql`${score} desc`,
      sql`${count} desc`,
      desc(models.updatedAt),
      desc(models.id),
    );
}

function toShopRow(row: {
  id: string;
  name: string;
  snapshot: unknown;
  updatedAt: Date;
  copyCount: number;
  startedFromName: string | null;
  displayName: string | null;
  ratingAverage: number | null;
  ratingCount: number;
  myStars: number | null;
  own: boolean;
}): ShopRow {
  const ratingCount = Number(row.ratingCount) || 0;
  return {
    id: row.id,
    name: row.name,
    snapshot: row.snapshot,
    updatedAt: row.updatedAt,
    copyCount: Number(row.copyCount) || 0,
    startedFromName: row.startedFromName,
    displayName: row.displayName,
    ratingAverage: ratingCount > 0 && row.ratingAverage !== null ? Number(row.ratingAverage) : null,
    ratingCount,
    myStars: row.myStars === null ? null : Number(row.myStars),
    own: row.own === true,
  };
}

/** One page of the Shop, in the Shop's order. */
export async function listPublicBoards({
  limit,
  offset,
  viewerId,
}: {
  limit: number;
  offset: number;
  viewerId: string | null;
}): Promise<ShopRow[]> {
  const rows = await publicBoards(viewerId).limit(limit).offset(offset);
  return rows.map(toShopRow);
}

/** How many boards stand in the Shop. */
export async function countPublicBoards(): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(models)
    .where(and(eq(models.isPublic, true), isNull(models.hiddenAt)));
  return Number(row?.n ?? 0);
}

/** One Shop board by its id, or null when it is not public, is hidden or does not exist. `id` must be a uuid. */
export async function publicBoardById(id: string, viewerId: string | null): Promise<ShopBoardRow | null> {
  const [row] = await publicBoards(viewerId, eq(models.id, id)).limit(1);
  return row ? toShopRow(row) : null;
}

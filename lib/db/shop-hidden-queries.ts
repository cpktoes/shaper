/**
 * The founder's read of the boards he hid from the Community Board Shop (quick 261213-363, the founder's ruling of
 * 2026-12-13) — what the Hidden boards section at the foot of /shop lists, and what a hidden board's preview opens.
 *
 * Plain async read functions, never Server Actions, and never imported by anything under `components/`: only
 * `lib/shop-server.ts` imports this file (pinned by `lib/shop/shop-source.test.ts`), and it calls these only after the
 * session's founder check. It lives outside `lib/db/ownership.test.ts`'s walk on purpose, as the public reads do: the
 * founder reads boards he does not own. `lib/db/shop-hidden-queries.test.ts` pins what it may do, from the source:
 *
 * - every statement carries `eq(models.isPublic, true)` and `isNotNull(models.hiddenAt)` — only boards that are public and
 *   hidden; a private board is nobody's business but its owner's;
 * - every select names its columns, and none names the owner's id — the owner column appears only in the display-name
 *   join, the reader's own stars and the `own` flag, which leaves as one boolean;
 * - newest-hidden first, at most `HIDDEN_BOARDS_LIMIT` boards.
 *
 * Read-only: selects only. Every value reaches SQL as a bound parameter through Drizzle. The rows take the public read's
 * shape (`ShopRow`), so the Shop's own cards and preview draw them.
 */

import { and, desc, eq, isNotNull, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "./client";
import { modelRatings, models, userPreferences } from "./schema";
import type { ShopRow } from "./shop-queries";

/** The most hidden boards the section lists: the founder will not hide that many, and a bound keeps the read small. */
export const HIDDEN_BOARDS_LIMIT = 100;

/** Every rating of a public, hidden board, summed per board: the ratings stay while a board is hidden. */
function hiddenRatings() {
  return db
    .select({
      modelId: modelRatings.modelId,
      average: sql<number>`avg(${modelRatings.stars})::float`.as("rating_average"),
      count: sql<number>`count(*)::int`.as("rating_count"),
    })
    .from(modelRatings)
    .innerJoin(models, eq(models.id, modelRatings.modelId))
    .where(and(eq(models.isPublic, true), isNotNull(models.hiddenAt)))
    .groupBy(modelRatings.modelId)
    .as("ratings");
}

/** The public, hidden boards with their figures, filtered by `extra`, newest-hidden first. `viewerId` is the session's. */
function hiddenBoards(viewerId: string, extra?: SQL) {
  const ratings = hiddenRatings();
  const mine = alias(modelRatings, "mine");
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
      ratingCount: sql<number>`coalesce(${ratings.count}, 0)`,
      myStars: mine.stars,
      own: sql<boolean>`(${models.clerkUserId} = ${viewerId})`,
    })
    .from(models)
    .leftJoin(ratings, eq(ratings.modelId, models.id))
    .leftJoin(userPreferences, eq(userPreferences.clerkUserId, models.clerkUserId))
    .leftJoin(mine, and(eq(mine.modelId, models.id), eq(mine.clerkUserId, viewerId)))
    .where(and(eq(models.isPublic, true), isNotNull(models.hiddenAt), extra))
    .orderBy(desc(models.hiddenAt), desc(models.id));
}

function toHiddenRow(row: {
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

/** Every public board the founder hid, newest-hidden first, at most `HIDDEN_BOARDS_LIMIT`. */
export async function listHiddenBoards({ viewerId }: { viewerId: string }): Promise<ShopRow[]> {
  const rows = await hiddenBoards(viewerId).limit(HIDDEN_BOARDS_LIMIT);
  return rows.map(toHiddenRow);
}

/** One public, hidden board by its id, or null. `id` must be a uuid. */
export async function hiddenBoardById(id: string, viewerId: string): Promise<ShopRow | null> {
  const [row] = await hiddenBoards(viewerId, eq(models.id, id)).limit(1);
  return row ? toHiddenRow(row) : null;
}

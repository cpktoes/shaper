/**
 * Where a signed-in shaper's made Pro files are counted (Phase 26, D-08): the `pro_file_events` table, one row per file.
 * `lib/pro-files/cap.ts` holds the rule; this file is only its two statements.
 *
 * - **The read** is one statement: how many of this account's files were made in the last hour and, when that is 25 or
 *   more, how many whole minutes until the 25th most recent one is an hour old (that is when one more is allowed). The
 *   database works the wait out on its own clock, so the answer never depends on a server copy's clock or a browser's.
 * - **The count** is one batch (one request, one transaction on Neon's HTTP driver): add this file's row, and drop this
 *   account's rows older than a day, so the table holds at most a day of files per shaper.
 *
 * It takes the database as a parameter and never imports "../db/client" (which dials Neon when it loads), so the two
 * statements' exact SQL is pinned in a unit test with no database.
 */

import { and, desc, eq, gt, lt, sql } from "drizzle-orm";
import type { NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "@/lib/db/schema";
import { proFileEvents } from "@/lib/db/schema";
import type { ProFileCapStore } from "./cap";
import { PRO_FILE_CAP_PER_HOUR, type ProFileKind } from "./protocol";

type Database = NeonHttpDatabase<typeof schema>;

/** This account's rows of the last hour, by the database's clock. */
function lastHourOf(userId: string) {
  return and(eq(proFileEvents.clerkUserId, userId), gt(proFileEvents.madeAt, sql`now() - interval '1 hour'`));
}

/** The read: the last hour's count, and the wait in minutes once the count has reached the cap (null below it). */
export function capReadQuery(database: Database, userId: string) {
  // The 25th most recent file of the last hour: when it turns an hour old, 24 are left and one more is allowed.
  const capthMostRecent = database
    .select({ madeAt: proFileEvents.madeAt })
    .from(proFileEvents)
    .where(lastHourOf(userId))
    .orderBy(desc(proFileEvents.madeAt))
    .offset(PRO_FILE_CAP_PER_HOUR - 1)
    .limit(1);
  return database
    .select({
      used: sql<number>`count(*)::int`,
      waitMinutes: sql<number | null>`ceil(extract(epoch from (${capthMostRecent} + interval '1 hour' - now())) / 60)::int`,
    })
    .from(proFileEvents)
    .where(lastHourOf(userId));
}

/** The count: this file's row in, this account's rows older than a day out. */
export function capRecordStatements(database: Database, userId: string, kind: ProFileKind) {
  return [
    database.insert(proFileEvents).values({ clerkUserId: userId, kind }),
    database
      .delete(proFileEvents)
      .where(and(eq(proFileEvents.clerkUserId, userId), lt(proFileEvents.madeAt, sql`now() - interval '1 day'`))),
  ] as const;
}

/** The cap's store over the real table. */
export function proFileCapStore(database: Database): ProFileCapStore {
  return {
    async read(userId) {
      const [row] = await capReadQuery(database, userId);
      return { used: row?.used ?? 0, waitMinutes: row?.waitMinutes ?? null };
    },
    async record(userId, kind) {
      await database.batch(capRecordStatements(database, userId, kind));
    },
  };
}

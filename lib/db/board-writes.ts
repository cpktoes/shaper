/**
 * The saved-board limit's statements (Phase 28, D-18). `lib/entitlements/board-limits.ts` holds the rule; this file is
 * only what the database is asked, and it is the one place the counting rule lives:
 *
 * - **Saved** is every board the owner has, hidden ones included.
 * - **Private** is every board of theirs that is not public, hidden ones included.
 *
 * Every statement below is built from those two fragments (`savedBoardsOf`, `privateBoardsOf`), so what counts is
 * changed here once and nowhere else.
 *
 * **How two saves at once are kept to one.** A new board is written by one batch, which on Neon's HTTP driver is one
 * request and one transaction. Its first statement takes a lock on the owner (`ownerLock`), so a second save for the
 * same shaper waits until the first has finished. Its second statement writes the board only while the owner's count
 * is still under the plan's number (`guardedBoardInsert`), counted inside that same transaction. A save that finds no
 * room writes nothing and answers no row: that empty answer is the refusal.
 *
 * Nothing here ever deletes, hides or publishes a board. The only changes made to a board that is already saved are a
 * copy's count on its original, and the owner's own board going private when they ask for it and one is left
 * (`guardedGoPrivate`).
 *
 * It takes the database as a parameter and never imports "./client" (which dials Neon when it loads), so each
 * statement's exact SQL is pinned in a unit test with no database, in the idiom of `lib/pro-files/cap-store.ts`.
 */

import { and, eq, isNull, or, sql, type SQL } from "drizzle-orm";
import type { NeonHttpDatabase } from "drizzle-orm/neon-http";
import type { PgColumn } from "drizzle-orm/pg-core";
import * as schema from "@/lib/db/schema";
import { models } from "@/lib/db/schema";
import type { BoardCounts, BoardLimits } from "@/lib/entitlements/board-limits";

type Database = NeonHttpDatabase<typeof schema>;

/** A column's own name from the schema, quoted, so a renamed column is renamed here too. */
const named = (column: PgColumn) => sql.identifier(column.name);

/** How many boards this owner has saved: every row of theirs, hidden ones included. */
export function savedBoardsOf(owner: string): SQL {
  return sql`(select count(*) from ${models} as "mine" where "mine".${named(models.clerkUserId)} = ${owner})`;
}

/** How many of this owner's boards are private: every row of theirs that is not public, hidden ones included. */
export function privateBoardsOf(owner: string): SQL {
  return sql`(select count(*) from ${models} as "mine" where "mine".${named(models.clerkUserId)} = ${owner} and not "mine".${named(models.isPublic)})`;
}

/** Both counts in one select, as an unrun statement. */
export function boardCountsQuery(database: Database, owner: string) {
  return database.execute<{ saved: number; private: number }>(
    sql`select ${savedBoardsOf(owner)}::int as "saved", ${privateBoardsOf(owner)}::int as "private"`,
  );
}

/** What this owner has right now: their saved boards, and how many of those are private. */
export async function boardCounts(database: Database, owner: string): Promise<BoardCounts> {
  const result = await boardCountsQuery(database, owner);
  const row = result.rows[0];
  if (!row || !Number.isInteger(row.saved) || !Number.isInteger(row.private)) {
    throw new Error("Couldn't count this account's saved boards.");
  }
  return { saved: row.saved, private: row.private };
}

/**
 * The lock on one owner, held until the batch it opens has finished: a second save for the same shaper waits here, so
 * it counts only after the first one's board is in. Other shapers are never held up by it.
 */
export function ownerLock(database: Database, owner: string) {
  return database.execute(sql`select pg_advisory_xact_lock(hashtextextended(${owner}, 0))`);
}

/** A new board as the guarded write takes it. The id is made on the server, so a copy's count can name the new row. */
export interface NewBoard {
  id: string;
  owner: string;
  name: string;
  snapshot: unknown;
  isPublic: boolean;
  startedFromId: string | null;
  startedFromName: string | null;
}

/**
 * The new board's row, written only while there is room: the owner's saved boards are under the plan's number and,
 * for a private board only, their private boards are under the plan's private number. No room writes nothing and
 * answers no row. With `keepId` an id that is already taken also writes nothing (a board file keeps its own id).
 *
 * The columns are the ones today's plain insert writes, plus the id; every other column takes its default.
 */
export function guardedBoardInsert(database: Database, board: NewBoard, limits: BoardLimits, options: { keepId?: boolean } = {}) {
  const columns = sql.join(
    [models.id, models.clerkUserId, models.name, models.snapshot, models.isPublic, models.startedFromId, models.startedFromName].map(named),
    sql`, `,
  );
  const savedRoom = sql`${savedBoardsOf(board.owner)} < ${limits.savedBoards}`;
  const room = board.isPublic ? savedRoom : sql`${savedRoom} and ${privateBoardsOf(board.owner)} < ${limits.privateBoards}`;
  const onClash = options.keepId ? sql` on conflict (${named(models.id)}) do nothing` : sql``;
  return database.execute<{ id: string }>(
    sql`insert into ${models} (${columns}) select ${board.id}::uuid, ${board.owner}::text, ${board.name}::text, ${sql.param(board.snapshot, models.snapshot)}::jsonb, ${board.isPublic}::boolean, ${board.startedFromId}::uuid, ${board.startedFromName}::text where ${room}${onClash} returning ${named(models.id)}`,
  );
}

/** True when a guarded write's answer holds a row: the board was written. No row means there was no room. */
export function wroteARow(answer: { rows: unknown[] }): boolean {
  return answer.rows.length > 0;
}

/**
 * The original's copy count raised by one, only where today's rule allows it (the original is in the Shop: public and
 * not hidden) and the copy's own row exists. A copy that was refused for room raises nothing.
 */
export function guardedCopyBump(database: Database, originalId: string, newId: string) {
  return database
    .update(models)
    .set({ copyCount: sql`${models.copyCount} + 1` })
    .where(
      and(
        eq(models.id, originalId),
        eq(models.isPublic, true),
        isNull(models.hiddenAt),
        sql`exists (select 1 from ${models} as "made" where "made".${named(models.id)} = ${newId}::uuid)`,
      ),
    );
}

/**
 * The owner's own board made private, only where that is allowed: the board is private already (so a second press is
 * never refused for the board itself), or the owner's private boards are under the plan's private number. Sent in one
 * batch after `ownerLock`, so two boards going private at once can never both pass. No row back means it was not
 * changed: the plan has no private board left, or the board is not theirs. Nothing but the board's visibility is
 * written.
 */
export function guardedGoPrivate(database: Database, board: { id: string; owner: string }, privateCap: number) {
  return database
    .update(models)
    .set({ isPublic: false })
    .where(
      and(
        eq(models.id, board.id),
        eq(models.clerkUserId, board.owner),
        or(eq(models.isPublic, false), sql`${privateBoardsOf(board.owner)} < ${privateCap}`),
      ),
    )
    .returning({ id: models.id });
}

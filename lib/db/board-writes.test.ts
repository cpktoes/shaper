import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import type { SQL } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it, vi } from "vitest";
import { LIMITS } from "@/lib/entitlements/tier-table";
import {
  boardCounts,
  boardCountsQuery,
  guardedBoardInsert,
  guardedCopyBump,
  guardedGoPrivate,
  ownerLock,
  privateBoardsOf,
  savedBoardsOf,
  wroteARow,
  type NewBoard,
} from "./board-writes";
import * as schema from "./schema";

/**
 * The saved-board limit's statements, as exact SQL (Phase 28, D-18). The database here is Drizzle over a driver that
 * never connects, in the idiom of `lib/pro-files/cap.test.ts`: a statement is built and read back as text, never run.
 *
 * What the text has to show: the owner is locked first, a new board is written only while the owner's own count is
 * under the plan's number, every count filters on the owner, and a copy's count is raised only where the copy exists.
 * Whether the database accepts the text is proved against the development database by plan 28-04's script.
 */

const testDb = drizzle(neon("postgresql://nobody:nothing@localhost/none"), { schema });

const OWNER = "user_owner-of-the-rack";
const NEW_ID = "11111111-2222-4333-8444-555555555555";
const ORIGINAL_ID = "99999999-8888-4777-8666-555555555555";

const SAVED = '(select count(*) from "models" as "mine" where "mine"."clerk_user_id" = $N)';
const PRIVATE = '(select count(*) from "models" as "mine" where "mine"."clerk_user_id" = $N and not "mine"."is_public")';
/** A counting fragment with its one parameter numbered. */
const at = (fragment: string, n: number) => fragment.replace("$N", `$${n}`);

/** A fragment's text and parameters. */
const rendered = (fragment: SQL) => new PgDialect().sqlToQuery(fragment);

/** A raw statement's text and parameters (`database.execute` hands back a statement that answers `getQuery`). */
function textOf(statement: { getQuery(): { sql: string; params: unknown[] } }) {
  const { sql, params } = statement.getQuery();
  return { sql, params };
}

const SNAPSHOT = { version: 7, design: { boardName: "Fish" } };

function board(over: Partial<NewBoard> = {}): NewBoard {
  return { id: NEW_ID, owner: OWNER, name: "Fish", snapshot: SNAPSHOT, isPublic: true, startedFromId: null, startedFromName: null, ...over };
}

const INSERT_HEAD =
  'insert into "models" ("id", "clerk_user_id", "name", "snapshot", "is_public", "started_from_id", "started_from_name") select $1::uuid, $2::text, $3::text, $4::jsonb, $5::boolean, $6::uuid, $7::text where ';

describe("the counting rule lives in two fragments", () => {
  it("saved is every row the owner has, hidden ones included", () => {
    expect(rendered(savedBoardsOf(OWNER))).toMatchObject({ sql: at(SAVED, 1), params: [OWNER] });
    expect(rendered(savedBoardsOf(OWNER)).sql).not.toMatch(/hidden_at|is_public/);
  });

  it("private is every row of theirs that is not public, hidden ones included", () => {
    expect(rendered(privateBoardsOf(OWNER))).toMatchObject({ sql: at(PRIVATE, 1), params: [OWNER] });
    expect(rendered(privateBoardsOf(OWNER)).sql).not.toMatch(/hidden_at/);
  });

  it("both counts are read in one select, each filtered on the owner", () => {
    expect(textOf(boardCountsQuery(testDb, OWNER))).toEqual({
      sql: `select ${at(SAVED, 1)}::int as "saved", ${at(PRIVATE, 2)}::int as "private"`,
      params: [OWNER, OWNER],
    });
  });

  it("boardCounts answers the one row's two numbers, and throws rather than guess when there is none", async () => {
    const execute = vi.spyOn(testDb, "execute");
    execute.mockResolvedValueOnce({ rows: [{ saved: 12, private: 2 }] } as never);
    await expect(boardCounts(testDb, OWNER)).resolves.toEqual({ saved: 12, private: 2 });
    execute.mockResolvedValueOnce({ rows: [] } as never);
    await expect(boardCounts(testDb, OWNER)).rejects.toThrow("Couldn't count");
    execute.mockResolvedValueOnce({ rows: [{ saved: "12", private: null }] } as never);
    await expect(boardCounts(testDb, OWNER)).rejects.toThrow("Couldn't count");
    execute.mockRestore();
  });
});

describe("the lock on the owner", () => {
  it("is one select of a lock that lasts the transaction, keyed on the owner alone", () => {
    expect(textOf(ownerLock(testDb, OWNER))).toEqual({
      sql: "select pg_advisory_xact_lock(hashtextextended($1, 0))",
      params: [OWNER],
    });
  });
});

describe("the guarded insert", () => {
  it("a public board is written only while the owner's saved boards are under the plan's number, and names no private count", () => {
    const { sql, params } = textOf(guardedBoardInsert(testDb, board(), LIMITS.free));
    expect(sql).toBe(`${INSERT_HEAD}${at(SAVED, 8)} < $9 returning "id"`);
    expect(params).toEqual([NEW_ID, OWNER, "Fish", JSON.stringify(SNAPSHOT), true, null, null, OWNER, LIMITS.free.savedBoards]);
    expect(sql).not.toContain("not \"mine\".\"is_public\"");
  });

  it("a private board is also held to the plan's private number", () => {
    const { sql, params } = textOf(guardedBoardInsert(testDb, board({ isPublic: false }), LIMITS.low));
    expect(sql).toBe(`${INSERT_HEAD}${at(SAVED, 8)} < $9 and ${at(PRIVATE, 10)} < $11 returning "id"`);
    expect(params).toEqual([
      NEW_ID,
      OWNER,
      "Fish",
      JSON.stringify(SNAPSHOT),
      false,
      null,
      null,
      OWNER,
      LIMITS.low.savedBoards,
      OWNER,
      LIMITS.low.privateBoards,
    ]);
  });

  it("a copy carries where it started from, in the same two columns today's insert writes", () => {
    const { params } = textOf(guardedBoardInsert(testDb, board({ startedFromId: ORIGINAL_ID, startedFromName: "Their Fish" }), LIMITS.low));
    expect(params.slice(5, 7)).toEqual([ORIGINAL_ID, "Their Fish"]);
  });

  it("with keepId an id that is already taken writes nothing, and the room rule is unchanged", () => {
    const { sql, params } = textOf(guardedBoardInsert(testDb, board(), LIMITS.high, { keepId: true }));
    expect(sql).toBe(`${INSERT_HEAD}${at(SAVED, 8)} < $9 on conflict ("id") do nothing returning "id"`);
    expect(params.at(-1)).toBe(LIMITS.high.savedBoards);
    expect(textOf(guardedBoardInsert(testDb, board(), LIMITS.high, { keepId: false })).sql).not.toContain("on conflict");
  });

  it("the page's values are parameters, never text: a name can't end the statement", () => {
    const sly = "x'); delete from models; --";
    const { sql, params } = textOf(guardedBoardInsert(testDb, board({ name: sly }), LIMITS.free));
    expect(sql).not.toContain("delete from");
    expect(params[2]).toBe(sly);
  });

  it("an answer with a row means the board was written, and an empty one means there was no room", () => {
    expect(wroteARow({ rows: [{ id: NEW_ID }] })).toBe(true);
    expect(wroteARow({ rows: [] })).toBe(false);
  });
});

describe("a copy's count", () => {
  it("is raised by one only where the original is in the Shop and the copy's own row exists", () => {
    expect(guardedCopyBump(testDb, ORIGINAL_ID, NEW_ID).toSQL()).toEqual({
      sql: 'update "models" set "copy_count" = "models"."copy_count" + 1 where ("models"."id" = $1 and "models"."is_public" = $2 and "models"."hidden_at" is null and exists (select 1 from "models" as "made" where "made"."id" = $3::uuid))',
      params: [ORIGINAL_ID, true, NEW_ID],
    });
  });
});

describe("a board going private", () => {
  const BOARD_ID = "0000a8a0-0000-4000-8000-000000000001";

  it("sets is_public false on the owner's own row by id, only where it is already private or a private board is left", () => {
    expect(guardedGoPrivate(testDb, { id: BOARD_ID, owner: OWNER }, LIMITS.low.privateBoards).toSQL()).toEqual({
      sql: `update "models" set "is_public" = $1 where ("models"."id" = $2 and "models"."clerk_user_id" = $3 and ("models"."is_public" = $4 or ${at(PRIVATE, 5)} < $6)) returning "id"`,
      params: [false, BOARD_ID, OWNER, false, OWNER, LIMITS.low.privateBoards],
    });
  });

  it("names the owner twice: once for whose row it is, once for whose private boards are counted", () => {
    const { params } = guardedGoPrivate(testDb, { id: BOARD_ID, owner: OWNER }, 5).toSQL();
    expect(params.filter((value) => value === OWNER)).toHaveLength(2);
  });

  it("writes nothing but the board's visibility: no name, no design, no lock and no hiding", () => {
    const { sql } = guardedGoPrivate(testDb, { id: BOARD_ID, owner: OWNER }, 5).toSQL();
    expect(sql.slice(0, sql.indexOf(" where "))).toBe('update "models" set "is_public" = $1');
  });
});

describe("lib/db/board-writes.ts as a file", () => {
  const source = readFileSync(new URL("./board-writes.ts", import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");

  it("never imports the database client: every statement takes the database it is handed", () => {
    expect(source).not.toMatch(/from\s+["'](?:\.\/|@\/lib\/db\/)client["']/);
  });

  it("never deletes a board, and changes a saved one only to count a copy or to make the owner's own board private when asked", () => {
    expect(source).not.toMatch(/\.delete\(|delete from/i);
    expect([...source.matchAll(/\.update\(/g)]).toHaveLength(2);
    expect([...source.matchAll(/\.set\(\{\s*(\w+):/g)].map((m) => m[1])).toEqual(["copyCount", "isPublic"]);
    // No statement here ever makes a board public or hides one: a plan change can publish nothing (D-12).
    expect(source).not.toMatch(/isPublic:\s*true|hidden_at\s*=|hiddenAt:/);
  });
});

import { readFileSync } from "node:fs";
import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { boardCopyName } from "@/lib/account/import-designs";
import { models } from "@/lib/db/schema";
import type { BoardRefusal, BoardRoom } from "@/lib/entitlements/board-limits";
import { entitlementsFor, type AccountRecord, type SwitchMode } from "@/lib/entitlements/reader";
import { LIMITS, type TierId } from "@/lib/entitlements/tier-table";
import { standInRackRows } from "@/lib/models/rack-stand-in";

/**
 * The saved-board limit on the two other presses that can pass a number (Phase 28, plan 28-03; D-02, D-07, D-17, D-18):
 * Duplicate, which makes a new board, and Make Private, which makes one more private board. The real Server Actions
 * are driven against a fake session and a fake database, in the idiom of `lib/db/board-limit-actions.test.ts`, so
 * nothing dials Neon or Clerk. The fake records every statement it is handed and every batch.
 *
 * The plan's answer is the REAL reader's, built by the reader's own function over the real tier table and handed to
 * the action exactly as `requireEntitlements` hands it, with no signed-in mark and no unreadable mark on it.
 *
 * What the database itself does with the guarded statements (two presses at once, the lock) is proved against the
 * development database by plan 28-04's script; `lib/db/board-writes.test.ts` pins their text.
 */

const session = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn(async () => ({ userId: session.userId, sessionClaims: null })) }));

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));

vi.mock("@/lib/fit-defaults-server", () => ({ resolveCarryOverTipStyle: vi.fn(async () => "bottom" as const) }));

const readDisplayNamePreference = vi.hoisted(() => vi.fn<(clerkId: string) => Promise<string | null>>(async () => "Salt Shapes"));
vi.mock("@/lib/db/queries", () => ({ readDisplayNamePreference }));

const resolveEntitlements = vi.hoisted(() => vi.fn());
vi.mock("@/lib/entitlements-server", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/entitlements-server")>();
  // The stop on an unreadable record is the real one (`entitlementsOrThrow`); only where the answer comes from is fake.
  return { ...real, resolveEntitlements, requireEntitlements: async () => real.entitlementsOrThrow(await resolveEntitlements()) };
});

vi.mock("@/lib/db/shop-writes", () => ({ shopWriteTargetOf: vi.fn(async () => null) }));

/** The practice rack's answers for a signed-out caller; each case sets them. */
const standIn = vi.hoisted(() => ({
  newBoardRefusal: vi.fn<(isPublicOf: unknown) => Promise<{ reason: BoardRefusal; room: BoardRoom } | null>>(async () => null),
  goingPrivateRefusal: vi.fn<() => Promise<{ reason: "private-limit"; room: BoardRoom } | null>>(async () => null),
  publicContext: vi.fn<(modelId: string) => Promise<{ kind: "off" } | { kind: "on"; name: string | null }>>(async () => ({ kind: "off" })),
  savePublic: vi.fn<(modelId: string, isPublic: boolean) => Promise<boolean>>(async () => true),
}));
vi.mock("@/lib/rack-stand-in-server", () => ({
  saveStandInLock: vi.fn(async () => false),
  saveStandInName: vi.fn(async () => false),
  saveStandInPublic: standIn.savePublic,
  standInPublicContext: standIn.publicContext,
  standInNewBoardRefusal: standIn.newBoardRefusal,
  standInGoingPrivateRefusal: standIn.goingPrivateRefusal,
}));

type Call = { method: string; args: unknown[] };
const fake = vi.hoisted(() => {
  const state = {
    statements: [] as Call[][],
    /** How many statements each batch was handed, in order. */
    batches: [] as number[],
    respond: (() => undefined) as (calls: Call[]) => unknown,
  };
  /** A chain whose every method records its call and returns itself; awaiting it asks `respond`. */
  function chain(first: Call): unknown {
    const calls = [first];
    state.statements.push(calls);
    const proxy: unknown = new Proxy(
      {},
      {
        get(_, prop) {
          if (prop === "then") {
            return (resolve: (v: unknown) => void, reject: (e: unknown) => void) => {
              try {
                resolve(state.respond(calls));
              } catch (error) {
                reject(error);
              }
            };
          }
          return (...args: unknown[]) => {
            calls.push({ method: String(prop), args });
            return proxy;
          };
        },
      },
    );
    return proxy;
  }
  const db = {
    select: (...args: unknown[]) => chain({ method: "select", args }),
    insert: (...args: unknown[]) => chain({ method: "insert", args }),
    update: (...args: unknown[]) => chain({ method: "update", args }),
    delete: (...args: unknown[]) => chain({ method: "delete", args }),
    execute: (...args: unknown[]) => chain({ method: "execute", args }),
    batch: async (items: unknown[]) => {
      state.batches.push(items.length);
      return Promise.all(items);
    },
  };
  return { state, db };
});
vi.mock("@/lib/db/client", () => ({ db: fake.db }));

const { duplicateModel, setModelPublic } = await import("@/app/design/actions");
const { TIER_UNREADABLE_MESSAGE } = await import("@/lib/entitlements-server");

const SHAPER = "user_shaper-with-a-rack";
const BOARD_ID = "0000a8a0-0000-4000-8000-000000000001";
const PLAIN_INSERT_ID = "ffffffff-0000-4000-8000-000000000001";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const SOURCE = standInRackRows(1)[0];

const LOW: AccountRecord = { grantTier: "low", grantEndsAt: null };
const HIGH: AccountRecord = { grantTier: "high", grantEndsAt: null };

/** What the account's record holds and which state the go-live switch is in. The answer is the real reader's. */
function accountIs(record: AccountRecord | null, options: { unreadable?: boolean; mode?: SwitchMode } = {}) {
  resolveEntitlements.mockResolvedValue({
    userId: session.userId,
    unreadable: options.unreadable ?? false,
    view: null,
    entitlements: entitlementsFor({ record, mode: options.mode ?? "on", signedIn: true, view: null, now: new Date() }),
  });
}

/**
 * What the fake database holds for this case:
 * - `counts`: what each count read answers in turn (the last one repeats);
 * - `insertLands`: whether the guarded insert finds room and writes the copy;
 * - `goesPrivate`: whether the guarded going-private update changes a row;
 * - `source`: the caller's own board as the copy reads it, or null for a board that is not theirs;
 * - `board`: the caller's own board as the read after a refused Make Private finds it, or null when it is not theirs.
 */
const rack = {
  counts: [{ saved: 0, private: 0 }],
  countReads: 0,
  insertLands: true,
  goesPrivate: true,
  source: { name: SOURCE.name, snapshot: SOURCE.snapshot } as { name: string; snapshot: unknown } | null,
  board: { isPublic: true } as { isPublic: boolean } | null,
};
function rackHolds(...counts: { saved: number; private: number }[]) {
  rack.counts = counts;
}

/** A raw statement's text and parameters. */
const rendered = (statement: unknown) => new PgDialect().sqlToQuery(statement as SQL);

/** A board update's where clause as text and parameters. */
const whereOf = (calls: Call[]) => rendered(calls.find((call) => call.method === "where")?.args[0]);
/** The guarded going-private update is the one whose where counts the owner's private boards. */
const isGuardedUpdate = (calls: Call[]) => whereOf(calls).sql.includes('and not "mine"."is_public") < ');

function respond(calls: Call[]): unknown {
  const [first] = calls;
  if (first.method === "execute") {
    const { sql, params } = rendered(first.args[0]);
    if (sql.startsWith("select (select count(*)")) {
      const counts = rack.counts[Math.min(rack.countReads, rack.counts.length - 1)];
      rack.countReads += 1;
      return { rows: [counts] };
    }
    if (sql.startsWith("select pg_advisory_xact_lock(")) return { rows: [{}] };
    if (sql.startsWith('insert into "models"')) return { rows: rack.insertLands ? [{ id: params[0] }] : [] };
    throw new Error(`unexpected raw statement: ${sql}`);
  }
  if (first.method === "select") {
    const fields = Object.keys(first.args[0] as object).sort().join(",");
    if (fields === "rackOrder" || fields === "id,name,updatedAt") return [];
    if (fields === "name,snapshot") return rack.source === null ? [] : [rack.source];
    if (fields === "name") return rack.source === null ? [] : [{ name: rack.source.name }];
    if (fields === "isPublic") return rack.board === null ? [] : [rack.board];
    throw new Error(`unexpected select of ${fields}`);
  }
  if (first.method === "insert") return first.args[0] === models ? [{ id: PLAIN_INSERT_ID }] : undefined;
  if (first.method === "update" && first.args[0] === models) {
    if (isGuardedUpdate(calls)) return rack.goesPrivate ? [{ id: BOARD_ID }] : [];
    return [{ id: BOARD_ID }];
  }
  throw new Error(`unexpected ${first.method}`);
}

/** Every raw statement the action built, in order, as text and parameters. */
const rawStatements = () =>
  fake.state.statements.filter((calls) => calls[0].method === "execute").map((calls) => rendered(calls[0].args[0]));
const countReads = () => rawStatements().filter(({ sql }) => sql.startsWith("select (select count(*)"));
const locks = () => rawStatements().filter(({ sql }) => sql.startsWith("select pg_advisory_xact_lock("));
const guardedInserts = () => rawStatements().filter(({ sql }) => sql.startsWith('insert into "models"'));
/** Today's plain inserts of a board row, as the values each was handed. */
const plainInserts = () =>
  fake.state.statements
    .filter((calls) => calls[0].method === "insert" && calls[0].args[0] === models)
    .map((calls) => calls.find((call) => call.method === "values")?.args[0] as Record<string, unknown>);
const boardUpdates = () => fake.state.statements.filter((calls) => calls[0].method === "update" && calls[0].args[0] === models);
/** Today's plain updates of a board, as what each set. */
const plainUpdates = () =>
  boardUpdates()
    .filter((calls) => !isGuardedUpdate(calls))
    .map((calls) => calls.find((call) => call.method === "set")?.args[0] as Record<string, unknown>);
/** The guarded going-private updates, as what each set and the text of its where. */
const guardedUpdates = () =>
  boardUpdates()
    .filter(isGuardedUpdate)
    .map((calls) => ({ set: calls.find((call) => call.method === "set")?.args[0] as Record<string, unknown>, where: whereOf(calls) }));
/** Which kind of statement each one was, in the order the action built them. */
const kinds = () => fake.state.statements.map((calls) => calls[0].method);

const roomFor = (tier: TierId, saved: number, privateBoards = 0): BoardRoom => ({
  tier,
  saved,
  savedLimit: LIMITS[tier].savedBoards,
  private: privateBoards,
  privateLimit: LIMITS[tier].privateBoards,
});

beforeEach(() => {
  session.userId = SHAPER;
  fake.state.statements.length = 0;
  fake.state.batches.length = 0;
  fake.state.respond = respond;
  Object.assign(rack, {
    counts: [{ saved: 0, private: 0 }],
    countReads: 0,
    insertLands: true,
    goesPrivate: true,
    source: { name: SOURCE.name, snapshot: SOURCE.snapshot },
    board: { isPublic: true },
  });
  revalidatePath.mockClear();
  readDisplayNamePreference.mockReset();
  readDisplayNamePreference.mockResolvedValue("Salt Shapes");
  resolveEntitlements.mockReset();
  for (const answer of Object.values(standIn)) answer.mockReset();
  standIn.newBoardRefusal.mockResolvedValue(null);
  standIn.goingPrivateRefusal.mockResolvedValue(null);
  standIn.publicContext.mockResolvedValue({ kind: "off" });
  standIn.savePublic.mockResolvedValue(true);
  vi.spyOn(console, "error").mockImplementation(() => {});
  accountIs(null);
});

describe("duplicateModel: with no limit in force, a copy is today's, statement for statement", () => {
  it.each([
    ["the switch off", "off"],
    ["the interim state", "interim"],
  ] as const)("%s: today's one insert, no count read, no lock and no batch, at any count", async (_what, mode) => {
    accountIs(null, { mode });
    rackHolds({ saved: 40, private: 0 });
    expect(await duplicateModel(BOARD_ID)).toEqual({ id: PLAIN_INSERT_ID, saved: true });
    expect(plainInserts()).toHaveLength(1);
    expect(plainInserts()[0]).toMatchObject({ clerkUserId: SHAPER, name: boardCopyName(SOURCE.name), isPublic: true, locked: false });
    expect(rawStatements()).toEqual([]);
    expect(fake.state.batches).toEqual([]);
    // The source is read first and the copy is written next, as it always was.
    expect(kinds().slice(0, 2)).toEqual(["select", "insert"]);
  });
});

describe("duplicateModel: a full rack refuses a copy before anything is written (D-17)", () => {
  it("the free tier at its number: refused with the server's numbers, and neither an insert nor a batch runs", async () => {
    rackHolds({ saved: LIMITS.free.savedBoards, private: 0 });
    expect(await duplicateModel(BOARD_ID)).toEqual({
      saved: false,
      reason: "board-limit",
      room: roomFor("free", LIMITS.free.savedBoards),
    });
    expect(countReads()).toHaveLength(1);
    expect(countReads()[0].params).toEqual([SHAPER, SHAPER]);
    expect(plainInserts()).toEqual([]);
    expect(guardedInserts()).toEqual([]);
    expect(locks()).toEqual([]);
    expect(fake.state.batches).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("a full rack is said before any name is judged: no display name changes nothing", async () => {
    rackHolds({ saved: LIMITS.free.savedBoards, private: 0 });
    readDisplayNamePreference.mockResolvedValue(null);
    expect(await duplicateModel(BOARD_ID)).toMatchObject({ saved: false, reason: "board-limit" });
    expect(readDisplayNamePreference).not.toHaveBeenCalled();
  });

  it("over the number is refused the same way, and the numbers are the database's own", async () => {
    rackHolds({ saved: 12, private: 0 });
    expect(await duplicateModel(BOARD_ID)).toEqual({ saved: false, reason: "board-limit", room: roomFor("free", 12) });
  });

  it("with room the names are still judged: an account with no display name is asked for one, and nothing is written", async () => {
    rackHolds({ saved: 1, private: 0 });
    readDisplayNamePreference.mockResolvedValue(null);
    expect(await duplicateModel(BOARD_ID)).toEqual({ saved: false, reason: "no-display-name" });
    expect(fake.state.batches).toEqual([]);
    expect(guardedInserts()).toEqual([]);
  });
});

describe("duplicateModel: with room, the copy is written by one guarded batch", () => {
  it("the owner is locked first, then the copy is inserted only while the count is under the plan's number", async () => {
    rackHolds({ saved: LIMITS.free.savedBoards - 1, private: 0 });
    const result = await duplicateModel(BOARD_ID);
    expect(result).toMatchObject({ saved: true });
    const id = (result as { id: string }).id;
    // The id is made on the server and answered to the page; the owner is the session's, the number the plan's.
    expect(id).toMatch(UUID);
    expect(fake.state.batches).toEqual([2]);
    expect(locks()).toEqual([expect.objectContaining({ params: [SHAPER] })]);
    const [insert] = guardedInserts();
    expect(insert.params.slice(0, 3)).toEqual([id, SHAPER, boardCopyName(SOURCE.name)]);
    expect(insert.params[4]).toBe(true);
    // A copy made here is no copy from the Shop: it names no original.
    expect(insert.params.slice(5, 7)).toEqual([null, null]);
    expect(insert.params.slice(-2)).toEqual([SHAPER, LIMITS.free.savedBoards]);
    expect(JSON.parse(insert.params[3] as string).design.boardName).toBe(boardCopyName(SOURCE.name));
    const order = rawStatements().map(({ sql }) => sql.slice(0, 30));
    expect(order.findIndex((sql) => sql.startsWith("select pg_advisory_xact_lock"))).toBeLessThan(order.findIndex((sql) => sql.startsWith("insert into")));
    // Today's plain insert never runs beside it.
    expect(plainInserts()).toEqual([]);
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(revalidatePath).toHaveBeenCalledWith("/shop");
  });

  it("the high tier one under its number: the copy is private and is held to both numbers; at the number it is refused", async () => {
    accountIs(HIGH);
    const full = LIMITS.high.savedBoards;
    rackHolds({ saved: full - 1, private: full - 1 });
    expect(await duplicateModel(BOARD_ID)).toMatchObject({ saved: true });
    const [insert] = guardedInserts();
    expect(insert.params[4]).toBe(false);
    expect(insert.params.slice(-4)).toEqual([SHAPER, LIMITS.high.savedBoards, SHAPER, LIMITS.high.privateBoards]);
    expect(fake.state.batches).toEqual([2]);
    // A private copy's name is never read against the Shop's rules, and its maker needs no display name.
    expect(readDisplayNamePreference).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalledWith("/shop");

    rackHolds({ saved: full, private: full });
    expect(await duplicateModel(BOARD_ID)).toEqual({ saved: false, reason: "board-limit", room: roomFor("high", full, full) });
    expect(fake.state.batches).toEqual([2]);
    expect(guardedInserts()).toHaveLength(1);
  });

  it("a copy's visibility is the tier's alone: the low tier's copy is public even with every private board used, and is never made private", async () => {
    accountIs(LOW);
    rackHolds({ saved: 12, private: LIMITS.low.privateBoards });
    expect(await duplicateModel(BOARD_ID)).toMatchObject({ saved: true });
    const [insert] = guardedInserts();
    expect(insert.params[4]).toBe(true);
    // A public copy is held to the saved number only.
    expect(insert.sql).not.toContain('and not "mine"."is_public") < ');
    expect(insert.params.slice(-2)).toEqual([SHAPER, LIMITS.low.savedBoards]);
  });

  it("the high tier's copy is never made public because its private boards are used: it is refused instead", async () => {
    accountIs(HIGH);
    // The top tier's two numbers are the same today, so these are counts no real rack can hold. They pin the rule for
    // the day the numbers differ: a private copy with no private board left is refused, never written as a public one.
    rackHolds({ saved: 50, private: LIMITS.high.privateBoards });
    expect(await duplicateModel(BOARD_ID)).toMatchObject({ saved: false, reason: "private-limit" });
    expect(guardedInserts()).toEqual([]);
    expect(plainInserts()).toEqual([]);
  });

  it("room at the early read but the guarded insert answers no row: refused with freshly read numbers", async () => {
    const full = LIMITS.free.savedBoards;
    rackHolds({ saved: full - 1, private: 0 }, { saved: full, private: 0 });
    rack.insertLands = false;
    expect(await duplicateModel(BOARD_ID)).toEqual({ saved: false, reason: "board-limit", room: roomFor("free", full) });
    expect(countReads()).toHaveLength(2);
    expect(fake.state.batches).toEqual([2]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("setModelPublic going private: held to the plan's private number inside the write (D-07, D-18)", () => {
  it("the low tier with every private board used: refused with the server's numbers, and the board is not changed", async () => {
    accountIs(LOW);
    rack.goesPrivate = false;
    rackHolds({ saved: 25, private: LIMITS.low.privateBoards });
    expect(await setModelPublic(BOARD_ID, false)).toEqual({
      ok: false,
      reason: "private-limit",
      room: roomFor("low", 25, LIMITS.low.privateBoards),
    });
    // The only write that was tried is the guarded one, and it changed no row. Today's plain update never ran.
    expect(fake.state.batches).toEqual([2]);
    expect(guardedUpdates()).toHaveLength(1);
    expect(plainUpdates()).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("the low tier one under its number: written by one batch, the owner's lock first, then the guarded update", async () => {
    accountIs(LOW);
    rackHolds({ saved: 12, private: LIMITS.low.privateBoards - 1 });
    expect(await setModelPublic(BOARD_ID, false)).toEqual({ ok: true });
    expect(fake.state.batches).toEqual([2]);
    expect(locks()).toEqual([expect.objectContaining({ params: [SHAPER] })]);
    const [update] = guardedUpdates();
    // Visibility alone is written, on the caller's own row, and only while a private board is left or the board is
    // private already.
    expect(update.set).toEqual({ isPublic: false });
    expect(update.where.sql).toBe(
      '("models"."id" = $1 and "models"."clerk_user_id" = $2 and ("models"."is_public" = $3 or ' +
        '(select count(*) from "models" as "mine" where "mine"."clerk_user_id" = $4 and not "mine"."is_public") < $5))',
    );
    expect(update.where.params).toEqual([BOARD_ID, SHAPER, false, SHAPER, LIMITS.low.privateBoards]);
    // The lock is built before the update, in the order the batch runs them.
    expect(kinds()).toEqual(["execute", "update"]);
    expect(plainUpdates()).toEqual([]);
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(revalidatePath).toHaveBeenCalledWith("/shop");
  });

  it("the action never counts for itself before the write: the database decides, inside the batch", async () => {
    accountIs(LOW);
    rackHolds({ saved: 25, private: 0 });
    await setModelPublic(BOARD_ID, false);
    expect(countReads()).toEqual([]);
  });

  it("a board that is already private answers as today, whatever the count", async () => {
    accountIs(LOW);
    // The guarded update's own first test passes a board that is private already, so the database changes the row
    // (to what it was) at any count; the action reads no count and refuses nothing.
    rack.goesPrivate = true;
    rackHolds({ saved: 25, private: 9 });
    expect(await setModelPublic(BOARD_ID, false)).toEqual({ ok: true });
    expect(guardedUpdates()[0].where.sql).toContain('"models"."is_public" = $3 or ');
    expect(guardedUpdates()[0].where.params[2]).toBe(false);
    expect(countReads()).toEqual([]);
  });

  it("refused, but the board turns out private already (another device got there first): what was asked for is so", async () => {
    accountIs(LOW);
    rack.goesPrivate = false;
    rack.board = { isPublic: false };
    expect(await setModelPublic(BOARD_ID, false)).toEqual({ ok: true });
    expect(countReads()).toEqual([]);
    expect(plainUpdates()).toEqual([]);
  });

  it("the high tier is held to its own number the same way", async () => {
    accountIs(HIGH);
    await setModelPublic(BOARD_ID, false);
    expect(guardedUpdates()[0].where.params.at(-1)).toBe(LIMITS.high.privateBoards);
    expect(fake.state.batches).toEqual([2]);
  });

  it("the free tier is refused as today, before any count, lock or statement", async () => {
    accountIs(null);
    rackHolds({ saved: 3, private: 0 });
    expect(await setModelPublic(BOARD_ID, false)).toEqual({ ok: false, reason: "not-premium" });
    expect(fake.state.statements).toEqual([]);
    expect(fake.state.batches).toEqual([]);
  });

  it.each([
    ["the switch off", "off"],
    ["the interim state", "interim"],
  ] as const)("%s: today's one update, no lock, no count and no batch", async (_what, mode) => {
    // Today's site and the interim state keep the old Pro shaper's private boards and count nothing.
    accountIs(HIGH, { mode });
    rackHolds({ saved: 40, private: 40 });
    expect(await setModelPublic(BOARD_ID, false)).toEqual({ ok: true });
    expect(plainUpdates()).toEqual([{ isPublic: false }]);
    expect(guardedUpdates()).toEqual([]);
    expect(rawStatements()).toEqual([]);
    expect(fake.state.batches).toEqual([]);
  });
});

describe("setModelPublic going public is never limit-checked", () => {
  it.each([
    ["the free tier", null],
    ["the low tier", LOW],
    ["the high tier", HIGH],
  ] as const)("%s at any count: today's read of the name and today's update, no count, no lock and no batch", async (_who, record) => {
    accountIs(record);
    rackHolds({ saved: 150, private: 150 });
    expect(await setModelPublic(BOARD_ID, true)).toEqual({ ok: true });
    expect(plainUpdates()).toEqual([{ isPublic: true }]);
    expect(guardedUpdates()).toEqual([]);
    expect(rawStatements()).toEqual([]);
    expect(fake.state.batches).toEqual([]);
    // The plan is not even asked: going public needs no plan.
    expect(resolveEntitlements).not.toHaveBeenCalled();
  });
});

describe("an account whose plan couldn't be read is refused nothing for a limit", () => {
  it("a copy stops with today's words: only the copy's own source was read, and nothing was counted or written", async () => {
    accountIs(null, { unreadable: true });
    rackHolds({ saved: 40, private: 0 });
    await expect(duplicateModel(BOARD_ID)).rejects.toThrow(TIER_UNREADABLE_MESSAGE);
    expect(kinds()).toEqual(["select"]);
    expect(fake.state.batches).toEqual([]);
  });

  it("Make Private stops with today's words before any statement", async () => {
    accountIs(HIGH, { unreadable: true });
    rackHolds({ saved: 40, private: 40 });
    await expect(setModelPublic(BOARD_ID, false)).rejects.toThrow(TIER_UNREADABLE_MESSAGE);
    expect(fake.state.statements).toEqual([]);
    expect(fake.state.batches).toEqual([]);
  });
});

describe("a board that is not the caller's gets today's answer, never a limit refusal (T-28-13)", () => {
  it("a copy of someone else's board: couldn't find that board, at a full rack too, with nothing counted", async () => {
    rack.source = null;
    rackHolds({ saved: LIMITS.free.savedBoards, private: 0 });
    await expect(duplicateModel(BOARD_ID)).rejects.toThrow("Couldn't find that board.");
    expect(kinds()).toEqual(["select"]);
    expect(resolveEntitlements).not.toHaveBeenCalled();
  });

  it("Make Private on someone else's board: today's not-public, with no room and no count read", async () => {
    accountIs(LOW);
    rack.goesPrivate = false;
    rack.board = null;
    rackHolds({ saved: 25, private: LIMITS.low.privateBoards });
    const answer = await setModelPublic(BOARD_ID, false);
    expect(answer).toEqual({ ok: false, reason: "not-public" });
    expect(answer).not.toHaveProperty("room");
    expect(countReads()).toEqual([]);
    // The read that told the two cases apart names the board and the caller, and reads its visibility alone.
    const read = fake.state.statements.find((calls) => calls[0].method === "select")!;
    expect(Object.keys(read[0].args[0] as object)).toEqual(["isPublic"]);
    expect(whereOf(read)).toMatchObject({ sql: '("models"."id" = $1 and "models"."clerk_user_id" = $2)', params: [BOARD_ID, SHAPER] });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("signed out: the practice rack's answers, on a test server only", () => {
  beforeEach(() => {
    session.userId = null;
  });

  it("a copy the practice rack refuses is answered with that refusal, and the database is never touched", async () => {
    const refusal = { reason: "board-limit" as const, room: roomFor("free", LIMITS.free.savedBoards) };
    standIn.newBoardRefusal.mockResolvedValue(refusal);
    expect(await duplicateModel(BOARD_ID)).toEqual({ saved: false, ...refusal });
    expect(fake.state.statements).toEqual([]);
    expect(resolveEntitlements).not.toHaveBeenCalled();
  });

  it("the practice rack is told how a copy's visibility is decided: by the plan's own answer", async () => {
    await expect(duplicateModel(BOARD_ID)).rejects.toThrow();
    const [isPublicOf] = standIn.newBoardRefusal.mock.calls[0] as [(plan: { has(feature: string): boolean }) => boolean];
    expect(isPublicOf({ has: () => false })).toBe(true);
    expect(isPublicOf({ has: (feature) => feature === "private-by-default" })).toBe(false);
  });

  it("with no practice refusal the answer is today's: sign in to duplicate", async () => {
    await expect(duplicateModel(BOARD_ID)).rejects.toThrow("Sign in to duplicate a board.");
    expect(standIn.newBoardRefusal).toHaveBeenCalledTimes(1);
    expect(fake.state.statements).toEqual([]);
  });

  it("Make Private the practice rack refuses is answered with that refusal, and nothing is kept", async () => {
    accountIs(LOW);
    standIn.publicContext.mockResolvedValue({ kind: "on", name: "Fish" });
    const refusal = { reason: "private-limit" as const, room: roomFor("low", 25, LIMITS.low.privateBoards) };
    standIn.goingPrivateRefusal.mockResolvedValue(refusal);
    expect(await setModelPublic("stand-in-01", false)).toEqual({ ok: false, ...refusal });
    expect(standIn.savePublic).not.toHaveBeenCalled();
    expect(fake.state.statements).toEqual([]);
  });

  it("with no practice refusal Make Private is kept as before, and going public never asks about a limit", async () => {
    accountIs(LOW);
    standIn.publicContext.mockResolvedValue({ kind: "on", name: "Fish" });
    expect(await setModelPublic("stand-in-01", false)).toEqual({ ok: true });
    expect(standIn.savePublic).toHaveBeenCalledWith("stand-in-01", false);
    standIn.goingPrivateRefusal.mockClear();
    standIn.goingPrivateRefusal.mockResolvedValue({ reason: "private-limit", room: roomFor("low", 25, 5) });
    expect(await setModelPublic("stand-in-01", true)).toEqual({ ok: true });
    expect(standIn.goingPrivateRefusal).not.toHaveBeenCalled();
  });

  it("the plan's own lock answers first: a plan with no private boards is told so, and the limit is never asked", async () => {
    accountIs(null);
    standIn.publicContext.mockResolvedValue({ kind: "on", name: "Fish" });
    standIn.goingPrivateRefusal.mockResolvedValue({ reason: "private-limit", room: roomFor("free", 3, 0) });
    expect(await setModelPublic("stand-in-01", false)).toEqual({ ok: false, reason: "not-premium" });
    expect(standIn.goingPrivateRefusal).not.toHaveBeenCalled();
  });

  it("off the practice rack nothing is asked at all: sign in", async () => {
    standIn.goingPrivateRefusal.mockResolvedValue({ reason: "private-limit", room: roomFor("low", 25, 5) });
    expect(await setModelPublic(BOARD_ID, false)).toEqual({ ok: false, reason: "signed-out" });
    expect(standIn.goingPrivateRefusal).not.toHaveBeenCalled();
  });
});

/**
 * What the page can never decide, read off the action file itself: neither action takes anything but the board (and
 * the wish), neither names the reader's unreadable mark, and each holds its capped write inside one batch.
 */
describe("app/design/actions.ts: the page supplies no count, cap, tier or visibility that decides", () => {
  const ACTIONS = readFileSync(new URL("../../app/design/actions.ts", import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");

  /** One exported action's code: from its own `export async function` to the next export, comments already gone. */
  function actionCode(name: string): string {
    const start = ACTIONS.indexOf(`export async function ${name}(`);
    if (start < 0) throw new Error(`no ${name} in app/design/actions.ts`);
    const next = ACTIONS.indexOf("\nexport ", start + 1);
    return ACTIONS.slice(start, next < 0 ? undefined : next);
  }

  it("neither action gained a parameter", () => {
    expect(duplicateModel.length).toBe(1);
    expect(setModelPublic.length).toBe(2);
    expect(actionCode("duplicateModel")).toMatch(/^export async function duplicateModel\(modelId: string\): Promise<DuplicateModelResult> \{/);
    expect(actionCode("setModelPublic")).toMatch(
      /^export async function setModelPublic\(modelId: string, isPublic: boolean\): Promise<SetModelPublicResult> \{/,
    );
  });

  it("a first save takes the same four things it always did: a board's id, its name, its design and the board it was copied from", () => {
    const head = actionCode("saveModel").slice(0, actionCode("saveModel").indexOf("Promise<"));
    const taken = [...head.matchAll(/^\s{2}(\w+)\??:/gm)].map(([, name]) => name);
    expect(taken).toEqual(["modelId", "name", "snapshot", "startedFromBoard"]);
  });

  it("a copy's count is only ever raised for a board id the server made itself", () => {
    const source = actionCode("saveModel");
    expect(ACTIONS.match(/guardedCopyBump\(/g)).toHaveLength(1);
    expect(source).toContain("const id = crypto.randomUUID();");
    expect(source).toContain("guardedCopyBump(db, startedFromId, id)");
  });

  it.each(["duplicateModel", "setModelPublic"])("%s reads its limits from the plan's own answer, and never names the reader's unreadable mark", (name) => {
    const source = actionCode(name);
    expect(source).toContain("limitsInForce(entitlements)");
    expect(source).not.toMatch(/\.unreadable\b|resolveEntitlements/);
    expect(source).toContain("db.batch(");
  });

  it("a copy's batch is the owner's lock and then the guarded insert; Make Private's is the lock and then the guarded update", () => {
    expect(actionCode("duplicateModel")).toMatch(/db\.batch\(\[\s*ownerLock\(db, userId\),\s*guardedBoardInsert\(/);
    expect(actionCode("setModelPublic")).toMatch(/db\.batch\(\[\s*ownerLock\(db, userId\),\s*guardedGoPrivate\(db, \{ id: modelId, owner: userId \}, limits\.privateBoards\),?\s*\]\)/);
  });

  it("a copy's visibility is decided before the limit is read and never changed after it", () => {
    const source = actionCode("duplicateModel");
    const decided = source.indexOf('const isPublic = !entitlements.has("private-by-default");');
    expect(decided).toBeGreaterThanOrEqual(0);
    expect(source.indexOf("limitsInForce(entitlements)")).toBeGreaterThan(decided);
    expect([...source.matchAll(/\bisPublic\s*=[^=]/g)]).toHaveLength(1);
  });

  it("today's update is still the first one in Make Private's body, so going public and the no-limit path run it unchanged", () => {
    const source = actionCode("setModelPublic");
    const first = source.slice(source.indexOf("db.update("));
    expect(first.slice(0, first.indexOf(";"))).toMatch(/\.set\(\{\s*isPublic\s*\}\)/);
    expect([...source.matchAll(/\bdb\.update\(/g)]).toHaveLength(1);
  });

  it("all three limited actions ask the same rule the same way", () => {
    expect([...ACTIONS.matchAll(/limitsInForce\(entitlements\)/g)].length).toBeGreaterThanOrEqual(3);
  });
});

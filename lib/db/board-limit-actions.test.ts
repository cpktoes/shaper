import { readFileSync } from "node:fs";
import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { models } from "@/lib/db/schema";
import type { BoardRefusal, BoardRoom } from "@/lib/entitlements/board-limits";
import { entitlementsFor, type AccountRecord, type SwitchMode } from "@/lib/entitlements/reader";
import { LIMITS, type TierId } from "@/lib/entitlements/tier-table";
import { parseSnapshot } from "@/lib/models/design-snapshot";
import { standInRackRows } from "@/lib/models/rack-stand-in";

/**
 * The saved-board limit on the server's writes (Phase 28, LIMIT-01, D-18). The real Server Actions are driven against
 * a fake session and a fake database, so nothing dials Neon or Clerk. The fake records every statement it is handed
 * and every batch; each case says how many boards the account already has.
 *
 * The plan's answer is the REAL reader's, built by the reader's own function over the real tier table, and handed to
 * the action exactly as `requireEntitlements` hands it: with no signed-in mark and no unreadable mark on it. A rule
 * that needed either mark to switch itself on would refuse nothing here, and these cases would fail.
 *
 * What the database itself does with the guarded insert (two saves at once, the lock) is proved against the
 * development database by plan 28-04's script; `lib/db/board-writes.test.ts` pins the statements' text.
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

const shopWriteTargetOf = vi.hoisted(() => vi.fn<(id: string, userId: string) => Promise<{ id: string } | null>>(async () => null));
vi.mock("@/lib/db/shop-writes", () => ({ shopWriteTargetOf }));

/** The practice rack's answer for a signed-out first save; each case sets it. */
const standInNewBoardRefusal = vi.hoisted(() =>
  vi.fn<(isPublicOf: unknown) => Promise<{ reason: BoardRefusal; room: BoardRoom } | null>>(async () => null),
);
vi.mock("@/lib/rack-stand-in-server", () => ({
  saveStandInLock: vi.fn(async () => false),
  saveStandInName: vi.fn(async () => false),
  saveStandInPublic: vi.fn(async () => false),
  standInPublicContext: vi.fn(async () => ({ kind: "off" })),
  standInNewBoardRefusal,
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

const { saveModel } = await import("@/app/design/actions");
const { TIER_UNREADABLE_MESSAGE } = await import("@/lib/entitlements-server");

const SHAPER = "user_shaper-with-a-rack";
const BOARD_ID = "0000a8a0-0000-4000-8000-000000000001";
const PLAIN_INSERT_ID = "ffffffff-0000-4000-8000-000000000001";
const ORIGINAL_ID = "0000a8a0-0000-4000-8000-0000000000aa";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const SOURCE = standInRackRows(1)[0];
/** A valid design in the shape the browser sends: the raw design fields. */
const DESIGN = parseSnapshot(SOURCE.snapshot);
/** A name the Shop can't show, by its own word list (`lib/shop/blocked-words.ts`). */
const BLOCKED_NAME = "Sh1t Stick";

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

/** What the fake database holds for this case: the counts each count read answers in turn (the last one repeats). */
const rack = { counts: [{ saved: 0, private: 0 }], countReads: 0, insertLands: true };
function rackHolds(...counts: { saved: number; private: number }[]) {
  rack.counts = counts;
}

/** A raw statement's text and parameters. */
const rendered = (statement: unknown) => new PgDialect().sqlToQuery(statement as SQL);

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
    if (fields === "isPublic,name") return [{ isPublic: false, name: SOURCE.name }];
    if (fields === "locked") return [{ locked: null }];
    throw new Error(`unexpected select of ${fields}`);
  }
  if (first.method === "insert" && first.args[0] === models) return [{ id: PLAIN_INSERT_ID }];
  if (first.method === "update" && first.args[0] === models) return [{ id: BOARD_ID, isPublic: false, hiddenAt: null }];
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
/** Every update of a board row, as the text of its where clause. */
const boardUpdateWheres = () =>
  fake.state.statements
    .filter((calls) => calls[0].method === "update" && calls[0].args[0] === models)
    .map((calls) => rendered(calls.find((call) => call.method === "where")?.args[0]));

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
  Object.assign(rack, { counts: [{ saved: 0, private: 0 }], countReads: 0, insertLands: true });
  revalidatePath.mockClear();
  readDisplayNamePreference.mockReset();
  readDisplayNamePreference.mockResolvedValue("Salt Shapes");
  resolveEntitlements.mockReset();
  shopWriteTargetOf.mockReset();
  shopWriteTargetOf.mockResolvedValue(null);
  standInNewBoardRefusal.mockReset();
  standInNewBoardRefusal.mockResolvedValue(null);
  accountIs(null);
});

describe("saveModel: with no limit in force, a first save is today's, statement for statement", () => {
  it.each([
    ["the switch off", "off"],
    ["the interim state", "interim"],
  ] as const)("%s: today's one insert, no count read, no lock and no batch", async (_what, mode) => {
    accountIs(null, { mode });
    rackHolds({ saved: 40, private: 0 });
    expect(await saveModel(null, "Salt Fish", DESIGN)).toEqual({ ok: true, id: PLAIN_INSERT_ID, isPublic: true });
    expect(plainInserts()).toHaveLength(1);
    expect(plainInserts()[0]).toMatchObject({ clerkUserId: SHAPER, name: "Salt Fish", isPublic: true });
    expect(rawStatements()).toEqual([]);
    expect(fake.state.batches).toEqual([]);
  });

  it("the switch off, a copy from the Shop: today's batch of the insert and the copy count, and nothing guarded", async () => {
    accountIs(null, { mode: "off" });
    shopWriteTargetOf.mockResolvedValue({ id: ORIGINAL_ID });
    expect(await saveModel(null, "Salt Fish", DESIGN, { id: ORIGINAL_ID, name: "Their Fish" })).toMatchObject({ ok: true, id: PLAIN_INSERT_ID });
    expect(fake.state.batches).toEqual([2]);
    expect(rawStatements()).toEqual([]);
    // Today's count carries no test for the copy's own row: the insert beside it is unconditional.
    expect(boardUpdateWheres().map(({ sql }) => sql.includes("exists ("))).toEqual([false]);
  });
});

describe("saveModel: a full rack refuses a new board before anything is written", () => {
  it("the free tier at its number: refused with the server's numbers, and neither an insert nor a batch runs", async () => {
    rackHolds({ saved: LIMITS.free.savedBoards, private: 0 });
    expect(await saveModel(null, "Salt Fish", DESIGN)).toEqual({
      ok: false,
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

  it("a full rack is said before any name is judged: a name the Shop can't show and no display name change nothing (D-14)", async () => {
    rackHolds({ saved: LIMITS.free.savedBoards, private: 0 });
    readDisplayNamePreference.mockResolvedValue(null);
    expect(await saveModel(null, BLOCKED_NAME, DESIGN)).toMatchObject({ ok: false, reason: "board-limit" });
    expect(readDisplayNamePreference).not.toHaveBeenCalled();
  });

  it("over the number is refused the same way, and the numbers are the database's own", async () => {
    rackHolds({ saved: 12, private: 0 });
    expect(await saveModel(null, "Salt Fish", DESIGN)).toEqual({ ok: false, reason: "board-limit", room: roomFor("free", 12) });
  });

  it.each([
    ["low", LOW],
    ["high", HIGH],
  ] as const)("the %s tier is refused at its own number and not one under it", async (tier, record) => {
    accountIs(record);
    rackHolds({ saved: LIMITS[tier].savedBoards, private: 0 });
    expect(await saveModel(null, "Salt Fish", DESIGN)).toMatchObject({ ok: false, reason: "board-limit", room: { tier, saved: LIMITS[tier].savedBoards } });
    expect(fake.state.batches).toEqual([]);

    rackHolds({ saved: LIMITS[tier].savedBoards - 1, private: 0 });
    expect(await saveModel(null, "Salt Fish", DESIGN)).toMatchObject({ ok: true });
  });
});

describe("saveModel: with room, the new board is written by one guarded batch", () => {
  it("the owner is locked first, then the board is inserted only while the count is under the plan's number", async () => {
    rackHolds({ saved: LIMITS.free.savedBoards - 1, private: 0 });
    const result = await saveModel(null, "Salt Fish", DESIGN);
    expect(result).toMatchObject({ ok: true, isPublic: true });
    const id = (result as { id: string }).id;
    expect(id).toMatch(UUID);

    expect(fake.state.batches).toEqual([2]);
    expect(locks()).toEqual([expect.objectContaining({ params: [SHAPER] })]);
    const [insert] = guardedInserts();
    // The id is made on the server and answered to the page; the owner is the session's, the cap the plan's.
    expect(insert.params.slice(0, 3)).toEqual([id, SHAPER, "Salt Fish"]);
    expect(insert.params[4]).toBe(true);
    expect(insert.params.slice(-2)).toEqual([SHAPER, LIMITS.free.savedBoards]);
    expect(JSON.parse(insert.params[3] as string).design.boardName).toBe("Salt Fish");
    // The lock is built before the insert, in the order the batch runs them.
    const order = rawStatements().map(({ sql }) => sql.slice(0, 30));
    expect(order.findIndex((sql) => sql.startsWith("select pg_advisory_xact_lock"))).toBeLessThan(order.findIndex((sql) => sql.startsWith("insert into")));
    // Today's plain insert never runs beside it.
    expect(plainInserts()).toEqual([]);
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(revalidatePath).toHaveBeenCalledWith("/shop");
  });

  it("the names are still judged once there is room: a name the Shop can't show, then an account with no display name", async () => {
    rackHolds({ saved: 0, private: 0 });
    expect(await saveModel(null, BLOCKED_NAME, DESIGN)).toEqual({ ok: false, reason: "blocked-name" });
    readDisplayNamePreference.mockResolvedValue(null);
    expect(await saveModel(null, "Salt Fish", DESIGN)).toEqual({ ok: false, reason: "no-display-name" });
    expect(fake.state.batches).toEqual([]);
    expect(guardedInserts()).toEqual([]);
  });

  it("the high tier's new board is private and is held to both of its numbers", async () => {
    accountIs(HIGH);
    rackHolds({ saved: 10, private: 10 });
    expect(await saveModel(null, "Salt Fish", DESIGN)).toMatchObject({ ok: true, isPublic: false });
    const [insert] = guardedInserts();
    expect(insert.params[4]).toBe(false);
    expect(insert.sql).toContain('and not "mine"."is_public") < ');
    expect(insert.params.slice(-4)).toEqual([SHAPER, LIMITS.high.savedBoards, SHAPER, LIMITS.high.privateBoards]);
    // A private board's name is never read against the Shop's rules, and its maker needs no display name.
    expect(readDisplayNamePreference).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalledWith("/shop");
  });

  it("a copy from the Shop adds the original's count to the same batch, raised only where the copy's row exists", async () => {
    accountIs(LOW);
    rackHolds({ saved: 3, private: 0 });
    shopWriteTargetOf.mockResolvedValue({ id: ORIGINAL_ID });
    const result = await saveModel(null, "Salt Fish", DESIGN, { id: ORIGINAL_ID, name: "Their Fish" });
    const id = (result as { id: string }).id;
    expect(fake.state.batches).toEqual([3]);
    expect(guardedInserts()[0].params.slice(5, 7)).toEqual([ORIGINAL_ID, "Their Fish"]);
    const [bump] = boardUpdateWheres();
    expect(bump.sql).toContain('exists (select 1 from "models" as "made" where "made"."id" = ');
    expect(bump.params).toEqual([ORIGINAL_ID, true, id]);
  });
});

describe("saveModel: two saves at once", () => {
  it("room at the early read but the guarded insert answers no row: refused with freshly read numbers", async () => {
    const full = LIMITS.free.savedBoards;
    rackHolds({ saved: full - 1, private: 0 }, { saved: full, private: 0 });
    rack.insertLands = false;
    expect(await saveModel(null, "Salt Fish", DESIGN)).toEqual({ ok: false, reason: "board-limit", room: roomFor("free", full) });
    expect(countReads()).toHaveLength(2);
    expect(fake.state.batches).toEqual([2]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("a copy that lost the race never raises the original's count: its count is the guarded one, in the same batch", async () => {
    const full = LIMITS.free.savedBoards;
    rackHolds({ saved: full - 1, private: 0 }, { saved: full, private: 0 });
    rack.insertLands = false;
    shopWriteTargetOf.mockResolvedValue({ id: ORIGINAL_ID });
    expect(await saveModel(null, "Salt Fish", DESIGN, { id: ORIGINAL_ID, name: "Their Fish" })).toMatchObject({ ok: false, reason: "board-limit" });
    expect(fake.state.batches).toEqual([3]);
    // The only statement that could raise a count is the one that tests for the copy's own row; today's plain one never runs.
    expect(boardUpdateWheres().map(({ sql }) => sql.includes("exists ("))).toEqual([true]);
  });
});

describe("saveModel: what the limit never touches", () => {
  it("a save over a saved board at a full rack is today's update: no count read, no lock (D-04)", async () => {
    rackHolds({ saved: 40, private: 0 });
    expect(await saveModel(BOARD_ID, "Salt Fish", DESIGN)).toMatchObject({ ok: true, id: BOARD_ID });
    expect(rawStatements()).toEqual([]);
    expect(fake.state.batches).toEqual([]);
    expect(boardUpdateWheres()).toHaveLength(1);
    expect(resolveEntitlements).not.toHaveBeenCalled();
  });

  it("an account whose plan couldn't be read is refused nothing for a limit: the save stops with today's words before any read", async () => {
    accountIs(null, { unreadable: true });
    rackHolds({ saved: 40, private: 0 });
    await expect(saveModel(null, "Salt Fish", DESIGN)).rejects.toThrow(TIER_UNREADABLE_MESSAGE);
    expect(fake.state.statements).toEqual([]);
    expect(fake.state.batches).toEqual([]);
  });
});

describe("saveModel signed out: the practice rack's answer, on a test server only", () => {
  beforeEach(() => {
    session.userId = null;
  });

  it("a first save the practice rack refuses is answered with that refusal, and the database is never touched", async () => {
    const refusal = { reason: "board-limit" as const, room: roomFor("free", LIMITS.free.savedBoards) };
    standInNewBoardRefusal.mockResolvedValue(refusal);
    expect(await saveModel(null, "Salt Fish", DESIGN)).toEqual({ ok: false, ...refusal });
    expect(fake.state.statements).toEqual([]);
    expect(resolveEntitlements).not.toHaveBeenCalled();
  });

  it("the practice rack is told how a new board's visibility is decided: by the plan's own answer", async () => {
    await expect(saveModel(null, "Salt Fish", DESIGN)).rejects.toThrow();
    const [isPublicOf] = standInNewBoardRefusal.mock.calls[0] as [(plan: { has(feature: string): boolean }) => boolean];
    expect(isPublicOf({ has: () => false })).toBe(true);
    expect(isPublicOf({ has: (feature) => feature === "private-by-default" })).toBe(false);
  });

  it("with no practice refusal the answer is today's: sign in to save", async () => {
    await expect(saveModel(null, "Salt Fish", DESIGN)).rejects.toThrow("Sign in to save a board.");
    expect(standInNewBoardRefusal).toHaveBeenCalledTimes(1);
    expect(fake.state.statements).toEqual([]);
  });

  it("a save over a saved board never asks the practice rack at all", async () => {
    standInNewBoardRefusal.mockResolvedValue({ reason: "board-limit", room: roomFor("free", 3) });
    await expect(saveModel(BOARD_ID, "Salt Fish", DESIGN)).rejects.toThrow("Sign in to save a board.");
    expect(standInNewBoardRefusal).not.toHaveBeenCalled();
  });
});

/**
 * What the limit never reaches, read off the action file itself (D-04). Opening, editing, renaming, locking, deleting
 * and saving over a board a shaper already has are never counted, at any count. The surest way to hold that is that
 * those functions cannot even name the limit's parts. A copy and a change of visibility are not listed here: the next
 * plan limits those two.
 */
describe("app/design/actions.ts: the limit is named only where a new board is made (D-04)", () => {
  const ACTIONS = readFileSync(new URL("../../app/design/actions.ts", import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");

  /** Every part of the limit a write could reach for. */
  const LIMIT_PARTS = [
    "limitsInForce",
    "boardCounts",
    "ownerLock",
    "newBoardRefusal",
    "guardedBoardInsert",
    "guardedCopyBump",
    "standInNewBoardRefusal",
    "roomOf",
  ];

  /** One exported action's code: from its own `export async function` to the next export, comments already gone. */
  function actionCode(name: string): string {
    const start = ACTIONS.indexOf(`export async function ${name}(`);
    if (start < 0) throw new Error(`no ${name} in app/design/actions.ts`);
    const next = ACTIONS.indexOf("\nexport ", start + 1);
    return ACTIONS.slice(start, next < 0 ? undefined : next);
  }

  /** Which of the limit's parts a piece of code names. */
  const partsNamedIn = (source: string) => LIMIT_PARTS.filter((part) => new RegExp(`\\b${part}\\b`).test(source));

  /** `saveModel` cut at the last answer its new-board branch gives: before is the first save, after is a save-over. */
  function saveModelBranches(): { firstSave: string; saveOver: string } {
    const whole = actionCode("saveModel");
    const cut = whole.lastIndexOf("isPublic };");
    if (cut < 0) throw new Error("saveModel's new-board answer was not found");
    return { firstSave: whole.slice(0, cut), saveOver: whole.slice(cut) };
  }

  it("the detector sees the limit where it is: a new board's save names the count, the lock and the guarded write", () => {
    const { firstSave } = saveModelBranches();
    expect(partsNamedIn(firstSave)).toEqual(expect.arrayContaining(["limitsInForce", "boardCounts", "ownerLock", "guardedBoardInsert"]));
    expect(partsNamedIn("const limits = limitsInForce(entitlements);")).toEqual(["limitsInForce"]);
    // A name inside a longer word is not that name.
    expect(partsNamedIn("const notboardCountsAtAll = 1;")).toEqual([]);
  });

  it("a save over a saved board names none of it", () => {
    const { saveOver } = saveModelBranches();
    // The cut really is the save-over: it holds the one update of a saved board and no insert.
    expect(saveOver).toContain("db.update(models)");
    expect(saveOver).not.toMatch(/\.insert\(/);
    expect(partsNamedIn(saveOver)).toEqual([]);
  });

  it.each(["renameModel", "setModelLocked", "deleteModel"])("%s names none of it", (name) => {
    const source = actionCode(name);
    expect(source.length).toBeGreaterThan(200);
    expect(partsNamedIn(source)).toEqual([]);
  });

  it("each of those three is cut whole: it starts at its own name and holds no other action", () => {
    for (const name of ["renameModel", "setModelLocked", "deleteModel"]) {
      const source = actionCode(name);
      expect(source.startsWith(`export async function ${name}(`), name).toBe(true);
      expect([...source.matchAll(/export async function /g)], name).toHaveLength(1);
    }
  });
});

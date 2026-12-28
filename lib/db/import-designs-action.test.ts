import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildDesignsExport } from "@/lib/account/account-data";
import {
  IMPORT_NAMES_MAX,
  IMPORT_NAME_MAX_CHARS,
  boardCopyName,
  importBatches,
  importFit,
  orderWithImportedBoardsFirst,
  planImport,
  readDesignsFileText,
  type ImportEntry,
  type ImportRoom,
} from "@/lib/account/import-designs";
import { models, userPreferences, type ModelRow } from "@/lib/db/schema";
import { entitlementsFor, type AccountRecord, type SwitchMode } from "@/lib/entitlements/reader";
import { LIMITS, type TierId } from "@/lib/entitlements/tier-table";
import { buildSnapshot, parseSnapshot } from "@/lib/models/design-snapshot";
import { parseRackOrderColumn, rackOrderColumnValue, type SavedRackEntry } from "@/lib/models/rack-order";
import { standInRackRows } from "@/lib/models/rack-stand-in";

/**
 * Import my designs' two Server Actions (quick 261103-k8o, plan 02) against a fake session and a fake
 * database: Clerk, `@/lib/db/client`, `next/cache` and the Tip Style lookup are all mocked, so nothing
 * here dials Neon or Clerk. The fake records every statement it is given and answers each from what it
 * is (the account's ids, the stored rack order, a new board), with a way to make a chosen board's write
 * fail or clash. The ownership rules themselves (auth first, every statement the shaper's own, no
 * update and no delete) are pinned on the source by lib/db/ownership.test.ts; these cases prove what
 * the actions write and answer — and that the page's preview says exactly what the import does.
 *
 * Phase 28 (plan 28-05): with a saved-board limit in force a board is written by a batch of two raw statements (the
 * lock on the owner, then the guarded insert), so the fake also takes `execute` and `batch`, as the fake in
 * `lib/db/board-limit-actions.test.ts` does. It answers a count from the boards it holds and lets a guarded insert land
 * only while those boards are under the numbers the statement itself carries. What the real database does with the
 * lock and the guard is proved against the development database by plan 28-04's script.
 */

const session = vi.hoisted(() => ({ userId: null as string | null, sessionClaims: null as unknown }));
vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(async () => ({ userId: session.userId, sessionClaims: session.sessionClaims })),
  clerkClient: vi.fn(async () => ({ users: { deleteUser: vi.fn() } })),
}));

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));

const resolveCarryOverTipStyle = vi.hoisted(() => vi.fn(async () => "bottom" as const));
vi.mock("@/lib/fit-defaults-server", () => ({ resolveCarryOverTipStyle }));

/**
 * Phase 25: whether an imported board starts public or private is asked of the one reader, not of the session's claims.
 * The reader's server wrapper is mocked so each case says what the account's record holds (or that it could not be
 * read); the answer itself is built by the REAL reader over the real tier table, with the go-live switch off (today's
 * site) unless the case turns it on.
 */
const resolveEntitlements = vi.hoisted(() => vi.fn());
vi.mock("@/lib/entitlements-server", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/entitlements-server")>();
  // The actions ask requireEntitlements. Its stop on an unreadable record is the real one (`entitlementsOrThrow`); only
  // where the answer comes from is the fake.
  return { ...real, resolveEntitlements, requireEntitlements: async () => real.entitlementsOrThrow(await resolveEntitlements()) };
});
function accountRecordIs(record: AccountRecord | null, options: { unreadable?: boolean; mode?: SwitchMode } = {}) {
  resolveEntitlements.mockResolvedValue({
    userId: session.userId,
    unreadable: options.unreadable ?? false,
    view: null,
    // Each case here plays a signed-in shaper.
    entitlements: entitlementsFor({ record, mode: options.mode ?? "off", signedIn: true, view: null, now: new Date() }),
  });
}
const HIGH: AccountRecord = { grantTier: "high", grantEndsAt: null };
const LOW: AccountRecord = { grantTier: "low", grantEndsAt: null };
/** The old Pro mark, as it was set by hand in Clerk. Since Phase 25 it decides nothing: only the account's record does. */
const OLD_HAND_SET_MARK = { metadata: { plan: "pro" } };

/**
 * Phase 28 (plan 28-05): the practice limits a signed-out caller is played with on a test server. The real helper
 * (`standInLimitsForRequest` in `lib/rack-stand-in-server.ts`) answers null in a production build, without the practice
 * flag or the practice counts cookie, for a visitor, for a plan that couldn't be read and with the new plans off or at
 * interim; `lib/models/rack-stand-in.test.ts` proves each of those. Here it is a fake each case sets, null unless said.
 */
// The type is named without an import line: `lib/models/rack-stand-in.test.ts` lists every file that imports the
// practice rack's server file, and a test is not one of them.
type StandInLimits = import("@/lib/rack-stand-in-server").StandInLimits;
const standInLimitsForRequest = vi.hoisted(() => vi.fn<() => Promise<StandInLimits | null>>(async () => null));
vi.mock("@/lib/rack-stand-in-server", () => ({ standInLimitsForRequest }));

type Call = { method: string; args: unknown[] };
const fake = vi.hoisted(() => {
  const state = {
    statements: [] as Call[][],
    /** How many statements each batch was handed, in order (Phase 28). */
    batches: [] as number[],
    respond: (_calls: Call[]): unknown => undefined,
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

const { importMyDesigns, listMyBoardIds } = await import("@/app/actions/account");
const { TIER_UNREADABLE_MESSAGE } = await import("@/lib/entitlements-server");

const SHAPER = "user_shaper";
const NOW = new Date("2026-11-03T12:00:00.000Z");

function uuidFor(i: number): string {
  return `0000a8a0-0000-4000-8000-${String(i).padStart(12, "0")}`;
}

const ROWS: ModelRow[] = standInRackRows(12).map((row, i) => ({
  id: uuidFor(i + 1),
  clerkUserId: SHAPER,
  name: row.name,
  snapshot: row.snapshot,
  createdAt: row.updatedAt,
  updatedAt: row.updatedAt,
  locked: i % 4 === 0 ? true : null,
  isPublic: false,
  hiddenAt: null,
  startedFromId: null,
  startedFromName: null,
  copyCount: 0,
}));
const FILE_TEXT = JSON.stringify(buildDesignsExport(ROWS, null, NOW), null, 2);

function readFile() {
  const result = readDesignsFileText(FILE_TEXT, {});
  if (!result.ok) throw new Error(result.problem);
  return result;
}

/** The fake account: its boards (id, name, last touched), its stored rack order, and what to break. */
const account = {
  /** `isPublic` is set on a board a guarded insert wrote or a case put there; a private board is one where it is false. */
  boards: [] as { id: string; name: string; updatedAt: Date; isPublic?: boolean }[],
  rackOrder: null as string | null,
  clashIds: new Set<string>(),
  rejectNames: new Set<string>(),
  fresh: 0,
  /** The account's display name (quick 261215-s5k); null is an account that never chose one. */
  displayName: "Salt Line" as string | null,
  /** Phase 28: a board named here finds the rack filled by another device just before its own guarded write. */
  filledJustBefore: new Set<string>(),
};

/** A raw statement's text and parameters (Phase 28). */
const rendered = (statement: unknown) => new PgDialect().sqlToQuery(statement as SQL);

/** A guarded insert as the fake reads it: the board, whether it keeps a file's id, and the numbers it is held to. */
function guardedInsertOf(statement: unknown) {
  const { sql, params } = rendered(statement);
  const snapshot = params[3];
  return {
    id: params[0] as string,
    owner: params[1] as string,
    name: params[2] as string,
    snapshot: typeof snapshot === "string" ? (JSON.parse(snapshot) as unknown) : snapshot,
    isPublic: params[4] as boolean,
    keepsId: sql.includes('on conflict ("id") do nothing'),
    countedOwner: params[7] as string,
    savedLimit: params[8] as number,
    // A public board is held to the saved number alone; a private one to the private number too.
    privateLimit: params.length > 9 ? (params[10] as number) : null,
  };
}

const savedNow = () => account.boards.length;
const privateNow = () => account.boards.filter((board) => board.isPublic === false).length;

/** The fake database's answer to a raw statement (Phase 28): a count, the lock, or a guarded insert. */
function respondRaw(statement: unknown): unknown {
  const { sql } = rendered(statement);
  if (sql.startsWith("select (select count(*)")) return { rows: [{ saved: savedNow(), private: privateNow() }] };
  if (sql.startsWith("select pg_advisory_xact_lock(")) return { rows: [{}] };
  if (sql.startsWith('insert into "models"')) {
    const board = guardedInsertOf(statement);
    if (account.rejectNames.has(board.name)) throw new Error("database down");
    if (account.filledJustBefore.delete(board.name)) {
      while (savedNow() < board.savedLimit) {
        account.boards.push({ id: `dddddddd-0000-4000-8000-${String(savedNow()).padStart(12, "0")}`, name: "From another device", updatedAt: NOW, isPublic: true });
      }
    }
    if (savedNow() >= board.savedLimit) return { rows: [] };
    if (board.privateLimit !== null && privateNow() >= board.privateLimit) return { rows: [] };
    if (board.keepsId && (account.clashIds.has(board.id) || account.boards.some((b) => b.id === board.id))) return { rows: [] };
    account.fresh += 1;
    account.boards.push({ id: board.id, name: board.name, updatedAt: new Date(NOW.getTime() + account.fresh * 1000), isPublic: board.isPublic });
    return { rows: [{ id: board.id }] };
  }
  throw new Error(`unexpected raw statement: ${sql}`);
}

/** The fields of the first call named `method` in a statement. */
function argOf(calls: Call[], method: string): unknown {
  return calls.find((call) => call.method === method)?.args[0];
}

function respond(calls: Call[]): unknown {
  const [first] = calls;
  if (first.method === "execute") return respondRaw(first.args[0]);
  if (first.method === "select") {
    const fields = Object.keys(first.args[0] as object).sort().join(",");
    if (fields === "id") return account.boards.map((board) => ({ id: board.id }));
    if (fields === "rackOrder") return account.rackOrder === null ? [] : [{ rackOrder: account.rackOrder }];
    if (fields === "id,name,updatedAt") return account.boards.map((board) => ({ ...board }));
    if (fields === "displayName") return account.displayName === null ? [] : [{ displayName: account.displayName }];
    throw new Error(`unexpected select of ${fields}`);
  }
  if (first.method === "insert" && first.args[0] === models) {
    const values = argOf(calls, "values") as { id?: string; name: string };
    if (account.rejectNames.has(values.name)) throw new Error("database down");
    if (values.id !== undefined && (account.clashIds.has(values.id) || account.boards.some((b) => b.id === values.id))) {
      return [];
    }
    const id = values.id ?? `ffffffff-0000-4000-8000-${String(++account.fresh).padStart(12, "0")}`;
    account.boards.push({ id, name: values.name, updatedAt: new Date(NOW.getTime() + account.fresh * 1000) });
    return [{ id }];
  }
  if (first.method === "insert" && first.args[0] === userPreferences) {
    account.rackOrder = (argOf(calls, "values") as { rackOrder: string }).rackOrder;
    return undefined;
  }
  throw new Error(`unexpected ${first.method}`);
}

/** Every statement's first call, in order. */
const verbs = () => fake.state.statements.map((calls) => calls[0].method);
/** Every raw statement, in order, as text and parameters (Phase 28). */
const rawStatements = () =>
  fake.state.statements.filter((calls) => calls[0].method === "execute").map((calls) => rendered(calls[0].args[0]));
const isGuardedInsert = (calls: Call[]) =>
  calls[0].method === "execute" && rendered(calls[0].args[0]).sql.startsWith('insert into "models"');
/** Every guarded insert the action built, landed or not, in order (Phase 28). */
const guardedWrites = () => fake.state.statements.filter(isGuardedInsert).map((calls) => guardedInsertOf(calls[0].args[0]));
const countReads = () => rawStatements().filter(({ sql }) => sql.startsWith("select (select count(*)"));
const locks = () => rawStatements().filter(({ sql }) => sql.startsWith("select pg_advisory_xact_lock("));
/** Today's plain inserts of a board row, as the values each was handed. */
const plainInserts = () =>
  fake.state.statements
    .filter((calls) => calls[0].method === "insert" && calls[0].args[0] === models)
    .map((calls) => argOf(calls, "values") as Record<string, unknown>);
/**
 * The values of every board written, in order: a plain insert's values as they were handed over, and (Phase 28) a
 * guarded insert's board in the same words, so a case written before the limit still reads what was written when the
 * limited write is the one that ran.
 */
const boardWrites = () =>
  fake.state.statements
    .filter((calls) => (calls[0].method === "insert" && calls[0].args[0] === models) || isGuardedInsert(calls))
    .map((calls): Record<string, unknown> => {
      if (calls[0].method === "insert") return argOf(calls, "values") as Record<string, unknown>;
      const board = guardedInsertOf(calls[0].args[0]);
      return { id: board.id, clerkUserId: board.owner, name: board.name, snapshot: board.snapshot, isPublic: board.isPublic };
    });

beforeEach(() => {
  session.userId = null;
  session.sessionClaims = null;
  fake.state.statements.length = 0;
  fake.state.batches.length = 0;
  fake.state.respond = respond;
  account.filledJustBefore = new Set();
  account.boards = [];
  account.rackOrder = null;
  account.clashIds = new Set();
  account.rejectNames = new Set();
  account.fresh = 0;
  account.displayName = "Salt Line";
  revalidatePath.mockClear();
  resolveCarryOverTipStyle.mockClear();
  resolveEntitlements.mockReset();
  accountRecordIs(null);
  standInLimitsForRequest.mockReset();
  standInLimitsForRequest.mockResolvedValue(null);
});

/** The file's boards as the page sends them. */
const entriesOf = (indexes: number[]): ImportEntry[] => {
  const boards = readFile().boards;
  return indexes.map((i) => ({ id: boards[i].id, name: boards[i].name, design: boards[i].design }));
};
const fieldsFor = (entry: ImportEntry, name: string) => ({ ...parseSnapshot(entry.design), boardName: name });
const putOnAccount = (entries: ImportEntry[]) => {
  for (const entry of entries) account.boards.push({ id: entry.id as string, name: entry.name, updatedAt: NOW });
};

describe("signed out, neither action touches the database", () => {
  it("listMyBoardIds and importMyDesigns", async () => {
    expect(await listMyBoardIds()).toEqual({ signedIn: false });
    expect(await importMyDesigns(entriesOf([0]), false)).toEqual({ imported: false, reason: "signed-out" });
    expect(fake.state.statements).toEqual([]);
    // Phase 25: a signed-out caller is turned away before the account's tier is ever asked.
    expect(resolveEntitlements).not.toHaveBeenCalled();
  });
});

describe("listMyBoardIds", () => {
  it("answers the signed-in shaper's own board ids", async () => {
    session.userId = SHAPER;
    putOnAccount(entriesOf([0, 1, 2]));
    expect(await listMyBoardIds()).toEqual({ signedIn: true, ids: entriesOf([0, 1, 2]).map((e) => e.id) });
    expect(verbs()).toEqual(["select"]);
  });
});

describe("importMyDesigns", () => {
  beforeEach(() => {
    session.userId = SHAPER;
  });

  it("refuses a request that isn't a list of 1 to 25 boards with a real yes or no, before any statement", async () => {
    const one = entriesOf([0]);
    for (const [boards, includeCopies] of [
      [null, false],
      [[], false],
      [Array.from({ length: 26 }, () => one[0]), false],
      [[{ id: null, design: one[0].design }], false],
      [[{ id: 42, name: "Fish", design: one[0].design }], false],
      [one, "yes"],
    ] as const) {
      expect(await importMyDesigns(boards, includeCopies)).toEqual({ imported: false, reason: "invalid" });
    }
    expect(fake.state.statements).toEqual([]);
    // Phase 25: nor is the account's tier asked for a request that is refused as it stands.
    expect(resolveEntitlements).not.toHaveBeenCalled();
  });

  it("adds only the board that isn't on the account, under its own id, unlocked, and changes nothing else", async () => {
    const [there, fresh] = entriesOf([0, 1]);
    putOnAccount([there]);
    expect(await importMyDesigns([there, fresh], false)).toEqual({
      imported: true,
      added: 1,
      alreadyThere: 1,
      copies: 0,
      failed: [],
    });
    expect(boardWrites()).toEqual([
      {
        id: fresh.id,
        clerkUserId: SHAPER,
        name: fresh.name,
        snapshot: buildSnapshot(fieldsFor(fresh, fresh.name)),
        locked: false,
        isPublic: true,
      },
    ]);
    expect(verbs()).not.toContain("update");
    expect(verbs()).not.toContain("delete");
    // Phase 21: a board imported by an account without private-by-default is public, so the Shop's page is refreshed too.
    expect(revalidatePath).toHaveBeenCalledTimes(2);
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(revalidatePath).toHaveBeenCalledWith("/shop");
  });

  it("Phase 21 (D-02): an account whose record holds the high tier imports every board private", async () => {
    accountRecordIs(HIGH);
    const [fresh] = entriesOf([1]);
    await importMyDesigns([fresh], false);
    expect(boardWrites().map((values) => values.isPublic)).toEqual([false]);
    expect(revalidatePath).not.toHaveBeenCalledWith("/shop");
  });

  it("Phase 25: a hand-set Pro mark with no account record gives a public board on import", async () => {
    session.sessionClaims = OLD_HAND_SET_MARK;
    accountRecordIs(null);
    const [fresh] = entriesOf([1]);
    await importMyDesigns([fresh], false);
    expect(boardWrites().map((values) => values.isPublic)).toEqual([true]);
    expect(revalidatePath).toHaveBeenCalledWith("/shop");
  });

  it("Phase 25 (D-16): with the new tiers switched on, a low-tier shaper's imported boards start public and only the high tier's start private", async () => {
    const [first, second] = entriesOf([1, 2]);
    accountRecordIs(LOW, { mode: "on" });
    await importMyDesigns([first], false);
    accountRecordIs(HIGH, { mode: "on" });
    await importMyDesigns([second], false);
    expect(boardWrites().map((values) => values.isPublic)).toEqual([true, false]);
  });

  it("Phase 25: an unreadable tier writes nothing on import: it throws before any statement", async () => {
    // What the server's reader hands back when the record can't be read: the free answer, marked unreadable.
    accountRecordIs(null, { unreadable: true });
    await expect(importMyDesigns(entriesOf([1, 2]), false)).rejects.toThrow(TIER_UNREADABLE_MESSAGE);
    expect(fake.state.statements).toEqual([]);
    expect(account.boards).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("quick 261215-s5k: with no display name every imported board is kept, private, and none is refused", async () => {
    account.displayName = null;
    const [there, fresh, other] = entriesOf([0, 1, 2]);
    const result = await importMyDesigns([fresh, other], false);
    expect(result).toEqual({ imported: true, added: 2, alreadyThere: 0, copies: 0, failed: [] });
    expect(boardWrites().map((values) => values.isPublic)).toEqual([false, false]);
    expect(there).toBeDefined();
  });

  it("quick 261215-s5k: a copy made from a board already there is private too without a display name", async () => {
    account.displayName = null;
    const [there] = entriesOf([0]);
    putOnAccount([there]);
    await importMyDesigns([there], true);
    expect(boardWrites().map((values) => values.isPublic)).toEqual([false]);
  });

  it("quick 261215-s5k: a Pro shaper's import never reads the display name", async () => {
    accountRecordIs(HIGH);
    account.displayName = null;
    const [fresh] = entriesOf([1]);
    await importMyDesigns([fresh], false);
    const reads = fake.state.statements.filter(
      (calls) => calls[0].method === "select" && Object.keys(calls[0].args[0] as object).includes("displayName"),
    );
    expect(reads).toEqual([]);
    expect(boardWrites().map((values) => values.isPublic)).toEqual([false]);
  });

  it("quick 261215-s5k: an invalid request still costs no statement, the display name's read included", async () => {
    session.userId = SHAPER;
    expect(await importMyDesigns("not a list", false)).toEqual({ imported: false, reason: "invalid" });
    expect(fake.state.statements).toEqual([]);
  });

  it("Phase 21 (D-17): a board whose name can't be shown in the Shop is still imported, private", async () => {
    const [fresh] = entriesOf([1]);
    const rude = { ...fresh, name: "Sh1t Stick" };
    expect(await importMyDesigns([rude], false)).toEqual({ imported: true, added: 1, alreadyThere: 0, copies: 0, failed: [] });
    expect(boardWrites().map((values) => [values.name, values.isPublic])).toEqual([["Sh1t Stick", false]]);
  });

  it("with the box ticked, also adds the board already there as a copy, under a fresh id", async () => {
    const [there, fresh] = entriesOf([0, 1]);
    putOnAccount([there]);
    expect(await importMyDesigns([there, fresh], true)).toEqual({
      imported: true,
      added: 1,
      alreadyThere: 1,
      copies: 1,
      failed: [],
    });
    const copyName = boardCopyName(there.name);
    expect(boardWrites()).toEqual([
      { clerkUserId: SHAPER, name: copyName, snapshot: buildSnapshot(fieldsFor(there, copyName)), locked: false, isPublic: true },
      expect.objectContaining({ id: fresh.id, name: fresh.name }),
    ]);
  });

  it("a kept id that clashes with a board elsewhere adds the board again under a fresh id", async () => {
    const [fresh] = entriesOf([1]);
    account.clashIds.add(fresh.id as string);
    expect(await importMyDesigns([fresh], false)).toEqual({ imported: true, added: 1, alreadyThere: 0, copies: 0, failed: [] });
    const writes = boardWrites();
    expect(writes).toHaveLength(2);
    expect(writes[0].id).toBe(fresh.id);
    expect(writes[1]).toEqual({
      clerkUserId: SHAPER,
      name: fresh.name,
      snapshot: buildSnapshot(fieldsFor(fresh, fresh.name)),
      locked: false,
      isPublic: true,
    });
    expect(account.boards.map((board) => board.name)).toEqual([fresh.name]);
  });

  it("a board whose write fails is named, and the next board still goes in", async () => {
    const [first, second] = entriesOf([1, 2]);
    account.rejectNames.add(first.name);
    expect(await importMyDesigns([first, second], false)).toEqual({
      imported: true,
      added: 1,
      alreadyThere: 0,
      copies: 0,
      failed: [first.name],
    });
    expect(account.boards.map((board) => board.name)).toEqual([second.name]);
  });

  it("a board that can't be read is named and never written", async () => {
    const [good, bad] = entriesOf([1, 2]);
    const broken = { ...bad, design: { version: 5, design: { outline: { length: -1 } } } };
    expect(await importMyDesigns([good, broken], false)).toEqual({
      imported: true,
      added: 1,
      alreadyThere: 0,
      copies: 0,
      failed: [bad.name],
    });
    expect(boardWrites().map((values) => values.name)).toEqual([good.name]);
  });

  it("in an arranged rack, everything added stands at the front, the last added first", async () => {
    const [there, a, b] = entriesOf([0, 1, 2]);
    putOnAccount([there]);
    account.boards.push({ id: uuidFor(99), name: "Older board", updatedAt: new Date(0) });
    account.rackOrder = rackOrderColumnValue([uuidFor(99), there.id as string]);
    const stored = parseRackOrderColumn(account.rackOrder)!;
    await importMyDesigns([there, a, b], true);
    const upserts = fake.state.statements.filter((calls) => calls[0].method === "insert" && calls[0].args[0] === userPreferences);
    expect(upserts).toHaveLength(1);
    expect((argOf(upserts[0], "values") as { clerkUserId: string }).clerkUserId).toBe(SHAPER);
    const entries: SavedRackEntry[] = account.boards.map((board) => ({ kind: "saved", ...board }));
    const copyId = account.boards.find((board) => board.name === boardCopyName(there.name))!.id;
    const written = parseRackOrderColumn(account.rackOrder);
    expect(written).toEqual(orderWithImportedBoardsFirst(entries, stored, [copyId, a.id as string, b.id as string]));
    expect(written!.slice(0, 3)).toEqual([b.id, a.id, copyId]);
  });

  it("in a rack never arranged, the order is left alone", async () => {
    await importMyDesigns(entriesOf([1, 2]), false);
    expect(fake.state.statements.some((calls) => calls[0].args[0] === userPreferences)).toBe(false);
    expect(account.rackOrder).toBeNull();
  });

  it("looks up the shaper's Tip Style only when a board still carries a blank from before Phase 12", async () => {
    await importMyDesigns(entriesOf([1]), false);
    expect(resolveCarryOverTipStyle).not.toHaveBeenCalled();

    const withBlank = standInRackRows(4).find((row) => {
      const blank = (row.snapshot as { design: { blank: unknown } }).design.blank;
      return typeof blank === "object" && blank !== null;
    })!;
    const design = JSON.parse(JSON.stringify(withBlank.snapshot)) as { design: { blank: Record<string, unknown> } };
    delete design.design.blank.tipStyle;
    await importMyDesigns([{ id: null, name: withBlank.name, design }], false);
    expect(resolveCarryOverTipStyle).toHaveBeenCalledTimes(1);
  });
});

describe("the preview says exactly what the import does (the tracer, end to end)", () => {
  it("a real twelve-board download, nine of them on the account: 3 added, 9 already there, the preview's three names in order", async () => {
    session.userId = SHAPER;
    const read = readFile();
    const onAccount = read.boards.slice(0, 9).map((board) => board.id as string);
    for (const id of onAccount) account.boards.push({ id, name: "on the account", updatedAt: NOW });

    const preview = planImport(read.boards, new Set(onAccount), false);
    expect([preview.add.length, preview.alreadyThere.length, preview.copies.length]).toEqual([3, 9, 0]);

    const totals = { added: 0, alreadyThere: 0, copies: 0, failed: [] as string[] };
    for (const batch of importBatches(read.boards)) {
      const answer = await importMyDesigns(batch, false);
      if (!answer.imported) throw new Error(answer.reason);
      totals.added += answer.added;
      totals.alreadyThere += answer.alreadyThere;
      totals.copies += answer.copies;
      totals.failed.push(...answer.failed);
    }
    expect(totals).toEqual({
      added: preview.add.length,
      alreadyThere: preview.alreadyThere.length,
      copies: preview.copies.length,
      failed: [],
    });
    expect(boardWrites().map((values) => values.name)).toEqual(preview.add.map((board) => board.name));

    // The same file again: nothing is added twice.
    fake.state.statements.length = 0;
    const again = await importMyDesigns(importBatches(read.boards)[0], false);
    expect(again).toEqual({ imported: true, added: 0, alreadyThere: 12, copies: 0, failed: [] });
    expect(boardWrites()).toEqual([]);
    // Once for the home page and once for the Shop, both from the first import; the second adds nothing.
    expect(revalidatePath).toHaveBeenCalledTimes(2);
  });
});

/**
 * Phase 28 (plan 28-05; D-09, D-10, D-18): with a saved-board limit in force, Import my designs is held to the plan's
 * two numbers by the server, row by row. Each case plays a signed-in shaper on a plan read from the REAL tier table,
 * with the new plans switched on, and says how many boards the account already has.
 */
describe("Import my designs with a saved-board limit in force (Phase 28)", () => {
  const FREE: AccountRecord | null = null;
  /** A name the Shop can't show, by its own word list (`lib/shop/blocked-words.ts`). */
  const BLOCKED_NAME = "Sh1t Stick";
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

  /** The account already holds this many boards, this many of them private. */
  function accountHolds(saved: number, privateBoards = 0) {
    for (let i = 0; i < saved; i += 1) {
      account.boards.push({
        id: `eeeeeeee-0000-4000-8000-${String(i).padStart(12, "0")}`,
        name: `Already saved ${i + 1}`,
        updatedAt: new Date(0),
        isPublic: i >= privateBoards,
      });
    }
  }
  const roomFor = (tier: TierId, saved: number, privateBoards: number, named: boolean): ImportRoom => ({
    tier,
    saved,
    savedLimit: LIMITS[tier].savedBoards,
    private: privateBoards,
    privateLimit: LIMITS[tier].privateBoards,
    named,
    startsPrivate: tier === "high",
  });
  /** New boards from the file, each under a fresh name, so a case can say which was left out. */
  const fresh = (count: number): ImportEntry[] => entriesOf(Array.from({ length: count }, (_, i) => i + 1));

  beforeEach(() => {
    session.userId = SHAPER;
  });

  describe("listMyBoardIds: the preview's one read", () => {
    it.each([["today's site", "off"], ["the interim state", "interim"]] as const)(
      "%s: no room is answered and no name is judged; the ids are today's and nothing is counted",
      async (_site, mode) => {
        accountRecordIs(LOW, { mode });
        putOnAccount(entriesOf([0, 1]));
        const answer = await listMyBoardIds(["Fish", BLOCKED_NAME]);
        expect(answer).toEqual({ signedIn: true, ids: entriesOf([0, 1]).map((e) => e.id) });
        if (!answer.signedIn) throw new Error("signed out");
        expect(answer.room ?? null).toBeNull();
        expect(answer.unshowable ?? []).toEqual([]);
        expect(verbs()).toEqual(["select"]);
      },
    );

    it("the free plan with 2 saved and a display name: the server's own numbers, and one answer per name", async () => {
      accountRecordIs(FREE, { mode: "on" });
      accountHolds(2);
      const answer = await listMyBoardIds(["Fish", BLOCKED_NAME, "Log"]);
      expect(answer).toEqual({
        signedIn: true,
        ids: account.boards.map((board) => board.id),
        room: roomFor("free", 2, 0, true),
        unshowable: [false, true, false],
      });
      // One select of the owner's ids, one read of the display name, one count: nothing is written.
      expect(verbs()).toEqual(["select", "select", "execute"]);
      expect(countReads()).toHaveLength(1);
      expect(countReads()[0].params).toEqual([SHAPER, SHAPER]);
      expect(fake.state.batches).toEqual([]);
    });

    it("says when the account has no display name, and counts private boards as the server counts them", async () => {
      accountRecordIs(LOW, { mode: "on" });
      accountHolds(12, 4);
      account.displayName = null;
      const answer = await listMyBoardIds();
      expect(answer).toMatchObject({ room: roomFor("low", 12, 4, false), unshowable: [] });
    });

    it("the high tier starts boards private, and its display name is never read", async () => {
      accountRecordIs(HIGH, { mode: "on" });
      accountHolds(7, 7);
      account.displayName = null;
      const answer = await listMyBoardIds([BLOCKED_NAME]);
      expect(answer).toMatchObject({ room: roomFor("high", 7, 7, true), unshowable: [true] });
      expect(verbs()).toEqual(["select", "execute"]);
    });

    it("ignores names that are too many, too long or not a list of strings, and answers the rest unchanged", async () => {
      accountRecordIs(FREE, { mode: "on" });
      accountHolds(1);
      const room = roomFor("free", 1, 0, true);
      for (const names of [
        Array.from({ length: IMPORT_NAMES_MAX + 1 }, () => "Fish"),
        ["Fish", "x".repeat(IMPORT_NAME_MAX_CHARS + 1)],
        ["Fish", 7],
        "Fish",
        { length: 2, 0: "Fish", 1: BLOCKED_NAME },
        null,
      ]) {
        expect(await listMyBoardIds(names)).toMatchObject({ signedIn: true, room, unshowable: [] });
      }
      // At the caps exactly, every name is answered.
      const most = Array.from({ length: IMPORT_NAMES_MAX }, () => "x".repeat(IMPORT_NAME_MAX_CHARS));
      const answer = await listMyBoardIds(most);
      expect(answer.signedIn && answer.unshowable).toHaveLength(IMPORT_NAMES_MAX);
    });

    it("a plan that couldn't be read: no room is answered, nothing is counted and nothing throws", async () => {
      accountRecordIs(LOW, { unreadable: true, mode: "on" });
      accountHolds(30, 9);
      const answer = await listMyBoardIds(["Fish", BLOCKED_NAME]);
      expect(answer).toEqual({ signedIn: true, ids: account.boards.map((board) => board.id) });
      expect(verbs()).toEqual(["select"]);
    });
  });

  describe("importMyDesigns: every board it adds is guarded, and every board it leaves out is named", () => {
    it("takes two things from the page and nothing else: no count, number, plan or visibility", () => {
      expect(importMyDesigns).toHaveLength(2);
    });

    it.each([["today's site", "off"], ["the interim state", "interim"]] as const)(
      "%s: today's inserts, no batch, no count, and an answer with nothing left out, however many boards there are",
      async (_site, mode) => {
        accountRecordIs(FREE, { mode });
        accountHolds(40);
        const answer = await importMyDesigns(fresh(3), false);
        expect(answer).toEqual({ imported: true, added: 3, alreadyThere: 0, copies: 0, failed: [] });
        expect("leftOut" in answer).toBe(false);
        expect(plainInserts()).toHaveLength(3);
        expect(fake.state.batches).toEqual([]);
        expect(rawStatements()).toEqual([]);
      },
    );

    it("the free plan one under its number, a batch of 3 new boards: 1 is added and 2 are left out for room", async () => {
      accountRecordIs(FREE, { mode: "on" });
      accountHolds(LIMITS.free.savedBoards - 1);
      const [a, b, c] = fresh(3);
      expect(await importMyDesigns([a, b, c], false)).toEqual({
        imported: true,
        added: 1,
        alreadyThere: 0,
        copies: 0,
        failed: [],
        leftOut: [
          { name: b.name, reason: "room" },
          { name: c.name, reason: "room" },
        ],
      });
      // The one board that landed went in by the guarded insert, under the owner's lock, in one batch of two.
      expect(plainInserts()).toEqual([]);
      expect(fake.state.batches).toEqual([2]);
      expect(locks().map(({ params }) => params)).toEqual([[SHAPER]]);
      expect(guardedWrites()).toEqual([
        {
          id: a.id,
          owner: SHAPER,
          name: a.name,
          snapshot: buildSnapshot(fieldsFor(a, a.name)),
          isPublic: true,
          keepsId: true,
          countedOwner: SHAPER,
          savedLimit: LIMITS.free.savedBoards,
          privateLimit: null,
        },
      ]);
      expect(savedNow()).toBe(LIMITS.free.savedBoards);
      expect(verbs()).not.toContain("update");
      expect(verbs()).not.toContain("delete");
      expect(revalidatePath).toHaveBeenCalledWith("/");
      expect(revalidatePath).toHaveBeenCalledWith("/shop");
    });

    it("a board already on the account by its id is counted as already there: no write, and no room spent", async () => {
      accountRecordIs(FREE, { mode: "on" });
      const [there, a, b] = entriesOf([0, 1, 2]);
      putOnAccount([there]);
      accountHolds(LIMITS.free.savedBoards - 2);
      expect(await importMyDesigns([there, a, b], false)).toEqual({
        imported: true,
        added: 1,
        alreadyThere: 1,
        copies: 0,
        failed: [],
        leftOut: [{ name: b.name, reason: "room" }],
      });
      expect(guardedWrites().map((write) => write.name)).toEqual([a.name]);
    });

    it("a copy of a board already there takes one place, in the file's order", async () => {
      accountRecordIs(FREE, { mode: "on" });
      const [there, a] = entriesOf([0, 1]);
      putOnAccount([there]);
      accountHolds(LIMITS.free.savedBoards - 2);
      const copyName = boardCopyName(there.name);
      expect(await importMyDesigns([there, a], true)).toEqual({
        imported: true,
        added: 0,
        alreadyThere: 1,
        copies: 1,
        failed: [],
        leftOut: [{ name: a.name, reason: "room" }],
      });
      // A copy never keeps the file's id: one guarded insert, under an id made on the server.
      const [copy] = guardedWrites();
      expect(guardedWrites()).toHaveLength(1);
      expect(copy).toMatchObject({ name: copyName, keepsId: false, isPublic: true });
      expect(copy.id).toMatch(UUID);
      expect(copy.id).not.toBe(there.id);
    });

    it("a board whose file id clashes with another account's is added under a fresh id by the guarded insert, and spends one place", async () => {
      accountRecordIs(FREE, { mode: "on" });
      const [a] = fresh(1);
      account.clashIds.add(a.id as string);
      expect(await importMyDesigns([a], false)).toEqual({ imported: true, added: 1, alreadyThere: 0, copies: 0, failed: [], leftOut: [] });
      const writes = guardedWrites();
      expect(writes.map((write) => write.keepsId)).toEqual([true, false]);
      expect(writes[0].id).toBe(a.id);
      expect(writes[1].id).toMatch(UUID);
      expect(writes[1].id).not.toBe(a.id);
      // Each try is its own batch of the lock and the insert.
      expect(fake.state.batches).toEqual([2, 2]);
      expect(locks()).toHaveLength(2);
      expect(account.boards.map((board) => [board.id, board.name])).toEqual([[writes[1].id, a.name]]);
    });

    it("the free plan, a name the Shop can't show: left out for its name, nothing written for it, and never made public", async () => {
      accountRecordIs(FREE, { mode: "on" });
      const [a, b] = fresh(2);
      const rude = { ...a, name: BLOCKED_NAME };
      expect(await importMyDesigns([rude, b], false)).toEqual({
        imported: true,
        added: 1,
        alreadyThere: 0,
        copies: 0,
        failed: [],
        leftOut: [{ name: BLOCKED_NAME, reason: "name" }],
      });
      expect(guardedWrites().map((write) => [write.name, write.isPublic])).toEqual([[b.name, true]]);
      expect(account.boards.map((board) => board.name)).toEqual([b.name]);
    });

    it("the low tier with its private boards used, a name the Shop can't show: left out for its name, with room to save or not", async () => {
      accountRecordIs(LOW, { mode: "on" });
      accountHolds(10, LIMITS.low.privateBoards);
      const [a] = fresh(1);
      const rude = { ...a, name: BLOCKED_NAME };
      expect(await importMyDesigns([rude], false)).toMatchObject({ added: 0, leftOut: [{ name: BLOCKED_NAME, reason: "name" }] });
      expect(guardedWrites()).toEqual([]);
      expect(fake.state.batches).toEqual([]);

      // Saved boards used up too: still its name, the reason a new name would cure.
      account.boards = [];
      accountHolds(LIMITS.low.savedBoards, LIMITS.low.privateBoards);
      expect(await importMyDesigns([rude], false)).toMatchObject({ added: 0, leftOut: [{ name: BLOCKED_NAME, reason: "name" }] });
      expect(guardedWrites()).toEqual([]);
    });

    it("the low tier one under its private number, a name the Shop can't show: added as the last private board", async () => {
      accountRecordIs(LOW, { mode: "on" });
      accountHolds(10, LIMITS.low.privateBoards - 1);
      const [a, b] = fresh(2);
      const rude = { ...a, name: BLOCKED_NAME };
      const ruder = { ...b, name: `${BLOCKED_NAME} Two` };
      expect(await importMyDesigns([rude, ruder], false)).toEqual({
        imported: true,
        added: 1,
        alreadyThere: 0,
        copies: 0,
        failed: [],
        leftOut: [{ name: ruder.name, reason: "name" }],
      });
      // A private board is held to both numbers by its own statement.
      expect(guardedWrites()).toHaveLength(1);
      expect(guardedWrites()[0]).toMatchObject({
        name: BLOCKED_NAME,
        isPublic: false,
        savedLimit: LIMITS.low.savedBoards,
        privateLimit: LIMITS.low.privateBoards,
      });
      expect(privateNow()).toBe(LIMITS.low.privateBoards);
    });

    it("the free plan with no display name: a display name is asked for before anything is written", async () => {
      accountRecordIs(FREE, { mode: "on" });
      account.displayName = null;
      expect(await importMyDesigns(fresh(3), false)).toEqual({ imported: false, reason: "no-display-name" });
      expect(fake.state.batches).toEqual([]);
      expect(guardedWrites()).toEqual([]);
      expect(plainInserts()).toEqual([]);
      expect(account.boards).toEqual([]);
      expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("no display name, and every board in the call is already there: today's answer, since nothing would be written", async () => {
      accountRecordIs(FREE, { mode: "on" });
      account.displayName = null;
      const there = entriesOf([0, 1]);
      putOnAccount(there);
      expect(await importMyDesigns(there, false)).toEqual({ imported: true, added: 0, alreadyThere: 2, copies: 0, failed: [], leftOut: [] });
      expect(rawStatements()).toEqual([]);
    });

    it("the low tier with no display name: the same stop once its private boards are used; before that, boards come in private while they last", async () => {
      accountRecordIs(LOW, { mode: "on" });
      account.displayName = null;
      accountHolds(10, LIMITS.low.privateBoards);
      expect(await importMyDesigns(fresh(2), false)).toEqual({ imported: false, reason: "no-display-name" });
      expect(fake.state.batches).toEqual([]);

      account.boards = [];
      accountHolds(10, LIMITS.low.privateBoards - 1);
      const [a, b] = fresh(2);
      expect(await importMyDesigns([a, b], false)).toEqual({
        imported: true,
        added: 1,
        alreadyThere: 0,
        copies: 0,
        failed: [],
        leftOut: [{ name: b.name, reason: "private-room" }],
      });
      expect(guardedWrites().map((write) => [write.name, write.isPublic])).toEqual([[a.name, false]]);
    });

    it("the high tier one under its number, a batch of 3: 1 is added, private, and 2 are left out for room", async () => {
      accountRecordIs(HIGH, { mode: "on" });
      accountHolds(LIMITS.high.savedBoards - 1, 20);
      account.displayName = null;
      const [a, b, c] = fresh(3);
      const rude = { ...a, name: BLOCKED_NAME };
      expect(await importMyDesigns([rude, b, c], false)).toEqual({
        imported: true,
        added: 1,
        alreadyThere: 0,
        copies: 0,
        failed: [],
        leftOut: [
          { name: b.name, reason: "room" },
          { name: c.name, reason: "room" },
        ],
      });
      expect(guardedWrites().map((write) => [write.name, write.isPublic])).toEqual([[BLOCKED_NAME, false]]);
      // Its boards are private, so the Shop's page is not refreshed and its display name is never read.
      expect(revalidatePath).not.toHaveBeenCalledWith("/shop");
      expect(fake.state.statements.some((calls) => calls[0].method === "select" && "displayName" in (calls[0].args[0] as object))).toBe(false);
    });

    it("another device saves first: the guarded insert writes nothing though the early count had room, and the board is left out for room", async () => {
      accountRecordIs(FREE, { mode: "on" });
      const [a, b] = fresh(2);
      account.filledJustBefore.add(a.name);
      expect(await importMyDesigns([a, b], false)).toEqual({
        imported: true,
        added: 0,
        alreadyThere: 0,
        copies: 0,
        failed: [],
        leftOut: [
          { name: a.name, reason: "room" },
          { name: b.name, reason: "room" },
        ],
      });
      // The first board was tried twice (its own id, then a fresh one) and the numbers were read again; the second was
      // then left out on those fresh numbers with no write at all.
      expect(guardedWrites().map((write) => [write.name, write.keepsId])).toEqual([
        [a.name, true],
        [a.name, false],
      ]);
      expect(countReads()).toHaveLength(2);
      expect(account.boards.some((board) => board.name === a.name || board.name === b.name)).toBe(false);
      expect(revalidatePath).not.toHaveBeenCalled();
    });

    it("a plan that couldn't be read stops the import with today's try-again words, before anything is read", async () => {
      accountRecordIs(LOW, { unreadable: true, mode: "on" });
      accountHolds(3);
      await expect(importMyDesigns(fresh(2), false)).rejects.toThrow(TIER_UNREADABLE_MESSAGE);
      expect(fake.state.statements).toEqual([]);
      expect(fake.state.batches).toEqual([]);
    });

    it("a board whose guarded write fails is named as today, and the next board still goes in", async () => {
      accountRecordIs(FREE, { mode: "on" });
      const [a, b] = fresh(2);
      account.rejectNames.add(a.name);
      expect(await importMyDesigns([a, b], false)).toEqual({ imported: true, added: 1, alreadyThere: 0, copies: 0, failed: [a.name], leftOut: [] });
      expect(account.boards.map((board) => board.name)).toEqual([b.name]);
    });

    it("in an arranged rack, the boards that landed stand at the front, and a board left out is not placed", async () => {
      accountRecordIs(FREE, { mode: "on" });
      account.boards.push({ id: uuidFor(99), name: "Older board", updatedAt: new Date(0), isPublic: true });
      account.rackOrder = rackOrderColumnValue([uuidFor(99)]);
      const [a, b, c] = fresh(3);
      await importMyDesigns([a, b, c], false);
      expect(parseRackOrderColumn(account.rackOrder)).toEqual([b.id, a.id, uuidFor(99)]);
    });

    it("more boards than fit, sent in the page's own calls, and the same file again: nothing passes the number and nothing is added twice", async () => {
      accountRecordIs(FREE, { mode: "on" });
      const read = readFile();
      const limit = LIMITS.free.savedBoards;
      const totals = { added: 0, leftOut: [] as string[] };
      for (const batch of importBatches(read.boards)) {
        const answer = await importMyDesigns(batch, false);
        if (!answer.imported) throw new Error(answer.reason);
        totals.added += answer.added;
        totals.leftOut.push(...(answer.leftOut ?? []).map((left) => left.name));
      }
      expect(totals.added).toBe(limit);
      expect(totals.leftOut).toEqual(read.boards.slice(limit).map((board) => board.name));
      expect(savedNow()).toBe(limit);

      fake.state.statements.length = 0;
      const again = await importMyDesigns(importBatches(read.boards)[0], false);
      expect(again).toMatchObject({ imported: true, added: 0, alreadyThere: limit, copies: 0 });
      expect(guardedWrites()).toEqual([]);
      expect(savedNow()).toBe(limit);
    });
  });
});

/**
 * Phase 28 (plan 28-05, T-28-26): the practice page can play a limited import signed out. On a test server alone, a
 * signed-out caller with the practice counts is answered as a signed-in shaper with no boards and the practice room,
 * so plan 28-09's tick list can be walked with no account and no database. Nothing is read from the database and
 * nothing is written; without the practice limits both actions answer exactly as they always have.
 */
describe("the practice answer for a signed-out caller (Phase 28, test servers only)", () => {
  const BLOCKED_NAME = "Sh1t Stick";
  const NO_RECORD: AccountRecord | null = null;

  /** The practice shaper: a plan from the real tier table with the new plans on, and the counts a test's cookie says. */
  function practiceIs(record: AccountRecord | null, counts: { saved: number; private?: number }, named = true) {
    const entitlements = entitlementsFor({ record, mode: "on", signedIn: true, view: null, now: new Date() });
    const tier = entitlements.tier;
    standInLimitsForRequest.mockResolvedValue({
      limits: { savedBoards: LIMITS[tier].savedBoards, privateBoards: LIMITS[tier].privateBoards },
      tier,
      counts: { saved: counts.saved, private: counts.private ?? 0 },
      named,
      entitlements,
    });
  }
  const roomOfPractice = (tier: TierId, saved: number, privateBoards: number, named: boolean): ImportRoom => ({
    tier,
    saved,
    savedLimit: LIMITS[tier].savedBoards,
    private: privateBoards,
    privateLimit: LIMITS[tier].privateBoards,
    named,
    startsPrivate: tier === "high",
  });
  const nothingTouched = () => {
    expect(fake.state.statements).toEqual([]);
    expect(fake.state.batches).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
    // The action itself never asks the reader for a practice answer: the helper is what holds it.
    expect(resolveEntitlements).not.toHaveBeenCalled();
  };

  it("with the practice counts, listMyBoardIds answers as a signed-in shaper with no boards and the practice room", async () => {
    practiceIs(NO_RECORD, { saved: 1 });
    expect(await listMyBoardIds(["Fish", BLOCKED_NAME])).toEqual({
      signedIn: true,
      ids: [],
      room: roomOfPractice("free", 1, 0, true),
      unshowable: [false, true],
    });
    nothingTouched();
  });

  it("the practice room says when the practice account has no display name, and a plan whose boards start private", async () => {
    practiceIs(LOW, { saved: 12, private: 3 }, false);
    expect(await listMyBoardIds()).toEqual({ signedIn: true, ids: [], room: roomOfPractice("low", 12, 3, false), unshowable: [] });
    practiceIs(HIGH, { saved: 98, private: 98 }, false);
    // A plan whose boards start private never needs the display name, as on a real account.
    expect(await listMyBoardIds()).toEqual({ signedIn: true, ids: [], room: roomOfPractice("high", 98, 98, true), unshowable: [] });
    nothingTouched();
  });

  it("with the practice counts, importMyDesigns answers what the fit rule says would land and be left out, and writes nothing", async () => {
    practiceIs(NO_RECORD, { saved: LIMITS.free.savedBoards - 2 });
    const [a, b, c, d] = entriesOf([1, 2, 3, 4]);
    const rude = { ...c, name: BLOCKED_NAME };
    const room = roomOfPractice("free", LIMITS.free.savedBoards - 2, 0, true);
    const fit = importFit(
      [a, b, rude, d].map((entry, i) => ({ key: String(i), name: entry.name, unshowable: entry.name === BLOCKED_NAME })),
      room,
    );
    expect(await importMyDesigns([a, b, rude, d], false)).toEqual({
      imported: true,
      added: fit.maxTicked,
      alreadyThere: 0,
      copies: 0,
      failed: [],
      leftOut: [
        { name: BLOCKED_NAME, reason: "name" },
        { name: d.name, reason: "room" },
      ],
    });
    expect(fit.rows.map((row) => row.reason)).toEqual([null, null, "name", "room"]);
    expect(account.boards).toEqual([]);
    nothingTouched();
  });

  it("the practice import names a board it can't read, as the real one does, and refuses a request that is not one", async () => {
    practiceIs(HIGH, { saved: 0 });
    const [good, bad] = entriesOf([1, 2]);
    const broken = { ...bad, design: { version: 5, design: { outline: { length: -1 } } } };
    expect(await importMyDesigns([good, broken], true)).toEqual({
      imported: true,
      added: 1,
      alreadyThere: 0,
      copies: 0,
      failed: [bad.name],
      leftOut: [],
    });
    expect(await importMyDesigns("not a list", false)).toEqual({ imported: false, reason: "invalid" });
    expect(await importMyDesigns([good], "yes")).toEqual({ imported: false, reason: "invalid" });
    nothingTouched();
    // No Tip Style is looked up either: the practice shaper has no settings to read.
    expect(resolveCarryOverTipStyle).not.toHaveBeenCalled();
  });

  it("a practice account with no display name and no private board left is asked for one, as a real one is", async () => {
    practiceIs(NO_RECORD, { saved: 0 }, false);
    expect(await importMyDesigns(entriesOf([1, 2]), false)).toEqual({ imported: false, reason: "no-display-name" });
    nothingTouched();
  });

  it("without the practice limits (no cookie, a production build, a visitor, a plan that can't be read, interim) both actions answer exactly as today", async () => {
    standInLimitsForRequest.mockResolvedValue(null);
    expect(await listMyBoardIds(["Fish", BLOCKED_NAME])).toEqual({ signedIn: false });
    expect(await importMyDesigns(entriesOf([1, 2]), false)).toEqual({ imported: false, reason: "signed-out" });
    // An invalid request from a signed-out caller is still told signed out first, as always.
    expect(await importMyDesigns("not a list", false)).toEqual({ imported: false, reason: "signed-out" });
    expect(standInLimitsForRequest).toHaveBeenCalledTimes(3);
    nothingTouched();
  });

  it("a signed-in shaper is never asked about practice limits: the real account answers", async () => {
    session.userId = SHAPER;
    practiceIs(NO_RECORD, { saved: LIMITS.free.savedBoards });
    putOnAccount(entriesOf([0]));
    expect(await listMyBoardIds()).toEqual({ signedIn: true, ids: entriesOf([0]).map((e) => e.id) });
    expect(await importMyDesigns(entriesOf([1]), false)).toEqual({ imported: true, added: 1, alreadyThere: 0, copies: 0, failed: [] });
    expect(standInLimitsForRequest).not.toHaveBeenCalled();
  });
});

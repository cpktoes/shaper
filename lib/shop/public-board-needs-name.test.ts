import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { models } from "@/lib/db/schema";
import { entitlementsFor, type AccountRecord, type SwitchMode } from "@/lib/entitlements/reader";
import { parseSnapshot } from "@/lib/models/design-snapshot";
import { standInRackRows } from "@/lib/models/rack-stand-in";

/**
 * Quick 261215-s5k: a board can only go into the Community Board Shop from an account that has a display name
 * (D-04 as amended by D-36 and D-39: every Shop board shows its maker). The four writes that make a board public are
 * driven here against a fake session and a fake database, so nothing dials Neon or Clerk. The fake records every
 * statement it is given; the display name's own read is a mock whose answer each case sets. The ownership rules
 * (auth first, owner-scoped statements, no new exported action) are pinned on the source by lib/db/ownership.test.ts.
 */

const session = vi.hoisted(() => ({ userId: null as string | null, sessionClaims: null as unknown }));
vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(async () => ({ userId: session.userId, sessionClaims: session.sessionClaims })),
}));

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));

const resolveCarryOverTipStyle = vi.hoisted(() => vi.fn(async () => "bottom" as const));
vi.mock("@/lib/fit-defaults-server", () => ({ resolveCarryOverTipStyle }));

/** The one read every gate uses; each case sets what it answers. */
const readDisplayNamePreference = vi.hoisted(() => vi.fn(async (_clerkId: string): Promise<string | null> => null));
vi.mock("@/lib/db/queries", () => ({ readDisplayNamePreference }));

/**
 * Phase 25: a first save, a copy and Make private ask the one reader, not the session's claims. The reader's server
 * wrapper is mocked so each case says what the account's record holds (or that it could not be read); the answer itself
 * is built by the REAL reader over the real tier table, with the go-live switch off (today's site) unless the case
 * turns it on.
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

vi.mock("@/lib/db/shop-writes", () => ({ shopWriteTargetOf: vi.fn(async () => null) }));
vi.mock("@/lib/rack-stand-in-server", () => ({
  saveStandInLock: vi.fn(async () => false),
  saveStandInName: vi.fn(async () => false),
  saveStandInPublic: vi.fn(async () => false),
  standInPublicContext: vi.fn(async () => ({ kind: "off" })),
}));

type Call = { method: string; args: unknown[] };
const fake = vi.hoisted(() => {
  const state = {
    statements: [] as Call[][],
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
    // Phase 28: with the new tiers switched on a first save counts the account's boards and writes the new one by a
    // guarded insert, both raw statements, the write inside one batch. A batch here runs each statement in turn.
    execute: (...args: unknown[]) => chain({ method: "execute", args }),
    batch: async (items: unknown[]) => Promise.all(items),
  };
  return { state, db };
});
vi.mock("@/lib/db/client", () => ({ db: fake.db }));

const { duplicateModel, saveModel, setModelPublic } = await import("@/app/design/actions");
const { TIER_UNREADABLE_MESSAGE } = await import("@/lib/entitlements-server");

const SHAPER = "user_shaper";
const BOARD_ID = "0000a8a0-0000-4000-8000-000000000001";
const NEW_ID = "ffffffff-0000-4000-8000-000000000001";

const SOURCE = standInRackRows(1)[0];
/** A valid design in the shape the browser sends: the raw design fields. */
const DESIGN = parseSnapshot(SOURCE.snapshot);

/** The old Pro mark, as it was set by hand in Clerk. Since Phase 25 it decides nothing: only the account's record does. */
const OLD_HAND_SET_MARK = { metadata: { plan: "pro" } };

/** A raw statement's text and parameters (Phase 28's count read, owner lock and guarded insert). */
const rendered = (statement: unknown) => new PgDialect().sqlToQuery(statement as SQL);

function respond(calls: Call[]): unknown {
  const [first] = calls;
  if (first.method === "execute") {
    const { sql, params } = rendered(first.args[0]);
    // A rack with room on it: no boards yet, and the guarded insert lands, answering the id it was handed.
    if (sql.startsWith("select (select count(*)")) return { rows: [{ saved: 0, private: 0 }] };
    if (sql.startsWith("select pg_advisory_xact_lock(")) return { rows: [{}] };
    if (sql.startsWith('insert into "models"')) return { rows: [{ id: params[0] }] };
    throw new Error(`unexpected raw statement: ${sql}`);
  }
  if (first.method === "select") {
    const fields = Object.keys(first.args[0] as object).sort().join(",");
    if (fields === "rackOrder" || fields === "id,name,updatedAt") return [];
    if (fields === "name,snapshot") return [{ name: SOURCE.name, snapshot: SOURCE.snapshot }];
    if (fields === "name") return [{ name: SOURCE.name }];
    if (fields === "isPublic,name") return [{ isPublic: false, name: SOURCE.name }];
    if (fields === "locked") return [{ locked: null }];
    throw new Error(`unexpected select of ${fields}`);
  }
  if (first.method === "insert" && first.args[0] === models) return [{ id: NEW_ID }];
  if (first.method === "update" && first.args[0] === models) return [{ id: BOARD_ID, isPublic: false, hiddenAt: null }];
  throw new Error(`unexpected ${first.method}`);
}

/** The values of every board row inserted, in order. */
const boardInserts = () =>
  fake.state.statements
    .filter((calls) => calls[0].method === "insert" && calls[0].args[0] === models)
    .map((calls) => calls.find((call) => call.method === "values")?.args[0] as Record<string, unknown>);
/**
 * Every board row written by Phase 28's guarded insert, in order: the id it was handed and whether the row is public.
 * Its parameters open with the id, the owner, the name, the snapshot and `is_public` (`lib/db/board-writes.test.ts`).
 */
const guardedBoardInserts = () =>
  fake.state.statements
    .filter((calls) => calls[0].method === "execute")
    .map((calls) => rendered(calls[0].args[0]))
    .filter(({ sql }) => sql.startsWith('insert into "models"'))
    .map(({ params }) => ({ id: params[0], owner: params[1], isPublic: params[4] }));
/** What every update of a board set, in order. */
const boardUpdates = () =>
  fake.state.statements
    .filter((calls) => calls[0].method === "update" && calls[0].args[0] === models)
    .map((calls) => calls.find((call) => call.method === "set")?.args[0] as Record<string, unknown>);

beforeEach(() => {
  session.userId = SHAPER;
  session.sessionClaims = null;
  fake.state.statements.length = 0;
  fake.state.respond = respond;
  revalidatePath.mockClear();
  resolveCarryOverTipStyle.mockClear();
  readDisplayNamePreference.mockReset();
  readDisplayNamePreference.mockResolvedValue(null);
  resolveEntitlements.mockReset();
  accountRecordIs(null);
});

describe("saveModel's first save without a display name (quick 261215-s5k, R1, R4)", () => {
  it("refuses a free shaper's first save with no display name and writes nothing", async () => {
    const result = await saveModel(null, "Salt Fish", DESIGN);
    expect(result).toEqual({ ok: false, reason: "no-display-name" });
    expect(fake.state.statements).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(readDisplayNamePreference).toHaveBeenCalledWith(SHAPER);
  });

  it("saves the same first save public, exactly as before, once the shaper has a name", async () => {
    readDisplayNamePreference.mockResolvedValue("Salt Line");
    const result = await saveModel(null, "Salt Fish", DESIGN);
    expect(result).toEqual({ ok: true, id: NEW_ID, isPublic: true });
    expect(boardInserts()).toHaveLength(1);
    expect(boardInserts()[0]).toMatchObject({ clerkUserId: SHAPER, name: "Salt Fish", isPublic: true });
  });

  it("saves a Pro shaper's first save private without a name, and never reads the name", async () => {
    accountRecordIs(HIGH);
    const result = await saveModel(null, "Salt Fish", DESIGN);
    expect(result).toEqual({ ok: true, id: NEW_ID, isPublic: false });
    expect(boardInserts()[0]).toMatchObject({ isPublic: false });
    expect(readDisplayNamePreference).not.toHaveBeenCalled();
  });

  it("a hand-set Pro mark with no account record gives a public board on first save (Phase 25)", async () => {
    session.sessionClaims = OLD_HAND_SET_MARK;
    accountRecordIs(null);
    readDisplayNamePreference.mockResolvedValue("Salt Line");
    const result = await saveModel(null, "Salt Fish", DESIGN);
    expect(result).toEqual({ ok: true, id: NEW_ID, isPublic: true });
    expect(boardInserts()).toHaveLength(1);
    expect(boardInserts()[0]).toMatchObject({ isPublic: true });
    expect(revalidatePath).toHaveBeenCalledWith("/shop");
  });

  it("with the new tiers switched on, a low-tier shaper's first save starts public and only the high tier's starts private (D-16)", async () => {
    // Phase 28: with the tiers on, each save is counted and written by the guarded insert, with an id made on the
    // server. Both shapers here have room on the rack, so what this case proves is unchanged: who starts public.
    readDisplayNamePreference.mockResolvedValue("Salt Line");
    accountRecordIs(LOW, { mode: "on" });
    const low = await saveModel(null, "Salt Fish", DESIGN);
    expect(low).toMatchObject({ ok: true, isPublic: true });
    accountRecordIs(HIGH, { mode: "on" });
    const high = await saveModel(null, "Salt Fish", DESIGN);
    expect(high).toMatchObject({ ok: true, isPublic: false });
    // The row each save wrote carries the same answer the page was given, under the id the page was given.
    expect(guardedBoardInserts()).toEqual([
      { id: (low as { id: string }).id, owner: SHAPER, isPublic: true },
      { id: (high as { id: string }).id, owner: SHAPER, isPublic: false },
    ]);
    expect((low as { id: string }).id).not.toBe((high as { id: string }).id);
    // Today's plain insert runs for neither.
    expect(boardInserts()).toEqual([]);
  });

  it("an unreadable tier writes nothing on first save: it throws before any statement (Phase 25)", async () => {
    readDisplayNamePreference.mockResolvedValue("Salt Line");
    // What the server's reader hands back when the record can't be read: the free answer, marked unreadable.
    accountRecordIs(null, { unreadable: true });
    await expect(saveModel(null, "Salt Fish", DESIGN)).rejects.toThrow(TIER_UNREADABLE_MESSAGE);
    expect(fake.state.statements).toEqual([]);
    expect(readDisplayNamePreference).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("saves over a board that already has a home with no name, and never reads the name", async () => {
    const result = await saveModel(BOARD_ID, "Salt Fish", DESIGN);
    expect(result).toEqual({ ok: true, id: BOARD_ID, shop: "private" });
    expect(boardUpdates()).toHaveLength(1);
    expect(readDisplayNamePreference).not.toHaveBeenCalled();
  });

  it("saving over a board that already has a home never asks for the account's tier, even when it can't be read (Phase 25)", async () => {
    accountRecordIs(null, { unreadable: true });
    const result = await saveModel(BOARD_ID, "Salt Fish", DESIGN);
    expect(result).toEqual({ ok: true, id: BOARD_ID, shop: "private" });
    expect(boardUpdates()).toHaveLength(1);
    expect(boardUpdates()[0]).not.toHaveProperty("isPublic");
    expect(resolveEntitlements).not.toHaveBeenCalled();
  });

  it("still answers blocked-name first, with no statement run", async () => {
    const result = await saveModel(null, "Sh1t Stick", DESIGN);
    expect(result).toEqual({ ok: false, reason: "blocked-name" });
    expect(fake.state.statements).toEqual([]);
  });
});

describe("duplicateModel without a display name (quick 261215-s5k, R2)", () => {
  it("refuses a free shaper's copy with no display name and writes nothing", async () => {
    const result = await duplicateModel(BOARD_ID);
    expect(result).toEqual({ saved: false, reason: "no-display-name" });
    expect(boardInserts()).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(readDisplayNamePreference).toHaveBeenCalledWith(SHAPER);
  });

  it("saves the copy public, exactly as before, once the shaper has a name", async () => {
    readDisplayNamePreference.mockResolvedValue("Salt Line");
    const result = await duplicateModel(BOARD_ID);
    expect(result).toEqual({ id: NEW_ID, saved: true });
    expect(boardInserts()).toHaveLength(1);
    expect(boardInserts()[0]).toMatchObject({ clerkUserId: SHAPER, isPublic: true, locked: false });
  });

  it("saves a Pro shaper's copy private without a name, and never reads the name", async () => {
    accountRecordIs(HIGH);
    const result = await duplicateModel(BOARD_ID);
    expect(result).toEqual({ id: NEW_ID, saved: true });
    expect(boardInserts()[0]).toMatchObject({ isPublic: false });
    expect(readDisplayNamePreference).not.toHaveBeenCalled();
  });

  it("a hand-set Pro mark with no account record gives a public copy (Phase 25)", async () => {
    session.sessionClaims = OLD_HAND_SET_MARK;
    accountRecordIs(null);
    readDisplayNamePreference.mockResolvedValue("Salt Line");
    const result = await duplicateModel(BOARD_ID);
    expect(result).toEqual({ id: NEW_ID, saved: true });
    expect(boardInserts()).toHaveLength(1);
    expect(boardInserts()[0]).toMatchObject({ isPublic: true });
    expect(revalidatePath).toHaveBeenCalledWith("/shop");
  });

  it("with the new tiers switched on, a low-tier shaper's copy starts public and only the high tier's starts private (D-16)", async () => {
    // Phase 28: with the tiers on, each copy is counted and written by the guarded insert, with an id made on the
    // server. Both shapers here have room on the rack, so what this case proves is unchanged: who starts public.
    readDisplayNamePreference.mockResolvedValue("Salt Line");
    accountRecordIs(LOW, { mode: "on" });
    const low = await duplicateModel(BOARD_ID);
    expect(low).toMatchObject({ saved: true });
    accountRecordIs(HIGH, { mode: "on" });
    const high = await duplicateModel(BOARD_ID);
    expect(high).toMatchObject({ saved: true });
    // The row each copy wrote is public or private by the tier alone, under the id the page was given.
    expect(guardedBoardInserts()).toEqual([
      { id: (low as { id: string }).id, owner: SHAPER, isPublic: true },
      { id: (high as { id: string }).id, owner: SHAPER, isPublic: false },
    ]);
    expect((low as { id: string }).id).not.toBe((high as { id: string }).id);
    // Today's plain insert runs for neither.
    expect(boardInserts()).toEqual([]);
  });

  it("an unreadable tier writes nothing on a copy: it throws before the insert (Phase 25)", async () => {
    readDisplayNamePreference.mockResolvedValue("Salt Line");
    // What the server's reader hands back when the record can't be read: the free answer, marked unreadable.
    accountRecordIs(null, { unreadable: true });
    await expect(duplicateModel(BOARD_ID)).rejects.toThrow(TIER_UNREADABLE_MESSAGE);
    expect(boardInserts()).toEqual([]);
    // Only the copy's own source was read: nothing was inserted, updated or deleted.
    expect(fake.state.statements.map((calls) => calls[0].method)).toEqual(["select"]);
    expect(readDisplayNamePreference).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("setModelPublic without a display name (quick 261215-s5k, R2)", () => {
  it("refuses Make public with no display name and updates nothing", async () => {
    const result = await setModelPublic(BOARD_ID, true);
    expect(result).toEqual({ ok: false, reason: "no-display-name" });
    expect(boardUpdates()).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("makes the board public, exactly as before, once the shaper has a name", async () => {
    readDisplayNamePreference.mockResolvedValue("Salt Line");
    const result = await setModelPublic(BOARD_ID, true);
    expect(result).toEqual({ ok: true });
    expect(boardUpdates()).toEqual([{ isPublic: true }]);
  });

  it("makes a Pro shaper's board private with no name, and never reads the name", async () => {
    accountRecordIs(HIGH);
    const result = await setModelPublic(BOARD_ID, false);
    expect(result).toEqual({ ok: true });
    expect(boardUpdates()).toEqual([{ isPublic: false }]);
    expect(readDisplayNamePreference).not.toHaveBeenCalled();
  });

  it("refuses Make private for an account with no record, even when its session carries the old hand-set Pro mark (Phase 25)", async () => {
    session.sessionClaims = OLD_HAND_SET_MARK;
    accountRecordIs(null);
    const result = await setModelPublic(BOARD_ID, false);
    expect(result).toEqual({ ok: false, reason: "not-premium" });
    expect(fake.state.statements).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("does not decide Make private when the account's record can't be read: it throws and writes nothing (Phase 25)", async () => {
    accountRecordIs(null, { unreadable: true });
    await expect(setModelPublic(BOARD_ID, false)).rejects.toThrow(TIER_UNREADABLE_MESSAGE);
    expect(fake.state.statements).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("making a board public never asks for the account's tier (Phase 25)", async () => {
    readDisplayNamePreference.mockResolvedValue("Salt Line");
    await setModelPublic(BOARD_ID, true);
    expect(resolveEntitlements).not.toHaveBeenCalled();
  });

  it("still answers blocked-name first for a board whose own name the Shop can't show", async () => {
    fake.state.respond = (calls) => {
      const fields = calls[0].method === "select" ? Object.keys(calls[0].args[0] as object).sort().join(",") : "";
      return fields === "name" ? [{ name: "Sh1t Stick" }] : respond(calls);
    };
    const result = await setModelPublic(BOARD_ID, true);
    expect(result).toEqual({ ok: false, reason: "blocked-name" });
    expect(boardUpdates()).toEqual([]);
  });
});

/** A source file with its comments cut out, so a pin reads code and never a sentence about it. */
function codeOf(file: string): string {
  const text = readFileSync(join(process.cwd(), file), "utf8");
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

describe("the browser opens the Pick a display name box on the server's refusal (quick 261215-s5k, R3)", () => {
  it("the design store asks the community provider before it throws NoDisplayNameError", () => {
    const store = codeOf("components/design/design-store.tsx");
    expect(store).toContain('"no-display-name"');
    const asks = store.indexOf("askForDisplayName()");
    const throws = store.indexOf("throw new NoDisplayNameError()");
    expect(asks).toBeGreaterThan(-1);
    expect(throws).toBeGreaterThan(asks);
  });

  it("the dialog passes the server's ask into the ask rule", () => {
    const dialog = codeOf("components/community/display-name-dialog.tsx");
    expect(dialog).toMatch(/shouldAskDisplayName\([\s\S]*askedByServer/);
  });
});

describe("the screens answer the refusal (quick 261215-s5k, R3)", () => {
  it("the rack opens the name box from Duplicate, the Make public tick and the Make public confirm", () => {
    const rack = codeOf("components/setup/board-rack.tsx");
    expect(rack).toMatch(/const\s*\{\s*askForDisplayName\s*\}\s*=\s*useCommunity\(\)/);
    const handler = (name: string) => {
      const start = rack.indexOf(`const ${name} = `);
      expect(start, `${name} not found`).toBeGreaterThanOrEqual(0);
      const next = rack.indexOf("\n  const ", start + 10);
      return rack.slice(start, next === -1 ? undefined : next);
    };
    for (const name of ["handleDuplicate", "handleTogglePublic", "handleMakePublicConfirm"]) {
      const text = handler(name);
      expect(text, name).toContain('"no-display-name"');
      expect(text, name).toContain("askForDisplayName()");
    }
    // The confirm closes first so only one modal dialog is open.
    const confirm = handler("handleMakePublicConfirm");
    expect(confirm.indexOf("setMakingPublic(null);\n        askForDisplayName()")).toBeGreaterThan(-1);
  });

  it("the Save button keeps the name of a refused first save and runs it again once a name is in", () => {
    const button = codeOf("components/design/save-button.tsx");
    expect(button).toMatch(/error instanceof NoDisplayNameError\)\s*resumeSaveAfterName\.current\s*=\s*name/);
    expect(button).toMatch(/displayName\s*!==\s*null\s*&&\s*!askedByServer\s*&&\s*waiting\s*!==\s*null/);
  });
});

/**
 * Phase 27 (D-28, second review CR-01): a design screen says "Private" from what the browser last remembered, so every save
 * of a saved board answers where that board stands now, read from the row the update itself wrote.
 */
describe("saveModel's answer for a saved board says where it stands in the Shop (Phase 27, D-28)", () => {
  /** The update writes this row; with `null` it matches nothing and the lock read answers. */
  function savedRowIs(row: { isPublic: boolean; hiddenAt: Date | null } | null, options: { locked?: boolean } = {}) {
    fake.state.respond = (calls) => {
      const [first] = calls;
      if (first.method === "update") return row === null ? [] : [{ id: BOARD_ID, ...row }];
      if (first.method === "select" && options.locked) return [{ locked: true }];
      return respond(calls);
    };
  }

  it.each([
    ["public", { isPublic: true, hiddenAt: null }],
    ["private", { isPublic: false, hiddenAt: null }],
    ["hidden", { isPublic: true, hiddenAt: new Date("2026-12-13T12:00:00Z") }],
  ] as const)("answers %s from the row the update wrote, with no second statement", async (shop, row) => {
    savedRowIs(row);
    expect(await saveModel(BOARD_ID, "Salt Fish", DESIGN)).toEqual({ ok: true, id: BOARD_ID, shop });
    expect(fake.state.statements).toHaveLength(1);
    const returned = fake.state.statements[0].find((call) => call.method === "returning")?.args[0];
    expect(Object.keys(returned as object).sort()).toEqual(["hiddenAt", "id", "isPublic"]);
    expect(boardUpdates()[0]).not.toHaveProperty("isPublic");
    expect(boardUpdates()[0]).not.toHaveProperty("hiddenAt");
  });

  it("says nothing about the Shop when the board is locked and nothing was written", async () => {
    savedRowIs(null, { locked: true });
    expect(await saveModel(BOARD_ID, "Salt Fish", DESIGN)).toStrictEqual({ ok: true, id: BOARD_ID, locked: true });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { userPreferences } from "@/lib/db/schema";
import { entitlementsFor, type AccountRecord, type Entitlements, type SwitchMode } from "@/lib/entitlements/reader";
import { brandWriteAllowed } from "./brand-write";

/**
 * Who may save a brand (Phase 19, D-05; Phase 25, SRV-02): a signed-in account whose tier has branding, decided by the
 * one reader over the account's own record. Two halves:
 *
 * - the gate itself, `brandWriteAllowed`, fed the REAL reader's answer over a record each case names;
 * - the three brand actions, against a fake session and a fake database, so nothing here dials Neon or Clerk. The
 *   reader's server wrapper is mocked so each case says what the account's record holds (or that it could not be read);
 *   the answer itself is still built by the real reader over the real tier table.
 */

const session = vi.hoisted(() => ({ userId: null as string | null, sessionClaims: null as unknown }));
vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(async () => ({ userId: session.userId, sessionClaims: session.sessionClaims })),
}));

/** The request's cookies: only the brand stand-in's save switch ever reads them here. */
const cookieJar = vi.hoisted(() => ({ values: {} as Record<string, string>, opened: 0 }));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => {
    cookieJar.opened += 1;
    return {
      get: (name: string) => (name in cookieJar.values ? { name, value: cookieJar.values[name] } : undefined),
    };
  }),
}));

const resolveEntitlements = vi.hoisted(() => vi.fn());
vi.mock("@/lib/entitlements-server", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/entitlements-server")>();
  // The actions ask requireEntitlements. Its stop on an unreadable record is the real one (`entitlementsOrThrow`); only
  // where the answer comes from is the fake.
  return { ...real, resolveEntitlements, requireEntitlements: async () => real.entitlementsOrThrow(await resolveEntitlements()) };
});

type Call = { method: string; args: unknown[] };
const fake = vi.hoisted(() => {
  const state = { statements: [] as Call[][] };
  /** A chain whose every method records its call and returns itself; awaiting it resolves with nothing. */
  function chain(first: Call): unknown {
    const calls = [first];
    state.statements.push(calls);
    const proxy: unknown = new Proxy(
      {},
      {
        get(_, prop) {
          if (prop === "then") return (resolve: (v: unknown) => void) => resolve(undefined);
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
  };
  return { state, db };
});
vi.mock("@/lib/db/client", () => ({ db: fake.db }));

const { saveBrandLogo, saveBrandPreference, saveBrandWallLogo } = await import("@/app/actions/brand");
const { TIER_UNREADABLE_MESSAGE } = await import("@/lib/entitlements-server");

const NOW = new Date("2026-12-21T12:00:00.000Z");
const HIGH: AccountRecord = { grantTier: "high", grantEndsAt: null };
const LOW: AccountRecord = { grantTier: "low", grantEndsAt: null };
/** A high-tier grant that ended a day ago. */
const ENDED: AccountRecord = { grantTier: "high", grantEndsAt: new Date(NOW.getTime() - 24 * 60 * 60 * 1000) };

/** The real reader's answer for an account with this record. */
function tierOf(record: AccountRecord | null, mode: SwitchMode = "off"): Entitlements {
  // Each case here plays a signed-in shaper; whether a caller is signed in at all is the gate's own first question.
  return entitlementsFor({ record, mode, signedIn: true, view: null, now: NOW });
}

describe("brandWriteAllowed — the brand actions' gate: signed in AND a tier with branding (D-05, T-19-21; Phase 25, SRV-02)", () => {
  it("refuses a signed-out caller whatever the entitlements say", () => {
    expect(brandWriteAllowed({ userId: null, entitlements: tierOf(HIGH) })).toBe(false);
    expect(brandWriteAllowed({ userId: null, entitlements: tierOf(HIGH, "on") })).toBe(false);
    expect(brandWriteAllowed({ userId: null, entitlements: tierOf(null) })).toBe(false);
  });

  it("refuses a signed-in account whose tier has no branding: no record, the low tier, or a grant that has ended", () => {
    // No record at all: today's free account, and a free account under the new tiers.
    expect(brandWriteAllowed({ userId: "user_test_shaper", entitlements: tierOf(null) })).toBe(false);
    expect(brandWriteAllowed({ userId: "user_test_shaper", entitlements: tierOf(null, "on") })).toBe(false);
    // The low tier never has branding: not on today's site (only a high-tier record is today's Pro), not under the tiers.
    expect(brandWriteAllowed({ userId: "user_test_shaper", entitlements: tierOf(LOW) })).toBe(false);
    expect(brandWriteAllowed({ userId: "user_test_shaper", entitlements: tierOf(LOW, "on") })).toBe(false);
    // A high-tier grant whose end date has passed is a free account again.
    expect(brandWriteAllowed({ userId: "user_test_shaper", entitlements: tierOf(ENDED) })).toBe(false);
    expect(brandWriteAllowed({ userId: "user_test_shaper", entitlements: tierOf(ENDED, "on") })).toBe(false);
  });

  it("allows a signed-in account whose record holds the high tier, on today's site and under the new tiers", () => {
    expect(brandWriteAllowed({ userId: "user_test_shaper", entitlements: tierOf(HIGH) })).toBe(true);
    expect(brandWriteAllowed({ userId: "user_test_shaper", entitlements: tierOf(HIGH, "on") })).toBe(true);
  });

  it("asks for branding and nothing else", () => {
    const asked: string[] = [];
    const entitlements = { has: (feature: string) => (asked.push(feature), feature === "branding") };
    expect(brandWriteAllowed({ userId: "user_test_shaper", entitlements })).toBe(true);
    expect(asked).toEqual(["branding"]);
  });
});

const SHAPER = "user_test_shaper";
/** The old Pro mark, as it was set by hand in Clerk. Since Phase 25 it decides nothing: only the account's record does. */
const OLD_HAND_SET_MARK = { metadata: { plan: "pro" } };

function accountRecordIs(record: AccountRecord | null, options: { unreadable?: boolean; mode?: SwitchMode } = {}) {
  resolveEntitlements.mockResolvedValue({
    userId: session.userId,
    unreadable: options.unreadable ?? false,
    view: null,
    // Each case here plays a signed-in shaper.
    entitlements: entitlementsFor({ record, mode: options.mode ?? "off", signedIn: true, view: null, now: new Date() }),
  });
}

/** The three brand saves, each with a payload its own parser accepts, and one column that payload writes. */
const SAVES = [
  { name: "saveBrandLogo", run: () => saveBrandLogo(null), column: "brandLogo" },
  { name: "saveBrandWallLogo", run: () => saveBrandWallLogo(null), column: "brandWallLogo" },
  { name: "saveBrandPreference", run: () => saveBrandPreference({ phone: "555 0100" }), column: "brandPhone" },
] as const;

/** The values of every row written to the settings table, in order. */
const brandWrites = () =>
  fake.state.statements
    .filter((calls) => calls[0].method === "insert" && calls[0].args[0] === userPreferences)
    .map((calls) => calls.find((call) => call.method === "values")?.args[0] as Record<string, unknown>);

describe("the three brand saves ask the account's tier before they write (Phase 25, SRV-02)", () => {
  beforeEach(() => {
    session.userId = SHAPER;
    session.sessionClaims = null;
    cookieJar.values = {};
    cookieJar.opened = 0;
    fake.state.statements.length = 0;
    resolveEntitlements.mockReset();
    accountRecordIs(null);
    vi.unstubAllEnvs();
  });

  for (const save of SAVES) {
    describe(save.name, () => {
      it("saves for an account whose record holds the high tier: one write, to the shaper's own row", async () => {
        accountRecordIs(HIGH);
        expect(await save.run()).toEqual({ saved: true });
        expect(fake.state.statements).toHaveLength(1);
        expect(brandWrites()).toHaveLength(1);
        expect(brandWrites()[0]).toMatchObject({ clerkUserId: SHAPER });
        expect(brandWrites()[0]).toHaveProperty(save.column);
      });

      it("still saves for the high tier with the new tiers switched on", async () => {
        accountRecordIs(HIGH, { mode: "on" });
        expect(await save.run()).toEqual({ saved: true });
        expect(brandWrites()).toHaveLength(1);
      });

      it("answers locked and writes nothing for an account with no record", async () => {
        accountRecordIs(null);
        expect(await save.run()).toEqual({ saved: false, reason: "locked" });
        expect(fake.state.statements).toEqual([]);
      });

      it("a hand-set Pro mark with no account record unlocks nothing: the save answers locked and writes nothing", async () => {
        session.sessionClaims = OLD_HAND_SET_MARK;
        accountRecordIs(null);
        expect(await save.run()).toEqual({ saved: false, reason: "locked" });
        expect(fake.state.statements).toEqual([]);
      });

      it("answers locked for the low tier with the new tiers switched on", async () => {
        accountRecordIs(LOW, { mode: "on" });
        expect(await save.run()).toEqual({ saved: false, reason: "locked" });
        expect(fake.state.statements).toEqual([]);
      });

      it("an unreadable tier writes nothing: the save throws before any statement, and is not answered as locked", async () => {
        // What the server's reader hands back when the record can't be read: the free answer, marked unreadable.
        accountRecordIs(null, { unreadable: true });
        await expect(save.run()).rejects.toThrow(TIER_UNREADABLE_MESSAGE);
        expect(fake.state.statements).toEqual([]);
      });

      it("signed out, nothing is written and the account's tier is never asked", async () => {
        session.userId = null;
        expect(await save.run()).toEqual({ saved: false, reason: "signed-out" });
        expect(fake.state.statements).toEqual([]);
        expect(resolveEntitlements).not.toHaveBeenCalled();
        // With the stand-in off the request's cookies are never even opened.
        expect(cookieJar.opened).toBe(0);
      });

      it("the browser suite's practice path is unchanged: signed out with the stand-in on, the save lands, fails or is declined by its cookie alone, and nothing is written", async () => {
        session.userId = null;
        vi.stubEnv("SHAPER_BRAND_STAND_IN", "1");
        expect(await save.run()).toEqual({ saved: true });
        cookieJar.values = { "shaper-brand-stand-in-save": "refuse" };
        expect(await save.run()).toEqual({ saved: false, reason: "locked" });
        cookieJar.values = { "shaper-brand-stand-in-save": "fail" };
        await expect(save.run()).rejects.toThrow("the stand-in's brand save failed on purpose");
        expect(fake.state.statements).toEqual([]);
        expect(resolveEntitlements).not.toHaveBeenCalled();
      });
    });
  }
});

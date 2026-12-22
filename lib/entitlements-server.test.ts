import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BRAND_STAND_IN_COOKIE } from "@/lib/brand/brand-stand-in";
import { TIER_VIEW_COOKIE, type AccountRecord } from "@/lib/entitlements/reader";
import { FEATURE_IDS, LIMITS, TODAY_PRO_FEATURES } from "@/lib/entitlements/tier-table";

/**
 * Phase 25 (SRV-02): the runtime proof for the server's one way to ask what an account may do. Clerk's session, the
 * request's cookies and the account record's read are all fakes, so nothing dials Clerk or Neon; the reader and the
 * tier table underneath are the real ones. Each case sets who is asking, what the record holds, which cookies the
 * browser sent and what the server's settings say.
 *
 * The case that matters most is the first: a session that still carries the Pro mark someone set by hand in Clerk, on
 * an account with no record, is a free account. The mark turns nothing on.
 */

const SHAPER = "user_shaper_25";
const HIGH: AccountRecord = { grantTier: "high", grantEndsAt: null };
/** The mark the founder used to set by hand in Clerk's dashboard, as the session token carries it. */
const OLD_PRO_MARK = { metadata: { plan: "pro" } };

const session = vi.hoisted(() => ({ userId: null as string | null, sessionClaims: null as unknown }));
vi.mock("@clerk/nextjs/server", () => ({
  auth: vi.fn(async () => ({ userId: session.userId, sessionClaims: session.sessionClaims })),
}));

/** The cookies this request's browser sent, by name. */
const jar = vi.hoisted(() => ({ values: {} as Record<string, string> }));
const cookies = vi.hoisted(() =>
  vi.fn(async () => ({
    get: (name: string) => (Object.hasOwn(jar.values, name) ? { name, value: jar.values[name] } : undefined),
  })),
);
vi.mock("next/headers", () => ({ cookies }));

/** The account record's one read; each case sets what it answers. */
const readAccountEntitlement = vi.hoisted(() => vi.fn<(clerkId: string) => Promise<AccountRecord | null>>(async () => null));
vi.mock("@/lib/db/queries", () => ({ readAccountEntitlement }));

const {
  TIER_UNREADABLE_MESSAGE,
  entitlementsOrThrow,
  ownerEntitlements,
  requireEntitlements,
  resolveEntitlements,
  resolveEntitlementsHandoff,
  resolveEntitlementsNow,
  standInEntitlements,
} = await import("@/lib/entitlements-server");

const NEW_LOCK_FEATURES = FEATURE_IDS.filter((feature) => !(TODAY_PRO_FEATURES as readonly string[]).includes(feature));

/** The server's settings for one case. Anything not named is unset, as on the live site today. */
function settings(values: { nodeEnv?: string; live?: string; vercelEnv?: string; picker?: string; brandStandIn?: string }) {
  vi.stubEnv("NODE_ENV", values.nodeEnv ?? "development");
  vi.stubEnv("SHAPER_TIERS_LIVE", values.live);
  vi.stubEnv("VERCEL_ENV", values.vercelEnv);
  vi.stubEnv("SHAPER_TIER_PICKER", values.picker);
  vi.stubEnv("SHAPER_BRAND_STAND_IN", values.brandStandIn);
}

let errorLog: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  session.userId = SHAPER;
  session.sessionClaims = null;
  jar.values = {};
  cookies.mockClear();
  readAccountEntitlement.mockReset();
  readAccountEntitlement.mockResolvedValue(null);
  settings({});
  errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  errorLog.mockRestore();
});

describe("a Pro mark set by hand in Clerk turns nothing on (SRV-02, T-25-01)", () => {
  it("a signed-in session carrying the old Pro mark, on an account with no record, is a free account", async () => {
    session.sessionClaims = OLD_PRO_MARK;
    const { entitlements, unreadable, userId } = await resolveEntitlementsNow();
    expect(userId).toBe(SHAPER);
    expect(unreadable).toBe(false);
    expect(entitlements.tier).toBe("free");
    expect(entitlements.has("private-by-default")).toBe(false);
    expect(entitlements.has("branding")).toBe(false);
    for (const feature of TODAY_PRO_FEATURES) expect(entitlements.has(feature), feature).toBe(false);
  });

  it("the same mark changes nothing with the new tiers on either", async () => {
    settings({ live: "1" });
    session.sessionClaims = OLD_PRO_MARK;
    const { entitlements } = await resolveEntitlementsNow();
    expect(entitlements.tier).toBe("free");
    expect(FEATURE_IDS.filter((feature) => entitlements.has(feature))).toEqual([]);
  });
});

describe("a signed-in shaper is answered from their own record", () => {
  it("a record on the high tier has today's Pro features, and the record was read once, with the session's own id", async () => {
    readAccountEntitlement.mockResolvedValue(HIGH);
    const { entitlements } = await resolveEntitlementsNow();
    expect(entitlements.tier).toBe("high");
    expect(entitlements.has("private-by-default")).toBe(true);
    expect(entitlements.has("branding")).toBe(true);
    expect(readAccountEntitlement).toHaveBeenCalledTimes(1);
    expect(readAccountEntitlement).toHaveBeenCalledWith(SHAPER);
  });

  it("with the switch off, an account with no record keeps everything that is free today and gains no limit", async () => {
    const { entitlements } = await resolveEntitlementsNow();
    expect(entitlements.live).toBe(false);
    for (const feature of NEW_LOCK_FEATURES) expect(entitlements.has(feature), feature).toBe(true);
    expect(entitlements.limits).toEqual({ savedBoards: null, privateBoards: 0 });
  });

  it("a record that can't be read is reported as unreadable, never as a quiet free answer, and the log names nobody", async () => {
    readAccountEntitlement.mockRejectedValue(new Error(`Failed query: select ...\nparams: ["${SHAPER}"]`));
    const resolved = await resolveEntitlementsNow();
    expect(resolved.unreadable).toBe(true);
    expect(resolved.entitlements.tier).toBe("free");
    expect(resolved.entitlements.has("private-boards")).toBe(false);
    expect(errorLog).toHaveBeenCalledTimes(1);
    const logged = errorLog.mock.calls[0];
    expect(logged).toHaveLength(1);
    expect(typeof logged[0]).toBe("string");
    expect(String(logged[0])).not.toContain(SHAPER);
    expect(String(logged[0])).not.toContain("Failed query");
  });

  it("what a write says when the record can't be read is one plain sentence", () => {
    expect(TIER_UNREADABLE_MESSAGE).toBe("Couldn't check your account just now. Try again.");
  });
});

describe("requireEntitlements: the way a check that writes asks (review WR-04)", () => {
  it("answers the account's entitlements when its record was read", async () => {
    readAccountEntitlement.mockResolvedValue(HIGH);
    const entitlements = await requireEntitlements();
    expect(entitlements.tier).toBe("high");
    expect(entitlements.has("private-by-default")).toBe(true);
  });

  it("an account with no record is a free account, not an error", async () => {
    const entitlements = await requireEntitlements();
    expect(entitlements.tier).toBe("free");
  });

  it("throws the plain sentence when the record could not be read, so a free answer can never be guessed", async () => {
    readAccountEntitlement.mockRejectedValue(new Error("connection reset"));
    await expect(requireEntitlements()).rejects.toThrow(TIER_UNREADABLE_MESSAGE);
  });

  it("a signed-out visitor is answered free without a throw and without a database read", async () => {
    session.userId = null;
    const entitlements = await requireEntitlements();
    expect(entitlements.tier).toBe("free");
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("entitlementsOrThrow is the one place the unreadable answer turns into a stop", async () => {
    readAccountEntitlement.mockResolvedValue(HIGH);
    const readable = await resolveEntitlementsNow();
    expect(entitlementsOrThrow(readable)).toBe(readable.entitlements);
    expect(() => entitlementsOrThrow({ ...readable, unreadable: true })).toThrow(TIER_UNREADABLE_MESSAGE);
  });
});

describe("a signed-out visitor never touches the database", () => {
  it("is free, and the record is never read", async () => {
    session.userId = null;
    const { entitlements, userId, unreadable } = await resolveEntitlementsNow();
    expect(userId).toBeNull();
    expect(unreadable).toBe(false);
    expect(entitlements.tier).toBe("free");
    expect(entitlements.has("private-boards")).toBe(false);
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("in the browser suite, the brand stand-in's cookie plays a Pro shaper through a pretend record, still never reading the database", async () => {
    session.userId = null;
    settings({ brandStandIn: "1" });
    jar.values = { [BRAND_STAND_IN_COOKIE]: "wide" };
    const { entitlements } = await resolveEntitlementsNow();
    expect(entitlements.tier).toBe("high");
    expect(entitlements.has("private-boards")).toBe(true);
    expect(entitlements.has("branding")).toBe(true);
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it.each([
    ["a brand cookie that names no stand-in brand", { brandStandIn: "1" }, { [BRAND_STAND_IN_COOKIE]: "not-a-brand" }],
    ["no brand cookie at all", { brandStandIn: "1" }, {}],
    ["the stand-in's setting off", {}, { [BRAND_STAND_IN_COOKIE]: "wide" }],
    ["the stand-in's setting the word true", { brandStandIn: "true" }, { [BRAND_STAND_IN_COOKIE]: "wide" }],
  ])("is free with %s", async (_name, env, sent) => {
    session.userId = null;
    settings(env);
    jar.values = sent;
    const { entitlements } = await resolveEntitlementsNow();
    expect(entitlements.tier).toBe("free");
    expect(entitlements.has("branding")).toBe(false);
  });

  it("a signed-in account is never handed the stand-in's pretend record", async () => {
    settings({ brandStandIn: "1" });
    jar.values = { [BRAND_STAND_IN_COOKIE]: "wide" };
    const { entitlements } = await resolveEntitlementsNow();
    expect(entitlements.tier).toBe("free");
    expect(readAccountEntitlement).toHaveBeenCalledTimes(1);
  });
});

describe("the go-live switch (D-01, D-02, D-17)", () => {
  it("set to 1, the tier table decides: a free account meets the new locks and the free counts", async () => {
    settings({ live: "1" });
    const { entitlements } = await resolveEntitlementsNow();
    expect(entitlements.live).toBe(true);
    for (const feature of NEW_LOCK_FEATURES) expect(entitlements.has(feature), feature).toBe(false);
    expect(entitlements.limits).toEqual({ ...LIMITS.free });
  });

  it("set to 1 on a Preview deployment, it is off: Preview reads the real shapers' boards", async () => {
    settings({ live: "1", vercelEnv: "preview" });
    const { entitlements } = await resolveEntitlementsNow();
    expect(entitlements.live).toBe(false);
    for (const feature of NEW_LOCK_FEATURES) expect(entitlements.has(feature), feature).toBe(true);
    expect(entitlements.limits.savedBoards).toBeNull();
  });

  it.each([undefined, "", "0", "true", "TRUE", "yes"])("set to %j, it is off", async (live) => {
    settings({ live });
    expect((await resolveEntitlementsNow()).entitlements.live).toBe(false);
  });
});

describe("the dev picker (D-05, D-07, D-18)", () => {
  it.each([
    ["high", true],
    ["free", false],
  ] as const)("a picked view of %s wins over the account's own record, and the record is never read", async (view, branded) => {
    settings({ picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: view };
    readAccountEntitlement.mockResolvedValue(view === "free" ? HIGH : null);
    const resolved = await resolveEntitlementsNow();
    expect(resolved.view).toBe(view);
    expect(resolved.entitlements.tier).toBe(view);
    expect(resolved.entitlements.live).toBe(true);
    expect(resolved.entitlements.has("branding")).toBe(branded);
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("as the live site is today: a high record is read and answered as today's Pro account, even with the switch set to 1", async () => {
    settings({ picker: "1", live: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "live-today" };
    readAccountEntitlement.mockResolvedValue(HIGH);
    const { entitlements, view } = await resolveEntitlementsNow();
    expect(view).toBe("live-today");
    expect(entitlements.live).toBe(false);
    expect(entitlements.tier).toBe("high");
    expect(entitlements.limits).toEqual({ savedBoards: null, privateBoards: null });
    expect(readAccountEntitlement).toHaveBeenCalledTimes(1);
  });

  it("My own account is no cookie at all: the signed-in account's own record decides, read once, and the page is told no view is picked", async () => {
    settings({ picker: "1", live: "1" });
    readAccountEntitlement.mockResolvedValue(HIGH);
    const resolved = await resolveEntitlementsNow();
    expect(resolved.view).toBeNull();
    expect(resolved.entitlements.tier).toBe("high");
    expect(resolved.entitlements.limits).toEqual({ ...LIMITS.high });
    expect(readAccountEntitlement).toHaveBeenCalledTimes(1);
    expect(readAccountEntitlement).toHaveBeenCalledWith(SHAPER);
    expect((await resolveEntitlementsHandoff()).picker).toEqual({ choice: null, switchOn: true });
  });

  it("a cookie that names no view is no view", async () => {
    settings({ picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "own" };
    readAccountEntitlement.mockResolvedValue(HIGH);
    const resolved = await resolveEntitlementsNow();
    expect(resolved.view).toBeNull();
    expect(resolved.entitlements.tier).toBe("high");
  });

  it("with the picker's setting off, its cookie is ignored and the request's cookies are never opened for it", async () => {
    jar.values = { [TIER_VIEW_COOKIE]: "high" };
    const resolved = await resolveEntitlementsNow();
    expect(resolved.view).toBeNull();
    expect(resolved.entitlements.tier).toBe("free");
    expect(cookies).not.toHaveBeenCalled();
  });

  it("in a production build the picker's cookie is ignored, signed in, and the request's cookies are never opened (T-25-02)", async () => {
    settings({ nodeEnv: "production", picker: "1", brandStandIn: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "high", [BRAND_STAND_IN_COOKIE]: "wide" };
    const resolved = await resolveEntitlementsNow();
    expect(resolved.view).toBeNull();
    expect(resolved.entitlements.tier).toBe("free");
    expect(resolved.entitlements.has("private-boards")).toBe(false);
    expect(cookies).not.toHaveBeenCalled();
    expect((await resolveEntitlementsHandoff()).picker).toBeNull();
  });

  it("in a production build a signed-out visitor carrying both cookies is free, and the cookies are never opened (T-25-02)", async () => {
    session.userId = null;
    settings({ nodeEnv: "production", picker: "1", brandStandIn: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "high", [BRAND_STAND_IN_COOKIE]: "wide" };
    const resolved = await resolveEntitlementsNow();
    expect(resolved.view).toBeNull();
    expect(resolved.entitlements.tier).toBe("free");
    expect(resolved.entitlements.has("branding")).toBe(false);
    expect(cookies).not.toHaveBeenCalled();
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });
});

describe("a stand-in's pretend viewer", () => {
  it("playing a Pro shaper has branding, and playing a free one does not", async () => {
    expect((await standInEntitlements(true)).has("branding")).toBe(true);
    expect((await standInEntitlements(false)).has("branding")).toBe(false);
  });

  it("follows the picker's view when one is in force: a pretend Pro shaper seen as Free has no branding", async () => {
    settings({ picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "free" };
    const entitlements = await standInEntitlements(true);
    expect(entitlements.tier).toBe("free");
    expect(entitlements.has("branding")).toBe(false);
  });

  it("never reads a record", async () => {
    await standInEntitlements(true);
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });
});

describe("another account's tier (the Shop's logo beside a board)", () => {
  it("is worked out from that account's record alone: no cookie is read, so the picker can never change it", () => {
    settings({ picker: "1", brandStandIn: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "free", [BRAND_STAND_IN_COOKIE]: "wide" };
    expect(ownerEntitlements(HIGH).has("shop-logo")).toBe(true);
    expect(ownerEntitlements(null).has("shop-logo")).toBe(false);
    expect(ownerEntitlements({ grantTier: "pro", grantEndsAt: null }).has("shop-logo")).toBe(false);
    expect(cookies).not.toHaveBeenCalled();
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("follows the real switch", () => {
    settings({ live: "1" });
    expect(ownerEntitlements({ grantTier: "low", grantEndsAt: null }).limits).toEqual({ ...LIMITS.low });
  });
});

describe("the handoff to the page", () => {
  it("is plain JSON: it comes back from a round trip unchanged", async () => {
    readAccountEntitlement.mockResolvedValue(HIGH);
    const handoff = await resolveEntitlementsHandoff();
    expect(JSON.parse(JSON.stringify(handoff))).toEqual(handoff);
    expect(handoff.tier).toBe("high");
    expect(handoff.live).toBe(false);
    expect(handoff.unreadable).toBe(false);
    expect(handoff.features).toEqual(FEATURE_IDS);
    expect(handoff.limits).toEqual({ savedBoards: null, privateBoards: null });
  });

  it("carries no picker when the picker is off", async () => {
    expect((await resolveEntitlementsHandoff()).picker).toBeNull();
  });

  it("carries the picked view and the real switch when the picker is on", async () => {
    settings({ picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "low" };
    const handoff = await resolveEntitlementsHandoff();
    expect(handoff.picker).toEqual({ choice: "low", switchOn: false });
    expect(handoff.tier).toBe("low");
    expect(handoff.limits).toEqual({ ...LIMITS.low });
    expect(JSON.parse(JSON.stringify(handoff))).toEqual(handoff);
  });

  it("says so when the record could not be read, and draws the free answer", async () => {
    readAccountEntitlement.mockRejectedValue(new Error("the database is away"));
    const handoff = await resolveEntitlementsHandoff();
    expect(handoff.unreadable).toBe(true);
    expect(handoff.tier).toBe("free");
  });

  it("resolveEntitlements answers the same as resolveEntitlementsNow", async () => {
    readAccountEntitlement.mockResolvedValue(HIGH);
    const remembered = await resolveEntitlements();
    expect(remembered.userId).toBe(SHAPER);
    expect(remembered.entitlements.tier).toBe("high");
  });
});

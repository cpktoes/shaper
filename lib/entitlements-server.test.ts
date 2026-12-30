import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BRAND_STAND_IN_COOKIE } from "@/lib/brand/brand-stand-in";
import { TIER_VIEW_COOKIE, type AccountRecord } from "@/lib/entitlements/reader";
import { FEATURE_IDS, LIMITS, TIER_IDS, TODAY_PRO_FEATURES, tierHas } from "@/lib/entitlements/tier-table";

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

describe("the switch's interim state (Phase 26, D-11): from go-live until charging starts", () => {
  /** What every signed-in shaper has in the interim state: everything in the table except new boards starting private. */
  const INTERIM_FEATURES = FEATURE_IDS.filter((feature) => feature !== "private-by-default");

  it("a signed-in shaper with no record has the four files, private boards, the brand and the Shop logo, with no limit, and new boards still start public", async () => {
    settings({ live: "interim" });
    const { entitlements, unreadable, userId } = await resolveEntitlementsNow();
    expect(userId).toBe(SHAPER);
    expect(unreadable).toBe(false);
    for (const feature of ["step-export", "dxf-export", "long-sheet", "brd-export", "private-boards", "branding", "shop-logo"] as const) {
      expect(entitlements.has(feature), feature).toBe(true);
    }
    expect(entitlements.has("private-by-default")).toBe(false);
    expect(FEATURE_IDS.filter((feature) => entitlements.has(feature))).toEqual(INTERIM_FEATURES);
    expect(entitlements.limits).toEqual({ savedBoards: null, privateBoards: null });
    expect(entitlements.live).toBe(false);
    expect(readAccountEntitlement).toHaveBeenCalledTimes(1);
    expect(readAccountEntitlement).toHaveBeenCalledWith(SHAPER);
  });

  it("the files need no row in the database: a shaper whose record's read answers nothing still has all four", async () => {
    settings({ live: "interim" });
    readAccountEntitlement.mockResolvedValue(null);
    const entitlements = await requireEntitlements();
    for (const feature of ["step-export", "dxf-export", "long-sheet", "brd-export"] as const) expect(entitlements.has(feature), feature).toBe(true);
  });

  it("an account whose record grants the high tier keeps new boards starting private; a low grant and an ended one do not", async () => {
    settings({ live: "interim" });
    readAccountEntitlement.mockResolvedValue(HIGH);
    expect((await resolveEntitlementsNow()).entitlements.has("private-by-default")).toBe(true);
    readAccountEntitlement.mockResolvedValue({ grantTier: "low", grantEndsAt: null });
    expect((await resolveEntitlementsNow()).entitlements.has("private-by-default")).toBe(false);
    readAccountEntitlement.mockResolvedValue({ grantTier: "high", grantEndsAt: new Date(Date.now() - 86_400_000) });
    expect((await resolveEntitlementsNow()).entitlements.has("private-by-default")).toBe(false);
    readAccountEntitlement.mockResolvedValue({ grantTier: "pro", grantEndsAt: null });
    expect((await resolveEntitlementsNow()).entitlements.has("private-by-default")).toBe(false);
  });

  it("a signed-out visitor is exactly today's visitor, Export .brd included, and the database is never read", async () => {
    session.userId = null;
    settings({ live: "interim" });
    const interim = await resolveEntitlementsNow();
    expect(interim.userId).toBeNull();
    expect(interim.unreadable).toBe(false);
    expect(readAccountEntitlement).not.toHaveBeenCalled();
    settings({});
    const off = await resolveEntitlementsNow();
    expect(interim.entitlements.tier).toBe(off.entitlements.tier);
    expect(interim.entitlements.live).toBe(off.entitlements.live);
    for (const feature of FEATURE_IDS) expect(interim.entitlements.has(feature), feature).toBe(off.entitlements.has(feature));
    expect(interim.entitlements.limits).toEqual(off.entitlements.limits);
    expect(interim.entitlements.has("brd-export")).toBe(true);
    for (const feature of TODAY_PRO_FEATURES) expect(interim.entitlements.has(feature), feature).toBe(false);
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("signed in is the session's own account id and nothing the browser sends: a signed-out request carrying every cookie and the old Pro mark gains nothing (T-26-23)", async () => {
    session.userId = null;
    session.sessionClaims = OLD_PRO_MARK;
    // A production build: the picker and the stand-in are dead, so no cookie is even opened.
    settings({ nodeEnv: "production", live: "interim", picker: "1", brandStandIn: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "live-interim", [BRAND_STAND_IN_COOKIE]: "wide", signedIn: "true", "shaper-signed-in": "1" };
    const { entitlements } = await resolveEntitlementsNow();
    expect(entitlements.tier).toBe("free");
    for (const feature of TODAY_PRO_FEATURES) expect(entitlements.has(feature), feature).toBe(false);
    expect(cookies).not.toHaveBeenCalled();
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("the server's wrapper works out signed in from await auth() alone: its source reads no header, no request body and no cookie for it", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync(new URL("./entitlements-server.ts", import.meta.url), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .map((line) => line.replace(/\/\/.*$/, ""))
      .join("\n");
    // Every place signedIn is given a value: false to start, true beside the session's id, true for the dev stand-in.
    // Since Phase 27 (D-11) the answer also carries it to the page, so two more places name it and neither can set it:
    // the answer's own type (`boolean`), and the hand-off passing the answer's value on (`resolved.signedIn`).
    const assigned = [...source.matchAll(/\bsignedIn\s*(?:=|:)\s*([^,;\n}]+)/g)].map((m) => m[1].trim());
    expect(assigned.sort()).toEqual(["boolean", "false", "resolved.signedIn", "true", "true", "true", "true"]);
    expect(source).not.toMatch(/\bheaders\s*\(/);
    expect(source).not.toMatch(/\brequest\b|\bformData\b|\bsearchParams\b/);
  });

  it("in the browser suite, the brand stand-in's signed-out visitor plays a signed-in Pro shaper", async () => {
    session.userId = null;
    settings({ live: "interim", brandStandIn: "1" });
    jar.values = { [BRAND_STAND_IN_COOKIE]: "wide" };
    const { entitlements } = await resolveEntitlementsNow();
    expect(FEATURE_IDS.filter((feature) => entitlements.has(feature))).toEqual(FEATURE_IDS);
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("a record that can't be read is still reported, a write still stops, and what is drawn is what an account with no record has", async () => {
    settings({ live: "interim" });
    readAccountEntitlement.mockRejectedValue(new Error("connection reset"));
    const resolved = await resolveEntitlementsNow();
    expect(resolved.unreadable).toBe(true);
    expect(FEATURE_IDS.filter((feature) => resolved.entitlements.has(feature))).toEqual(INTERIM_FEATURES);
    expect(resolved.entitlements.has("private-by-default")).toBe(false);
    await expect(requireEntitlements()).rejects.toThrow(TIER_UNREADABLE_MESSAGE);
  });

  it("on a Preview deployment the interim setting is off: Preview reads the real shapers' boards (T-26-21)", async () => {
    settings({ live: "interim", vercelEnv: "preview" });
    const { entitlements } = await resolveEntitlementsNow();
    expect(entitlements.tier).toBe("free");
    for (const feature of TODAY_PRO_FEATURES) expect(entitlements.has(feature), feature).toBe(false);
    expect(entitlements.limits).toEqual({ savedBoards: null, privateBoards: 0 });
  });

  it.each(["INTERIM", "Interim", " interim", "interim ", "interim,1", "on"])("the setting typed %j is off, not interim (T-26-20)", async (live) => {
    settings({ live });
    const { entitlements } = await resolveEntitlementsNow();
    expect(entitlements.tier).toBe("free");
    expect(entitlements.has("step-export")).toBe(false);
  });

  it("the old Pro mark still turns nothing on: with the interim setting it is the sign-in that counts, mark or no mark", async () => {
    settings({ live: "interim" });
    session.sessionClaims = OLD_PRO_MARK;
    const marked = await resolveEntitlementsNow();
    session.sessionClaims = null;
    const unmarked = await resolveEntitlementsNow();
    expect(FEATURE_IDS.filter((feature) => marked.entitlements.has(feature))).toEqual(INTERIM_FEATURES);
    expect(FEATURE_IDS.filter((feature) => unmarked.entitlements.has(feature))).toEqual(INTERIM_FEATURES);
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

  it("as the live site will be until charging starts: the real record is read and answered as the interim state, with the switch off", async () => {
    settings({ picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "live-interim" };
    const none = await resolveEntitlementsNow();
    expect(none.view).toBe("live-interim");
    expect(none.entitlements.has("step-export")).toBe(true);
    expect(none.entitlements.has("private-by-default")).toBe(false);
    expect(none.entitlements.limits).toEqual({ savedBoards: null, privateBoards: null });
    expect(readAccountEntitlement).toHaveBeenCalledTimes(1);
    readAccountEntitlement.mockResolvedValue(HIGH);
    expect((await resolveEntitlementsNow()).entitlements.has("private-by-default")).toBe(true);
    const handoff = await resolveEntitlementsHandoff();
    expect(handoff.picker).toEqual({ choice: "live-interim", mode: "off" });
  });

  it("as the live site will be until charging starts, signed out: today's visitor, from the real sign-in", async () => {
    session.userId = null;
    settings({ picker: "1", live: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "live-interim" };
    const { entitlements, view } = await resolveEntitlementsNow();
    expect(view).toBe("live-interim");
    expect(entitlements.tier).toBe("free");
    expect(entitlements.live).toBe(false);
    expect(entitlements.has("brd-export")).toBe(true);
    expect(entitlements.has("step-export")).toBe(false);
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("in a production build the live-interim cookie is ignored: the real switch decides (T-26-24)", async () => {
    settings({ nodeEnv: "production", picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "live-interim" };
    const resolved = await resolveEntitlementsNow();
    expect(resolved.view).toBeNull();
    expect(resolved.entitlements.tier).toBe("free");
    expect(resolved.entitlements.has("step-export")).toBe(false);
    expect(cookies).not.toHaveBeenCalled();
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
    expect((await resolveEntitlementsHandoff()).picker).toEqual({ choice: null, mode: "on" });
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

describe("the dev picker's sixth view: a shaper whose plan can't be read (Phase 28; 27-CONTEXT D-16)", () => {
  const LOWEST = TIER_IDS[0];
  /** What the lowest tier has in the table, and so everything a shaper may be drawn while their record can't be read. */
  const LOWEST_FEATURES = FEATURE_IDS.filter((feature) => tierHas(LOWEST, feature));
  const PAID_FEATURES = FEATURE_IDS.filter((feature) => !tierHas(LOWEST, feature));

  /** The picker on and the view picked, plus any other cookie. */
  function playUnreadable(more: Record<string, string> = {}, env: Parameters<typeof settings>[0] = {}) {
    settings({ picker: "1", ...env });
    jar.values = { [TIER_VIEW_COOKIE]: "unreadable", ...more };
  }

  it("the unreadable view, signed in: the record is reported as unreadable, the shaper is still signed in, and requireEntitlements throws the try-again sentence", async () => {
    playUnreadable();
    readAccountEntitlement.mockResolvedValue(HIGH);
    const resolved = await resolveEntitlementsNow();
    expect(resolved.view).toBe("unreadable");
    expect(resolved.userId).toBe(SHAPER);
    expect(resolved.unreadable).toBe(true);
    expect(resolved.signedIn).toBe(true);
    await expect(requireEntitlements()).rejects.toThrow(TIER_UNREADABLE_MESSAGE);
    expect(() => entitlementsOrThrow(resolved)).toThrow(TIER_UNREADABLE_MESSAGE);
  });

  it("the unreadable view never reads the account's record, and claims no paid feature even for an account whose record is on the high tier", async () => {
    playUnreadable();
    readAccountEntitlement.mockResolvedValue(HIGH);
    const { entitlements } = await resolveEntitlementsNow();
    expect(readAccountEntitlement).not.toHaveBeenCalled();
    expect(entitlements.tier).toBe(LOWEST);
    expect(FEATURE_IDS.filter((feature) => entitlements.has(feature))).toEqual(LOWEST_FEATURES);
    expect(PAID_FEATURES.length).toBeGreaterThan(0);
    for (const feature of PAID_FEATURES) expect(entitlements.has(feature), feature).toBe(false);
  });

  it("the unreadable view answers exactly what a record read that really failed answers once the new rules are on", async () => {
    // The real thing: the switch on, no view, and the database away.
    settings({ live: "1" });
    readAccountEntitlement.mockRejectedValue(new Error("the database is away"));
    const real = await resolveEntitlementsNow();
    const realHandoff = await resolveEntitlementsHandoff();
    const realLog = errorLog.mock.calls.map((call: unknown[]) => call.map(String));
    expect(real.unreadable).toBe(true);

    // The view, on a server whose switch is off and whose database is fine.
    errorLog.mockClear();
    readAccountEntitlement.mockReset();
    readAccountEntitlement.mockResolvedValue(HIGH);
    playUnreadable();
    const played = await resolveEntitlementsNow();
    const playedHandoff = await resolveEntitlementsHandoff();

    expect(played.userId).toBe(real.userId);
    expect(played.unreadable).toBe(real.unreadable);
    expect(played.signedIn).toBe(real.signedIn);
    expect(played.entitlements.tier).toBe(real.entitlements.tier);
    expect(played.entitlements.live).toBe(real.entitlements.live);
    expect(played.entitlements.limits).toEqual(real.entitlements.limits);
    for (const feature of FEATURE_IDS) expect(played.entitlements.has(feature), feature).toBe(real.entitlements.has(feature));
    // The page is handed the same thing, apart from the picker's own row.
    expect({ ...playedHandoff, picker: null }).toEqual({ ...realHandoff, picker: null });
    expect(playedHandoff.picker).toEqual({ choice: "unreadable", mode: "off" });
    // And the server's log says the same one fixed line, naming nobody.
    expect(errorLog.mock.calls.map((call: unknown[]) => call.map(String))).toEqual(realLog);
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("the unreadable view is what it is in every state of the real switch: the view decides, never the setting", async () => {
    for (const live of [undefined, "0", "interim", "1"]) {
      playUnreadable({}, { live });
      const resolved = await resolveEntitlementsNow();
      expect(resolved.unreadable, String(live)).toBe(true);
      expect(resolved.entitlements.live, String(live)).toBe(true);
      expect(FEATURE_IDS.filter((feature) => resolved.entitlements.has(feature)), String(live)).toEqual(LOWEST_FEATURES);
      await expect(requireEntitlements()).rejects.toThrow(TIER_UNREADABLE_MESSAGE);
    }
  });

  it("the unreadable view over the brand stand-in's pretend shaper: signed in, unreadable, and never handed the pretend high record", async () => {
    session.userId = null;
    playUnreadable({ [BRAND_STAND_IN_COOKIE]: "wide" }, { brandStandIn: "1" });
    const resolved = await resolveEntitlementsNow();
    expect(resolved.userId).toBeNull();
    expect(resolved.signedIn).toBe(true);
    expect(resolved.unreadable).toBe(true);
    expect(resolved.entitlements.tier).toBe(LOWEST);
    for (const feature of PAID_FEATURES) expect(resolved.entitlements.has(feature), feature).toBe(false);
    await expect(requireEntitlements()).rejects.toThrow(TIER_UNREADABLE_MESSAGE);
    expect(readAccountEntitlement).not.toHaveBeenCalled();
    // The same stand-in without the view is the pretend Pro shaper it has always been.
    jar.values = { [BRAND_STAND_IN_COOKIE]: "wide" };
    const standIn = await resolveEntitlementsNow();
    expect(standIn.unreadable).toBe(false);
    expect(standIn.entitlements.tier).toBe("high");
  });

  it("a signed-out visitor with the unreadable view is not unreadable: there is no record to fail to read, and nothing throws", async () => {
    session.userId = null;
    playUnreadable();
    const resolved = await resolveEntitlementsNow();
    expect(resolved.view).toBe("unreadable");
    expect(resolved.userId).toBeNull();
    expect(resolved.signedIn).toBe(false);
    expect(resolved.unreadable).toBe(false);
    await expect(requireEntitlements()).resolves.toBeDefined();
    expect((await resolveEntitlementsHandoff()).unreadable).toBe(false);
    expect(readAccountEntitlement).not.toHaveBeenCalled();
    expect(errorLog).not.toHaveBeenCalled();
    // What that visitor is answered is the lowest tier's visitor, no more.
    jar.values = { [TIER_VIEW_COOKIE]: LOWEST };
    const visitor = await resolveEntitlementsNow();
    expect(resolved.entitlements.tier).toBe(visitor.entitlements.tier);
    expect(resolved.entitlements.live).toBe(visitor.entitlements.live);
    expect(resolved.entitlements.limits).toEqual(visitor.entitlements.limits);
    for (const feature of FEATURE_IDS) expect(resolved.entitlements.has(feature), feature).toBe(visitor.entitlements.has(feature));
  });

  it("a signed-out visitor with the unreadable view and a brand cookie that names no brand is still a visitor", async () => {
    session.userId = null;
    playUnreadable({ [BRAND_STAND_IN_COOKIE]: "not-a-brand" }, { brandStandIn: "1" });
    const resolved = await resolveEntitlementsNow();
    expect(resolved.signedIn).toBe(false);
    expect(resolved.unreadable).toBe(false);
  });

  it("in a production build a cookie holding the unreadable view is ignored, signed in: the real record decides and no cookie is opened (T-28-08)", async () => {
    playUnreadable({ [BRAND_STAND_IN_COOKIE]: "wide" }, { nodeEnv: "production", brandStandIn: "1" });
    readAccountEntitlement.mockResolvedValue(HIGH);
    const resolved = await resolveEntitlementsNow();
    expect(resolved.view).toBeNull();
    expect(resolved.unreadable).toBe(false);
    expect(resolved.entitlements.tier).toBe("high");
    expect(readAccountEntitlement).toHaveBeenCalledTimes(1);
    expect(cookies).not.toHaveBeenCalled();
    await expect(requireEntitlements()).resolves.toBeDefined();
    expect((await resolveEntitlementsHandoff()).picker).toBeNull();
    expect(errorLog).not.toHaveBeenCalled();
  });

  it("in a production build a signed-out visitor carrying the unreadable view and the stand-in's cookie is a plain visitor (T-28-08)", async () => {
    session.userId = null;
    playUnreadable({ [BRAND_STAND_IN_COOKIE]: "wide" }, { nodeEnv: "production", brandStandIn: "1", live: "1" });
    const handoff = await resolveEntitlementsHandoff();
    expect(handoff).toMatchObject({ signedIn: false, unreadable: false, tier: LOWEST, picker: null });
    expect(cookies).not.toHaveBeenCalled();
  });

  it.each([undefined, "", "0", "true", " 1"])("with the picker's setting %j the unreadable view's cookie is ignored and never opened", async (picker) => {
    settings({ picker });
    jar.values = { [TIER_VIEW_COOKIE]: "unreadable" };
    readAccountEntitlement.mockResolvedValue(HIGH);
    const resolved = await resolveEntitlementsNow();
    expect(resolved.view).toBeNull();
    expect(resolved.unreadable).toBe(false);
    expect(resolved.entitlements.tier).toBe("high");
    expect(cookies).not.toHaveBeenCalled();
  });

  it("a stand-in's pretend viewer seen through the unreadable view claims no paid feature, pretend Pro or not (T-28-09)", async () => {
    playUnreadable();
    for (const pretendPro of [true, false]) {
      const entitlements = await standInEntitlements(pretendPro);
      expect(FEATURE_IDS.filter((feature) => entitlements.has(feature)), String(pretendPro)).toEqual(LOWEST_FEATURES);
    }
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("another account's tier is never touched by the unreadable view", () => {
    playUnreadable();
    expect(ownerEntitlements(HIGH).has("shop-logo")).toBe(true);
    expect(cookies).not.toHaveBeenCalled();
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

  it("plays a signed-in shaper: in the interim state a pretend free viewer has branding too, and only the pretend Pro one starts boards private", async () => {
    settings({ live: "interim" });
    expect((await standInEntitlements(false)).has("branding")).toBe(true);
    expect((await standInEntitlements(false)).has("private-by-default")).toBe(false);
    expect((await standInEntitlements(true)).has("private-by-default")).toBe(true);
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

  it("an owner with no record has the Shop logo in the interim state, and not with the switch off or on (D-11)", () => {
    // A board's owner is an account, so the owner counts as signed in whoever is looking, signed out included.
    session.userId = null;
    const NO_RECORD: AccountRecord = { grantTier: null, grantEndsAt: null };
    settings({ live: "interim" });
    expect(ownerEntitlements(null).has("shop-logo")).toBe(true);
    expect(ownerEntitlements(NO_RECORD).has("shop-logo")).toBe(true);
    expect(ownerEntitlements({ grantTier: "low", grantEndsAt: null }).has("shop-logo")).toBe(true);
    settings({});
    expect(ownerEntitlements(null).has("shop-logo")).toBe(false);
    expect(ownerEntitlements(NO_RECORD).has("shop-logo")).toBe(false);
    settings({ live: "1" });
    expect(ownerEntitlements(null).has("shop-logo")).toBe(false);
    expect(ownerEntitlements(NO_RECORD).has("shop-logo")).toBe(false);
    // On a Preview the interim setting is off, so the owner's own record decides as today.
    settings({ live: "interim", vercelEnv: "preview" });
    expect(ownerEntitlements(null).has("shop-logo")).toBe(false);
    expect(ownerEntitlements(HIGH).has("shop-logo")).toBe(true);
    expect(cookies).not.toHaveBeenCalled();
    expect(readAccountEntitlement).not.toHaveBeenCalled();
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
    expect(handoff.picker).toEqual({ choice: "low", mode: "off" });
    expect(handoff.tier).toBe("low");
    expect(handoff.limits).toEqual({ ...LIMITS.low });
    expect(JSON.parse(JSON.stringify(handoff))).toEqual(handoff);
  });

  it.each([
    [undefined, "off"],
    ["0", "off"],
    ["interim", "interim"],
    ["1", "on"],
    ["INTERIM", "off"],
  ] as const)("with the setting %j the picker is told the real switch is %s", async (live, mode) => {
    settings({ picker: "1", live });
    expect((await resolveEntitlementsHandoff()).picker).toEqual({ choice: null, mode });
  });

  it("on a Preview the picker is told off, whatever the setting says", async () => {
    settings({ picker: "1", live: "interim", vercelEnv: "preview" });
    expect((await resolveEntitlementsHandoff()).picker).toEqual({ choice: null, mode: "off" });
  });

  it("in the interim state the page is handed every feature except new boards starting private, and no limit", async () => {
    settings({ live: "interim" });
    const handoff = await resolveEntitlementsHandoff();
    expect(handoff.tier).toBe("high");
    expect(handoff.live).toBe(false);
    expect(handoff.features).toEqual(FEATURE_IDS.filter((feature) => feature !== "private-by-default"));
    expect(handoff.limits).toEqual({ savedBoards: null, privateBoards: null });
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

describe("whether the shaper is signed in travels to the page from the server's own answer (Phase 27, D-11, T-27-01)", () => {
  it("a signed-in request hands the page signedIn true", async () => {
    expect((await resolveEntitlementsNow()).signedIn).toBe(true);
    expect((await resolveEntitlementsHandoff()).signedIn).toBe(true);
  });

  it("a signed-out request hands the page signedIn false, and the database is never read", async () => {
    session.userId = null;
    expect((await resolveEntitlementsNow()).signedIn).toBe(false);
    expect((await resolveEntitlementsHandoff()).signedIn).toBe(false);
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it.each([[undefined], ["0"], ["interim"], ["1"]] as const)("with the switch set to %j it is the same true and false", async (live) => {
    settings({ live });
    expect((await resolveEntitlementsHandoff()).signedIn).toBe(true);
    session.userId = null;
    expect((await resolveEntitlementsHandoff()).signedIn).toBe(false);
  });

  it("a signed-in request whose record read fails hands signedIn true beside unreadable true", async () => {
    settings({ live: "1" });
    readAccountEntitlement.mockRejectedValue(new Error("the database is away"));
    const handoff = await resolveEntitlementsHandoff();
    expect(handoff.signedIn).toBe(true);
    expect(handoff.unreadable).toBe(true);
    expect(handoff.live).toBe(true);
  });

  it("nothing the browser sends can set it: a signed-out request carrying every cookie and the old Pro mark is still signed out", async () => {
    session.userId = null;
    session.sessionClaims = OLD_PRO_MARK;
    // A production build: the picker and the stand-in are dead, so no cookie is even opened.
    settings({ nodeEnv: "production", live: "1", picker: "1", brandStandIn: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "high", [BRAND_STAND_IN_COOKIE]: "wide", signedIn: "true", "shaper-signed-in": "1" };
    const handoff = await resolveEntitlementsHandoff();
    expect(handoff.signedIn).toBe(false);
    expect(handoff.tier).toBe("free");
    expect(cookies).not.toHaveBeenCalled();
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("a signed-in account seen through a picked tier is still signed in, though its record is not read", async () => {
    settings({ picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "free" };
    const handoff = await resolveEntitlementsHandoff();
    expect(handoff.signedIn).toBe(true);
    expect(handoff.live).toBe(true);
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("in the browser suite, a tier view alone is a visitor, and the brand stand-in's cookie beside it plays a signed-in shaper", async () => {
    session.userId = null;
    settings({ picker: "1", brandStandIn: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "free" };
    const visitor = await resolveEntitlementsHandoff();
    expect(visitor.signedIn).toBe(false);
    expect(visitor.live).toBe(true);
    jar.values = { [TIER_VIEW_COOKIE]: "free", [BRAND_STAND_IN_COOKIE]: "wide" };
    const shaper = await resolveEntitlementsHandoff();
    expect(shaper.signedIn).toBe(true);
    expect(shaper.tier).toBe("free");
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("in a production build the stand-in's cookie signs nobody in", async () => {
    session.userId = null;
    settings({ nodeEnv: "production", brandStandIn: "1" });
    jar.values = { [BRAND_STAND_IN_COOKIE]: "wide" };
    expect((await resolveEntitlementsHandoff()).signedIn).toBe(false);
  });

  it("the hand-off is still plain JSON with the new field in it", async () => {
    const handoff = await resolveEntitlementsHandoff();
    expect(JSON.parse(JSON.stringify(handoff))).toEqual(handoff);
    expect(Object.keys(handoff).sort()).toEqual(["features", "limits", "live", "picker", "signedIn", "tier", "unreadable"]);
  });
});

/**
 * Phase 30 (plan 30-01): the early users' free month, end to end through the server's own answer. The record's read is
 * the same fake every case above uses; the reader, the one rule for the dates and the tier table underneath are the
 * real ones. The clock is set, so every date below is typed once and checked exactly.
 */
describe("an early user's free month, in the server's own answer (Phase 30, D-01, D-05, D-21)", () => {
  /** The launch moment on the record, the moment the cases ask at (ten days in), and the two ends worked out from it. */
  const LAUNCH = new Date("2027-01-20T17:00:00.000Z");
  const TEN_DAYS_IN = new Date("2027-01-30T17:00:00.000Z");
  const FREE_UNTIL = new Date("2027-02-20T17:00:00.000Z");
  const HALF_PRICE_UNTIL = new Date("2027-03-21T17:00:00.000Z");

  /** An early user's record: no grant, no paid plan, and the launch moment. */
  const EARLY: AccountRecord = { grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCH };
  /** The same account before this plan: the same record with no launch moment on it. */
  const NOT_EARLY: AccountRecord = { grantTier: null, grantEndsAt: null };
  /** The site owner's row as the move writes it (the top tier, no end date), holding the launch moment too. */
  const OWNER: AccountRecord = { grantTier: "high", grantEndsAt: null, foundingLaunchAt: LAUNCH };

  const featuresOf = (entitlements: { has(feature: (typeof FEATURE_IDS)[number]): boolean }) => FEATURE_IDS.filter((feature) => entitlements.has(feature));

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: TEN_DAYS_IN });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("the one path: a signed-in shaper whose record holds a launch moment ten days old, the switch on, is on the low tier with both ends named", async () => {
    settings({ live: "1" });
    readAccountEntitlement.mockResolvedValue(EARLY);
    const resolved = await resolveEntitlementsNow();
    expect(resolved.userId).toBe(SHAPER);
    expect(resolved.signedIn).toBe(true);
    expect(resolved.unreadable).toBe(false);
    expect(resolved.entitlements.tier).toBe("low");
    expect(resolved.entitlements.live).toBe(true);
    expect(featuresOf(resolved.entitlements)).toEqual(FEATURE_IDS.filter((feature) => tierHas("low", feature)));
    expect(resolved.entitlements.limits).toEqual({ ...LIMITS.low });
    expect(resolved.early).toEqual({ freeUntil: FREE_UNTIL, halfPriceUntil: HALF_PRICE_UNTIL, halfPriceEndedAt: null, freeMonthEnds: FREE_UNTIL, firstPaymentAt: null });
    // One calendar month after the moment, and sixty days of 24 hours after it.
    expect(resolved.early?.freeUntil?.toISOString()).toBe("2027-02-20T17:00:00.000Z");
    expect(resolved.early!.halfPriceUntil!.getTime() - LAUNCH.getTime()).toBe(60 * 24 * 60 * 60 * 1000);
    expect(resolved.heldForGood).toBe(false);
    expect(readAccountEntitlement).toHaveBeenCalledTimes(1);
    expect(readAccountEntitlement).toHaveBeenCalledWith(SHAPER);
  });

  it("a check that writes sees the same plan: requireEntitlements answers the low tier for that shaper", async () => {
    settings({ live: "1" });
    readAccountEntitlement.mockResolvedValue(EARLY);
    expect((await requireEntitlements()).tier).toBe("low");
  });

  it("it is the same in a production build, where no cookie is ever opened", async () => {
    settings({ nodeEnv: "production", live: "1", picker: "1", brandStandIn: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "free" };
    readAccountEntitlement.mockResolvedValue(EARLY);
    const resolved = await resolveEntitlementsNow();
    expect(resolved.entitlements.tier).toBe("low");
    expect(resolved.early?.freeUntil).toEqual(FREE_UNTIL);
    expect(cookies).not.toHaveBeenCalled();
  });

  it("one second before the free month's end the answer is the low tier; at the end moment it is free, and half price is still open", async () => {
    settings({ live: "1" });
    readAccountEntitlement.mockResolvedValue(EARLY);
    vi.setSystemTime(new Date(FREE_UNTIL.getTime() - 1000));
    const before = await resolveEntitlementsNow();
    expect(before.entitlements.tier).toBe("low");
    expect(before.early?.freeUntil).toEqual(FREE_UNTIL);
    vi.setSystemTime(FREE_UNTIL);
    const atTheEnd = await resolveEntitlementsNow();
    expect(atTheEnd.entitlements.tier).toBe("free");
    expect(atTheEnd.early).toEqual({ freeUntil: null, halfPriceUntil: HALF_PRICE_UNTIL, halfPriceEndedAt: null, freeMonthEnds: null, firstPaymentAt: null });
  });

  it("at the 60 days' end the standing says they are over and names the day they ended", async () => {
    settings({ live: "1" });
    readAccountEntitlement.mockResolvedValue(EARLY);
    vi.setSystemTime(new Date(HALF_PRICE_UNTIL.getTime() - 1000));
    expect((await resolveEntitlementsNow()).early).toEqual({ freeUntil: null, halfPriceUntil: HALF_PRICE_UNTIL, halfPriceEndedAt: null, freeMonthEnds: null, firstPaymentAt: null });
    vi.setSystemTime(HALF_PRICE_UNTIL);
    const after = await resolveEntitlementsNow();
    expect(after.entitlements.tier).toBe("free");
    expect(after.early).toEqual({ freeUntil: null, halfPriceUntil: null, halfPriceEndedAt: HALF_PRICE_UNTIL, freeMonthEnds: null, firstPaymentAt: null });
  });

  it("a launch moment still to come gives nothing: free, and no standing", async () => {
    settings({ live: "1" });
    readAccountEntitlement.mockResolvedValue(EARLY);
    vi.setSystemTime(new Date(LAUNCH.getTime() - 1000));
    const resolved = await resolveEntitlementsNow();
    expect(resolved.entitlements.tier).toBe("free");
    expect(resolved.early).toBeNull();
  });

  it("an account that is not an early user has no standing: no record, a record with no moment, and a moment that is not a time", async () => {
    settings({ live: "1" });
    for (const record of [null, NOT_EARLY, { ...NOT_EARLY, foundingLaunchAt: null }, { ...NOT_EARLY, foundingLaunchAt: new Date("not a date") }]) {
      readAccountEntitlement.mockResolvedValue(record);
      const resolved = await resolveEntitlementsNow();
      expect(resolved.unreadable).toBe(false);
      expect(resolved.entitlements.tier).toBe("free");
      expect(resolved.early).toBeNull();
      expect(resolved.heldForGood).toBe(false);
    }
    expect(errorLog).not.toHaveBeenCalled();
  });

  describe("no standing, and exactly the plan they had before", () => {
    /** The answer for the same account with no launch moment on its record: what it was before this plan. */
    async function withAndWithout(): Promise<[Awaited<ReturnType<typeof resolveEntitlementsNow>>, Awaited<ReturnType<typeof resolveEntitlementsNow>>]> {
      readAccountEntitlement.mockResolvedValue(EARLY);
      const withMoment = await resolveEntitlementsNow();
      readAccountEntitlement.mockResolvedValue(NOT_EARLY);
      const without = await resolveEntitlementsNow();
      return [withMoment, without];
    }

    function expectTheSamePlan(a: Awaited<ReturnType<typeof resolveEntitlementsNow>>, b: Awaited<ReturnType<typeof resolveEntitlementsNow>>) {
      expect(a.entitlements.tier).toBe(b.entitlements.tier);
      expect(a.entitlements.live).toBe(b.entitlements.live);
      expect(featuresOf(a.entitlements)).toEqual(featuresOf(b.entitlements));
      expect(a.entitlements.limits).toEqual(b.entitlements.limits);
      expect(a.unreadable).toBe(b.unreadable);
      expect(a.signedIn).toBe(b.signedIn);
    }

    it.each([
      ["the switch off", {}, "free", false],
      ["the switch at interim", { live: "interim" }, "high", false],
      ["the switch set to 1 on a Preview deployment, which is off", { live: "1", vercelEnv: "preview" }, "free", false],
      ["the switch typed wrong", { live: "true" }, "free", false],
    ] as const)("%s", async (_name, env, tier, live) => {
      settings(env);
      const [withMoment, without] = await withAndWithout();
      expect(withMoment.early).toBeNull();
      expect(withMoment.entitlements.tier).toBe(tier);
      expect(withMoment.entitlements.live).toBe(live);
      expectTheSamePlan(withMoment, without);
    });

    it("a visitor: free, no standing, not held for good, and the database is never read", async () => {
      session.userId = null;
      settings({ live: "1" });
      readAccountEntitlement.mockResolvedValue(EARLY);
      const resolved = await resolveEntitlementsNow();
      expect(resolved.userId).toBeNull();
      expect(resolved.signedIn).toBe(false);
      expect(resolved.entitlements.tier).toBe("free");
      expect(resolved.early).toBeNull();
      expect(resolved.heldForGood).toBe(false);
      expect(readAccountEntitlement).not.toHaveBeenCalled();
    });

    it("a record that can't be read: unreadable, the free answer for drawing, no standing, not held for good, and a write still stops", async () => {
      settings({ live: "1" });
      readAccountEntitlement.mockRejectedValue(new Error("connection reset"));
      const resolved = await resolveEntitlementsNow();
      expect(resolved.unreadable).toBe(true);
      expect(resolved.entitlements.tier).toBe("free");
      expect(resolved.early).toBeNull();
      expect(resolved.heldForGood).toBe(false);
      await expect(requireEntitlements()).rejects.toThrow(TIER_UNREADABLE_MESSAGE);
    });

    it.each(["free", "low", "high", "live-today", "live-interim", "unreadable"] as const)("the dev view %s: no standing, and the view's own answer", async (view) => {
      settings({ live: "1", picker: "1" });
      jar.values = { [TIER_VIEW_COOKIE]: view };
      const [withMoment, without] = await withAndWithout();
      expect(withMoment.view).toBe(view);
      expect(withMoment.early).toBeNull();
      expect(withMoment.heldForGood).toBe(false);
      expectTheSamePlan(withMoment, without);
    });

    it("the dev picker with no view picked (My own account) is not a view: the early user is answered as themselves", async () => {
      settings({ live: "1", picker: "1" });
      readAccountEntitlement.mockResolvedValue(EARLY);
      const resolved = await resolveEntitlementsNow();
      expect(resolved.view).toBeNull();
      expect(resolved.entitlements.tier).toBe("low");
      expect(resolved.early?.freeUntil).toEqual(FREE_UNTIL);
    });
  });

  describe("the site owner's own account (D-21): the top tier, held for good, and no free month", () => {
    it.each([
      ["one second before the launch moment", new Date(LAUNCH.getTime() - 1000)],
      ["through the free month", TEN_DAYS_IN],
      ["at the free month's end", FREE_UNTIL],
      ["at the 60 days' end", HALF_PRICE_UNTIL],
      ["a year on", new Date("2028-01-20T17:00:00.000Z")],
    ])("%s", async (_name, now) => {
      settings({ live: "1" });
      vi.setSystemTime(now);
      readAccountEntitlement.mockResolvedValue(OWNER);
      const resolved = await resolveEntitlementsNow();
      expect(resolved.entitlements.tier).toBe("high");
      expect(featuresOf(resolved.entitlements)).toEqual(FEATURE_IDS);
      expect(resolved.entitlements.limits).toEqual({ ...LIMITS.high });
      expect(resolved.heldForGood).toBe(true);
      expect(resolved.early?.freeUntil ?? null).toBeNull();
    });

    it("the same record with the same moment as the one path: on the top tier, held for good, with no free month", async () => {
      settings({ live: "1" });
      readAccountEntitlement.mockResolvedValue(OWNER);
      const resolved = await resolveEntitlementsNow();
      expect(resolved.entitlements.tier).toBe("high");
      expect(resolved.heldForGood).toBe(true);
      expect(resolved.early).toEqual({ freeUntil: null, halfPriceUntil: HALF_PRICE_UNTIL, halfPriceEndedAt: null, freeMonthEnds: FREE_UNTIL, firstPaymentAt: null });
    });

    it("held for good is a fact of the grant, whatever the switch says: off, interim and on all say so, and none gives a standing unless on", async () => {
      readAccountEntitlement.mockResolvedValue(OWNER);
      for (const live of [undefined, "interim", "1"]) {
        settings({ live });
        const resolved = await resolveEntitlementsNow();
        expect(resolved.heldForGood, String(live)).toBe(true);
        expect(resolved.entitlements.tier, String(live)).toBe("high");
        expect(resolved.early === null, String(live)).toBe(live !== "1");
      }
    });

    it.each([
      ["the top tier with an end date", { grantTier: "high", grantEndsAt: new Date("2029-01-01T00:00:00.000Z") }],
      ["the lower tier with no end date", { grantTier: "low", grantEndsAt: null }],
      ["no grant", { grantTier: null, grantEndsAt: null }],
    ] as [string, AccountRecord][])("a record with %s is not held for good", async (_name, record) => {
      settings({ live: "1" });
      readAccountEntitlement.mockResolvedValue({ ...record, foundingLaunchAt: LAUNCH });
      expect((await resolveEntitlementsNow()).heldForGood).toBe(false);
    });

    it("in the browser suite, the brand stand-in's pretend Pro shaper is held for good by its pretend record, and has no standing", async () => {
      session.userId = null;
      settings({ live: "1", brandStandIn: "1" });
      jar.values = { [BRAND_STAND_IN_COOKIE]: "wide" };
      const resolved = await resolveEntitlementsNow();
      expect(resolved.entitlements.tier).toBe("high");
      expect(resolved.heldForGood).toBe(true);
      expect(resolved.early).toBeNull();
      expect(readAccountEntitlement).not.toHaveBeenCalled();
    });
  });

  it("the answer's source asks the reader's two rules and works no date out for itself", async () => {
    const { readFileSync } = await import("node:fs");
    const source = readFileSync(new URL("./entitlements-server.ts", import.meta.url), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .map((line) => line.replace(/\/\/.*$/, ""))
      .join("\n");
    expect(source.match(/\bearlyStanding\(/g) ?? []).toHaveLength(1);
    expect(source.match(/\bheldForGood\(/g) ?? []).toHaveLength(1);
    expect(source).not.toMatch(/foundingLaunchAt|foundingDates|foundingWindow|getUTCMonth|setUTCMonth/);
    // One moment is taken for the plan and the standing beside it.
    expect(source.match(/new Date\(\)/g) ?? []).toHaveLength(3);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { BRAND_STAND_IN_COOKIE, SALT_LINE_LINES } from "@/lib/brand/brand-stand-in";
import { brandFromRow, type StoredBrand } from "@/lib/brand-preference";
import { TIER_VIEW_COOKIE, type AccountRecord } from "@/lib/entitlements/reader";
import { COMMUNITY_STAND_IN_DEFAULT_NAME, SHOP_STAND_IN_COOKIE } from "@/lib/shop/shop-stand-in";

/**
 * Phase 25, plan 25-04 (SRV-02): what the page is told about the account's brand and about the account itself, as the
 * two server handoffs answer it (`resolveBrandHandoff` in `lib/brand-server.ts`, `resolveCommunityHandoff` in
 * `lib/community-server.ts`). Both now ask the one reader (`lib/entitlements-server.ts`), which is the real one here,
 * over the real tier table. Clerk's session, the request's cookies and the database's reads are fakes, so nothing dials
 * Clerk or Neon; each case sets who is asking, what their account record holds, which cookies the browser sent and
 * what the server's settings say.
 *
 * The case that matters most comes first in each half: a session that still carries the Pro mark someone set by hand
 * in Clerk, on an account with no record, is a free account. Its brand stays locked and its brand columns are never
 * read.
 *
 * These are display paths: nothing here may write. The database client itself is a trap that fails any case reaching
 * it, and the only database functions offered are four reads.
 */

const SHAPER = "user_test_handoff_shaper";
const HIGH: AccountRecord = { grantTier: "high", grantEndsAt: null };
const LOW: AccountRecord = { grantTier: "low", grantEndsAt: null };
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

const db = vi.hoisted(() => ({
  readAccountEntitlement: vi.fn<(clerkId: string) => Promise<AccountRecord | null>>(async () => null),
  readBrandPreference: vi.fn<(clerkId: string) => Promise<StoredBrand>>(),
  readDisplayNamePreference: vi.fn<(clerkId: string) => Promise<string | null>>(async () => null),
  readBrandInShopPreference: vi.fn<(clerkId: string) => Promise<boolean | null>>(async () => null),
}));
vi.mock("@/lib/db/queries", () => db);

/** Anything that reaches the database directly, to read or to write, fails the case that did it. */
vi.mock("@/lib/db/client", () => ({
  db: new Proxy(
    {},
    {
      get(_, property) {
        throw new Error(`a handoff reached the database client directly (db.${String(property)})`);
      },
    },
  ),
}));

const { resolveBrandHandoff } = await import("@/lib/brand-server");
const { resolveCommunityHandoff } = await import("@/lib/community-server");
const { resolveEntitlementsHandoff } = await import("@/lib/entitlements-server");

/** A brand as the account's settings row would give it back. */
const STORED: StoredBrand = {
  logo: brandFixtureLogo("square"),
  wallLogo: null,
  layout: "left",
  lines: { name: "Test Shaper Boards", phone: "", address1: "", address2: "", contact: "" },
};

/** The server's settings for one case. Anything not named is unset, as on the live site today. */
function settings(values: {
  nodeEnv?: string;
  live?: string;
  vercelEnv?: string;
  picker?: string;
  brandStandIn?: string;
  shopStandIn?: string;
}) {
  vi.stubEnv("NODE_ENV", values.nodeEnv ?? "development");
  vi.stubEnv("SHAPER_TIERS_LIVE", values.live);
  vi.stubEnv("VERCEL_ENV", values.vercelEnv);
  vi.stubEnv("SHAPER_TIER_PICKER", values.picker);
  vi.stubEnv("SHAPER_BRAND_STAND_IN", values.brandStandIn);
  vi.stubEnv("SHAPER_SHOP_STAND_IN", values.shopStandIn);
}

/** Who is asking: a signed-in shaper with this record (null for none), or a signed-out visitor. */
function signedIn(record: AccountRecord | null, sessionClaims: unknown = null) {
  session.userId = SHAPER;
  session.sessionClaims = sessionClaims;
  db.readAccountEntitlement.mockResolvedValue(record);
}

let errorLog: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  session.userId = null;
  session.sessionClaims = null;
  jar.values = {};
  cookies.mockClear();
  for (const read of Object.values(db)) read.mockReset();
  db.readAccountEntitlement.mockResolvedValue(null);
  db.readBrandPreference.mockResolvedValue(STORED);
  db.readDisplayNamePreference.mockResolvedValue("Test Shaper");
  db.readBrandInShopPreference.mockResolvedValue(null);
  settings({});
  errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  errorLog.mockRestore();
});

describe("the brand handoff asks the one reader for branding (SRV-02, T-25-01)", () => {
  it("a Pro mark set by hand in Clerk, on an account with no record: the brand is locked and its columns are never read", async () => {
    signedIn(null, OLD_PRO_MARK);
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    expect(db.readBrandPreference).not.toHaveBeenCalled();
    expect(db.readAccountEntitlement).toHaveBeenCalledWith(SHAPER);
  });

  it("the same hand-set mark with the new tiers on: still locked, still never read", async () => {
    settings({ live: "1" });
    signedIn(null, OLD_PRO_MARK);
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    expect(db.readBrandPreference).not.toHaveBeenCalled();
  });

  it("signed in with a record on the high tier: the brand is read with the session's own id and handed over unlocked", async () => {
    signedIn(HIGH);
    expect(await resolveBrandHandoff()).toEqual({ kind: "premium", brand: STORED });
    expect(db.readBrandPreference).toHaveBeenCalledTimes(1);
    expect(db.readBrandPreference).toHaveBeenCalledWith(SHAPER);
  });

  it("a high-tier account with no session mark at all is unlocked: the record decides, the token's claims are not read", async () => {
    signedIn(HIGH, { metadata: { plan: "free" } });
    expect((await resolveBrandHandoff()).kind).toBe("premium");
  });

  it("signed in on the low tier, on today's site and with the new tiers on: locked, and the brand columns are never read", async () => {
    signedIn(LOW);
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    settings({ live: "1" });
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    expect(db.readBrandPreference).not.toHaveBeenCalled();
  });

  it("a high-tier grant whose end date has passed: locked, and the stored brand is neither read nor cleared", async () => {
    signedIn({ grantTier: "high", grantEndsAt: new Date(Date.now() - 60_000) });
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    expect(db.readBrandPreference).not.toHaveBeenCalled();
  });

  it("the account's tier cannot be read: the free display (locked), the brand columns never read, nothing written", async () => {
    signedIn(null);
    db.readAccountEntitlement.mockRejectedValue(new Error("connection refused"));
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    expect(db.readBrandPreference).not.toHaveBeenCalled();
  });

  it("a high-tier account whose brand read fails: unreadable, never an empty brand", async () => {
    signedIn(HIGH);
    db.readBrandPreference.mockRejectedValue(new Error("column does not exist"));
    expect(await resolveBrandHandoff()).toEqual({ kind: "unreadable" });
  });

  it("signed out: locked, and no database read of any kind", async () => {
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    expect(db.readAccountEntitlement).not.toHaveBeenCalled();
    expect(db.readBrandPreference).not.toHaveBeenCalled();
  });

  it("a signed-in shaper who sends the brand stand-in's cookie gets nothing from it: their own record decides", async () => {
    settings({ brandStandIn: "1" });
    jar.values = { [BRAND_STAND_IN_COOKIE]: "wide" };
    signedIn(null);
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    expect(db.readBrandPreference).not.toHaveBeenCalled();
  });
});

describe("the brand stand-in keeps answering what it answers today, through the reader (D-04, research Pitfall 4)", () => {
  it("signed out with the stand-in's cookie set to wide: the fixture brand, unlocked", async () => {
    settings({ brandStandIn: "1" });
    jar.values = { [BRAND_STAND_IN_COOKIE]: "wide" };
    expect(await resolveBrandHandoff()).toEqual({
      kind: "premium",
      brand: { logo: brandFixtureLogo("wide"), wallLogo: null, layout: null, lines: SALT_LINE_LINES },
    });
    expect(db.readBrandPreference).not.toHaveBeenCalled();
    expect(db.readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("the stand-in's unreadable choice: the unreadable handoff", async () => {
    settings({ brandStandIn: "1" });
    jar.values = { [BRAND_STAND_IN_COOKIE]: "unreadable" };
    expect(await resolveBrandHandoff()).toEqual({ kind: "unreadable" });
  });

  it("no cookie, or one that names no brand: locked", async () => {
    settings({ brandStandIn: "1" });
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    jar.values = { [BRAND_STAND_IN_COOKIE]: "gold-plated" };
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
  });

  it("the cookie without the stand-in's own setting: locked", async () => {
    jar.values = { [BRAND_STAND_IN_COOKIE]: "wide" };
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
  });

  it("the stand-in is held to the real switch: with the new tiers on its pretend record is still on the high tier, so the brand shows", async () => {
    settings({ brandStandIn: "1", live: "1" });
    jar.values = { [BRAND_STAND_IN_COOKIE]: "wide" };
    expect((await resolveBrandHandoff()).kind).toBe("premium");
  });
});

describe("the dev picker wins wherever the visitor's own tier is asked (D-07)", () => {
  it("signed out, picked High, no brand stand-in: an unlocked brand with nothing in it yet", async () => {
    settings({ picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "high" };
    const handoff = await resolveBrandHandoff();
    expect(handoff).toEqual({ kind: "premium", brand: brandFromRow(undefined) });
    expect(handoff).toEqual({
      kind: "premium",
      brand: { logo: null, wallLogo: null, layout: null, lines: { name: "", phone: "", address1: "", address2: "", contact: "" } },
    });
    expect(db.readBrandPreference).not.toHaveBeenCalled();
  });

  it("signed out, picked Free, over a brand stand-in set to wide: locked", async () => {
    settings({ picker: "1", brandStandIn: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "free", [BRAND_STAND_IN_COOKIE]: "wide" };
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
  });

  it("signed out, picked the low tier, over the same brand stand-in: locked (branding is a high-tier feature)", async () => {
    settings({ picker: "1", brandStandIn: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "low", [BRAND_STAND_IN_COOKIE]: "wide" };
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
  });

  it("signed out, picked As the live site is today, over the brand stand-in: the fixture brand, as today", async () => {
    settings({ picker: "1", brandStandIn: "1", live: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "live-today", [BRAND_STAND_IN_COOKIE]: "wide" };
    expect((await resolveBrandHandoff()).kind).toBe("premium");
  });

  it("signed out, picked High, with the brand stand-in set too: the stand-in's cookie picks WHICH brand", async () => {
    settings({ picker: "1", brandStandIn: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "high", [BRAND_STAND_IN_COOKIE]: "lines-only" };
    expect(await resolveBrandHandoff()).toEqual({
      kind: "premium",
      brand: { logo: null, wallLogo: null, layout: null, lines: SALT_LINE_LINES },
    });
  });

  it("signed in with no record, picked High: unlocked, with the account's own stored brand read by the session's own id", async () => {
    settings({ picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "high" };
    signedIn(null);
    expect(await resolveBrandHandoff()).toEqual({ kind: "premium", brand: STORED });
    expect(db.readBrandPreference).toHaveBeenCalledWith(SHAPER);
  });

  it("signed in on the high tier, picked Free: locked, and neither the record nor the brand is read", async () => {
    settings({ picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "free" };
    signedIn(HIGH);
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    expect(db.readBrandPreference).not.toHaveBeenCalled();
    expect(db.readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("the picker's cookie without the picker's own setting changes nothing", async () => {
    jar.values = { [TIER_VIEW_COOKIE]: "high" };
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
  });
});

describe("the dev picker's sixth view, a plan that can't be read, on all three handoffs (Phase 28; 27-CONTEXT D-16)", () => {
  it("signed in on the high tier, picked the unreadable view: the page is told signed in and unreadable, and neither the record nor the brand is read", async () => {
    settings({ picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "unreadable" };
    signedIn(HIGH);
    expect(await resolveEntitlementsHandoff()).toMatchObject({
      signedIn: true,
      unreadable: true,
      live: true,
      tier: "free",
      picker: { choice: "unreadable", mode: "off" },
    });
    // The free display, exactly as for a record read that really failed: the brand columns are never read.
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    expect(await resolveCommunityHandoff()).toEqual({
      kind: "signed-in",
      nameRead: true,
      displayName: "Test Shaper",
      premium: false,
      brandInShop: true,
    });
    expect(db.readAccountEntitlement).not.toHaveBeenCalled();
    expect(db.readBrandPreference).not.toHaveBeenCalled();
  });

  it("it is the same three handoffs a record read that really failed gives with the new tiers on", async () => {
    settings({ live: "1" });
    signedIn(HIGH);
    db.readAccountEntitlement.mockRejectedValue(new Error("connection refused"));
    const real = {
      tier: await resolveEntitlementsHandoff(),
      brand: await resolveBrandHandoff(),
      community: await resolveCommunityHandoff(),
    };
    expect(real.tier.unreadable).toBe(true);

    settings({ picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "unreadable" };
    signedIn(HIGH);
    const played = {
      tier: await resolveEntitlementsHandoff(),
      brand: await resolveBrandHandoff(),
      community: await resolveCommunityHandoff(),
    };
    expect({ ...played.tier, picker: null }).toEqual({ ...real.tier, picker: null });
    expect(played.brand).toEqual(real.brand);
    expect(played.community).toEqual(real.community);
  });

  it("signed out, over a brand stand-in set to wide: the stand-in's shaper is signed in and unreadable, and the fixture brand is not handed over", async () => {
    settings({ picker: "1", brandStandIn: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "unreadable", [BRAND_STAND_IN_COOKIE]: "wide" };
    expect(await resolveEntitlementsHandoff()).toMatchObject({ signedIn: true, unreadable: true, live: true, tier: "free" });
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    for (const read of Object.values(db)) expect(read).not.toHaveBeenCalled();
  });

  it("signed out with no stand-in: a visitor, not unreadable, since there is no record to fail to read", async () => {
    settings({ picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "unreadable" };
    expect(await resolveEntitlementsHandoff()).toMatchObject({ signedIn: false, unreadable: false });
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    expect(await resolveCommunityHandoff()).toEqual({ kind: "signed-out" });
    for (const read of Object.values(db)) expect(read).not.toHaveBeenCalled();
  });

  it("over a Shop stand-in's pretend pro shaper: premium is false", async () => {
    settings({ picker: "1", shopStandIn: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "unreadable", [SHOP_STAND_IN_COOKIE]: "pro" };
    expect(await resolveCommunityHandoff()).toMatchObject({ kind: "signed-in", premium: false });
  });

  it("in a production build the cookie is ignored: a high-tier account keeps its brand and is not unreadable, and no cookie is opened", async () => {
    settings({ nodeEnv: "production", picker: "1", brandStandIn: "1", shopStandIn: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "unreadable", [BRAND_STAND_IN_COOKIE]: "wide" };
    signedIn(HIGH);
    expect(await resolveEntitlementsHandoff()).toMatchObject({ signedIn: true, unreadable: false, tier: "high", picker: null });
    expect(await resolveBrandHandoff()).toEqual({ kind: "premium", brand: STORED });
    expect(await resolveCommunityHandoff()).toMatchObject({ kind: "signed-in", premium: true });
    expect(cookies).not.toHaveBeenCalled();
  });

  it("the picker's setting off: the cookie changes nothing", async () => {
    jar.values = { [TIER_VIEW_COOKIE]: "unreadable" };
    signedIn(HIGH);
    expect(await resolveEntitlementsHandoff()).toMatchObject({ unreadable: false, tier: "high" });
    expect(await resolveBrandHandoff()).toEqual({ kind: "premium", brand: STORED });
  });
});

describe("in a production build no cookie unlocks anything (T-25-02)", () => {
  const EVERY_COOKIE = {
    [BRAND_STAND_IN_COOKIE]: "wide",
    [TIER_VIEW_COOKIE]: "high",
    [SHOP_STAND_IN_COOKIE]: "founder",
  };

  it("the brand: every stand-in and picker cookie set, every setting on, signed out: locked, and no cookie is even opened", async () => {
    settings({ nodeEnv: "production", picker: "1", brandStandIn: "1", shopStandIn: "1" });
    jar.values = { ...EVERY_COOKIE };
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    expect(cookies).not.toHaveBeenCalled();
  });

  it("the brand, signed in with no record and the same cookies: locked, the brand columns never read", async () => {
    settings({ nodeEnv: "production", picker: "1", brandStandIn: "1", shopStandIn: "1" });
    jar.values = { ...EVERY_COOKIE };
    signedIn(null, OLD_PRO_MARK);
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    expect(db.readBrandPreference).not.toHaveBeenCalled();
    expect(cookies).not.toHaveBeenCalled();
  });

  it("the community handoff, signed out with the same cookies: a signed-out visitor, nobody made up", async () => {
    settings({ nodeEnv: "production", picker: "1", brandStandIn: "1", shopStandIn: "1" });
    jar.values = { ...EVERY_COOKIE };
    expect(await resolveCommunityHandoff()).toEqual({ kind: "signed-out" });
    expect(cookies).not.toHaveBeenCalled();
  });

  it("the community handoff, signed in with a hand-set mark and the same cookies: not premium", async () => {
    settings({ nodeEnv: "production", picker: "1", brandStandIn: "1", shopStandIn: "1" });
    jar.values = { ...EVERY_COOKIE };
    signedIn(null, OLD_PRO_MARK);
    expect(await resolveCommunityHandoff()).toMatchObject({ kind: "signed-in", premium: false });
    expect(cookies).not.toHaveBeenCalled();
  });
});

describe("the community handoff's premium is the reader's branding answer for the signed-in account (SRV-02)", () => {
  it("a Pro mark set by hand in Clerk, on an account with no record: premium is false", async () => {
    signedIn(null, OLD_PRO_MARK);
    expect(await resolveCommunityHandoff()).toEqual({
      kind: "signed-in",
      nameRead: true,
      displayName: "Test Shaper",
      premium: false,
      brandInShop: true,
    });
  });

  it("a record on the high tier: premium is true, and the name and the switch are read with the session's own id", async () => {
    signedIn(HIGH);
    db.readBrandInShopPreference.mockResolvedValue(false);
    expect(await resolveCommunityHandoff()).toEqual({
      kind: "signed-in",
      nameRead: true,
      displayName: "Test Shaper",
      premium: true,
      brandInShop: false,
    });
    expect(db.readDisplayNamePreference).toHaveBeenCalledWith(SHAPER);
    expect(db.readBrandInShopPreference).toHaveBeenCalledWith(SHAPER);
    expect(db.readAccountEntitlement).toHaveBeenCalledWith(SHAPER);
  });

  it("no record, or a record on the low tier: premium is false", async () => {
    signedIn(null);
    expect(await resolveCommunityHandoff()).toMatchObject({ kind: "signed-in", premium: false });
    signedIn(LOW);
    expect(await resolveCommunityHandoff()).toMatchObject({ kind: "signed-in", premium: false });
    settings({ live: "1" });
    expect(await resolveCommunityHandoff()).toMatchObject({ kind: "signed-in", premium: false });
  });

  it("it is the same answer the brand handoff gives, for every kind of record", async () => {
    const records: (AccountRecord | null)[] = [
      null,
      LOW,
      HIGH,
      { grantTier: "high", grantEndsAt: new Date(Date.now() - 60_000) },
      { grantTier: "high", grantEndsAt: new Date(Date.now() + 86_400_000) },
      { grantTier: "pro", grantEndsAt: null },
    ];
    for (const live of [undefined, "1"]) {
      for (const record of records) {
        settings({ live });
        signedIn(record, OLD_PRO_MARK);
        const community = await resolveCommunityHandoff();
        const brand = await resolveBrandHandoff();
        const label = `${JSON.stringify(record)} live=${live}`;
        expect(community.kind, label).toBe("signed-in");
        expect(community.kind === "signed-in" && community.premium, label).toBe(brand.kind !== "locked");
      }
    }
  });

  it("the account's tier cannot be read: premium is false (the free display), the name still shows, nothing written", async () => {
    signedIn(null);
    db.readAccountEntitlement.mockRejectedValue(new Error("connection refused"));
    expect(await resolveCommunityHandoff()).toEqual({
      kind: "signed-in",
      nameRead: true,
      displayName: "Test Shaper",
      premium: false,
      brandInShop: true,
    });
  });

  it("signed in, picked High on the dev picker with no record: premium is true; picked Free over a high-tier record: false", async () => {
    settings({ picker: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "high" };
    signedIn(null);
    expect(await resolveCommunityHandoff()).toMatchObject({ kind: "signed-in", premium: true });
    jar.values = { [TIER_VIEW_COOKIE]: "free" };
    signedIn(HIGH);
    expect(await resolveCommunityHandoff()).toMatchObject({ kind: "signed-in", premium: false });
  });

  it("signed out with no stand-in: a signed-out visitor, and no database read", async () => {
    expect(await resolveCommunityHandoff()).toEqual({ kind: "signed-out" });
    for (const read of Object.values(db)) expect(read).not.toHaveBeenCalled();
  });
});

describe("the Shop stand-in's pretend shaper is answered by the reader too (D-04, D-07)", () => {
  /** The Shop stand-in on, its cookie playing this viewer, plus any other cookies. */
  function play(choice: string, more: Record<string, string> = {}) {
    jar.values = { [SHOP_STAND_IN_COOKIE]: choice, ...more };
  }

  it.each([
    ["pro", true],
    ["founder", true],
    ["free", false],
  ])("the cookie plays %s with no picker: premium is %s, as today", async (choice, premium) => {
    settings({ shopStandIn: "1" });
    play(choice);
    expect(await resolveCommunityHandoff()).toEqual({
      kind: "signed-in",
      nameRead: true,
      displayName: COMMUNITY_STAND_IN_DEFAULT_NAME,
      premium,
      brandInShop: true,
    });
    for (const read of Object.values(db)) expect(read).not.toHaveBeenCalled();
  });

  it("the Shop stand-in plays a free shaper with the brand stand-in on as well: premium stays false", async () => {
    settings({ shopStandIn: "1", brandStandIn: "1" });
    play("free", { [BRAND_STAND_IN_COOKIE]: "wide" });
    expect(await resolveCommunityHandoff()).toMatchObject({ kind: "signed-in", premium: false });
  });

  it("picked Free on the dev picker over a pro stand-in: premium is false", async () => {
    settings({ shopStandIn: "1", picker: "1" });
    play("pro", { [TIER_VIEW_COOKIE]: "free" });
    expect(await resolveCommunityHandoff()).toMatchObject({ kind: "signed-in", premium: false });
    play("founder", { [TIER_VIEW_COOKIE]: "low" });
    expect(await resolveCommunityHandoff()).toMatchObject({ kind: "signed-in", premium: false });
  });

  it("picked High on the dev picker over a free stand-in: premium is true", async () => {
    settings({ shopStandIn: "1", picker: "1" });
    play("free", { [TIER_VIEW_COOKIE]: "high" });
    expect(await resolveCommunityHandoff()).toMatchObject({ kind: "signed-in", premium: true });
  });

  it("a Shop stand-in cookie that plays nobody signed in: a signed-out visitor, whatever the picker says", async () => {
    settings({ shopStandIn: "1", picker: "1" });
    play("many", { [TIER_VIEW_COOKIE]: "high" });
    expect(await resolveCommunityHandoff()).toEqual({ kind: "signed-out" });
  });

  it("the Shop stand-in's cookie without its own setting: a signed-out visitor", async () => {
    play("pro");
    expect(await resolveCommunityHandoff()).toEqual({ kind: "signed-out" });
  });
});

describe("the tier handoff tells the page whether the shaper is signed in (Phase 27, D-11, T-27-01)", () => {
  it("a signed-out visitor: signedIn is false", async () => {
    expect((await resolveEntitlementsHandoff()).signedIn).toBe(false);
    expect(db.readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("a signed-in shaper, with or without a record: signedIn is true", async () => {
    signedIn(null);
    expect((await resolveEntitlementsHandoff()).signedIn).toBe(true);
    signedIn(LOW);
    expect((await resolveEntitlementsHandoff()).signedIn).toBe(true);
    signedIn(HIGH);
    expect((await resolveEntitlementsHandoff()).signedIn).toBe(true);
  });

  it("a signed-in shaper whose record could not be read: signedIn is true beside unreadable true", async () => {
    settings({ live: "1" });
    signedIn(null);
    db.readAccountEntitlement.mockRejectedValue(new Error("the database is away"));
    expect(await resolveEntitlementsHandoff()).toMatchObject({ signedIn: true, unreadable: true, live: true });
  });

  it("nothing the browser sends can set it: a signed-out request with a Pro mark and every cookie stays signed out in a production build", async () => {
    session.userId = null;
    session.sessionClaims = OLD_PRO_MARK;
    settings({ nodeEnv: "production", live: "1", picker: "1", brandStandIn: "1", shopStandIn: "1" });
    jar.values = { [TIER_VIEW_COOKIE]: "high", [BRAND_STAND_IN_COOKIE]: "wide", [SHOP_STAND_IN_COOKIE]: "pro", signedIn: "true" };
    expect(await resolveEntitlementsHandoff()).toMatchObject({ signedIn: false, tier: "free" });
    expect(cookies).not.toHaveBeenCalled();
  });

  it("the brand and community handoffs are unchanged by it: the same visitor is still locked and signed out", async () => {
    expect(await resolveBrandHandoff()).toEqual({ kind: "locked" });
    expect(await resolveCommunityHandoff()).toEqual({ kind: "signed-out" });
  });
});

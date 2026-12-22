import { describe, expect, it } from "vitest";
import {
  PRETEND_HIGH_RECORD,
  TIERS_LIVE_ENV,
  TIER_PICKER_ENV,
  TIER_VIEWS,
  TIER_VIEW_COOKIE,
  entitlementsFor,
  switchIsOn,
  tierViewChoice,
  tierViewClearCookieString,
  tierViewCookieString,
  tierViewEnabled,
  toHandoff,
  type AccountRecord,
  type Entitlements,
  type TierView,
} from "./reader";
import { FEATURES, FEATURE_IDS, LIMITS, TIER_IDS, TODAY_PRO_FEATURES, type FeatureId, type TierId } from "./tier-table";

/**
 * The one reader (Phase 25, SRV-02), pinned as sentences about a shaper. Every row of the big table below is one
 * account (what its record holds), one state of the go-live switch, one dev view or none, and what that shaper may do.
 *
 * What a tier includes with the switch ON is read from the tier table itself (`whatTheTableGives`, and `LIMITS` for the
 * board counts), not written out again here, so moving a feature between tiers stays a one-line change and a board
 * count is pinned in one place (`tier-table.test.ts`). What everyone has with the switch OFF is written out in full,
 * because that is today's site and must not move.
 */

const NOW = new Date("2026-12-21T12:00:00Z");
const YESTERDAY = new Date("2026-12-20T12:00:00Z");
const TOMORROW = new Date("2026-12-22T12:00:00Z");

const HIGH: AccountRecord = { grantTier: "high", grantEndsAt: null };
const LOW: AccountRecord = { grantTier: "low", grantEndsAt: null };

/** The seven things a hand-marked account has today. */
const TODAY_PRO: readonly FeatureId[] = TODAY_PRO_FEATURES;
/** Everything else in the table: the locks that do not exist yet on today's site. */
const NEW_LOCKS = FEATURE_IDS.filter((feature) => !TODAY_PRO.includes(feature));
const EVERYTHING = FEATURE_IDS;

/** What the tier table itself gives a tier, worked out here on its own from `FEATURES`. */
function whatTheTableGives(tier: TierId): FeatureId[] {
  return FEATURE_IDS.filter((feature) => TIER_IDS.indexOf(FEATURES[feature]) <= TIER_IDS.indexOf(tier));
}

function featuresOf(entitlements: Entitlements): FeatureId[] {
  return FEATURE_IDS.filter((feature) => entitlements.has(feature));
}

interface Row {
  shaper: string;
  record: AccountRecord | null;
  switchOn: boolean;
  view: TierView | null;
  tier: TierId;
  live: boolean;
  features: FeatureId[];
  savedBoards: number | null;
  privateBoards: number | null;
}

/** Today's free account: nothing of the Pro bundle, everything else, no board count, no private boards. */
const TODAY_FREE = { tier: "free", live: false, features: NEW_LOCKS, savedBoards: null, privateBoards: 0 } as const;
/** Today's Pro account: everything, no board count, as many private boards as it likes. */
const TODAY_PRO_ACCOUNT = { tier: "high", live: false, features: EVERYTHING, savedBoards: null, privateBoards: null } as const;

const ROWS: Row[] = [
  // The switch off: exactly today's site (D-04).
  { shaper: "an account with no record, switch off, keeps everything that is free today and gains no limit", record: null, switchOn: false, view: null, ...TODAY_FREE },
  { shaper: "a hand-marked account (high, no end date), switch off, has everything and no limit", record: HIGH, switchOn: false, view: null, ...TODAY_PRO_ACCOUNT },
  { shaper: "a high grant that ended yesterday, switch off, is a free account", record: { grantTier: "high", grantEndsAt: YESTERDAY }, switchOn: false, view: null, ...TODAY_FREE },
  { shaper: "a high grant that ends at this very moment, switch off, is a free account", record: { grantTier: "high", grantEndsAt: NOW }, switchOn: false, view: null, ...TODAY_FREE },
  { shaper: "a high grant that ends tomorrow, switch off, is still today's Pro account", record: { grantTier: "high", grantEndsAt: TOMORROW }, switchOn: false, view: null, ...TODAY_PRO_ACCOUNT },
  { shaper: "a low grant, switch off, means nothing on today's site", record: LOW, switchOn: false, view: null, ...TODAY_FREE },
  { shaper: "a record whose tier reads pro, switch off, is a free account", record: { grantTier: "pro", grantEndsAt: null }, switchOn: false, view: null, ...TODAY_FREE },
  { shaper: "a record whose tier reads HIGH in capitals, switch off, is a free account", record: { grantTier: "HIGH", grantEndsAt: null }, switchOn: false, view: null, ...TODAY_FREE },
  { shaper: "a record whose tier is an empty text, switch off, is a free account", record: { grantTier: "", grantEndsAt: null }, switchOn: false, view: null, ...TODAY_FREE },
  { shaper: "a record with no tier at all, switch off, is a free account", record: { grantTier: null, grantEndsAt: null }, switchOn: false, view: null, ...TODAY_FREE },
  { shaper: "a record whose end date is not a date, switch off, is a free account", record: { grantTier: "high", grantEndsAt: new Date("not a date") }, switchOn: false, view: null, ...TODAY_FREE },

  // The switch on: the tier table decides.
  { shaper: "an account with no record, switch on, is on the free tier and gets the free tier's board counts", record: null, switchOn: true, view: null, tier: "free", live: true, features: whatTheTableGives("free"), ...LIMITS.free },
  { shaper: "a low grant, switch on, is on the low tier and gets the low tier's board counts", record: LOW, switchOn: true, view: null, tier: "low", live: true, features: whatTheTableGives("low"), ...LIMITS.low },
  { shaper: "a high grant, switch on, has everything and gets the high tier's board counts", record: HIGH, switchOn: true, view: null, tier: "high", live: true, features: EVERYTHING, ...LIMITS.high },
  { shaper: "a high grant that ended yesterday, switch on, is on the free tier", record: { grantTier: "high", grantEndsAt: YESTERDAY }, switchOn: true, view: null, tier: "free", live: true, features: whatTheTableGives("free"), ...LIMITS.free },
  { shaper: "a low grant that ends tomorrow, switch on, is still on the low tier", record: { grantTier: "low", grantEndsAt: TOMORROW }, switchOn: true, view: null, tier: "low", live: true, features: whatTheTableGives("low"), ...LIMITS.low },
  { shaper: "a record whose tier reads pro, switch on, is on the free tier", record: { grantTier: "pro", grantEndsAt: null }, switchOn: true, view: null, tier: "free", live: true, features: whatTheTableGives("free"), ...LIMITS.free },
  { shaper: "a record whose tier reads HIGH in capitals, switch on, is on the free tier", record: { grantTier: "HIGH", grantEndsAt: null }, switchOn: true, view: null, tier: "free", live: true, features: whatTheTableGives("free"), ...LIMITS.free },

  // The dev picker's views (D-06, D-07): a picked tier wins over the record and the switch; live-today is the switch off.
  { shaper: "a high grant, switch on, seen as the live site is today (live-today), is today's Pro account", record: HIGH, switchOn: true, view: "live-today", ...TODAY_PRO_ACCOUNT },
  { shaper: "an account with no record, switch on, seen as live-today, is today's free account", record: null, switchOn: true, view: "live-today", ...TODAY_FREE },
  { shaper: "a low grant, switch on, seen as live-today, is today's free account", record: LOW, switchOn: true, view: "live-today", ...TODAY_FREE },
  { shaper: "an account with no record, switch off, seen as the high tier, has everything and gets the high tier's board counts", record: null, switchOn: false, view: "high", tier: "high", live: true, features: EVERYTHING, ...LIMITS.high },
  { shaper: "a high grant, switch on, seen as Free, is on the free tier and gets the free tier's board counts", record: HIGH, switchOn: true, view: "free", tier: "free", live: true, features: whatTheTableGives("free"), ...LIMITS.free },
  { shaper: "a high grant, switch off, seen as the low tier, is on the low tier and gets the low tier's board counts", record: HIGH, switchOn: false, view: "low", tier: "low", live: true, features: whatTheTableGives("low"), ...LIMITS.low },
];

describe("entitlementsFor: who has what", () => {
  it.each(ROWS)("$shaper", (row) => {
    const answer = entitlementsFor({ record: row.record, switchOn: row.switchOn, view: row.view, now: NOW });
    expect(answer.tier).toBe(row.tier);
    expect(answer.live).toBe(row.live);
    expect(featuresOf(answer)).toEqual(row.features);
    expect(answer.limits).toEqual({ savedBoards: row.savedBoards, privateBoards: row.privateBoards });
  });

  it("nothing new is locked on today's site: with the switch off every account, marked or not, has all five features that are free today", () => {
    expect([...NEW_LOCKS].sort()).toEqual(["brd-export", "brd-open", "full-size-printing", "order-form-clean", "photo-trace"]);
    for (const record of [null, LOW, HIGH, { grantTier: "pro", grantEndsAt: null }]) {
      const answer = entitlementsFor({ record, switchOn: false, view: null, now: NOW });
      for (const feature of NEW_LOCKS) expect(answer.has(feature), `${record?.grantTier ?? "no record"}: ${feature}`).toBe(true);
      expect(answer.limits.savedBoards).toBeNull();
    }
  });

  it("with the switch off an account with no record has none of today's seven Pro features", () => {
    const answer = entitlementsFor({ record: null, switchOn: false, view: null, now: NOW });
    expect(TODAY_PRO).toHaveLength(7);
    for (const feature of TODAY_PRO) expect(answer.has(feature), feature).toBe(false);
  });

  it("with the switch on a low-tier shaper may make boards private, but their new boards start public (D-16)", () => {
    const answer = entitlementsFor({ record: LOW, switchOn: true, view: null, now: NOW });
    expect(answer.has("private-boards")).toBe(true);
    expect(answer.has("private-by-default")).toBe(false);
  });

  it("with the switch on a free shaper has no feature the table puts on a paid tier", () => {
    const answer = entitlementsFor({ record: null, switchOn: true, view: null, now: NOW });
    for (const feature of FEATURE_IDS) {
      // No feature sits on the free tier today, but one may be moved there by a one-line edit; it would then be had.
      if (!whatTheTableGives("free").includes(feature)) expect(answer.has(feature), feature).toBe(false);
    }
  });

  it("with the switch on each tier's limits are the table's own two counts", () => {
    for (const [record, tier] of [[null, "free"], [LOW, "low"], [HIGH, "high"]] as const) {
      expect(entitlementsFor({ record, switchOn: true, view: null, now: NOW }).limits).toEqual({ ...LIMITS[tier] });
    }
  });

  it("a text that is no feature is never had, on today's site or under the tiers", () => {
    for (const switchOn of [false, true]) {
      const answer = entitlementsFor({ record: HIGH, switchOn, view: null, now: NOW });
      expect(answer.has("not-a-feature" as FeatureId)).toBe(false);
      expect(answer.has("toString" as FeatureId)).toBe(false);
    }
  });

  it("the pretend record the browser suite's stand-ins use is a plain high grant with no end date", () => {
    expect(PRETEND_HIGH_RECORD).toEqual({ grantTier: "high", grantEndsAt: null });
    expect(entitlementsFor({ record: PRETEND_HIGH_RECORD, switchOn: false, view: null, now: NOW }).tier).toBe("high");
  });

  it("takes a record, the switch, a view and the time, and nothing else: there is nowhere to pass a claim", () => {
    expect(entitlementsFor).toHaveLength(1);
    const withAClaim = { record: null, switchOn: false, view: null, now: NOW, sessionClaims: { metadata: { plan: "pro" } } };
    expect(entitlementsFor(withAClaim).tier).toBe("free");
    expect(entitlementsFor(withAClaim).has("branding")).toBe(false);
  });
});

describe("switchIsOn: the go-live switch (D-01, D-02, D-17)", () => {
  it("is the server setting SHAPER_TIERS_LIVE", () => {
    expect(TIERS_LIVE_ENV).toBe("SHAPER_TIERS_LIVE");
  });

  it.each(["production", "development", undefined])("exactly 1 is on when VERCEL_ENV is %j", (vercelEnv) => {
    expect(switchIsOn("1", vercelEnv)).toBe(true);
  });

  it.each([undefined, "", "0", "true", "TRUE", "yes", "1 ", " 1", "01", "on"])("%j is off", (flag) => {
    expect(switchIsOn(flag, "production")).toBe(false);
    expect(switchIsOn(flag, undefined)).toBe(false);
  });

  it("exactly 1 on a Preview deployment (VERCEL_ENV preview) is off: previews read the real shapers' boards", () => {
    expect(switchIsOn("1", "preview")).toBe(false);
  });
});

describe("tierViewEnabled: the dev picker is dead in a production build (D-05)", () => {
  it("is the server setting SHAPER_TIER_PICKER", () => {
    expect(TIER_PICKER_ENV).toBe("SHAPER_TIER_PICKER");
  });

  it("is on outside a production build with the setting exactly 1", () => {
    expect(tierViewEnabled({ nodeEnv: "development", flag: "1" })).toBe(true);
    expect(tierViewEnabled({ nodeEnv: "test", flag: "1" })).toBe(true);
    expect(tierViewEnabled({ nodeEnv: undefined, flag: "1" })).toBe(true);
  });

  it("is off in a production build, whatever the setting says", () => {
    expect(tierViewEnabled({ nodeEnv: "production", flag: "1" })).toBe(false);
  });

  it.each([undefined, "", "0", "true", " 1"])("is off with the setting %j", (flag) => {
    expect(tierViewEnabled({ nodeEnv: "development", flag })).toBe(false);
  });
});

describe("tierViewChoice: the picker's four views (D-06), and My own account is not one of them (D-18)", () => {
  it("there are four views: the three tiers and the live site as it is today", () => {
    expect(TIER_VIEWS).toEqual(["free", "low", "high", "live-today"]);
  });

  it.each(["free", "low", "high", "live-today"] as const)("%s is a view", (text) => {
    expect(tierViewChoice(text)).toBe(text);
  });

  it.each([undefined, "", "own", "my-own-account", "HIGH", "Free", "pro", "live today", "toString", "__proto__"])(
    "%j is no view",
    (text) => {
      expect(tierViewChoice(text)).toBeNull();
    },
  );
});

describe("the picker's cookie", () => {
  it("is named shaper-tier-view", () => {
    expect(TIER_VIEW_COOKIE).toBe("shaper-tier-view");
  });

  it.each(["free", "low", "high", "live-today"] as const)("picking %s names the cookie, the view and the whole site, and sets no max-age", (view) => {
    const assignment = tierViewCookieString(view);
    expect(assignment).toBe(`shaper-tier-view=${view}; path=/; SameSite=Lax`);
    expect(assignment).not.toMatch(/max-age|expires/i);
  });

  it("My own account removes it: the same cookie with an empty value, the same path, and max-age=0 (D-18)", () => {
    const cleared = tierViewClearCookieString();
    expect(cleared).toBe("shaper-tier-view=; path=/; SameSite=Lax; max-age=0");
    expect(cleared.startsWith(`${TIER_VIEW_COOKIE}=;`)).toBe(true);
    expect(cleared).toContain("path=/");
    expect(cleared).toContain("max-age=0");
  });

  it("a cleared cookie's value is no view", () => {
    expect(tierViewChoice("")).toBeNull();
  });
});

describe("toHandoff: the answer as plain JSON for the page", () => {
  const pro = entitlementsFor({ record: HIGH, switchOn: false, view: null, now: NOW });
  const low = entitlementsFor({ record: LOW, switchOn: true, view: null, now: NOW });

  it("lists the features as an array of feature ids", () => {
    const handoff = toHandoff(low, { unreadable: false, picker: null });
    expect(Array.isArray(handoff.features)).toBe(true);
    expect(handoff.features).toEqual(whatTheTableGives("low"));
    for (const feature of handoff.features) expect(FEATURE_IDS).toContain(feature);
  });

  it("carries numbers for a tier's limits and null for no limit", () => {
    expect(toHandoff(low, { unreadable: false, picker: null }).limits).toEqual({ ...LIMITS.low });
    expect(toHandoff(pro, { unreadable: false, picker: null }).limits).toEqual({ savedBoards: null, privateBoards: null });
  });

  it.each([
    ["today's Pro account, no picker", pro, { unreadable: false, picker: null }],
    ["a low-tier shaper with the picker on and no view picked (My own account)", low, { unreadable: false, picker: { choice: null, switchOn: true } }],
    ["a low-tier shaper seen through a picked view", low, { unreadable: false, picker: { choice: "low" as const, switchOn: false } }],
    ["an account whose record could not be read", entitlementsFor({ record: null, switchOn: false, view: null, now: NOW }), { unreadable: true, picker: null }],
  ])("equals its own JSON round trip: %s", (_name, entitlements, extra) => {
    const handoff = toHandoff(entitlements, extra);
    expect(JSON.parse(JSON.stringify(handoff))).toEqual(handoff);
    expect(Object.keys(handoff).sort()).toEqual(["features", "limits", "live", "picker", "tier", "unreadable"]);
    expect(handoff.unreadable).toBe(extra.unreadable);
    expect(handoff.picker).toEqual(extra.picker);
    expect(handoff.tier).toBe(entitlements.tier);
    expect(handoff.live).toBe(entitlements.live);
  });
});

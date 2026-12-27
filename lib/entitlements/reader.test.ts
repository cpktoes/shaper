import { describe, expect, it } from "vitest";
import {
  PRETEND_HIGH_RECORD,
  SWITCH_MODES,
  TIERS_INTERIM_VALUE,
  TIERS_LIVE_ENV,
  TIER_PICKER_ENV,
  TIER_VIEWS,
  TIER_VIEW_COOKIE,
  entitlementsFor,
  switchMode,
  tierViewChoice,
  tierViewClearCookieString,
  tierViewCookieString,
  tierViewEnabled,
  toHandoff,
  type AccountRecord,
  type Entitlements,
  type SwitchMode,
  type TierView,
} from "./reader";
import { FEATURES, FEATURE_IDS, LIMITS, TIER_IDS, TODAY_PRO_FEATURES, type FeatureId, type TierId } from "./tier-table";

/**
 * The one reader (Phase 25, SRV-02; Phase 26, D-11), pinned as sentences about a shaper. Every row of the big table
 * below is one account (what its record holds), one of the go-live switch's three states, whether the caller is signed
 * in, one dev view or none, and what that shaper may do.
 *
 * The switch has three states (Phase 26, D-11): `off` is today's site, `interim` is the time between Phases 25 and 26
 * going live and the day charging starts, and `on` is the tier table enforced. Whether the caller is signed in matters
 * in the interim state only, so every off and on row is asked both ways (`either`) and must answer the same.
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
  mode: SwitchMode;
  /** `either`: the row is asked signed in and signed out, and both must give this answer. */
  signedIn: boolean | "either";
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
/**
 * The interim state's signed-in shaper (D-11): everything the high tier has except that new boards still start public,
 * no board count, as many private boards as they like.
 */
const INTERIM_SHAPER = {
  tier: "high",
  live: false,
  features: EVERYTHING.filter((feature) => feature !== "private-by-default"),
  savedBoards: null,
  privateBoards: null,
} as const;
/** The interim state's account whose record grants the high tier: the one case where new boards start private. */
const INTERIM_HIGH_ACCOUNT = { tier: "high", live: false, features: EVERYTHING, savedBoards: null, privateBoards: null } as const;

const ROWS: Row[] = [
  // The switch off: exactly today's site (D-04).
  { shaper: "an account with no record, switch off, keeps everything that is free today and gains no limit", record: null, mode: "off", signedIn: "either", view: null, ...TODAY_FREE },
  { shaper: "a hand-marked account (high, no end date), switch off, has everything and no limit", record: HIGH, mode: "off", signedIn: "either", view: null, ...TODAY_PRO_ACCOUNT },
  { shaper: "a high grant that ended yesterday, switch off, is a free account", record: { grantTier: "high", grantEndsAt: YESTERDAY }, mode: "off", signedIn: "either", view: null, ...TODAY_FREE },
  { shaper: "a high grant that ends at this very moment, switch off, is a free account", record: { grantTier: "high", grantEndsAt: NOW }, mode: "off", signedIn: "either", view: null, ...TODAY_FREE },
  { shaper: "a high grant that ends tomorrow, switch off, is still today's Pro account", record: { grantTier: "high", grantEndsAt: TOMORROW }, mode: "off", signedIn: "either", view: null, ...TODAY_PRO_ACCOUNT },
  { shaper: "a low grant, switch off, means nothing on today's site", record: LOW, mode: "off", signedIn: "either", view: null, ...TODAY_FREE },
  { shaper: "a record whose tier reads pro, switch off, is a free account", record: { grantTier: "pro", grantEndsAt: null }, mode: "off", signedIn: "either", view: null, ...TODAY_FREE },
  { shaper: "a record whose tier reads HIGH in capitals, switch off, is a free account", record: { grantTier: "HIGH", grantEndsAt: null }, mode: "off", signedIn: "either", view: null, ...TODAY_FREE },
  { shaper: "a record whose tier is an empty text, switch off, is a free account", record: { grantTier: "", grantEndsAt: null }, mode: "off", signedIn: "either", view: null, ...TODAY_FREE },
  { shaper: "a record with no tier at all, switch off, is a free account", record: { grantTier: null, grantEndsAt: null }, mode: "off", signedIn: "either", view: null, ...TODAY_FREE },
  { shaper: "a record whose end date is not a date, switch off, is a free account", record: { grantTier: "high", grantEndsAt: new Date("not a date") }, mode: "off", signedIn: "either", view: null, ...TODAY_FREE },

  // The switch on: the tier table decides.
  { shaper: "an account with no record, switch on, is on the free tier and gets the free tier's board counts", record: null, mode: "on", signedIn: "either", view: null, tier: "free", live: true, features: whatTheTableGives("free"), ...LIMITS.free },
  { shaper: "a low grant, switch on, is on the low tier and gets the low tier's board counts", record: LOW, mode: "on", signedIn: "either", view: null, tier: "low", live: true, features: whatTheTableGives("low"), ...LIMITS.low },
  { shaper: "a high grant, switch on, has everything and gets the high tier's board counts", record: HIGH, mode: "on", signedIn: "either", view: null, tier: "high", live: true, features: EVERYTHING, ...LIMITS.high },
  { shaper: "a high grant that ended yesterday, switch on, is on the free tier", record: { grantTier: "high", grantEndsAt: YESTERDAY }, mode: "on", signedIn: "either", view: null, tier: "free", live: true, features: whatTheTableGives("free"), ...LIMITS.free },
  { shaper: "a low grant that ends tomorrow, switch on, is still on the low tier", record: { grantTier: "low", grantEndsAt: TOMORROW }, mode: "on", signedIn: "either", view: null, tier: "low", live: true, features: whatTheTableGives("low"), ...LIMITS.low },
  { shaper: "a record whose tier reads pro, switch on, is on the free tier", record: { grantTier: "pro", grantEndsAt: null }, mode: "on", signedIn: "either", view: null, tier: "free", live: true, features: whatTheTableGives("free"), ...LIMITS.free },
  { shaper: "a record whose tier reads HIGH in capitals, switch on, is on the free tier", record: { grantTier: "HIGH", grantEndsAt: null }, mode: "on", signedIn: "either", view: null, tier: "free", live: true, features: whatTheTableGives("free"), ...LIMITS.free },

  // The dev picker's views (D-06, D-07): a picked tier wins over the record and the switch; live-today is the switch off.
  { shaper: "a high grant, switch on, seen as the live site is today (live-today), is today's Pro account", record: HIGH, mode: "on", signedIn: "either", view: "live-today", ...TODAY_PRO_ACCOUNT },
  { shaper: "an account with no record, switch on, seen as live-today, is today's free account", record: null, mode: "on", signedIn: "either", view: "live-today", ...TODAY_FREE },
  { shaper: "a low grant, switch on, seen as live-today, is today's free account", record: LOW, mode: "on", signedIn: "either", view: "live-today", ...TODAY_FREE },
  { shaper: "an account with no record, switch off, seen as the high tier, has everything and gets the high tier's board counts", record: null, mode: "off", signedIn: "either", view: "high", tier: "high", live: true, features: EVERYTHING, ...LIMITS.high },
  { shaper: "a high grant, switch on, seen as Free, is on the free tier and gets the free tier's board counts", record: HIGH, mode: "on", signedIn: "either", view: "free", tier: "free", live: true, features: whatTheTableGives("free"), ...LIMITS.free },
  { shaper: "a high grant, switch off, seen as the low tier, is on the low tier and gets the low tier's board counts", record: HIGH, mode: "off", signedIn: "either", view: "low", tier: "low", live: true, features: whatTheTableGives("low"), ...LIMITS.low },

  // The interim state (Phase 26, D-11): from go-live until charging starts, every signed-in shaper has the high tier's
  // features, new boards still start public, and a signed-out visitor is exactly today's visitor.
  { shaper: "a signed-in shaper with no record, interim, has every feature except new boards starting private, and no limit", record: null, mode: "interim", signedIn: true, view: null, ...INTERIM_SHAPER },
  { shaper: "a signed-in hand-marked account (high, no end date), interim, has everything, new boards starting private included", record: HIGH, mode: "interim", signedIn: true, view: null, ...INTERIM_HIGH_ACCOUNT },
  { shaper: "a signed-in high grant that ends tomorrow, interim, still has everything", record: { grantTier: "high", grantEndsAt: TOMORROW }, mode: "interim", signedIn: true, view: null, ...INTERIM_HIGH_ACCOUNT },
  { shaper: "a signed-in low grant, interim, is as an account with no record: new boards start public", record: LOW, mode: "interim", signedIn: true, view: null, ...INTERIM_SHAPER },
  { shaper: "a signed-in high grant that ended yesterday, interim, is as an account with no record: new boards start public", record: { grantTier: "high", grantEndsAt: YESTERDAY }, mode: "interim", signedIn: true, view: null, ...INTERIM_SHAPER },
  { shaper: "a signed-in high grant that ends at this very moment, interim, is as an account with no record", record: { grantTier: "high", grantEndsAt: NOW }, mode: "interim", signedIn: true, view: null, ...INTERIM_SHAPER },
  { shaper: "a signed-in record whose tier reads pro, interim, is as an account with no record: new boards start public", record: { grantTier: "pro", grantEndsAt: null }, mode: "interim", signedIn: true, view: null, ...INTERIM_SHAPER },
  { shaper: "a signed-in record whose tier reads HIGH in capitals, interim, is as an account with no record", record: { grantTier: "HIGH", grantEndsAt: null }, mode: "interim", signedIn: true, view: null, ...INTERIM_SHAPER },
  { shaper: "a signed-out visitor, interim, is exactly today's visitor: everything free today, none of the Pro seven", record: null, mode: "interim", signedIn: false, view: null, ...TODAY_FREE },
  { shaper: "a signed-out caller handed a high record anyway, interim, is still today's visitor: only an account can hold a grant", record: HIGH, mode: "interim", signedIn: false, view: null, ...TODAY_FREE },

  // The views and the interim state: a picked tier wins over it, live-today ignores it, and live-interim (D-11) answers
  // as the interim state from the real record and the real sign-in, whatever the real switch says.
  { shaper: "a signed-in shaper with no record, interim, seen as Free, is on the free tier with the free tier's board counts", record: null, mode: "interim", signedIn: "either", view: "free", tier: "free", live: true, features: whatTheTableGives("free"), ...LIMITS.free },
  { shaper: "an account with no record, interim, seen as the high tier, has everything and the high tier's board counts", record: null, mode: "interim", signedIn: "either", view: "high", tier: "high", live: true, features: EVERYTHING, ...LIMITS.high },
  { shaper: "an account with no record, interim, seen as live-today, is today's free account", record: null, mode: "interim", signedIn: "either", view: "live-today", ...TODAY_FREE },
  { shaper: "a high grant, interim, seen as live-today, is today's Pro account", record: HIGH, mode: "interim", signedIn: "either", view: "live-today", ...TODAY_PRO_ACCOUNT },
  { shaper: "a signed-in shaper with no record, switch off, seen as the site will be until charging starts (live-interim), is the interim shaper", record: null, mode: "off", signedIn: true, view: "live-interim", ...INTERIM_SHAPER },
  { shaper: "a signed-in shaper with no record, switch on, seen as live-interim, is the interim shaper", record: null, mode: "on", signedIn: true, view: "live-interim", ...INTERIM_SHAPER },
  { shaper: "a signed-in high grant, switch on, seen as live-interim, has everything and no board count", record: HIGH, mode: "on", signedIn: true, view: "live-interim", ...INTERIM_HIGH_ACCOUNT },
  { shaper: "a signed-in low grant, switch off, seen as live-interim, is the interim shaper", record: LOW, mode: "off", signedIn: true, view: "live-interim", ...INTERIM_SHAPER },
  { shaper: "a signed-out visitor, switch off, seen as live-interim, is today's visitor", record: null, mode: "off", signedIn: false, view: "live-interim", ...TODAY_FREE },
  { shaper: "a signed-out visitor, switch on, seen as live-interim, is today's visitor", record: null, mode: "on", signedIn: false, view: "live-interim", ...TODAY_FREE },

  // The sixth view (Phase 28): a shaper whose plan can't be read. Asked for the view alone, the reader answers what the
  // lowest tier is answered with the new rules on, whatever the record and the switch say. It marks nothing: the
  // server's seam is what says the record could not be read.
  { shaper: "an account with no record, switch off, seen as a plan that can't be read, is answered as the lowest tier with its board counts", record: null, mode: "off", signedIn: "either", view: "unreadable", tier: "free", live: true, features: whatTheTableGives("free"), ...LIMITS.free },
  { shaper: "a high grant, switch off, seen as a plan that can't be read, is answered as the lowest tier: the record is never trusted", record: HIGH, mode: "off", signedIn: "either", view: "unreadable", tier: "free", live: true, features: whatTheTableGives("free"), ...LIMITS.free },
  { shaper: "a high grant, interim, seen as a plan that can't be read, is answered as the lowest tier", record: HIGH, mode: "interim", signedIn: "either", view: "unreadable", tier: "free", live: true, features: whatTheTableGives("free"), ...LIMITS.free },
  { shaper: "a low grant, switch on, seen as a plan that can't be read, is answered as the lowest tier", record: LOW, mode: "on", signedIn: "either", view: "unreadable", tier: "free", live: true, features: whatTheTableGives("free"), ...LIMITS.free },
];

/** Every way a row is asked: once as written, or signed in and signed out for a row that says `either`. */
function askedAs(row: Row): boolean[] {
  return row.signedIn === "either" ? [true, false] : [row.signedIn];
}

describe("entitlementsFor: who has what", () => {
  it.each(ROWS)("$shaper", (row) => {
    for (const signedIn of askedAs(row)) {
      const said = signedIn ? "signed in" : "signed out";
      const answer = entitlementsFor({ record: row.record, mode: row.mode, signedIn, view: row.view, now: NOW });
      expect(answer.tier, said).toBe(row.tier);
      expect(answer.live, said).toBe(row.live);
      expect(featuresOf(answer), said).toEqual(row.features);
      expect(answer.limits, said).toEqual({ savedBoards: row.savedBoards, privateBoards: row.privateBoards });
    }
  });

  it("every off row and every on row with no interim view is asked signed in and signed out: signing in changes nothing outside the interim state", () => {
    const outsideInterim = ROWS.filter((row) => row.mode !== "interim" && row.view !== "live-interim");
    expect(outsideInterim.length).toBeGreaterThanOrEqual(24);
    for (const row of outsideInterim) expect(row.signedIn, row.shaper).toBe("either");
  });

  it("nothing new is locked on today's site: with the switch off every account, marked or not, has all four features that are free today", () => {
    expect([...NEW_LOCKS].sort()).toEqual(["brd-export", "brd-open", "full-size-printing", "photo-trace"]);
    for (const record of [null, LOW, HIGH, { grantTier: "pro", grantEndsAt: null }]) {
      const answer = entitlementsFor({ record, mode: "off", signedIn: true, view: null, now: NOW });
      for (const feature of NEW_LOCKS) expect(answer.has(feature), `${record?.grantTier ?? "no record"}: ${feature}`).toBe(true);
      expect(answer.limits.savedBoards).toBeNull();
    }
  });

  it("with the switch off an account with no record has none of today's seven Pro features", () => {
    const answer = entitlementsFor({ record: null, mode: "off", signedIn: true, view: null, now: NOW });
    expect(TODAY_PRO).toHaveLength(7);
    for (const feature of TODAY_PRO) expect(answer.has(feature), feature).toBe(false);
  });

  it("with the switch on a low-tier shaper may make boards private, but their new boards start public (D-16)", () => {
    const answer = entitlementsFor({ record: LOW, mode: "on", signedIn: true, view: null, now: NOW });
    expect(answer.has("private-boards")).toBe(true);
    expect(answer.has("private-by-default")).toBe(false);
  });

  it("with the switch on a free shaper has no feature the table puts on a paid tier", () => {
    const answer = entitlementsFor({ record: null, mode: "on", signedIn: true, view: null, now: NOW });
    for (const feature of FEATURE_IDS) {
      // No feature sits on the free tier today, but one may be moved there by a one-line edit; it would then be had.
      if (!whatTheTableGives("free").includes(feature)) expect(answer.has(feature), feature).toBe(false);
    }
  });

  it("with the switch on each tier's limits are the table's own two counts", () => {
    for (const [record, tier] of [[null, "free"], [LOW, "low"], [HIGH, "high"]] as const) {
      expect(entitlementsFor({ record, mode: "on", signedIn: true, view: null, now: NOW }).limits).toEqual({ ...LIMITS[tier] });
    }
  });

  it("a text that is no feature is never had, on today's site, in the interim state or under the tiers", () => {
    for (const mode of SWITCH_MODES) {
      const answer = entitlementsFor({ record: HIGH, mode, signedIn: true, view: null, now: NOW });
      expect(answer.has("not-a-feature" as FeatureId), mode).toBe(false);
      expect(answer.has("toString" as FeatureId), mode).toBe(false);
      expect(answer.has("__proto__" as FeatureId), mode).toBe(false);
    }
  });

  it("the pretend record the browser suite's stand-ins use is a plain high grant with no end date", () => {
    expect(PRETEND_HIGH_RECORD).toEqual({ grantTier: "high", grantEndsAt: null });
    expect(entitlementsFor({ record: PRETEND_HIGH_RECORD, mode: "off", signedIn: true, view: null, now: NOW }).tier).toBe("high");
  });

  it("takes a record, the switch's state, whether the caller is signed in, a view and the time, and nothing else: there is nowhere to pass a claim", () => {
    expect(entitlementsFor).toHaveLength(1);
    const withAClaim = { record: null, mode: "off" as const, signedIn: true, view: null, now: NOW, sessionClaims: { metadata: { plan: "pro" } } };
    expect(entitlementsFor(withAClaim).tier).toBe("free");
    expect(entitlementsFor(withAClaim).has("branding")).toBe(false);
  });
});

describe("the interim state (Phase 26, D-11): from go-live until charging starts", () => {
  const interim = (record: AccountRecord | null, signedIn: boolean) => entitlementsFor({ record, mode: "interim", signedIn, view: null, now: NOW });

  it("a signed-in shaper with no record has the four files, private boards, the brand on prints and the logo in the Shop", () => {
    const answer = interim(null, true);
    // Written out by hand, the founder's own list (D-11), so a change to the table cannot quietly change this sentence.
    expect(answer.has("step-export")).toBe(true);
    expect(answer.has("dxf-export")).toBe(true);
    expect(answer.has("long-sheet")).toBe(true);
    expect(answer.has("brd-export")).toBe(true);
    expect(answer.has("private-boards")).toBe(true);
    expect(answer.has("branding")).toBe(true);
    expect(answer.has("shop-logo")).toBe(true);
    // And nothing that is free today is locked.
    expect(answer.has("brd-open")).toBe(true);
    expect(answer.has("full-size-printing")).toBe(true);
    expect(answer.has("photo-trace")).toBe(true);
  });

  it("has no saved-board limit and no private-board limit, for every signed-in shaper whatever the record", () => {
    for (const record of [null, LOW, HIGH, { grantTier: "pro", grantEndsAt: null }]) {
      expect(interim(record, true).limits, record?.grantTier ?? "no record").toEqual({ savedBoards: null, privateBoards: null });
    }
  });

  it("new boards still start public (the founder: \"keep all new boards start public\"): only a record that grants the high tier starts them private", () => {
    const notHigh: [string, AccountRecord | null][] = [
      ["no record", null],
      ["a low grant", LOW],
      ["a high grant that ended yesterday", { grantTier: "high", grantEndsAt: YESTERDAY }],
      ["a tier text of pro", { grantTier: "pro", grantEndsAt: null }],
      ["a tier text of HIGH in capitals", { grantTier: "HIGH", grantEndsAt: null }],
      ["an empty tier text", { grantTier: "", grantEndsAt: null }],
      ["a record with no tier at all", { grantTier: null, grantEndsAt: null }],
      ["a high grant whose end date is not a date", { grantTier: "high", grantEndsAt: new Date("not a date") }],
    ];
    for (const [name, record] of notHigh) {
      expect(interim(record, true).has("private-by-default"), name).toBe(false);
      // The choice per board stays: only the starting state differs.
      expect(interim(record, true).has("private-boards"), name).toBe(true);
    }
    expect(interim(HIGH, true).has("private-by-default")).toBe(true);
    expect(interim({ grantTier: "high", grantEndsAt: TOMORROW }, true).has("private-by-default")).toBe(true);
  });

  it("a signed-out visitor has, feature for feature and limit for limit, exactly what a signed-out visitor has with the switch off (D-07)", () => {
    const off = entitlementsFor({ record: null, mode: "off", signedIn: false, view: null, now: NOW });
    const answer = interim(null, false);
    expect(answer.tier).toBe(off.tier);
    expect(answer.live).toBe(off.live);
    for (const feature of FEATURE_IDS) expect(answer.has(feature), feature).toBe(off.has(feature));
    expect(answer.limits).toEqual(off.limits);
    // In plain words: Export .brd stays, and none of today's seven Pro features is had.
    expect(answer.has("brd-export")).toBe(true);
    for (const feature of TODAY_PRO) expect(answer.has(feature), feature).toBe(false);
    expect(answer.limits).toEqual({ savedBoards: null, privateBoards: 0 });
  });

  it("signed in means exactly true: anything else a careless caller passes reads as signed out", () => {
    for (const notTrue of [false, undefined, null, 1, "true", "yes", {}]) {
      const answer = entitlementsFor({ record: HIGH, mode: "interim", signedIn: notTrue as unknown as boolean, view: null, now: NOW });
      expect(answer.tier, String(notTrue)).toBe("free");
      expect(answer.has("step-export"), String(notTrue)).toBe(false);
      expect(answer.has("private-boards"), String(notTrue)).toBe(false);
    }
  });

  it("a state that is none of the three reads as off: today's site", () => {
    for (const notAMode of ["INTERIM", "1", "", "live", undefined, null, true]) {
      const answer = entitlementsFor({ record: null, mode: notAMode as unknown as SwitchMode, signedIn: true, view: null, now: NOW });
      expect(answer.tier, String(notAMode)).toBe("free");
      expect(answer.live, String(notAMode)).toBe(false);
      expect(featuresOf(answer), String(notAMode)).toEqual(NEW_LOCKS);
    }
  });

  it("the answer says the tier rules are not live: nobody is counted or limited yet (D-12 is Phase 27's rule)", () => {
    expect(interim(null, true).live).toBe(false);
    expect(interim(HIGH, true).live).toBe(false);
    expect(interim(null, false).live).toBe(false);
  });
});

describe("switchMode: the go-live switch's three states (D-01, D-02, D-17; Phase 26, D-11)", () => {
  it("is the server setting SHAPER_TIERS_LIVE", () => {
    expect(TIERS_LIVE_ENV).toBe("SHAPER_TIERS_LIVE");
  });

  it("has three states, off, interim and on, and the interim state's value is the word interim", () => {
    expect(SWITCH_MODES).toEqual(["off", "interim", "on"]);
    expect(TIERS_INTERIM_VALUE).toBe("interim");
  });

  it.each(["production", "development", undefined])("exactly 1 is on when VERCEL_ENV is %j", (vercelEnv) => {
    expect(switchMode("1", vercelEnv)).toBe("on");
  });

  it.each(["production", "development", undefined])("exactly interim is interim when VERCEL_ENV is %j", (vercelEnv) => {
    expect(switchMode("interim", vercelEnv)).toBe("interim");
  });

  it.each([
    undefined,
    "",
    "0",
    "true",
    "TRUE",
    "yes",
    "1 ",
    " 1",
    "01",
    "on",
    "off",
    "2",
    "INTERIM",
    "Interim",
    " interim",
    "interim ",
    "interim\n",
    "interim,1",
    "1,interim",
    "inter",
  ])("%j is off: a value typed wrong is today's site, never a state nobody chose (T-26-20)", (flag) => {
    expect(switchMode(flag, "production")).toBe("off");
    expect(switchMode(flag, undefined)).toBe("off");
  });

  it("on a Preview deployment (VERCEL_ENV preview) every value is off: previews read the real shapers' boards (T-26-21)", () => {
    expect(switchMode("1", "preview")).toBe("off");
    expect(switchMode("interim", "preview")).toBe("off");
    expect(switchMode(undefined, "preview")).toBe("off");
  });

  it("only the exact word preview is a Preview: any other VERCEL_ENV follows the setting", () => {
    for (const vercelEnv of ["Preview", "PREVIEW", " preview", "prev", ""]) {
      expect(switchMode("interim", vercelEnv), vercelEnv).toBe("interim");
      expect(switchMode("1", vercelEnv), vercelEnv).toBe("on");
    }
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

describe("tierViewChoice: the picker's six views (D-06; Phase 26, D-11; Phase 28), and My own account is not one of them (D-18)", () => {
  it("there are six views: the three tiers, the live site as it is today, the live site as it will be until charging starts, and a plan that can't be read, last", () => {
    expect(TIER_VIEWS).toEqual(["free", "low", "high", "live-today", "live-interim", "unreadable"]);
    expect(TIER_VIEWS).toHaveLength(6);
    expect(TIER_VIEWS[TIER_VIEWS.length - 1]).toBe("unreadable");
  });

  it.each(["free", "low", "high", "live-today", "live-interim", "unreadable"] as const)("%s is a view", (text) => {
    expect(tierViewChoice(text)).toBe(text);
  });

  it.each([
    undefined,
    "",
    "own",
    "my-own-account",
    "HIGH",
    "Free",
    "pro",
    "live today",
    "interim",
    "live-interim ",
    "LIVE-INTERIM",
    "Unreadable",
    "unreadable ",
    "unread",
    "toString",
    "__proto__",
  ])("%j is no view", (text) => {
    expect(tierViewChoice(text)).toBeNull();
  });
});

describe("the sixth view, a plan that can't be read (Phase 28): the reader answers the lowest tier and marks nothing", () => {
  const records: (AccountRecord | null)[] = [null, LOW, HIGH, PRETEND_HIGH_RECORD, { grantTier: "high", grantEndsAt: TOMORROW }];

  it("is answered exactly as the lowest tier's own view is, for every record, every state of the switch, signed in or not", () => {
    for (const record of records) {
      for (const mode of SWITCH_MODES) {
        for (const signedIn of [true, false]) {
          const label = `${JSON.stringify(record)} ${mode} ${signedIn}`;
          const played = entitlementsFor({ record, mode, signedIn, view: "unreadable", now: NOW });
          const lowest = entitlementsFor({ record, mode, signedIn, view: TIER_IDS[0], now: NOW });
          expect(played.tier, label).toBe(lowest.tier);
          expect(played.live, label).toBe(lowest.live);
          expect(featuresOf(played), label).toEqual(featuresOf(lowest));
          expect(played.limits, label).toEqual(lowest.limits);
        }
      }
    }
  });

  it("claims nothing a paid tier adds, even when handed a record on the high tier", () => {
    const played = entitlementsFor({ record: PRETEND_HIGH_RECORD, mode: "interim", signedIn: true, view: "unreadable", now: NOW });
    expect(played.tier).toBe(TIER_IDS[0]);
    expect(featuresOf(played)).toEqual(whatTheTableGives(TIER_IDS[0]));
    for (const feature of FEATURE_IDS.filter((id) => !whatTheTableGives(TIER_IDS[0]).includes(id))) {
      expect(played.has(feature), feature).toBe(false);
    }
  });

  it("the answer has no word of its own for unreadable: the seam hands that to the page beside it", () => {
    const played = entitlementsFor({ record: null, mode: "off", signedIn: true, view: "unreadable", now: NOW });
    expect(Object.keys(played).sort()).toEqual(["has", "limits", "live", "tier"]);
    expect(toHandoff(played, { unreadable: true, signedIn: true, picker: { choice: "unreadable", mode: "off" } })).toMatchObject({
      unreadable: true,
      signedIn: true,
      live: true,
      picker: { choice: "unreadable", mode: "off" },
    });
    expect(toHandoff(played, { unreadable: false, signedIn: false, picker: null }).unreadable).toBe(false);
  });
});

describe("the picker's cookie", () => {
  it("is named shaper-tier-view", () => {
    expect(TIER_VIEW_COOKIE).toBe("shaper-tier-view");
  });

  it.each(["free", "low", "high", "live-today", "live-interim", "unreadable"] as const)("picking %s names the cookie, the view and the whole site, and sets no max-age", (view) => {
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
  const pro = entitlementsFor({ record: HIGH, mode: "off", signedIn: true, view: null, now: NOW });
  const low = entitlementsFor({ record: LOW, mode: "on", signedIn: true, view: null, now: NOW });
  const interimShaper = entitlementsFor({ record: null, mode: "interim", signedIn: true, view: null, now: NOW });

  it("the picker's handoff says which of the three states the real switch is in", () => {
    for (const mode of SWITCH_MODES) {
      expect(toHandoff(low, { unreadable: false, signedIn: true, picker: { choice: null, mode } }).picker).toEqual({ choice: null, mode });
    }
  });

  it("the interim shaper's handoff lists every feature except new boards starting private, and no limit", () => {
    const handoff = toHandoff(interimShaper, { unreadable: false, signedIn: true, picker: null });
    expect(handoff.tier).toBe("high");
    expect(handoff.live).toBe(false);
    expect(handoff.features).toEqual(FEATURE_IDS.filter((feature) => feature !== "private-by-default"));
    expect(handoff.limits).toEqual({ savedBoards: null, privateBoards: null });
  });

  it("lists the features as an array of feature ids", () => {
    const handoff = toHandoff(low, { unreadable: false, signedIn: true, picker: null });
    expect(Array.isArray(handoff.features)).toBe(true);
    expect(handoff.features).toEqual(whatTheTableGives("low"));
    for (const feature of handoff.features) expect(FEATURE_IDS).toContain(feature);
  });

  it("carries numbers for a tier's limits and null for no limit", () => {
    expect(toHandoff(low, { unreadable: false, signedIn: true, picker: null }).limits).toEqual({ ...LIMITS.low });
    expect(toHandoff(pro, { unreadable: false, signedIn: true, picker: null }).limits).toEqual({ savedBoards: null, privateBoards: null });
  });

  it.each([
    ["today's Pro account, no picker", pro, { unreadable: false, signedIn: true, picker: null }],
    ["a low-tier shaper with the picker on and no view picked (My own account)", low, { unreadable: false, signedIn: true, picker: { choice: null, mode: "on" as const } }],
    ["a low-tier shaper seen through a picked view", low, { unreadable: false, signedIn: true, picker: { choice: "low" as const, mode: "off" as const } }],
    ["the interim shaper seen as the site will be until charging starts", interimShaper, { unreadable: false, signedIn: true, picker: { choice: "live-interim" as const, mode: "interim" as const } }],
    ["an account whose record could not be read", entitlementsFor({ record: null, mode: "off", signedIn: true, view: null, now: NOW }), { unreadable: true, signedIn: true, picker: null }],
    ["a signed-out visitor with the new rules on", entitlementsFor({ record: null, mode: "on", signedIn: false, view: null, now: NOW }), { unreadable: false, signedIn: false, picker: null }],
  ])("equals its own JSON round trip: %s", (_name, entitlements, extra) => {
    const handoff = toHandoff(entitlements, extra);
    expect(JSON.parse(JSON.stringify(handoff))).toEqual(handoff);
    expect(Object.keys(handoff).sort()).toEqual(["features", "limits", "live", "picker", "signedIn", "tier", "unreadable"]);
    expect(handoff.unreadable).toBe(extra.unreadable);
    expect(handoff.signedIn).toBe(extra.signedIn);
    expect(handoff.picker).toEqual(extra.picker);
    expect(handoff.tier).toBe(entitlements.tier);
    expect(handoff.live).toBe(entitlements.live);
  });

  describe("signedIn: whether the shaper is signed in travels beside the answer (Phase 27, D-11)", () => {
    const visitor = entitlementsFor({ record: null, mode: "on", signedIn: false, view: null, now: NOW });
    const fair = entitlementsFor({ record: null, mode: "on", signedIn: true, view: null, now: NOW });

    it("a signed-out request hands the page signedIn false, a signed-in one hands true", () => {
      expect(toHandoff(visitor, { unreadable: false, signedIn: false, picker: null }).signedIn).toBe(false);
      expect(toHandoff(fair, { unreadable: false, signedIn: true, picker: null }).signedIn).toBe(true);
    });

    it("it is the only thing that tells a visitor from a free account: the rest of the two hand-offs is the same", () => {
      const asVisitor = toHandoff(visitor, { unreadable: false, signedIn: false, picker: null });
      const asFair = toHandoff(fair, { unreadable: false, signedIn: true, picker: null });
      expect({ ...asVisitor, signedIn: null }).toEqual({ ...asFair, signedIn: null });
      expect(asVisitor.signedIn).not.toBe(asFair.signedIn);
    });

    it("a signed-in shaper whose record could not be read is handed signedIn true beside unreadable true", () => {
      const handoff = toHandoff(fair, { unreadable: true, signedIn: true, picker: null });
      expect(handoff.signedIn).toBe(true);
      expect(handoff.unreadable).toBe(true);
    });

    it("it is copied from the server's own word and from nothing in the answer: every state of the switch, both ways", () => {
      for (const mode of SWITCH_MODES) {
        for (const signedIn of [true, false]) {
          const answer = entitlementsFor({ record: HIGH, mode, signedIn, view: null, now: NOW });
          expect(toHandoff(answer, { unreadable: false, signedIn, picker: null }).signedIn, `${mode} ${signedIn}`).toBe(signedIn);
        }
      }
    });

    it("it is a plain true or false, so it survives the trip to the page", () => {
      for (const signedIn of [true, false]) {
        const handoff = toHandoff(fair, { unreadable: false, signedIn, picker: null });
        expect(JSON.parse(JSON.stringify(handoff)).signedIn).toBe(signedIn);
      }
    });
  });
});

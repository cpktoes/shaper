import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CARD_GRACE_DAYS,
  PAID_SLACK_DAYS,
  PRETEND_HIGH_RECORD,
  SWITCH_MODES,
  TIERS_INTERIM_VALUE,
  TIERS_LIVE_ENV,
  TIER_PICKER_ENV,
  TIER_VIEWS,
  TIER_VIEW_COOKIE,
  earlyStanding,
  entitlementsFor,
  heldForGood,
  paidStanding,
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
import { foundingDates } from "./founding";
import { FEATURES, FEATURE_IDS, LIMITS, TIER_IDS, TIER_PRICE_CENTS, TODAY_PRO_FEATURES, type FeatureId, type TierId } from "./tier-table";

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

/**
 * A paid plan (Phase 29, plan 29-01). Since charging was built the account record also holds what Stripe says about a
 * plan the shaper pays for, and with the switch ON the reader answers the better of the grant and the paid plan. With
 * the switch off, at interim, and under every dev view, the paid facts change nothing at all.
 */
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const from = (ms: number) => new Date(NOW.getTime() + ms);

/** An account with no grant that pays for the low tier, active, with the period ending tomorrow, unless told otherwise. */
function paying(overrides: Partial<AccountRecord> = {}): AccountRecord {
  return { grantTier: null, grantEndsAt: null, paidTier: "low", paidStatus: "active", paidPeriodEnd: TOMORROW, paidCancelAt: null, pastDueSince: null, ...overrides };
}

interface PaidRow {
  shaper: string;
  record: AccountRecord;
  tier: TierId;
}

const PAID_ROWS: PaidRow[] = [
  // A plan that renews: paid to the period's end, and three days more for a renewal message that is slow to arrive.
  { shaper: "pays for the low tier, period ends tomorrow: on the low tier", record: paying(), tier: "low" },
  { shaper: "pays for the high tier, period ends tomorrow: on the high tier", record: paying({ paidTier: "high" }), tier: "high" },
  { shaper: "a plan on trial is a paid plan", record: paying({ paidStatus: "trialing" }), tier: "low" },
  { shaper: "the period ended yesterday and the renewal has not been heard of yet: still on the plan", record: paying({ paidPeriodEnd: YESTERDAY }), tier: "low" },
  { shaper: "the period ended 3 days ago less one second: still on the plan", record: paying({ paidPeriodEnd: from(-3 * DAY + SECOND) }), tier: "low" },
  { shaper: "the period ended exactly 3 days ago (period end plus 3 days is this very moment): free", record: paying({ paidPeriodEnd: from(-3 * DAY) }), tier: "free" },
  { shaper: "the period ended 3 days and one second ago: free", record: paying({ paidPeriodEnd: from(-3 * DAY - SECOND) }), tier: "free" },
  { shaper: "an active plan with no period end stored: free, nothing is assumed", record: paying({ paidPeriodEnd: null }), tier: "free" },
  { shaper: "an active plan whose period end is not a date: free", record: paying({ paidPeriodEnd: new Date("not a date") }), tier: "free" },

  // A cancelled plan: it stops at its cancel time exactly, with no days of slack.
  { shaper: "a cancelled plan one second before its cancel time: still on the plan", record: paying({ paidCancelAt: from(SECOND) }), tier: "low" },
  { shaper: "a cancelled plan at its cancel time: free", record: paying({ paidCancelAt: NOW }), tier: "free" },
  { shaper: "a cancelled plan one second after its cancel time: free", record: paying({ paidCancelAt: from(-SECOND) }), tier: "free" },
  { shaper: "a cancel time that has passed ends the plan even when the stored period runs on for a month", record: paying({ paidCancelAt: YESTERDAY, paidPeriodEnd: from(30 * DAY) }), tier: "free" },
  { shaper: "a cancel time ahead keeps the plan even when the stored period end is long past", record: paying({ paidCancelAt: TOMORROW, paidPeriodEnd: from(-30 * DAY) }), tier: "low" },
  { shaper: "a cancel time that is not a date is no cancel time: the period end decides", record: paying({ paidCancelAt: new Date("not a date") }), tier: "low" },

  // A card that failed (D-06): the plan is kept for 14 days from the first failure, and not a minute longer.
  { shaper: "past due, the card first failed a moment ago: still on the plan", record: paying({ paidStatus: "past_due", pastDueSince: from(-SECOND) }), tier: "low" },
  { shaper: "past due for 13 days 23 hours 59 minutes: still on the plan", record: paying({ paidStatus: "past_due", pastDueSince: from(-(13 * DAY + 23 * HOUR + 59 * MINUTE)) }), tier: "low" },
  { shaper: "past due for 14 days exactly: free", record: paying({ paidStatus: "past_due", pastDueSince: from(-14 * DAY) }), tier: "free" },
  { shaper: "past due for 14 days and a second: free", record: paying({ paidStatus: "past_due", pastDueSince: from(-14 * DAY - SECOND) }), tier: "free" },
  { shaper: "past due with no first-failure time stored: free, never a plan with no end", record: paying({ paidStatus: "past_due", pastDueSince: null }), tier: "free" },
  { shaper: "past due with a first-failure time that is not a date: free", record: paying({ paidStatus: "past_due", pastDueSince: new Date("not a date") }), tier: "free" },
  { shaper: "past due on day 2, whatever the period end says: the period end is not read for a failed card", record: paying({ paidStatus: "past_due", pastDueSince: from(-2 * DAY), paidPeriodEnd: from(-40 * DAY) }), tier: "low" },
  { shaper: "past due on day 2 and cancelled, cancel time already here: free, the sooner of the two ends it", record: paying({ paidStatus: "past_due", pastDueSince: from(-2 * DAY), paidCancelAt: NOW }), tier: "free" },
  { shaper: "past due on day 2 and cancelled for next week: still on the plan", record: paying({ paidStatus: "past_due", pastDueSince: from(-2 * DAY), paidCancelAt: from(7 * DAY) }), tier: "low" },
  { shaper: "past due on day 15 and cancelled for next week: free, the 14 days ran out first", record: paying({ paidStatus: "past_due", pastDueSince: from(-15 * DAY), paidCancelAt: from(7 * DAY) }), tier: "free" },

  // Every other state Stripe has for a plan, and every text that is not one, gives nothing.
  ...["canceled", "unpaid", "incomplete", "incomplete_expired", "paused", "", "ACTIVE", " active", "Past_Due"].map((status) => ({
    shaper: `a plan whose status reads "${status}": free`,
    record: paying({ paidTier: "high", paidStatus: status }),
    tier: "free" as const,
  })),
  { shaper: "a plan with no status at all: free", record: paying({ paidStatus: null }), tier: "free" },
  ...["pro", "HIGH", "Low", " low", "free", ""].map((text) => ({
    shaper: `an active plan whose tier reads "${text}": free`,
    record: paying({ paidTier: text }),
    tier: "free" as const,
  })),
  { shaper: "an active plan with no tier at all: free", record: paying({ paidTier: null }), tier: "free" },

  // A grant and a paid plan together: the better of the two, in either order.
  { shaper: "a high grant and a paid low plan: the grant is better, high", record: paying({ grantTier: "high" }), tier: "high" },
  { shaper: "a low grant and a paid high plan: the paid plan is better, high", record: paying({ grantTier: "low", paidTier: "high" }), tier: "high" },
  { shaper: "a low grant and a paid low plan: both equal, low", record: paying({ grantTier: "low" }), tier: "low" },
  { shaper: "a high grant and a paid high plan: both equal, high", record: paying({ grantTier: "high", paidTier: "high" }), tier: "high" },
  { shaper: "a high grant that ended yesterday and a paid low plan: the paid plan is what is left, low", record: paying({ grantTier: "high", grantEndsAt: YESTERDAY }), tier: "low" },
  { shaper: "a low grant and a high plan that was cancelled yesterday: the grant is what is left, low", record: paying({ grantTier: "low", paidTier: "high", paidCancelAt: YESTERDAY }), tier: "low" },
  { shaper: "a high grant and a plan 20 days past due: the grant is untouched by the failed card, high", record: paying({ grantTier: "high", paidStatus: "past_due", pastDueSince: from(-20 * DAY) }), tier: "high" },
  { shaper: "a grant that ended and a plan that ended: free", record: paying({ grantTier: "high", grantEndsAt: YESTERDAY, paidStatus: "canceled" }), tier: "free" },
];

describe("a paid plan (Phase 29): with the switch on, the better of the grant and the plan that is paid for", () => {
  it.each(PAID_ROWS)("$shaper", (row) => {
    for (const signedIn of [true, false]) {
      const answer = entitlementsFor({ record: row.record, mode: "on", signedIn, view: null, now: NOW });
      expect(answer.tier).toBe(row.tier);
      expect(answer.live).toBe(true);
      expect(featuresOf(answer)).toEqual(whatTheTableGives(row.tier));
      expect(answer.limits).toEqual({ ...LIMITS[row.tier] });
    }
  });

  it("the two lengths of time are 3 days after a period's end and 14 days after a card first fails (D-06)", () => {
    expect(PAID_SLACK_DAYS).toBe(3);
    expect(CARD_GRACE_DAYS).toBe(14);
  });

  it("a record written before billing, with no paid fields at all, answers exactly as it always has", () => {
    for (const mode of SWITCH_MODES) {
      for (const record of [HIGH, LOW, { grantTier: null, grantEndsAt: null }]) {
        const before = entitlementsFor({ record, mode, signedIn: true, view: null, now: NOW });
        const withNulls = entitlementsFor({ record: paying({ ...record, paidTier: null, paidStatus: null, paidPeriodEnd: null }), mode, signedIn: true, view: null, now: NOW });
        expect(withNulls.tier, mode).toBe(before.tier);
        expect(featuresOf(withNulls), mode).toEqual(featuresOf(before));
        expect(withNulls.limits, mode).toEqual(before.limits);
      }
    }
  });

  describe("off, interim and every dev view are untouched by a paid plan", () => {
    /** The best paid plan there is, laid over a row's own record: if paid facts could leak anywhere, this would show. */
    const withAPaidPlan = (record: AccountRecord | null): AccountRecord => paying({ ...(record ?? {}), paidTier: "high", paidPeriodEnd: from(300 * DAY) });
    const UNTOUCHED = ROWS.filter((row) => row.mode !== "on" || row.view !== null);

    it("the rows asked again are every off row, every interim row and every row under a view", () => {
      expect(UNTOUCHED.length).toBe(ROWS.filter((row) => row.mode === "off").length + ROWS.filter((row) => row.mode === "interim").length + ROWS.filter((row) => row.mode === "on" && row.view !== null).length);
      expect(ROWS.filter((row) => row.mode === "off" && row.view === null).length).toBeGreaterThanOrEqual(11);
      expect(ROWS.filter((row) => row.mode === "interim" && row.view === null).length).toBeGreaterThanOrEqual(10);
      for (const view of TIER_VIEWS) expect(UNTOUCHED.some((row) => row.view === view), view).toBe(true);
    });

    it.each(UNTOUCHED)("with a paid high plan on the record as well: $shaper", (row) => {
      for (const signedIn of askedAs(row)) {
        const said = signedIn ? "signed in" : "signed out";
        const answer = entitlementsFor({ record: withAPaidPlan(row.record), mode: row.mode, signedIn, view: row.view, now: NOW });
        expect(answer.tier, said).toBe(row.tier);
        expect(answer.live, said).toBe(row.live);
        expect(featuresOf(answer), said).toEqual(row.features);
        expect(answer.limits, said).toEqual({ savedBoards: row.savedBoards, privateBoards: row.privateBoards });
      }
    });

    it("with the switch on and no view, the same paid plan does change the answer: the rule above is not vacuous", () => {
      expect(entitlementsFor({ record: withAPaidPlan(null), mode: "on", signedIn: true, view: null, now: NOW }).tier).toBe("high");
      expect(entitlementsFor({ record: withAPaidPlan(null), mode: "off", signedIn: true, view: null, now: NOW })).toMatchObject({ tier: "free", live: false });
      expect(featuresOf(entitlementsFor({ record: withAPaidPlan(null), mode: "interim", signedIn: true, view: null, now: NOW }))).toEqual(INTERIM_SHAPER.features);
    });
  });
});

describe("paidStanding: what a paid plan is worth at a moment, and until when", () => {
  it("no record, and a record with no paid plan: nothing", () => {
    expect(paidStanding(null, NOW)).toBeNull();
    expect(paidStanding(HIGH, NOW)).toBeNull();
    expect(paidStanding({ grantTier: "high", grantEndsAt: null, paidTier: null, paidStatus: null }, NOW)).toBeNull();
  });

  it("a plan that renews: paid until 3 days after the period's end, and there is no card to fix", () => {
    expect(paidStanding(paying(), NOW)).toEqual({ tier: "low", until: new Date(TOMORROW.getTime() + 3 * DAY), fixBy: null });
  });

  it("a cancelled plan: paid until its cancel time exactly", () => {
    expect(paidStanding(paying({ paidTier: "high", paidCancelAt: from(5 * DAY) }), NOW)).toEqual({ tier: "high", until: from(5 * DAY), fixBy: null });
  });

  it("a failed card: paid until 14 days after the first failure, and that day is the day to fix the card by", () => {
    const firstFailed = from(-2 * DAY);
    const fixBy = new Date(firstFailed.getTime() + 14 * DAY);
    expect(paidStanding(paying({ paidStatus: "past_due", pastDueSince: firstFailed }), NOW)).toEqual({ tier: "low", until: fixBy, fixBy });
  });

  it("a failed card on a cancelled plan: it ends at the sooner time, and the day to fix the card by is still the 14th", () => {
    const firstFailed = from(-2 * DAY);
    const standing = paidStanding(paying({ paidStatus: "past_due", pastDueSince: firstFailed, paidCancelAt: from(3 * DAY) }), NOW);
    expect(standing).toEqual({ tier: "low", until: from(3 * DAY), fixBy: new Date(firstFailed.getTime() + 14 * DAY) });
  });

  it("the grant is not read: a paid plan stands or falls on its own five facts", () => {
    expect(paidStanding(paying({ grantTier: "high" }), NOW)?.tier).toBe("low");
    expect(paidStanding(paying({ grantTier: "high", paidStatus: "canceled" }), NOW)).toBeNull();
  });

  it("the same record a day apart: paid at one moment and not at the next, with nothing stored in between", () => {
    const record = paying({ paidCancelAt: TOMORROW });
    expect(paidStanding(record, NOW)?.tier).toBe("low");
    expect(paidStanding(record, TOMORROW)).toBeNull();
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

/**
 * The early users' free month (Phase 30, plan 30-01). The account record can also hold the launch moment, and holding
 * one is what makes an account an early user. With the switch ON, an early user with no grant in force and no paid plan
 * is on the low tier for nothing for one calendar month from that moment, worked out from the record alone (D-05). It
 * is joined as the better of three, so it never lowers or ends a grant or a paid plan (D-21). With the switch off, at
 * interim, and under every dev view, the launch moment changes nothing at all.
 *
 * The dates are `founding.ts`'s (its own test holds them to the second). Here they are read back from it, never typed
 * twice: what is pinned is what the reader does with them.
 */
describe("the early users' free month (Phase 30): with the switch on, the low tier for a month from the launch moment", () => {
  /** The launch moment of these cases: ten days before the moment most of them ask at. */
  const LAUNCH = from(-10 * DAY);
  const { freeUntil: FREE_UNTIL, halfPriceUntil: HALF_PRICE_UNTIL } = foundingDates(LAUNCH)!;
  const at = (moment: Date, ms: number) => new Date(moment.getTime() + ms);

  /** An early user with no grant and no paid plan, unless told otherwise. */
  function early(overrides: Partial<AccountRecord> = {}): AccountRecord {
    return { grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCH, ...overrides };
  }
  /** A plan that is paid for at any of the moments asked here: active, its period ending long after the 60 days. */
  const paidFor = (tier: string): Partial<AccountRecord> => ({ paidTier: tier, paidStatus: "active", paidPeriodEnd: at(HALF_PRICE_UNTIL, 400 * DAY), paidCancelAt: null, pastDueSince: null });
  const tierAt = (record: AccountRecord | null, now: Date) => entitlementsFor({ record, mode: "on", signedIn: true, view: null, now }).tier;

  it("the dates these cases stand on: the free month ends a calendar month after the launch moment, the 60 days later still", () => {
    expect(FREE_UNTIL.getTime()).toBeGreaterThan(NOW.getTime());
    expect(HALF_PRICE_UNTIL.getTime()).toBe(LAUNCH.getTime() + 60 * DAY);
    expect(HALF_PRICE_UNTIL.getTime()).toBeGreaterThan(FREE_UNTIL.getTime());
  });

  it("an early user with no plan is on the low tier, with everything the table gives it and its own two counts", () => {
    for (const signedIn of [true, false]) {
      const answer = entitlementsFor({ record: early(), mode: "on", signedIn, view: null, now: NOW });
      expect(answer.tier).toBe("low");
      expect(answer.live).toBe(true);
      expect(featuresOf(answer)).toEqual(whatTheTableGives("low"));
      expect(answer.limits).toEqual({ ...LIMITS.low });
    }
  });

  it("it needs nothing of billing: a record that holds the launch moment and no other fact is enough (D-05)", () => {
    const record: AccountRecord = { grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCH };
    expect(Object.keys(record).sort()).toEqual(["foundingLaunchAt", "grantEndsAt", "grantTier"]);
    expect(tierAt(record, NOW)).toBe("low");
  });

  it.each([
    ["one second before the launch moment: free, the month has not started", () => at(LAUNCH, -SECOND), "free"],
    ["at the launch moment itself: on the low tier", () => LAUNCH, "low"],
    ["one second into the free month: on the low tier", () => at(LAUNCH, SECOND), "low"],
    ["ten days in: on the low tier", () => NOW, "low"],
    ["one second before the free month's end: still on the low tier", () => at(FREE_UNTIL, -SECOND), "low"],
    ["at the free month's end moment: free", () => FREE_UNTIL, "free"],
    ["one second after the free month's end: free", () => at(FREE_UNTIL, SECOND), "free"],
    ["inside the 60 days but past the free month: free, half price is a price and not a plan", () => at(HALF_PRICE_UNTIL, -DAY), "free"],
    ["a year on: free", () => at(LAUNCH, 365 * DAY), "free"],
  ] as const)("%s", (_name, when, tier) => {
    expect(tierAt(early(), when())).toBe(tier);
  });

  it.each([
    ["no record at all", null],
    ["a record with no launch moment", { grantTier: null, grantEndsAt: null }],
    ["a record whose launch moment is null", early({ foundingLaunchAt: null })],
    ["a record whose launch moment is undefined", early({ foundingLaunchAt: undefined })],
    ["a launch moment that is a Date but not a time", early({ foundingLaunchAt: new Date("not a date") })],
    ["a launch moment that is a text", early({ foundingLaunchAt: "2026-12-11T12:00:00.000Z" as unknown as Date })],
    ["a launch moment that is a number", early({ foundingLaunchAt: LAUNCH.getTime() as unknown as Date })],
    ["a launch moment still to come", early({ foundingLaunchAt: from(DAY) })],
  ] as [string, AccountRecord | null][])("%s: an account that is not an early user, free, and never an error", (_name, record) => {
    expect(tierAt(record, NOW)).toBe("free");
    expect(earlyStanding(record, NOW)).toBeNull();
    expect(heldForGood(record, NOW)).toBe(false);
  });

  describe("a paid plan or a grant beside the free month: the better tier wins, and a tie changes nothing", () => {
    it.each([
      ["a paid low plan: both equal, low", early(paidFor("low")), "low"],
      ["a paid high plan (they started paying early, D-06): the plan is better, high", early(paidFor("high")), "high"],
      ["a low grant with no end date: both equal, low", early({ grantTier: "low" }), "low"],
      ["a high grant with no end date: the grant is better, high", early({ grantTier: "high" }), "high"],
      ["a high grant that ended yesterday: the free month is what is left, low", early({ grantTier: "high", grantEndsAt: YESTERDAY }), "low"],
      ["a plan that was cancelled and has ended: the free month is what is left, low", early({ ...paidFor("high"), paidCancelAt: YESTERDAY }), "low"],
      ["a plan whose status reads canceled: the free month is what is left, low", early({ ...paidFor("high"), paidStatus: "canceled" }), "low"],
      ["a card that failed 20 days ago: the plan is gone and the free month still stands, low", early({ ...paidFor("high"), paidStatus: "past_due", pastDueSince: from(-20 * DAY) }), "low"],
    ] as [string, AccountRecord, TierId][])("%s", (_name, record, tier) => {
      expect(tierAt(record, NOW)).toBe(tier);
    });

    it("after the free month a paid plan stands on its own: the month's end takes nothing from a shaper who pays", () => {
      for (const tier of ["low", "high"] as const) {
        expect(tierAt(early(paidFor(tier)), at(FREE_UNTIL, -SECOND))).toBe(tier);
        expect(tierAt(early(paidFor(tier)), FREE_UNTIL)).toBe(tier);
        expect(tierAt(early(paidFor(tier)), at(HALF_PRICE_UNTIL, DAY))).toBe(tier);
      }
    });

    it("the free month never lowers or ends a grant: for a grant in force the tier is never below the grant's, at any moment (D-21)", () => {
      const moments = [at(LAUNCH, -DAY), at(LAUNCH, -SECOND), LAUNCH, NOW, at(FREE_UNTIL, -SECOND), FREE_UNTIL, at(FREE_UNTIL, SECOND), at(HALF_PRICE_UNTIL, -SECOND), HALF_PRICE_UNTIL, at(LAUNCH, 365 * DAY)];
      for (const grantTier of ["low", "high"] as const) {
        for (const grantEndsAt of [null, at(LAUNCH, 800 * DAY)]) {
          for (const now of moments) {
            const withMoment = tierAt(early({ grantTier, grantEndsAt }), now);
            const without = tierAt({ grantTier, grantEndsAt }, now);
            expect(TIER_IDS.indexOf(withMoment), `${grantTier} at ${now.toISOString()}`).toBeGreaterThanOrEqual(TIER_IDS.indexOf(grantTier));
            expect(TIER_IDS.indexOf(withMoment), `${grantTier} at ${now.toISOString()}`).toBeGreaterThanOrEqual(TIER_IDS.indexOf(without));
          }
        }
      }
    });

    it("nor a paid plan: with a launch moment on the record a paying shaper is never answered below what they are without it", () => {
      for (const tier of ["low", "high"] as const) {
        for (const now of [at(LAUNCH, -SECOND), LAUNCH, NOW, FREE_UNTIL, HALF_PRICE_UNTIL, at(LAUNCH, 365 * DAY)]) {
          const without = tierAt({ grantTier: null, grantEndsAt: null, ...paidFor(tier) }, now);
          expect(without).toBe(tier);
          expect(tierAt(early(paidFor(tier)), now)).toBe(tier);
        }
      }
    });
  });

  describe("off, interim and every dev view are untouched by a launch moment (T-30-03)", () => {
    /** A launch moment ten days old, laid over a row's own record: if the moment could leak anywhere, this would show. */
    const withALaunchMoment = (record: AccountRecord | null): AccountRecord => ({ grantTier: null, grantEndsAt: null, ...(record ?? {}), foundingLaunchAt: LAUNCH });
    const UNTOUCHED = ROWS.filter((row) => row.mode !== "on" || row.view !== null);

    it("the rows asked again are every off row, every interim row and every row under a view", () => {
      expect(UNTOUCHED.length).toBe(ROWS.filter((row) => row.mode === "off").length + ROWS.filter((row) => row.mode === "interim").length + ROWS.filter((row) => row.mode === "on" && row.view !== null).length);
      expect(UNTOUCHED.some((row) => row.mode === "off" && row.view === null)).toBe(true);
      expect(UNTOUCHED.some((row) => row.mode === "interim" && row.view === null)).toBe(true);
      for (const view of TIER_VIEWS) expect(UNTOUCHED.some((row) => row.view === view), view).toBe(true);
    });

    it.each(UNTOUCHED)("with a launch moment on the record as well: $shaper", (row) => {
      for (const signedIn of askedAs(row)) {
        const said = signedIn ? "signed in" : "signed out";
        const answer = entitlementsFor({ record: withALaunchMoment(row.record), mode: row.mode, signedIn, view: row.view, now: NOW });
        expect(answer.tier, said).toBe(row.tier);
        expect(answer.live, said).toBe(row.live);
        expect(featuresOf(answer), said).toEqual(row.features);
        expect(answer.limits, said).toEqual({ savedBoards: row.savedBoards, privateBoards: row.privateBoards });
      }
    });

    it("every on row with no view that holds a grant answers as before too: the moment only ever helps an account with nothing", () => {
      const WITH_A_GRANT = ROWS.filter((row) => row.mode === "on" && row.view === null && row.tier !== "free");
      expect(WITH_A_GRANT.length).toBeGreaterThanOrEqual(2);
      for (const row of WITH_A_GRANT) {
        const answer = entitlementsFor({ record: withALaunchMoment(row.record), mode: "on", signedIn: true, view: null, now: NOW });
        expect(TIER_IDS.indexOf(answer.tier), row.shaper).toBeGreaterThanOrEqual(TIER_IDS.indexOf(row.tier));
      }
    });

    it("with the switch on and no view, the same launch moment does change the answer: the rule above is not vacuous", () => {
      expect(entitlementsFor({ record: withALaunchMoment(null), mode: "on", signedIn: true, view: null, now: NOW }).tier).toBe("low");
      expect(entitlementsFor({ record: withALaunchMoment(null), mode: "off", signedIn: true, view: null, now: NOW })).toMatchObject({ tier: "free", live: false });
      expect(featuresOf(entitlementsFor({ record: withALaunchMoment(null), mode: "interim", signedIn: true, view: null, now: NOW }))).toEqual(INTERIM_SHAPER.features);
      expect(entitlementsFor({ record: withALaunchMoment(null), mode: "on", signedIn: true, view: "free", now: NOW }).tier).toBe("free");
      expect(entitlementsFor({ record: withALaunchMoment(null), mode: "on", signedIn: true, view: "live-today", now: NOW })).toMatchObject({ tier: "free", live: false });
    });
  });

  describe("earlyStanding: where an early user stands at a moment", () => {
    it("in the free month with no plan: the free month's end, and the 60 days open", () => {
      expect(earlyStanding(early(), NOW)).toEqual({ freeUntil: FREE_UNTIL, halfPriceUntil: HALF_PRICE_UNTIL, halfPriceEndedAt: null, freeMonthEnds: FREE_UNTIL, firstPaymentAt: null });
    });

    it("the free month's end is there one second before it and gone at the end moment, exactly when the reader answers free", () => {
      expect(earlyStanding(early(), at(FREE_UNTIL, -SECOND))?.freeUntil).toEqual(FREE_UNTIL);
      expect(tierAt(early(), at(FREE_UNTIL, -SECOND))).toBe("low");
      expect(earlyStanding(early(), FREE_UNTIL)).toEqual({ freeUntil: null, halfPriceUntil: HALF_PRICE_UNTIL, halfPriceEndedAt: null, freeMonthEnds: null, firstPaymentAt: null });
      expect(tierAt(early(), FREE_UNTIL)).toBe("free");
    });

    it("one second before the 60 days' end they are open and no ended day is named; at the end moment they are closed and it is", () => {
      expect(earlyStanding(early(), at(HALF_PRICE_UNTIL, -SECOND))).toEqual({ freeUntil: null, halfPriceUntil: HALF_PRICE_UNTIL, halfPriceEndedAt: null, freeMonthEnds: null, firstPaymentAt: null });
      expect(earlyStanding(early(), HALF_PRICE_UNTIL)).toEqual({ freeUntil: null, halfPriceUntil: null, halfPriceEndedAt: HALF_PRICE_UNTIL, freeMonthEnds: null, firstPaymentAt: null });
      expect(earlyStanding(early(), at(HALF_PRICE_UNTIL, SECOND))).toEqual({ freeUntil: null, halfPriceUntil: null, halfPriceEndedAt: HALF_PRICE_UNTIL, freeMonthEnds: null, firstPaymentAt: null });
    });

    it("a year on the account still has a standing, and it names the day the 60 days ended", () => {
      expect(earlyStanding(early(), at(LAUNCH, 365 * DAY))).toEqual({ freeUntil: null, halfPriceUntil: null, halfPriceEndedAt: HALF_PRICE_UNTIL, freeMonthEnds: null, firstPaymentAt: null });
    });

    it("before the launch moment there is no standing at all, and at it there is", () => {
      expect(earlyStanding(early(), at(LAUNCH, -SECOND))).toBeNull();
      expect(earlyStanding(early(), LAUNCH)).toEqual({ freeUntil: FREE_UNTIL, halfPriceUntil: HALF_PRICE_UNTIL, halfPriceEndedAt: null, freeMonthEnds: FREE_UNTIL, firstPaymentAt: null });
    });

    it("a shaper on a paid plan or a grant is on that, not on the free month: no free month's end, and the 60 days still open", () => {
      for (const record of [early(paidFor("low")), early(paidFor("high")), early({ grantTier: "low" }), early({ grantTier: "high" }), early({ grantTier: "low", grantEndsAt: TOMORROW })]) {
        expect(earlyStanding(record, NOW)).toEqual({ freeUntil: null, halfPriceUntil: HALF_PRICE_UNTIL, halfPriceEndedAt: null, freeMonthEnds: FREE_UNTIL, firstPaymentAt: null });
      }
    });

    it("when a grant or a plan ends inside the free month, the free month is what the shaper is on again", () => {
      expect(earlyStanding(early({ grantTier: "low", grantEndsAt: TOMORROW }), at(TOMORROW, -SECOND))?.freeUntil).toBeNull();
      expect(earlyStanding(early({ grantTier: "low", grantEndsAt: TOMORROW }), TOMORROW)?.freeUntil).toEqual(FREE_UNTIL);
      expect(earlyStanding(early({ ...paidFor("low"), paidCancelAt: TOMORROW }), at(TOMORROW, -SECOND))?.freeUntil).toBeNull();
      expect(earlyStanding(early({ ...paidFor("low"), paidCancelAt: TOMORROW }), TOMORROW)?.freeUntil).toEqual(FREE_UNTIL);
    });

    it("an early user whose paid plan ended inside the 60 days is still offered half price until that same date (D-20)", () => {
      const ended = at(FREE_UNTIL, 5 * DAY);
      for (const record of [
        early({ ...paidFor("low"), paidCancelAt: ended }),
        early({ ...paidFor("high"), paidStatus: "canceled", paidCancelAt: ended }),
        early({ ...paidFor("low"), paidStatus: "past_due", pastDueSince: at(ended, -14 * DAY) }),
      ]) {
        const justAfter = earlyStanding(record, at(ended, SECOND));
        expect(justAfter).toEqual({ freeUntil: null, halfPriceUntil: HALF_PRICE_UNTIL, halfPriceEndedAt: null, freeMonthEnds: null, firstPaymentAt: null });
        expect(earlyStanding(record, at(HALF_PRICE_UNTIL, -SECOND))?.halfPriceUntil).toEqual(HALF_PRICE_UNTIL);
        // After that date a plan that has ended is a new purchase at the normal price, as D-02 says.
        expect(earlyStanding(record, HALF_PRICE_UNTIL)).toEqual({ freeUntil: null, halfPriceUntil: null, halfPriceEndedAt: HALF_PRICE_UNTIL, freeMonthEnds: null, firstPaymentAt: null });
      }
    });

    it("the standing keeps no fact about a plan: the same answer whatever the record's paid facts say, once nothing is paid for", () => {
      const now = at(FREE_UNTIL, 10 * DAY);
      const plain = earlyStanding(early(), now);
      for (const status of ["canceled", "unpaid", "incomplete", "incomplete_expired", "paused"]) {
        expect(earlyStanding(early({ ...paidFor("high"), paidStatus: status }), now), status).toEqual(plain);
      }
    });

    it("a time to ask at that is not a time gives no standing", () => {
      expect(earlyStanding(early(), new Date("not a date"))).toBeNull();
    });
  });

  describe("held for good: the site owner's own plan is untouched by any of it (D-08, D-21, T-30-05)", () => {
    /** The site owner's row as the move writes it (the top tier, no end date), now holding the launch moment too. */
    const OWNER = early({ grantTier: "high", grantEndsAt: null });

    it.each([
      ["one second before the launch moment", () => at(LAUNCH, -SECOND)],
      ["at the launch moment", () => LAUNCH],
      ["through the free month", () => NOW],
      ["at the free month's end", () => FREE_UNTIL],
      ["at the 60 days' end", () => HALF_PRICE_UNTIL],
      ["a year on", () => at(LAUNCH, 365 * DAY)],
    ] as const)("%s: on the top tier, with no free month, and held for good", (_name, when) => {
      const now = when();
      const answer = entitlementsFor({ record: OWNER, mode: "on", signedIn: true, view: null, now });
      expect(answer.tier).toBe("high");
      expect(featuresOf(answer)).toEqual(whatTheTableGives("high"));
      expect(answer.limits).toEqual({ ...LIMITS.high });
      expect(earlyStanding(OWNER, now)?.freeUntil ?? null).toBeNull();
      expect(heldForGood(OWNER, now)).toBe(true);
    });

    it("the same grant with no launch moment on the row is held for good as well: the mark is the grant, not the moment", () => {
      expect(heldForGood(HIGH, NOW)).toBe(true);
      expect(heldForGood({ ...HIGH, ...paidFor("low") }, NOW)).toBe(true);
    });

    it("an account whose top-tier plan came from the old Pro tag is an early user like any other (Phase 30, D-22)", () => {
      expect(earlyStanding(OWNER, NOW)).toEqual({ freeUntil: null, halfPriceUntil: HALF_PRICE_UNTIL, halfPriceEndedAt: null, freeMonthEnds: FREE_UNTIL, firstPaymentAt: null });
    });

    it.each([
      ["the top tier with an end date still ahead", early({ grantTier: "high", grantEndsAt: at(LAUNCH, 800 * DAY) })],
      ["the lower tier with no end date", early({ grantTier: "low", grantEndsAt: null })],
      ["no grant", early()],
      ["no grant, on a paid top-tier plan: paying is not being held", early(paidFor("high"))],
      ["the top tier with an end date that has passed", early({ grantTier: "high", grantEndsAt: YESTERDAY })],
      ["the top tier with an end date that is not a time", early({ grantTier: "high", grantEndsAt: new Date("not a date") })],
      ["a tier text that is not exactly the top tier's", early({ grantTier: " High ", grantEndsAt: null })],
      ["the old word pro", early({ grantTier: "pro", grantEndsAt: null })],
    ] as [string, AccountRecord][])("%s is not held for good", (_name, record) => {
      expect(heldForGood(record, NOW)).toBe(false);
    });

    it("no record is not held for good", () => {
      expect(heldForGood(null, NOW)).toBe(false);
    });
  });
});

describe("a plan bought in the free month: the two moments an early standing carries for it (Phase 30, plan 30-11; D-24)", () => {
  const SECOND_MS = 1000;
  const DAY_MS = 24 * 60 * 60 * SECOND_MS;
  /** Launch day: Jan 5, 2027 at 9:00 AM Pacific. The free month ends Feb 5, 2027 at the same hour. */
  const LAUNCHED = new Date("2027-01-05T17:00:00.000Z");
  const ENDS = foundingDates(LAUNCHED)!.freeUntil;
  const TEN_DAYS_IN = new Date(LAUNCHED.getTime() + 10 * DAY_MS);
  const record = (over: Partial<AccountRecord> = {}): AccountRecord => ({ grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCHED, ...over });
  /** The early user's price of a plan by the month: half the tier table's. For a tier that is neither plan, the lower plan's. */
  const earlyCents = (tier: unknown) => TIER_PRICE_CENTS[tier === "high" ? "high" : "low"].month / 2;
  /**
   * A plan bought in the free month as the record holds it before its first payment: in force, paid up to the month's
   * end, and charging the early user's price of whichever plan the record names (unless a case says another figure).
   */
  const bought = (over: Partial<AccountRecord> = {}): AccountRecord => {
    // The plan the free month already gives: the one plan that waits for its first payment (32-CONTEXT D-14).
    const account = record({ paidTier: "low", paidStatus: "active", paidPeriodEnd: ENDS, paidCancelAt: null, pastDueSince: null, ...over });
    return "paidAmountCents" in over ? account : { ...account, paidAmountCents: earlyCents(account.paidTier) };
  };

  describe("the free month's end, for as long as the month is open by the calendar", () => {
    it.each([
      ["nothing paid for", record()],
      ["a plan bought in it", bought()],
      ["a plan that renews well after it", bought({ paidPeriodEnd: new Date(ENDS.getTime() + 20 * DAY_MS) })],
      ["a plan that ended", bought({ paidStatus: "canceled" })],
      ["a plan given for a while", record({ grantTier: "high", grantEndsAt: new Date(ENDS.getTime() - DAY_MS) })],
      ["a plan given for good", record({ grantTier: "high", grantEndsAt: null })],
    ])("%s: the end from the launch moment up to it, and nothing at it or after", (_name, account) => {
      expect(earlyStanding(account, LAUNCHED)?.freeMonthEnds).toEqual(ENDS);
      expect(earlyStanding(account, TEN_DAYS_IN)?.freeMonthEnds).toEqual(ENDS);
      expect(earlyStanding(account, new Date(ENDS.getTime() - 1))?.freeMonthEnds).toEqual(ENDS);
      expect(earlyStanding(account, ENDS)?.freeMonthEnds).toBeNull();
      expect(earlyStanding(account, new Date(ENDS.getTime() + DAY_MS))?.freeMonthEnds).toBeNull();
      // Before the launch moment the account stands nowhere as an early user, so there is no month to end.
      expect(earlyStanding(account, new Date(LAUNCHED.getTime() - SECOND_MS))).toBeNull();
    });

    it("it is the free month's end whether or not the free month is what the shaper is on", () => {
      expect(earlyStanding(record(), TEN_DAYS_IN)).toMatchObject({ freeUntil: ENDS, freeMonthEnds: ENDS });
      expect(earlyStanding(bought(), TEN_DAYS_IN)).toMatchObject({ freeUntil: null, freeMonthEnds: ENDS });
    });

    it("an account that is not an early user's has no standing, so neither moment", () => {
      expect(earlyStanding({ grantTier: null, grantEndsAt: null, paidTier: "high", paidStatus: "active", paidPeriodEnd: ENDS }, TEN_DAYS_IN)).toBeNull();
      expect(earlyStanding(null, TEN_DAYS_IN)).toBeNull();
    });
  });

  describe("the first payment still ahead", () => {
    const firstPayment = (account: AccountRecord, now: Date = TEN_DAYS_IN) => earlyStanding(account, now)?.firstPaymentAt;

    it.each(["active", "trialing"])("a plan in force (%s) and paid up to the free month's end: that end for the plan the free month gives, and none for the plan above it, which is paid for when it is bought (32-CONTEXT D-14)", (paidStatus) => {
      for (const paidTier of ["low", "high"]) {
        const expected = paidTier === "low" ? ENDS : null;
        expect(firstPayment(bought({ paidStatus, paidTier })) ?? null).toEqual(expected);
        expect(firstPayment(bought({ paidStatus, paidTier }), LAUNCHED) ?? null).toEqual(expected);
        expect(firstPayment(bought({ paidStatus, paidTier }), new Date(ENDS.getTime() - SECOND_MS)) ?? null).toEqual(expected);
      }
    });

    it("it is the stored paid time's own end, a new Date each time, never one worked out again", () => {
      const sooner = new Date(ENDS.getTime() - 3 * DAY_MS);
      expect(firstPayment(bought({ paidPeriodEnd: sooner }))).toEqual(sooner);
      const answer = firstPayment(bought())!;
      expect(answer).not.toBe(ENDS);
      expect(answer.getTime()).toBe(ENDS.getTime());
    });

    it("the free month's end rounded up to the whole second Stripe was told is still a first payment; one millisecond past that is a renewal", () => {
      const launched = new Date(LAUNCHED.getTime() + 400);
      const ends = foundingDates(launched)!.freeUntil;
      const told = new Date(Math.ceil(ends.getTime() / SECOND_MS) * SECOND_MS);
      expect(told.getTime() - ends.getTime()).toBe(600);
      const account = (paidPeriodEnd: Date): AccountRecord => bought({ foundingLaunchAt: launched, paidPeriodEnd });
      const now = new Date(launched.getTime() + 10 * DAY_MS);
      expect(earlyStanding(account(told), now)?.firstPaymentAt).toEqual(told);
      expect(earlyStanding(account(new Date(told.getTime() + 1)), now)?.firstPaymentAt).toBeNull();
    });

    it.each([
      ["paid up to one second after the free month's end", bought({ paidPeriodEnd: new Date(ENDS.getTime() + SECOND_MS) }), TEN_DAYS_IN],
      ["paid up to a month after it: a plan that was charged", bought({ paidPeriodEnd: new Date(ENDS.getTime() + 30 * DAY_MS) }), TEN_DAYS_IN],
      ["paid up to a moment already past", bought({ paidPeriodEnd: new Date(TEN_DAYS_IN.getTime() - SECOND_MS) }), TEN_DAYS_IN],
      ["paid up to this very moment", bought({ paidPeriodEnd: TEN_DAYS_IN }), TEN_DAYS_IN],
      ["no paid time stored", bought({ paidPeriodEnd: null }), TEN_DAYS_IN],
      ["a paid time that is not a time", bought({ paidPeriodEnd: new Date(Number.NaN) }), TEN_DAYS_IN],
      ["no plan at all", record(), TEN_DAYS_IN],
      ["read at the free month's end", bought(), ENDS],
      ["read after the free month", bought(), new Date(ENDS.getTime() + DAY_MS)],
      ["read before the launch moment", bought(), new Date(LAUNCHED.getTime() - DAY_MS)],
      ...["past_due", "canceled", "unpaid", "incomplete", "incomplete_expired", "paused", "", "ACTIVE", null].map(
        (paidStatus) => [`a plan whose state is ${JSON.stringify(paidStatus)}`, bought({ paidStatus }), TEN_DAYS_IN] as const,
      ),
    ] as const)("%s: none", (_name, account, now) => {
      expect(firstPayment(account, now) ?? null).toBeNull();
    });
  });

  // 30-REVIEW WR-01. An account that paid for a plan before the launch moment keeps it, and it renews inside the free
  // month: in force, and paid up to a moment after the launch and before the free month's end. That is the shape of a
  // plan bought in the free month, and it used to be read as one. The price tells them apart.
  describe("a plan paid for before the launch moment is not a first payment still ahead (30-REVIEW WR-01)", () => {
    /** Bought ten days before launch, by the month: it renews twenty days into the free month. */
    const RENEWS = new Date(LAUNCHED.getTime() + 20 * DAY_MS);
    const paidBeforeLaunch = (over: Partial<AccountRecord> = {}): AccountRecord =>
      bought({ paidTier: "low", paidPeriodEnd: RENEWS, paidAmountCents: TIER_PRICE_CENTS[over.paidTier === "high" ? "high" : "low"].month, ...over });

    it("it renews inside the free month, at the usual price: no first payment ahead, and no plan named for one", () => {
      const standing = earlyStanding(paidBeforeLaunch(), TEN_DAYS_IN)!;
      expect(standing.firstPaymentAt).toBeNull();
      expect(Object.keys(standing)).not.toContain("firstPaymentTier");
      // The free month's end is still the calendar's.
      expect(standing.freeMonthEnds).toEqual(ENDS);
    });

    it("the same record at the early user's price is a plan bought in the free month", () => {
      expect(earlyStanding(paidBeforeLaunch({ paidAmountCents: earlyCents("low") }), TEN_DAYS_IN)).toMatchObject({ firstPaymentAt: RENEWS, firstPaymentTier: "low" });
    });

    it.each(["low", "high"] as const)("the %s plan: half the tier table's price by the month or by the year is a first payment ahead for the plan the free month gives and for no other, and the table's own prices are not", (paidTier) => {
      const { month, year } = TIER_PRICE_CENTS[paidTier];
      for (const cents of [month / 2, year / 2]) {
        const standing = earlyStanding(bought({ paidTier, paidAmountCents: cents }), TEN_DAYS_IN)!;
        if (paidTier === "low") expect(standing).toMatchObject({ firstPaymentAt: ENDS, firstPaymentTier: "low" });
        else expect([standing.firstPaymentAt ?? null, standing.firstPaymentTier ?? null]).toEqual([null, null]);
      }
      for (const cents of [month, year, month / 2 + 1, month / 2 - 1, year * 2]) {
        expect(earlyStanding(bought({ paidTier, paidAmountCents: cents }), TEN_DAYS_IN)?.firstPaymentAt ?? null, String(cents)).toBeNull();
      }
    });

    it("the other plan's early price is not this plan's", () => {
      expect(earlyStanding(bought({ paidTier: "low", paidAmountCents: earlyCents("high") }), TEN_DAYS_IN)?.firstPaymentAt).toBeNull();
      expect(earlyStanding(bought({ paidTier: "high", paidAmountCents: earlyCents("low") }), TEN_DAYS_IN)?.firstPaymentAt).toBeNull();
    });

    it.each([
      ["nothing said of the price", undefined],
      ["no price stored", null],
      ["nothing", 0],
      ["a figure below nothing", -earlyCents("low")],
      ["a figure that is not a whole number of cents", earlyCents("low") + 0.5],
      ["a figure that is not a number", Number.NaN],
      ["the figure as text", String(earlyCents("low"))],
    ])("%s: not a first payment ahead, whatever the dates say", (_name, paidAmountCents) => {
      for (const paidTier of ["low", "high"]) {
        const account = bought({ paidTier, paidAmountCents: paidAmountCents as unknown as number });
        expect(earlyStanding(account, TEN_DAYS_IN)?.firstPaymentAt ?? null).toBeNull();
        expect(earlyStanding(account, TEN_DAYS_IN)?.firstPaymentTier ?? null).toBeNull();
      }
    });

    it("a stored tier that is neither plan has no early price to be at: no first payment ahead", () => {
      for (const paidTier of ["pro", "free", "", null]) expect(earlyStanding(bought({ paidTier }), TEN_DAYS_IN)?.firstPaymentAt ?? null).toBeNull();
    });

    it("what the account opens is not changed by it: the plan it pays for, and the free month's plan once that plan is over", () => {
      const tierAt = (account: AccountRecord, now: Date) => entitlementsFor({ record: account, mode: "on", signedIn: true, view: null, now }).tier;
      for (const paidAmountCents of [earlyCents("high"), TIER_PRICE_CENTS.high.month, null, undefined]) {
        expect(tierAt(paidBeforeLaunch({ paidTier: "high", paidAmountCents }), TEN_DAYS_IN)).toBe("high");
        expect(tierAt(paidBeforeLaunch({ paidTier: "high", paidStatus: "canceled", paidAmountCents }), TEN_DAYS_IN)).toBe("low");
      }
    });

    it("the rule is worked out from the tier table and types no price: the reader still imports the tier table and the early users' dates, and nothing else", () => {
      const source = readFileSync(fileURLToPath(new URL("./reader.ts", import.meta.url)), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      const from = source.indexOf("function chargesEarlyPrice(");
      expect(from).toBeGreaterThan(0);
      const body = source.slice(from, source.indexOf("\n}\n", from));
      expect(body).toMatch(/TIER_PRICE_CENTS/);
      // No figure of three or more digits: a price is never typed here.
      expect(body).not.toMatch(/\d{3,}/);
      expect([...source.matchAll(/\bfrom\s*["']([^"']+)["']/g)].map((found) => found[1]).sort()).toEqual(["./founding", "./tier-table"]);
    });
  });

  describe("which stored plan that first payment is for (plan 30-12)", () => {
    const tierOf = (account: AccountRecord, now: Date = TEN_DAYS_IN) => earlyStanding(account, now)?.firstPaymentTier ?? null;

    it.each(["low", "high"] as const)("the %s plan, paid up to the free month's end at its early price: the plan the free month gives is named, cancelled or not, and the plan above it never is", (paidTier) => {
      const named = paidTier === "low" ? "low" : null;
      expect(tierOf(bought({ paidTier }))).toBe(named);
      expect(tierOf(bought({ paidTier, paidStatus: "trialing" }))).toBe(named);
      expect(tierOf(bought({ paidTier, paidCancelAt: ENDS }))).toBe(named);
      expect(tierOf(bought({ paidTier }), new Date(ENDS.getTime() - SECOND_MS))).toBe(named);
    });

    it.each([
      ["no plan at all", record(), TEN_DAYS_IN],
      ["a plan that was charged: paid up to a month after the free month's end", bought({ paidTier: "low", paidPeriodEnd: new Date(ENDS.getTime() + 30 * DAY_MS) }), TEN_DAYS_IN],
      ["a plan whose card failed", bought({ paidTier: "low", paidStatus: "past_due" }), TEN_DAYS_IN],
      ["a plan that ended", bought({ paidTier: "low", paidStatus: "canceled" }), TEN_DAYS_IN],
      ["read at the free month's end", bought({ paidTier: "low" }), ENDS],
      ["a stored tier that is neither plan", bought({ paidTier: "pro" }), TEN_DAYS_IN],
      ["no stored tier", bought({ paidTier: null }), TEN_DAYS_IN],
    ] as const)("%s: none", (_name, account, now) => {
      expect(tierOf(account, now)).toBeNull();
    });

    it("it is named only beside a first payment's moment: a standing with no such moment does not carry the name at all", () => {
      expect(Object.keys(earlyStanding(record(), TEN_DAYS_IN)!)).not.toContain("firstPaymentTier");
      expect(Object.keys(earlyStanding(bought({ paidTier: "low" }), TEN_DAYS_IN)!)).toContain("firstPaymentTier");
    });
  });

  describe("neither moment decides what an account may open", () => {
    const READER = readFileSync(fileURLToPath(new URL("./reader.ts", import.meta.url)), "utf8");
    /** One function of the reader, from its first line to the closing brace at the start of a line. */
    const bodyOf = (name: string) => {
      const from = READER.indexOf(`export function ${name}(`);
      if (from < 0) throw new Error(`no ${name} in the reader`);
      return READER.slice(from, READER.indexOf("\n}\n", from));
    };

    it.each(["paidStanding", "entitlementsFor"])("%s names neither", (name) => {
      expect(bodyOf(name).length).toBeGreaterThan(200);
      expect(bodyOf(name)).not.toMatch(/firstPaymentAt|freeMonthEnds|firstPaymentAhead|firstPaymentTier/);
    });

    it("and the search can find them: the function that works them out names both", () => {
      expect(bodyOf("earlyStanding")).toMatch(/firstPaymentAt/);
      expect(bodyOf("earlyStanding")).toMatch(/freeMonthEnds/);
      expect(bodyOf("earlyStanding")).toMatch(/firstPaymentTier/);
    });

    it.each(["low", "high"] as const)("a %s plan bought in the free month is what the account opens: before the first payment, and for the reader's days of slack after it", (paidTier) => {
      const account = bought({ paidTier });
      const tierAt = (now: Date) => entitlementsFor({ record: account, mode: "on", signedIn: true, view: null, now }).tier;
      expect(tierAt(TEN_DAYS_IN)).toBe(paidTier);
      expect(tierAt(new Date(ENDS.getTime() - SECOND_MS))).toBe(paidTier);
      expect(tierAt(new Date(ENDS.getTime() + SECOND_MS))).toBe(paidTier);
      expect(tierAt(new Date(ENDS.getTime() + PAID_SLACK_DAYS * DAY_MS - SECOND_MS))).toBe(paidTier);
      expect(tierAt(new Date(ENDS.getTime() + PAID_SLACK_DAYS * DAY_MS))).toBe("free");
      expect(paidStanding(account, TEN_DAYS_IN)).toEqual({ tier: paidTier, until: new Date(ENDS.getTime() + PAID_SLACK_DAYS * DAY_MS), fixBy: null });
    });
  });
});

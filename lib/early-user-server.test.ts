import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BILLING_STAND_IN_CHOICES,
  BILLING_STAND_IN_COOKIE,
  billingStandInFacts,
  billingStandInLastHoursEnd,
  billingStandInLaunch,
  type BillingStandInChoice,
} from "@/lib/billing/billing-stand-in";
import { EARLY_USER_COPY, cancelledNotChargedLine, firstPaymentLine, moveUpHowLine } from "@/lib/billing/early-user-copy";
import { moveUpTarget, type MoveUpPlanLike } from "@/lib/billing/move-up";
import { planViewOf, type PlanFacts } from "@/lib/billing/plan-view";
import { PRICES, PRODUCTS } from "@/lib/billing/stripe-catalog";
import { BRAND_STAND_IN_COOKIE } from "@/lib/brand/brand-stand-in";
import { FREE_MONTH_STRIP_DAYS, HALF_PRICE_DAYS, foundingDates, lastWholeDayText } from "@/lib/entitlements/founding";
import { TIER_VIEW_COOKIE, earlyStanding, entitlementsFor, type AccountRecord } from "@/lib/entitlements/reader";
import { TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";
import { buildPricingModel } from "@/lib/pricing/pricing-model";

/**
 * What the shaper looking at a page is owed as an early user (Phase 30, plan 30-02; D-03, D-12). Clerk's session, the
 * request's cookies and the account record's one read are fakes; the reader's rules, the one rule for an early user's
 * dates, the price list and the suite's stand-in underneath are the real ones.
 */

const SHAPER = "user_shaper_30_02";
/**
 * The one choice whose pretend shaper is on the top tier because they bought it (plan 30-13): an early user whose own
 * plan, bought in the free month, is the top one. Drawn on the top tier, it is no account held for good.
 */
const BOUGHT_TOP = "early-paid-epic" satisfies BillingStandInChoice;
const NOW = new Date("2027-02-01T18:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;
const daysFromNow = (days: number) => new Date(NOW.getTime() + days * DAY_MS);

const session = vi.hoisted(() => ({ userId: null as string | null }));
vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn(async () => ({ userId: session.userId, sessionClaims: null })) }));

const jar = vi.hoisted(() => ({ values: {} as Record<string, string> }));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => (Object.hasOwn(jar.values, name) ? { name, value: jar.values[name] } : undefined),
  })),
}));

const readAccountEntitlement = vi.hoisted(() => vi.fn<(clerkId: string) => Promise<AccountRecord | null>>(async () => null));
const readPaidPlanFacts = vi.hoisted(() => vi.fn<(clerkId: string) => Promise<PlanFacts | null>>(async () => null));
vi.mock("@/lib/db/queries", () => ({ readAccountEntitlement, readPaidPlanFacts }));

const { earlyStripNoticeOf, earlyUserViewOf, resolveEarlyStripNotice, resolvePaidPrice, resolvePaidPriceNow, resolveEarlyUser, resolveEarlyUserNow, standInEarlyRecord, standInEarlyStanding, standInHeldForGood, standInPlanFacts } = await import("./early-user-server");

/** An early user whose launch moment was `daysAgo` days ago, with nothing else on their record. */
function launched(daysAgo: number, over: Partial<AccountRecord> = {}): AccountRecord {
  return { grantTier: null, grantEndsAt: null, foundingLaunchAt: daysFromNow(-daysAgo), ...over };
}

/** The four founders' prices, as the price list has them: the only place this test learns them from. */
const cents = (tier: "low" | "high", interval: "month" | "year") => PRICES.find((price) => price.set === "founders" && price.tier === tier && price.interval === interval)!.cents;
const ALL_FOUR = { low: { month: cents("low", "month"), year: cents("low", "year") }, high: { month: cents("high", "month"), year: cents("high", "year") } };

const PAID_UP = { paidTier: "low", paidStatus: "active", paidPeriodEnd: daysFromNow(20), paidCancelAt: null, pastDueSince: null, paidAmountCents: TIER_PRICE_CENTS.low.month / 2 } as const;

function settings(values: { live?: string; nodeEnv?: string; vercelEnv?: string; suite?: boolean }) {
  vi.stubEnv("NODE_ENV", values.nodeEnv ?? "development");
  vi.stubEnv("SHAPER_TIERS_LIVE", values.live ?? "1");
  vi.stubEnv("VERCEL_ENV", values.vercelEnv);
  const flag = values.suite ? "1" : undefined;
  vi.stubEnv("SHAPER_TIER_PICKER", flag);
  vi.stubEnv("SHAPER_BRAND_STAND_IN", flag);
  vi.stubEnv("SHAPER_BILLING_STAND_IN", flag);
}

let errorLog: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  session.userId = SHAPER;
  jar.values = {};
  readAccountEntitlement.mockReset();
  readAccountEntitlement.mockResolvedValue(null);
  readPaidPlanFacts.mockReset();
  readPaidPlanFacts.mockResolvedValue(null);
  settings({});
  errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  errorLog.mockRestore();
});

describe("the four prices an early user's page is handed", () => {
  it("are the price list's founders' prices, each exactly half the tier table's", () => {
    for (const tier of ["low", "high"] as const) {
      for (const interval of ["month", "year"] as const) expect(ALL_FOUR[tier][interval] * 2).toBe(TIER_PRICE_CENTS[tier][interval]);
    }
  });
});

describe("a signed-in early user, from their own record", () => {
  it("ten days into the free month: both ends as instants, and the four early prices", async () => {
    readAccountEntitlement.mockResolvedValue(launched(10));
    const dates = foundingDates(daysFromNow(-10))!;
    expect(await resolveEarlyUserNow()).toEqual({
      freeUntil: dates.freeUntil.toISOString(),
      halfPriceUntil: dates.halfPriceUntil.toISOString(),
      cents: ALL_FOUR,
      // Plan 30-11 (D-24): the free month's end by the calendar, and no plan bought in it.
      freeMonthEnds: dates.freeUntil.toISOString(),
      firstPaymentAt: null,
    });
    // Only the caller's own record is ever asked for, and it is read once.
    expect(readAccountEntitlement.mock.calls).toEqual([[SHAPER]]);
  });

  it("past the free month and inside the 60 days: no free month, the end of the 60 days, and the four early prices", async () => {
    readAccountEntitlement.mockResolvedValue(launched(40));
    expect(await resolveEarlyUserNow()).toEqual({ freeUntil: null, halfPriceUntil: foundingDates(daysFromNow(-40))!.halfPriceUntil.toISOString(), cents: ALL_FOUR, freeMonthEnds: null, firstPaymentAt: null });
  });

  it("one second before the 60 days end there is still a view; at their end, and after, there is none", async () => {
    readAccountEntitlement.mockResolvedValue({ ...launched(HALF_PRICE_DAYS), foundingLaunchAt: new Date(daysFromNow(-HALF_PRICE_DAYS).getTime() + 1000) });
    expect(await resolveEarlyUserNow()).toMatchObject({ freeUntil: null, cents: ALL_FOUR });
    for (const daysAgo of [HALF_PRICE_DAYS, HALF_PRICE_DAYS + 1, 70, 400]) {
      readAccountEntitlement.mockResolvedValue(launched(daysAgo));
      expect(await resolveEarlyUserNow(), `${daysAgo} days`).toBeNull();
    }
  });

  it("paying inside the 60 days: on their paid plan, not the free month, and the early prices still ride along", async () => {
    readAccountEntitlement.mockResolvedValue(launched(10, PAID_UP));
    const dates = foundingDates(daysFromNow(-10))!;
    // The plan here is paid up to a day inside the free month, which is what a plan bought in the free month and not
    // yet charged looks like on the record (plan 30-11, D-24): the month's end rides along, and the paid time's end
    // is read as the first payment still ahead.
    expect(await resolveEarlyUserNow()).toEqual({
      freeUntil: null,
      halfPriceUntil: dates.halfPriceUntil.toISOString(),
      cents: ALL_FOUR,
      freeMonthEnds: dates.freeUntil.toISOString(),
      firstPaymentAt: PAID_UP.paidPeriodEnd.toISOString(),
      // Plan 30-12 added this on purpose: which plan that first payment is for, named only where there is one.
      firstPaymentTier: PAID_UP.paidTier,
    });
  });

  it("a paid plan that ended inside the 60 days: the free month again while it is open, and half price until the same date (D-20)", async () => {
    readAccountEntitlement.mockResolvedValue(launched(10, { ...PAID_UP, paidStatus: "canceled" }));
    const dates = foundingDates(daysFromNow(-10))!;
    expect(await resolveEarlyUserNow()).toEqual({
      freeUntil: dates.freeUntil.toISOString(),
      halfPriceUntil: dates.halfPriceUntil.toISOString(),
      cents: ALL_FOUR,
      freeMonthEnds: dates.freeUntil.toISOString(),
      firstPaymentAt: null,
    });
  });

  it.each([
    ["no record at all", null],
    ["a record with no launch moment", { grantTier: null, grantEndsAt: null }],
    ["a paying shaper who is not an early user", { grantTier: null, grantEndsAt: null, ...PAID_UP }],
    ["a launch moment still to come", launched(-3)],
    ["a launch moment that is not a time", launched(10, { foundingLaunchAt: new Date("never") })],
    ["a launch moment kept as text", launched(10, { foundingLaunchAt: "2027-01-22T18:00:00.000Z" as unknown as Date })],
  ])("%s: nothing, so the page is what any shaper sees", async (_what, record) => {
    readAccountEntitlement.mockResolvedValue(record);
    expect(await resolveEarlyUserNow()).toBeNull();
  });

  it("a record that can't be read: nothing, and no error reaches the page or names the account", async () => {
    readAccountEntitlement.mockRejectedValue(new Error(`Failed query, params: ["${SHAPER}"]`));
    expect(await resolveEarlyUserNow()).toBeNull();
    expect(JSON.stringify(errorLog.mock.calls)).not.toContain(SHAPER);
  });

  it.each([
    ["off", undefined, undefined],
    ["off", "0", undefined],
    ["at interim", "interim", undefined],
    ["on, but on a preview", "1", "preview"],
  ])("the switch %s (%s): nothing, whatever the record holds", async (_state, live, vercelEnv) => {
    vi.stubEnv("SHAPER_TIERS_LIVE", live);
    vi.stubEnv("VERCEL_ENV", vercelEnv);
    readAccountEntitlement.mockResolvedValue(launched(10));
    expect(await resolveEarlyUserNow()).toBeNull();
  });

  it("is never answered from the suite's cookies", async () => {
    settings({ suite: true });
    jar.values = { [BILLING_STAND_IN_COOKIE]: "early-free", [BRAND_STAND_IN_COOKIE]: "wide" };
    readAccountEntitlement.mockResolvedValue({ grantTier: null, grantEndsAt: null });
    expect(await resolveEarlyUserNow()).toBeNull();
  });
});

describe("an account held for good is shown nothing of this (D-21)", () => {
  it.each([
    ["in the free month", 10],
    ["after it, inside the 60 days", 40],
    ["after the 60 days", 70],
  ])("the top tier by a grant with no end date, %s: no view at all", async (_when, daysAgo) => {
    readAccountEntitlement.mockResolvedValue(launched(daysAgo, { grantTier: "high", grantEndsAt: null }));
    expect(await resolveEarlyUserNow()).toBeNull();
  });

  it("with a paid plan on the record as well: still no view", async () => {
    readAccountEntitlement.mockResolvedValue(launched(10, { grantTier: "high", grantEndsAt: null, ...PAID_UP }));
    expect(await resolveEarlyUserNow()).toBeNull();
  });

  it.each([
    ["the top tier with an end date still to come", { grantTier: "high", grantEndsAt: daysFromNow(30) }],
    ["the lower tier with no end date", { grantTier: "low", grantEndsAt: null }],
    ["the top tier whose end date has passed", { grantTier: "high", grantEndsAt: daysFromNow(-1) }],
  ])("%s is not held for good: an early user's prices are still theirs inside the 60 days", async (_what, grant) => {
    readAccountEntitlement.mockResolvedValue(launched(40, grant));
    expect(await resolveEarlyUserNow()).toMatchObject({ halfPriceUntil: foundingDates(daysFromNow(-40))!.halfPriceUntil.toISOString(), cents: ALL_FOUR });
  });
});

describe("the view a standing is worth", () => {
  const at = (daysAgo: number, over: Partial<AccountRecord> = {}) => earlyStanding(launched(daysAgo, over), NOW);

  it("nothing for no standing, and for one past both the free month and the 60 days", () => {
    expect(earlyUserViewOf(null)).toBeNull();
    expect(at(70)).not.toBeNull();
    expect(earlyUserViewOf(at(70))).toBeNull();
  });

  it("the prices ride along exactly while half price is on offer, and each is the price list's own", () => {
    for (let daysAgo = 0; daysAgo < HALF_PRICE_DAYS; daysAgo += 1) expect(earlyUserViewOf(at(daysAgo))?.cents, `${daysAgo} days`).toEqual(ALL_FOUR);
    for (const daysAgo of [HALF_PRICE_DAYS, 61, 90]) expect(earlyUserViewOf(at(daysAgo)), `${daysAgo} days`).toBeNull();
  });

  it("carries no date as a Date, no account and no price's name: only texts and four numbers", () => {
    const view = earlyUserViewOf(at(10))!;
    // Plan 30-11 (D-24) added two: the free month's end by the calendar, and the first payment of a plan bought in it.
    expect(Object.keys(view).sort()).toEqual(["cents", "firstPaymentAt", "freeMonthEnds", "freeUntil", "halfPriceUntil"]);
    expect(JSON.parse(JSON.stringify(view))).toEqual(view);
    expect(JSON.stringify(view)).not.toMatch(/founders|price_|low_month|user_/);
  });

  it("the free month's end rides along while the month is open by the calendar, and a first payment only for a plan bought in it and not yet charged (D-24)", () => {
    const ends = foundingDates(daysFromNow(-10))!.freeUntil;
    // Nothing paid for: the month's end, and no first payment.
    expect(earlyUserViewOf(at(10))).toMatchObject({ freeUntil: ends.toISOString(), freeMonthEnds: ends.toISOString(), firstPaymentAt: null });
    // Bought in the free month, paid up to its end: not "on the free month", and the first payment is the month's end.
    const bought = at(10, { paidTier: "low", paidStatus: "active", paidPeriodEnd: ends, paidAmountCents: TIER_PRICE_CENTS.low.month / 2 });
    expect(earlyUserViewOf(bought)).toMatchObject({ freeUntil: null, freeMonthEnds: ends.toISOString(), firstPaymentAt: ends.toISOString() });
    // Past the free month: neither.
    expect(earlyUserViewOf(at(40))).toMatchObject({ freeUntil: null, freeMonthEnds: null, firstPaymentAt: null });
  });

  it("which plan a first payment is for rides along only beside that payment: the page words the top plan as taking the lower one's place by it (plan 30-12)", () => {
    const ends = foundingDates(daysFromNow(-10))!.freeUntil;
    const bought = earlyUserViewOf(at(10, { paidTier: "low", paidStatus: "active", paidPeriodEnd: ends, paidAmountCents: TIER_PRICE_CENTS.low.month / 2 }))!;
    expect(bought.firstPaymentTier).toBe("low");
    expect(Object.keys(bought).sort()).toEqual(["cents", "firstPaymentAt", "firstPaymentTier", "freeMonthEnds", "freeUntil", "halfPriceUntil"]);
    // The top plan never waits for a first payment (32-CONTEXT D-14): the same record on that plan names none.
    const top = earlyUserViewOf(at(10, { paidTier: "high", paidStatus: "active", paidPeriodEnd: ends, paidAmountCents: TIER_PRICE_CENTS.high.month / 2 }))!;
    expect(top.firstPaymentAt ?? null).toBeNull();
    expect(Object.keys(top)).not.toContain("firstPaymentTier");
    // Nothing paid for, and a plan that was charged the day it was bought: no such name at all.
    expect(Object.keys(earlyUserViewOf(at(10))!)).not.toContain("firstPaymentTier");
    expect(Object.keys(earlyUserViewOf(at(10, { paidTier: "low", paidStatus: "active", paidPeriodEnd: new Date(ends.getTime() + 30 * 24 * 60 * 60 * 1000) }))!)).not.toContain("firstPaymentTier");
  });
});

describe("signed out", () => {
  beforeEach(() => {
    session.userId = null;
  });

  it("a visitor: nothing, and no record is read", async () => {
    expect(await resolveEarlyUserNow()).toBeNull();
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  /** The suite's pretend shaper, drawn on `tier`, with Stripe standing in as `choice`. */
  function pretend(choice: BillingStandInChoice, tier = "low") {
    settings({ suite: true, live: "0" });
    jar.values = { [TIER_VIEW_COOKIE]: tier, [BRAND_STAND_IN_COOKIE]: "wide", [BILLING_STAND_IN_COOKIE]: choice };
  }

  it("the suite's early-free choice: the free month's end and the four prices, the same all day", async () => {
    pretend("early-free");
    const dates = foundingDates(billingStandInLaunch("early-free", NOW))!;
    // Plan 30-11 (D-24): the free month's end by the calendar rides along too, and nothing has been bought in it.
    const expected = {
      freeUntil: dates.freeUntil.toISOString(),
      halfPriceUntil: dates.halfPriceUntil.toISOString(),
      cents: ALL_FOUR,
      freeMonthEnds: dates.freeUntil.toISOString(),
      firstPaymentAt: null,
    };
    expect(await resolveEarlyUserNow()).toEqual(expected);
    vi.setSystemTime(new Date("2027-02-01T23:59:00.000Z"));
    expect(await resolveEarlyUserNow()).toEqual(expected);
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  it("early-last-week: still on the free month; early-after-free and early-good-month: half price with no free month", async () => {
    pretend("early-last-week");
    expect(await resolveEarlyUserNow()).toMatchObject({ freeUntil: foundingDates(billingStandInLaunch("early-last-week", NOW))!.freeUntil.toISOString(), cents: ALL_FOUR });
    for (const choice of ["early-after-free", "early-good-month"] as const) {
      pretend(choice);
      expect(await resolveEarlyUserNow(), choice).toEqual({
        freeUntil: null,
        halfPriceUntil: foundingDates(billingStandInLaunch(choice, NOW))!.halfPriceUntil.toISOString(),
        cents: ALL_FOUR,
        // Plan 30-11 (D-24): past the free month, so no end of it to name and no first payment ahead.
        freeMonthEnds: null,
        firstPaymentAt: null,
      });
    }
  });

  it("early-after-60 and early-good-late: past both, so nothing", async () => {
    for (const choice of ["early-after-60", "early-good-late"] as const) {
      pretend(choice);
      expect(await resolveEarlyUserNow(), choice).toBeNull();
    }
  });

  const NOT_EARLY = (Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[]).filter((choice) => !choice.startsWith("early-"));
  it.each(NOT_EARLY)("the suite's %s choice is not an early user: nothing", async (choice) => {
    pretend(choice);
    expect(await resolveEarlyUserNow()).toBeNull();
  });

  it("a pretend shaper held on the top tier is shown nothing, for every choice: an account held for good, the site owner's own or a plan given with no end date (D-21)", async () => {
    // All but one, changed in the open by plan 30-13: the early user who is on the top tier because they bought it.
    for (const choice of (Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[]).filter((one) => one !== BOUGHT_TOP)) {
      pretend(choice, "high");
      expect(await resolveEarlyUserNow(), choice).toBeNull();
    }
  });

  it("the early user who bought the top plan in the free month, and paid for it that day, is drawn on the top tier and is no account held for good: the 60 days are theirs, and no first payment is ahead (plan 30-13; plan 32-10)", async () => {
    pretend(BOUGHT_TOP, "high");
    const dates = foundingDates(billingStandInLaunch(BOUGHT_TOP, NOW))!;
    expect(await resolveEarlyUserNow()).toEqual({
      // On a plan of their own, so not on the free month; the month is still open by the calendar.
      freeUntil: null,
      halfPriceUntil: dates.halfPriceUntil.toISOString(),
      cents: ALL_FOUR,
      freeMonthEnds: dates.freeUntil.toISOString(),
      firstPaymentAt: null,
    });
  });

  it.each(["live-today", "live-interim", "unreadable"])("the early-free choice seen as %s: nothing", async (view) => {
    pretend("early-free", view);
    expect(await resolveEarlyUserNow()).toBeNull();
  });

  it("the early-free cookie with no pretend shaper, and in a production build: nothing", async () => {
    pretend("early-free");
    delete jar.values[BRAND_STAND_IN_COOKIE];
    expect(await resolveEarlyUserNow()).toBeNull();
    pretend("early-free");
    settings({ suite: true, live: "1", nodeEnv: "production" });
    expect(await resolveEarlyUserNow()).toBeNull();
  });
});

describe("the suite's pretend record", () => {
  it("is the launch moment and the paid facts the choice names, with no grant unless the pretend shaper is held on the top tier", () => {
    for (const choice of (Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[]).filter((one) => one !== BOUGHT_TOP)) {
      for (const tier of ["free", "low"] as const) {
        expect(standInEarlyRecord(choice, tier, NOW), `${choice} on ${tier}`).toEqual({
          grantTier: null,
          grantEndsAt: null,
          ...billingStandInFacts(choice, NOW),
          foundingLaunchAt: billingStandInLaunch(choice, NOW),
        });
      }
      expect(standInEarlyRecord(choice, "high", NOW), choice).toMatchObject({ grantTier: "high", grantEndsAt: null });
    }
  });

  it("its standing is the reader's own answer for that record", () => {
    for (const choice of Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[]) {
      for (const tier of ["free", "low", "high"] as const) {
        expect(standInEarlyStanding(choice, tier, NOW), `${choice} on ${tier}`).toEqual(earlyStanding(standInEarlyRecord(choice, tier, NOW), NOW));
      }
    }
  });

  it("a pretend shaper held on the top tier stands for an account held for good, and is on that, never on the free month (D-21)", () => {
    expect(standInEarlyStanding("early-free", "low", NOW)?.freeUntil).not.toBeNull();
    expect(standInEarlyStanding("early-free", "high", NOW)?.freeUntil).toBeNull();
  });

  it("a pretend shaper held on the top tier is held for good, whatever Stripe is said to hold, and no other is (D-21)", () => {
    for (const choice of Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[]) {
      // All but one, changed in the open by plan 30-13: see the next case.
      if (choice !== BOUGHT_TOP) expect(standInHeldForGood(choice, "high", NOW), choice).toBe(true);
      expect(standInHeldForGood(choice, "low", NOW), choice).toBe(false);
      expect(standInHeldForGood(choice, "free", NOW), choice).toBe(false);
    }
  });

  it("one pretend shaper is on the top tier because they bought it: the early user whose own plan is the top one has no grant, and is not held for good (plan 30-13)", () => {
    // The suite draws a pretend shaper on the tier its record opens, and this record opens the top tier by its own plan.
    const bare = { grantTier: null, grantEndsAt: null, ...billingStandInFacts(BOUGHT_TOP, NOW), foundingLaunchAt: billingStandInLaunch(BOUGHT_TOP, NOW) };
    expect(entitlementsFor({ record: bare, mode: "on", signedIn: true, view: null, now: NOW }).tier).toBe("high");
    for (const tier of ["free", "low", "high"] as const) {
      expect(standInEarlyRecord(BOUGHT_TOP, tier, NOW), tier).toEqual(bare);
      expect(standInHeldForGood(BOUGHT_TOP, tier, NOW), tier).toBe(false);
    }
    // It is the only one: every other choice whose plan is the top one is not an early user's, and keeps the rule.
    const others = (Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[]).filter((choice) => choice !== BOUGHT_TOP);
    for (const choice of others) expect(standInEarlyRecord(choice, "high", NOW), choice).toMatchObject({ grantTier: "high", grantEndsAt: null });
    expect(others.filter((choice) => billingStandInFacts(choice, NOW).paidTier === "high")).toEqual(["epic-month"]);
  });
});

describe("what the stand-in hands Your plan (plan 30-04)", () => {
  const ALL = Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[];
  const EARLY = ALL.filter((choice) => choice.startsWith("early-"));
  const OLDER = ALL.filter((choice) => !choice.startsWith("early-"));
  const viewOf = (choice: BillingStandInChoice, tier: "free" | "low" | "high") => {
    const facts = standInPlanFacts(choice, tier, NOW);
    return planViewOf(facts.row, facts.grant, NOW, facts.early);
  };

  it("there are nine older choices and ten early ones", () => {
    expect(OLDER).toHaveLength(9);
    expect(EARLY).toHaveLength(10);
  });

  /** What a choice's pretend record opens, by the reader's own rule for an account, drawn on `tier`. */
  const opens = (choice: BillingStandInChoice, tier: "free" | "low" | "high") =>
    entitlementsFor({ record: standInEarlyRecord(choice, tier, NOW), mode: "on", signedIn: true, view: null, now: NOW }).tier;

  it("early-paid-epic is the higher plan by the year at half price, bought in the free month and paid for that day: open, renewing a year on, no first payment ahead, with nothing above it to move to (plan 30-13; plan 32-10, 32-CONTEXT D-14)", () => {
    const ends = foundingDates(billingStandInLaunch("early-paid-epic", NOW))!.freeUntil;
    // Drawn on the top tier, as the suite draws it, and on any other: the same, with no grant.
    for (const tier of ["high", "low"] as const) {
      const facts = standInPlanFacts("early-paid-epic", tier, NOW);
      expect(facts.grant, tier).toBeNull();
      expect(facts.row, tier).toEqual({ ...billingStandInFacts("early-paid-epic", NOW), paidAmountCents: cents("high", "year") });
      expect(facts.early, tier).toMatchObject({ freeUntil: null, freeMonthEnds: ends, firstPaymentAt: null });
      expect(facts.early?.firstPaymentTier ?? null, tier).toBeNull();
      expect(facts.row?.paidPeriodEnd!.getTime(), tier).toBeGreaterThan(ends.getTime());
      expect(opens("early-paid-epic", tier), tier).toBe("high");
      const view = viewOf("early-paid-epic", tier);
      expect(view, tier).toMatchObject({
        kind: "paid",
        tier: "high",
        interval: "year",
        priceText: priceText(cents("high", "year")),
        halfPrice: true,
        canMoveUp: false,
        day: facts.row!.paidPeriodEnd!.toISOString(),
      });
      // It renews like any paid plan: Your plan names no first payment.
      expect(view.firstPaymentAt ?? null, tier).toBeNull();
      expect(firstPaymentLine(view, "UTC"), tier).toBeNull();
      expect(moveUpHowLine(view, "UTC"), tier).toBeNull();
    }
  });

  it("early-waiting-cancelled is the lower plan by the month, bought in the free month and cancelled before its first payment: theirs until that moment, and told it won't be charged (plan 30-13)", () => {
    const ends = foundingDates(billingStandInLaunch("early-waiting-cancelled", NOW))!.freeUntil;
    const facts = standInPlanFacts("early-waiting-cancelled", "low", NOW);
    expect(facts.grant).toBeNull();
    expect(facts.row).toEqual({ ...billingStandInFacts("early-waiting-cancelled", NOW), paidAmountCents: cents("low", "month") });
    expect(facts.row).toMatchObject({ paidStatus: "active", paidPeriodEnd: ends, paidCancelAt: ends });
    expect(facts.early).toMatchObject({ freeUntil: null, freeMonthEnds: ends, firstPaymentAt: ends, firstPaymentTier: "low" });
    expect(opens("early-waiting-cancelled", "low")).toBe("low");
    const view = viewOf("early-waiting-cancelled", "low");
    expect(view).toMatchObject({ kind: "ending", tier: "low", interval: "month", day: ends.toISOString(), firstPaymentAt: ends.toISOString(), canMoveUp: false });
    expect(cancelledNotChargedLine(view, "UTC")).toBe(EARLY_USER_COPY.yourPlan.cancelledNotCharged(lastWholeDayText(ends, "UTC")!));
  });

  it("early-last-hours has no plan and under two hours of the free month left: on the free month, with nothing bought in it (plan 30-13)", () => {
    const ends = billingStandInLastHoursEnd(NOW);
    expect(ends.getTime() - NOW.getTime()).toBeLessThan(2 * 60 * 60 * 1000);
    const facts = standInPlanFacts("early-last-hours", "low", NOW);
    expect(facts.grant).toBeNull();
    expect(facts.row).toEqual(billingStandInFacts("none", NOW));
    expect(facts.early).toMatchObject({ freeUntil: ends, freeMonthEnds: ends, firstPaymentAt: null });
    expect(opens("early-last-hours", "low")).toBe("low");
    expect(viewOf("early-last-hours", "low")).toMatchObject({ kind: "free-month", tier: "low", freeUntil: ends.toISOString() });
    expect(earlyUserViewOf(facts.early)).toMatchObject({ freeUntil: ends.toISOString(), freeMonthEnds: ends.toISOString(), firstPaymentAt: null, cents: ALL_FOUR });
  });

  it("early-good-month is a plan that has been paid for: it renews, with no first payment ahead (D-24)", () => {
    const facts = standInPlanFacts("early-good-month", "low", NOW);
    expect(facts.early?.firstPaymentAt).toBeNull();
    expect(viewOf("early-good-month", "low")).toMatchObject({ kind: "paid", firstPaymentAt: null, day: billingStandInFacts("early-good-month", NOW).paidPeriodEnd!.toISOString() });
  });

  it("early-waiting-good is the lower plan by the month at half price, bought in the free month and not yet charged: its first payment is the moment the free month ends", () => {
    const ends = foundingDates(billingStandInLaunch("early-waiting-good", NOW))!.freeUntil;
    const facts = standInPlanFacts("early-waiting-good", "low", NOW);
    expect(facts.grant).toBeNull();
    expect(facts.row).toEqual({ ...billingStandInFacts("early-waiting-good", NOW), paidAmountCents: cents("low", "month") });
    expect(facts.early).toMatchObject({ freeUntil: null, freeMonthEnds: ends, firstPaymentAt: ends });
    expect(viewOf("early-waiting-good", "low")).toMatchObject({
      kind: "paid",
      tier: "low",
      interval: "month",
      priceText: priceText(cents("low", "month")),
      halfPrice: true,
      firstPaymentAt: ends.toISOString(),
    });
    expect(earlyUserViewOf(facts.early)).toMatchObject({ freeMonthEnds: ends.toISOString(), firstPaymentAt: ends.toISOString() });
  });

  it("early-free beside a pretend shaper on the lower plan: no grant, a standing with a free month, and the free month's view on the lower paid plan", () => {
    const facts = standInPlanFacts("early-free", "low", NOW);
    const dates = foundingDates(billingStandInLaunch("early-free", NOW))!;
    expect(facts.grant).toBeNull();
    expect(facts.early?.freeUntil).toEqual(dates.freeUntil);
    expect(viewOf("early-free", "low")).toMatchObject({
      kind: "free-month",
      tier: "low",
      name: TIER_NAMES.low,
      freeUntil: dates.freeUntil.toISOString(),
      halfPriceUntil: dates.halfPriceUntil.toISOString(),
      halfPrice: false,
    });
  });

  it("early-last-week beside the lower plan: the free month's view too, with the few days it has left", () => {
    const dates = foundingDates(billingStandInLaunch("early-last-week", NOW))!;
    expect(viewOf("early-last-week", "low")).toMatchObject({ kind: "free-month", tier: "low", freeUntil: dates.freeUntil.toISOString() });
  });

  it("early-free beside a pretend shaper held on the top tier: the grant is the top tier with no end date, and the view is that plan, given, with no free month (D-21)", () => {
    const facts = standInPlanFacts("early-free", "high", NOW);
    expect(facts.grant).toEqual({ grantTier: "high", grantEndsAt: null });
    expect(facts.early?.freeUntil).toBeNull();
    expect(viewOf("early-free", "high")).toMatchObject({ kind: "granted", tier: "high", name: TIER_NAMES.high, day: null, freeUntil: null, halfPriceUntil: null });
  });

  it("every early choice beside a pretend shaper held on the top tier and paying nothing shows the given top plan, never a free month", () => {
    for (const choice of EARLY.filter((one) => billingStandInFacts(one, NOW).paidStatus === null)) {
      expect(viewOf(choice, "high"), choice).toMatchObject({ kind: "granted", tier: "high", freeUntil: null });
    }
  });

  it("early-after-free beside a pretend shaper on no plan: no plan, with the last day of half price still ahead", () => {
    const facts = standInPlanFacts("early-after-free", "free", NOW);
    expect(facts.grant).toBeNull();
    expect(viewOf("early-after-free", "free")).toMatchObject({
      kind: "none",
      tier: "free",
      ended: false,
      freeUntil: null,
      halfPriceUntil: foundingDates(billingStandInLaunch("early-after-free", NOW))!.halfPriceUntil.toISOString(),
    });
  });

  it("early-after-60: exactly what a shaper who is not an early user sees", () => {
    expect(standInPlanFacts("early-after-60", "free", NOW).early).not.toBeNull();
    expect(viewOf("early-after-60", "free")).toEqual(planViewOf(billingStandInFacts("none", NOW), null, NOW));
    expect(viewOf("early-after-60", "free")).toEqual(viewOf("none", "free"));
  });

  it.each(["early-good-month", "early-good-late"] as const)("%s: a paid lower plan at the founders' price by the month, so its price is half and it says so", (choice) => {
    const facts = standInPlanFacts(choice, "low", NOW);
    expect(facts.grant).toBeNull();
    expect(facts.row).toEqual({ ...billingStandInFacts(choice, NOW), paidAmountCents: cents("low", "month") });
    expect(viewOf(choice, "low")).toMatchObject({
      kind: "paid",
      tier: "low",
      interval: "month",
      priceText: priceText(cents("low", "month")),
      halfPrice: true,
      canMoveUp: true,
      freeUntil: null,
      halfPriceUntil: null,
    });
    // Never the tier table's price: that is what a plan with no stored figure would read.
    expect(viewOf(choice, "low").priceText).not.toBe(priceText(TIER_PRICE_CENTS.low.month));
  });

  it("the early choices that pay nothing carry no price of their own", () => {
    for (const choice of EARLY.filter((one) => billingStandInFacts(one, NOW).paidStatus === null)) {
      expect(standInPlanFacts(choice, "low", NOW).row, choice).toEqual(billingStandInFacts(choice, NOW));
    }
  });

  it("an early choice's standing is the stand-in's own, by the reader's rule", () => {
    for (const choice of EARLY) {
      for (const tier of ["free", "low", "high"] as const) {
        expect(standInPlanFacts(choice, tier, NOW).early, `${choice} on ${tier}`).toEqual(standInEarlyStanding(choice, tier, NOW));
      }
    }
  });

  it.each(OLDER)("the older %s choice: the same row and the same grant the stand-in has always handed, and no standing", (choice) => {
    for (const tier of ["free", "low", "high"] as const) {
      const facts = standInPlanFacts(choice, tier, NOW);
      expect(facts.row, tier).toEqual(billingStandInFacts(choice, NOW));
      expect(facts.grant, tier).toEqual({ grantTier: tier, grantEndsAt: null });
      expect(facts.early, tier).toBeNull();
      // So the view is, field for field, what the page drew before this plan.
      expect(viewOf(choice, tier), tier).toEqual(planViewOf(billingStandInFacts(choice, NOW), { grantTier: tier, grantEndsAt: null }, NOW));
    }
  });
});

describe("Your plan is handed where an early user stands (plan 30-04)", () => {
  const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
  const strip = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  const actions = strip(readFileSync(join(REPO_ROOT, "app/actions/billing.ts"), "utf8"));
  const bodyOf = (name: string) => {
    const from = actions.indexOf(`async function ${name}(`);
    if (from < 0) throw new Error(`no ${name}`);
    const next = actions.indexOf("\nasync function ", from + 1);
    const nextExport = actions.indexOf("\nexport async function ", from + 1);
    const ends = [next, nextExport].filter((at) => at > from);
    return actions.slice(from, ends.length === 0 ? undefined : Math.min(...ends));
  };

  it("a real shaper's view is made from their own row, their own record and the early standing the server read for this request", () => {
    const body = bodyOf("readMyPlan");
    expect(body).toMatch(/planViewOf\(row, await readAccountEntitlement\(userId\), deps\.now\(\), \w+\.early\)/);
    // The standing is the one reader's answer for this request: nothing here works one out, and the browser sends nothing.
    expect(body).toMatch(/await buyerOnRecord\(\)/);
    expect(body).not.toMatch(/earlyStanding\(|standInEarlyStanding\(/);
    expect(body).toMatch(/^async function readMyPlan\(\)/);
  });

  it("the stand-in's view is made from the three things standInPlanFacts answers for the cookie's choice", () => {
    const body = bodyOf("standInMyPlan");
    expect(body).toMatch(/standInPlanFacts\(choice, held\.tier, now\)/);
    expect(body).toMatch(/planViewOf\(facts\.row, facts\.grant, now, facts\.early\)/);
  });

  it("no call in the actions hands the plan's view fewer than four things", () => {
    const calls = [...actions.matchAll(/planViewOf\(([^;]*)\);/g)].map((found) => found[1]);
    expect(calls).toHaveLength(2);
    for (const call of calls) expect(call.split(",").length, call).toBe(4);
  });
});

describe("the strip in the free month's last week (plan 30-07)", () => {
  const ENDS = "2027-02-05T17:00:00.000Z";
  const view = { freeUntil: ENDS, halfPriceUntil: "2027-03-06T17:00:00.000Z", cents: ALL_FOUR };
  /** The moment a number of seconds before the free month's end. */
  const before = (seconds: number) => new Date(new Date(ENDS).getTime() - seconds * 1000);
  const WEEK = FREE_MONTH_STRIP_DAYS * 24 * 60 * 60;

  it("is there from exactly seven days before the end to its last second, with the end and the lower plan's early monthly price", () => {
    const notice = { freeMonthEnds: ENDS, monthCents: cents("low", "month") };
    for (const seconds of [WEEK, WEEK - 1, 3 * 24 * 60 * 60, 1]) expect(earlyStripNoticeOf(view, before(seconds)), `${seconds}`).toEqual(notice);
  });

  it("is not there at seven days and one second, at the end moment, or after it", () => {
    for (const seconds of [WEEK + 1, 20 * 24 * 60 * 60, 0, -1]) expect(earlyStripNoticeOf(view, before(seconds)), `${seconds}`).toBeNull();
  });

  it("says nothing to anyone else: no early user, no free month, no price to name, and a time that is not one", () => {
    const soon = before(60);
    expect(earlyStripNoticeOf(null, soon)).toBeNull();
    expect(earlyStripNoticeOf({ ...view, freeUntil: null }, soon)).toBeNull();
    expect(earlyStripNoticeOf({ ...view, cents: null }, soon)).toBeNull();
    expect(earlyStripNoticeOf({ ...view, freeUntil: "soon" }, soon)).toBeNull();
  });

  it("names none of its fields as the failed card's notice names its own", () => {
    expect(Object.keys(earlyStripNoticeOf(view, before(60))!).sort()).toEqual(["freeMonthEnds", "monthCents"]);
  });

  it("answers the caller from their own record: in the last week a notice, ten days in none, and none for an account held for good", async () => {
    session.userId = SHAPER;
    readAccountEntitlement.mockResolvedValue(launched(27));
    expect(await resolveEarlyStripNotice()).toMatchObject({ monthCents: cents("low", "month") });
    readAccountEntitlement.mockResolvedValue(launched(10));
    expect(await resolveEarlyStripNotice()).toBeNull();
    readAccountEntitlement.mockResolvedValue(launched(27, { grantTier: "high", grantEndsAt: null }));
    expect(await resolveEarlyStripNotice()).toBeNull();
    session.userId = null;
    expect(await resolveEarlyStripNotice()).toBeNull();
  });
});

describe("what a paying shaper's own plan really charges (plan 30-07)", () => {
  /** The account's own row as the small read answers it: the lower or the higher plan, paid up, at a price. */
  const row = (tier: "low" | "high", interval: "month" | "year", paidAmountCents: number | null, over: Partial<PlanFacts> = {}): PlanFacts => ({
    paidTier: tier,
    paidInterval: interval,
    paidStatus: "active",
    paidPeriodEnd: daysFromNow(20),
    paidCancelAt: null,
    pastDueSince: null,
    paidAmountCents,
    ...over,
  });
  /** The record the reader is handed and the row the small read answers, for one account. */
  function account(daysAgo: number | null, facts: PlanFacts, over: Partial<AccountRecord> = {}) {
    const { paidTier, paidStatus, paidPeriodEnd, paidCancelAt, pastDueSince } = facts;
    readAccountEntitlement.mockResolvedValue({
      grantTier: null,
      grantEndsAt: null,
      foundingLaunchAt: daysAgo === null ? null : daysFromNow(-daysAgo),
      paidTier,
      paidStatus,
      paidPeriodEnd,
      paidCancelAt,
      pastDueSince,
      ...over,
    });
    readPaidPlanFacts.mockResolvedValue(facts);
  }

  it.each([
    ["low", "month"],
    ["low", "year"],
    ["high", "month"],
    ["high", "year"],
  ] as const)("an early user paying half price for the %s plan by the %s: the stored cents, said to be the early user's price, inside the 60 days and after them", async (tier, interval) => {
    for (const daysAgo of [10, 40, 70, 400]) {
      account(daysAgo, row(tier, interval, cents(tier, interval)));
      expect(await resolvePaidPriceNow(), `${daysAgo} days`).toEqual({ tier, interval, cents: cents(tier, interval), early: true });
    }
    // One small read each time, and only of the caller's own row.
    expect(readPaidPlanFacts.mock.calls).toEqual([[SHAPER], [SHAPER], [SHAPER], [SHAPER]]);
  });

  it("the usual price is not the early user's, whoever pays it; and a row from before the price was stored reads as the usual price", async () => {
    for (const daysAgo of [10, 70, null]) {
      for (const stored of [TIER_PRICE_CENTS.low.month, null]) {
        account(daysAgo, row("low", "month", stored));
        expect(await resolvePaidPriceNow(), `${daysAgo} days, ${stored}`).toEqual({ tier: "low", interval: "month", cents: TIER_PRICE_CENTS.low.month, early: false });
      }
    }
  });

  it("half price on an account that is not an early user's is shown as it is and never called an early user's", async () => {
    account(null, row("low", "month", cents("low", "month")));
    expect(await resolvePaidPriceNow()).toEqual({ tier: "low", interval: "month", cents: cents("low", "month"), early: false });
  });

  it("a card that failed and a plan that was cancelled are still paid for while they stand", async () => {
    const half = cents("low", "month");
    account(10, row("low", "month", half, { paidStatus: "past_due", paidPeriodEnd: daysFromNow(-2), pastDueSince: daysFromNow(-2) }));
    expect(await resolvePaidPriceNow()).toMatchObject({ cents: half, early: true });
    account(10, row("low", "month", half, { paidCancelAt: daysFromNow(5) }));
    expect(await resolvePaidPriceNow()).toMatchObject({ cents: half, early: true });
  });

  it("everyone with no plan paid for is answered nothing, and their row is not read: a visitor, the free plan, the free month, an account held for good", async () => {
    session.userId = null;
    expect(await resolvePaidPriceNow()).toBeNull();
    session.userId = SHAPER;
    for (const record of [null, launched(10), launched(40), launched(70), launched(10, { grantTier: "high", grantEndsAt: null, ...PAID_UP })]) {
      readAccountEntitlement.mockResolvedValue(record);
      expect(await resolvePaidPriceNow()).toBeNull();
    }
    expect(readPaidPlanFacts).not.toHaveBeenCalled();
  });

  it("a plan that was given, with none paid for, and a plan that ended: nothing", async () => {
    account(40, row("low", "month", cents("low", "month"), { paidStatus: "canceled" }), { grantTier: "low", grantEndsAt: null });
    expect(await resolvePaidPriceNow()).toBeNull();
  });

  it.each([
    ["off", "0"],
    ["at interim", "interim"],
  ])("the switch %s: nothing, and nothing is read", async (_state, live) => {
    settings({ live });
    account(10, row("low", "month", cents("low", "month")));
    expect(await resolvePaidPriceNow()).toBeNull();
    expect(readPaidPlanFacts).not.toHaveBeenCalled();
  });

  it("a row that can't be read, and a plan with no period on it: unknown, said to nobody by name, so the page promises no half price", async () => {
    account(10, row("low", "month", cents("low", "month")));
    readPaidPlanFacts.mockRejectedValue(new Error(`Failed query, params: ["${SHAPER}"]`));
    expect(await resolvePaidPriceNow()).toBe("unknown");
    expect(errorLog).toHaveBeenCalled();
    expect(JSON.stringify(errorLog.mock.calls)).not.toContain(SHAPER);
    account(10, { ...row("low", "month", 100), paidInterval: null });
    expect(await resolvePaidPriceNow()).toBe("unknown");
  });

  it("the suite's stand-in: the two choices that pay early pay the founders' price, the older ones the usual price, the rest nothing; and never for a shaper held on the top tier", async () => {
    const as = (choice: BillingStandInChoice, tier: string) => {
      session.userId = null;
      settings({ suite: true, live: "0" });
      jar.values = { [TIER_VIEW_COOKIE]: tier, [BRAND_STAND_IN_COOKIE]: "wide", [BILLING_STAND_IN_COOKIE]: choice };
    };
    for (const choice of ["early-good-month", "early-good-late"] as const) {
      as(choice, "low");
      expect(await resolvePaidPriceNow(), choice).toEqual({ tier: "low", interval: "month", cents: cents("low", "month"), early: true });
    }
    as("good-year", "low");
    expect(await resolvePaidPriceNow()).toEqual({ tier: "low", interval: "year", cents: TIER_PRICE_CENTS.low.year, early: false });
    for (const choice of ["early-free", "early-last-week", "none"] as const) {
      as(choice, "low");
      expect(await resolvePaidPriceNow(), choice).toBeNull();
    }
    for (const choice of (Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[]).filter((one) => one !== BOUGHT_TOP)) {
      as(choice, "high");
      expect(await resolvePaidPriceNow(), choice).toBeNull();
    }
    // Plan 30-13: the early user who bought the top plan is on the top tier by that plan, and pays its early price.
    as(BOUGHT_TOP, "high");
    expect(await resolvePaidPriceNow()).toEqual({ tier: "high", interval: "year", cents: cents("high", "year"), early: true });
    // And the two more who bought in the free month pay the early price of the lower plan by the month, cancelled or not.
    for (const choice of ["early-waiting-good", "early-waiting-cancelled"] as const) {
      as(choice, "low");
      expect(await resolvePaidPriceNow(), choice).toEqual({ tier: "low", interval: "month", cents: cents("low", "month"), early: true });
    }
    as("early-last-hours", "low");
    expect(await resolvePaidPriceNow()).toBeNull();
    expect(readPaidPlanFacts).not.toHaveBeenCalled();
  });

  /**
   * One rule for the higher plan's card of a shaper who pays for the lower one: the cents on it are the cents of the
   * price a press on Move Up lands on (`moveUpTarget`), so the card and the window always name the same price.
   */
  it.each([
    ["half price", "the 60 days open", "founders", 40],
    ["half price", "the 60 days over", "founders", 70],
    ["the usual price", "the 60 days open", "normal", 40],
    ["the usual price", "the 60 days over", "normal", 70],
  ] as const)("the lower plan at %s, %s: the higher plan's card is the price a move up lands on", async (_price, _days, set, daysAgo) => {
    for (const interval of ["month", "year"] as const) {
      const own = PRICES.find((price) => price.set === set && price.tier === "low" && price.interval === interval)!;
      account(daysAgo, row("low", interval, own.cents));
      const paid = await resolvePaidPriceNow();
      if (paid === "unknown") throw new Error("the plan could not be read");
      const model = buildPricingModel(undefined, undefined, { early: await resolveEarlyUserNow(), paid });
      const higher = model.cards.find((card) => card.tier === "high")!;

      // The same plan as Stripe holds it, moved by the server's own rule.
      const idOf = (lookupKey: string) => `an-id-for-${lookupKey}`;
      const plan: MoveUpPlanLike = {
        id: "a-plan",
        status: "active",
        cancel_at: null,
        cancel_at_period_end: false,
        items: {
          data: [
            {
              id: "an-item",
              current_period_end: daysFromNow(20).getTime() / 1000,
              price: { id: idOf(own.lookupKey), product: PRODUCTS.find((product) => product.tier === "low")!.id, recurring: { interval } },
            },
          ],
        },
      };
      const standing = earlyStanding(launched(daysAgo), NOW);
      const target = moveUpTarget(plan, standing, new Map(PRICES.map((price) => [price.lookupKey, idOf(price.lookupKey)])));
      const charged = PRICES.find((price) => price.lookupKey === target)!;

      expect(higher.cents![interval], interval).toBe(charged.cents);
      const half = set === "founders" && daysAgo < HALF_PRICE_DAYS;
      expect(charged.set).toBe(half ? "founders" : "normal");
      expect(higher.usual?.[interval]).toBe(half ? TIER_PRICE_CENTS.high[interval] : undefined);
      expect(model.early?.line ?? null).toBe(half ? "move-up" : null);
      // And their own card is the price they pay.
      expect(model.cards.find((card) => card.tier === "low")!.cents![interval]).toBe(own.cents);
    }
  });
});

describe("what the file may do, and who may import it", () => {
  const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
  const strip = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  const source = strip(readFileSync(join(REPO_ROOT, "lib/early-user-server.ts"), "utf8"));

  it("is remembered for the request, so the layout and the pricing page asking together ask once", () => {
    expect(source).toMatch(/export const resolveEarlyUser = cache\(resolveEarlyUserNow\);/);
    expect(typeof resolveEarlyUser).toBe("function");
  });

  it("asks nothing of Stripe and writes nothing; beside the reader's one answer it makes one read, of the caller's own row", () => {
    // Every file it imports, by name: the stand-in's glue and facts, the guard (and through it the price list), the
    // plan view's two types (plan 30-04: what the stand-in hands Your plan), the reader's one answer, the two pure rule
    // files, the tier table and React. Since plan 30-07 also the session, the queries file for the one small read of
    // what a paying shaper's own plan charges, the pricing model's type for that answer, and the strip's own notice and
    // length. No Stripe client.
    const imports = [...source.matchAll(/from "([^"]+)"/g)].map((found) => found[1]).sort();
    expect(imports).toEqual([
      "@/lib/billing-stand-in-server",
      "@/lib/billing/billing-stand-in",
      "@/lib/billing/early-user-copy",
      "@/lib/billing/founders-guard",
      "@/lib/billing/plan-view",
      "@/lib/db/queries",
      "@/lib/entitlements-server",
      "@/lib/entitlements/founding",
      "@/lib/entitlements/reader",
      "@/lib/entitlements/tier-table",
      "@/lib/pricing/pricing-model",
      "@clerk/nextjs/server",
      "react",
    ]);
    expect(source).not.toMatch(/readAccountEntitlement|\bdb\./);
    // The one read is of the session's own account: the id comes from `auth()`, never from a parameter.
    expect(source.match(/readPaidPlanFacts\(/g)).toHaveLength(1);
    expect(source).toMatch(/const \{ userId \} = await auth\(\);/);
    expect(source).toMatch(/readPaidPlanFacts\(userId\)/);
    expect(source).not.toMatch(/stripe-client|server-deps|syncForOwner|billing-writes/);
    expect(source).not.toMatch(/\.\s*(insert|update|delete|batch|execute|set)\s*\(/);
    // Once for the early user's view and once for the price paid (plan 30-07): one answer, remembered for the request.
    expect(source.match(/await resolveEntitlements\(\)/g)).toHaveLength(2);
  });

  it("takes nothing from the caller: no parameter, no search, no header", () => {
    expect(source).toMatch(/export async function resolveEarlyUserNow\(\): Promise<EarlyUserView \| null>/);
    expect(source).toMatch(/export async function resolvePaidPriceNow\(\): Promise<PaidPriceAnswer>/);
    expect(source).toMatch(/export const resolvePaidPrice = cache\(resolvePaidPriceNow\);/);
    expect(typeof resolvePaidPrice).toBe("function");
    expect(source).not.toMatch(/searchParams|headers\(|cookies\(/);
  });

  it("types no price: the four figures come from the price list through the guard", () => {
    expect(source).not.toMatch(/\b\d{3,}\b/);
    expect(source).toMatch(/foundersCents\(/);
    expect(source).toMatch(/foundersOfferAt\(/);
  });

  /** Every code file under the given folders, as repository-relative paths. */
  function codeFiles(...folders: string[]): string[] {
    const out: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        if (name === "node_modules" || name.startsWith(".")) continue;
        const full = join(dir, name);
        if (statSync(full).isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(name)) out.push(relative(REPO_ROOT, full).split(sep).join("/"));
      }
    };
    for (const folder of folders) walk(join(REPO_ROOT, folder));
    return out.sort();
  }

  it("is imported by server files only: the pricing page, the root layout, the billing actions and the choose-a-plan window's server file (plan 32-06), and by nothing a browser loads", () => {
    const importers = codeFiles("app", "components", "lib", "scripts")
      .filter((file) => !/\.test\.tsx?$/.test(file) && file !== "lib/early-user-server.ts")
      .filter((file) => /from "@\/lib\/early-user-server"/.test(strip(readFileSync(join(REPO_ROOT, file), "utf8"))));
    expect(importers).toEqual(["app/actions/billing.ts", "app/design/layout.tsx", "app/layout.tsx", "app/page.tsx", "app/pricing/page.tsx", "lib/plan-choice-server.ts"]);
    for (const file of importers) {
      expect(file.startsWith("components/"), file).toBe(false);
      expect(/^\s*["']use client["']/.test(readFileSync(join(REPO_ROOT, file), "utf8")), file).toBe(false);
    }
  });
});

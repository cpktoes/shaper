import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BILLING_STAND_IN_CHOICES, BILLING_STAND_IN_COOKIE, billingStandInFacts, type BillingStandInChoice } from "@/lib/billing/billing-stand-in";
import { planViewOf } from "@/lib/billing/plan-view";
import { BRAND_STAND_IN_COOKIE } from "@/lib/brand/brand-stand-in";
import { CARD_GRACE_DAYS, TIER_VIEW_COOKIE, type AccountRecord } from "@/lib/entitlements/reader";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";

/**
 * Whether this shaper's card failed, and the day to fix it by (Phase 29, plan 29-12; D-06). Clerk's session, the
 * request's cookies and the account record's one read are fakes; the reader's rules, the tier table and the suite's
 * stand-in underneath are the real ones.
 */

const SHAPER = "user_shaper_29_12";
const NOW = new Date("2026-12-28T18:00:00.000Z");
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
vi.mock("@/lib/db/queries", () => ({ readAccountEntitlement }));

const { cardFailedNoticeOf, resolveCardFailedNotice, resolveCardFailedNoticeNow } = await import("./card-failed-server");

/** The lower plan by the month whose card failed `failedDaysAgo` days ago. */
function failing(failedDaysAgo: number, over: Partial<AccountRecord> = {}): AccountRecord {
  const failed = daysFromNow(-failedDaysAgo);
  return { grantTier: null, grantEndsAt: null, paidTier: "low", paidStatus: "past_due", paidPeriodEnd: failed, paidCancelAt: null, pastDueSince: failed, ...over };
}

const PAID_UP: AccountRecord = { grantTier: null, grantEndsAt: null, paidTier: "low", paidStatus: "active", paidPeriodEnd: daysFromNow(20), paidCancelAt: null, pastDueSince: null };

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
  settings({});
  errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  errorLog.mockRestore();
});

describe("a signed-in shaper, from their own record", () => {
  it.each([
    ["low", 0],
    ["low", 2],
    ["high", 2],
    ["low", 13],
  ] as const)("a card on the %s plan that failed %i days ago: the day to fix it by, and the plan's name", async (tier, daysAgo) => {
    readAccountEntitlement.mockResolvedValue(failing(daysAgo, { paidTier: tier }));
    expect(await resolveCardFailedNoticeNow()).toEqual({ fixBy: daysFromNow(CARD_GRACE_DAYS - daysAgo).toISOString(), name: TIER_NAMES[tier] });
    // Only the caller's own record is ever asked for.
    expect(new Set(readAccountEntitlement.mock.calls.map(([id]) => id))).toEqual(new Set([SHAPER]));
  });

  it("the last instant of the fourteenth day still says so, and from day 14 there is nothing to say", async () => {
    readAccountEntitlement.mockResolvedValue({ ...failing(CARD_GRACE_DAYS), pastDueSince: new Date(daysFromNow(-CARD_GRACE_DAYS).getTime() + 1000) });
    expect(await resolveCardFailedNoticeNow()).not.toBeNull();
    for (const daysAgo of [CARD_GRACE_DAYS, CARD_GRACE_DAYS + 1, 40]) {
      readAccountEntitlement.mockResolvedValue(failing(daysAgo));
      expect(await resolveCardFailedNoticeNow(), `${daysAgo} days`).toBeNull();
    }
  });

  it("past day 14 a shaper who was also given the higher plan is still told nothing", async () => {
    readAccountEntitlement.mockResolvedValue(failing(20, { grantTier: "high" }));
    expect(await resolveCardFailedNoticeNow()).toBeNull();
  });

  it("a failed card with no first-failure time stored: nothing, because there is no day to name", async () => {
    for (const grantTier of [null, "high"]) {
      readAccountEntitlement.mockResolvedValue(failing(2, { pastDueSince: null, grantTier }));
      expect(await resolveCardFailedNoticeNow()).toBeNull();
    }
  });

  it.each([
    ["no record at all", null],
    ["a plan paid up", PAID_UP],
    ["a plan paid up with an old failure's time still on it", { ...PAID_UP, pastDueSince: daysFromNow(-2) }],
    ["a cancelled plan still running", { ...PAID_UP, paidCancelAt: daysFromNow(5) }],
    ["a plan given and none paid for", { grantTier: "high", grantEndsAt: null }],
    ["a plan Stripe has ended", failing(2, { paidStatus: "canceled" })],
    ["a plan whose first payment never went through", failing(2, { paidStatus: "incomplete" })],
    ["a failed card on no plan the app knows", failing(2, { paidTier: "gold" })],
  ])("%s: nothing", async (_what, record) => {
    readAccountEntitlement.mockResolvedValue(record);
    expect(await resolveCardFailedNoticeNow()).toBeNull();
  });

  it("a record that can't be read: nothing, and no error reaches the page or names the account", async () => {
    readAccountEntitlement.mockRejectedValue(new Error(`Failed query, params: ["${SHAPER}"]`));
    expect(await resolveCardFailedNoticeNow()).toBeNull();
    // Read once for the plan, then not at all.
    readAccountEntitlement.mockReset();
    readAccountEntitlement.mockResolvedValueOnce(failing(2)).mockRejectedValue(new Error(`Failed query, params: ["${SHAPER}"]`));
    expect(await resolveCardFailedNoticeNow()).toBeNull();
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
    readAccountEntitlement.mockResolvedValue(failing(2, { grantTier: "high" }));
    expect(await resolveCardFailedNoticeNow()).toBeNull();
  });

  it("a shaper on the free plan costs no second read of the record", async () => {
    expect(await resolveCardFailedNoticeNow()).toBeNull();
    expect(readAccountEntitlement).toHaveBeenCalledTimes(1);
  });

  it("is never answered from the suite's cookies", async () => {
    settings({ suite: true });
    jar.values = { [BILLING_STAND_IN_COOKIE]: "card-failed", [BRAND_STAND_IN_COOKIE]: "wide" };
    readAccountEntitlement.mockResolvedValue(PAID_UP);
    expect(await resolveCardFailedNoticeNow()).toBeNull();
  });
});

describe("the notice and Your plan say the same thing", () => {
  it("a notice exactly where Your plan shows a failed card, with the same day and the same name", () => {
    for (let daysAgo = 0; daysAgo <= 20; daysAgo += 1) {
      for (const cancelAt of [null, daysFromNow(3)]) {
        const record = failing(daysAgo, { paidCancelAt: cancelAt });
        const view = planViewOf({ ...record, paidInterval: "month" } as Parameters<typeof planViewOf>[0], null, NOW);
        const notice = cardFailedNoticeOf(record, NOW);
        expect(notice, `${daysAgo} days`).toEqual(view.kind === "card-failed" ? { fixBy: view.fixBy, name: view.name } : null);
      }
    }
  });
});

describe("signed out", () => {
  beforeEach(() => {
    session.userId = null;
  });

  it("a visitor: nothing, and no record is read", async () => {
    expect(await resolveCardFailedNoticeNow()).toBeNull();
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  /** The suite's pretend shaper, drawn on `tier`, with Stripe standing in as `choice`. */
  function pretend(choice: BillingStandInChoice, tier = "low") {
    settings({ suite: true, live: "0" });
    jar.values = { [TIER_VIEW_COOKIE]: tier, [BRAND_STAND_IN_COOKIE]: "wide", [BILLING_STAND_IN_COOKIE]: choice };
  }

  it("the suite's card-failed choice: the day its own facts give, the same all day", async () => {
    pretend("card-failed");
    const failed = billingStandInFacts("card-failed", NOW).pastDueSince!;
    const expected = { fixBy: new Date(failed.getTime() + CARD_GRACE_DAYS * DAY_MS).toISOString(), name: TIER_NAMES.low };
    expect(await resolveCardFailedNoticeNow()).toEqual(expected);
    vi.setSystemTime(new Date("2026-12-28T23:59:00.000Z"));
    expect(await resolveCardFailedNoticeNow()).toEqual(expected);
    expect(readAccountEntitlement).not.toHaveBeenCalled();
  });

  const OTHERS = (Object.keys(BILLING_STAND_IN_CHOICES) as BillingStandInChoice[]).filter((choice) => choice !== "card-failed");
  it.each(OTHERS)("the suite's %s choice: nothing", async (choice) => {
    pretend(choice);
    expect(await resolveCardFailedNoticeNow()).toBeNull();
  });

  it.each(["live-today", "live-interim", "unreadable", "free"])("the card-failed choice seen as %s: nothing", async (view) => {
    pretend("card-failed", view);
    expect(await resolveCardFailedNoticeNow()).toBeNull();
  });

  it("the card-failed cookie with no pretend shaper, and in a production build: nothing", async () => {
    pretend("card-failed");
    delete jar.values[BRAND_STAND_IN_COOKIE];
    expect(await resolveCardFailedNoticeNow()).toBeNull();
    pretend("card-failed");
    settings({ suite: true, live: "1", nodeEnv: "production" });
    expect(await resolveCardFailedNoticeNow()).toBeNull();
  });
});

describe("what the file may do", () => {
  const source = readFileSync(join(fileURLToPath(new URL(".", import.meta.url)), "card-failed-server.ts"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

  it("is remembered for the request, so the pages that ask twice read once", () => {
    expect(source).toMatch(/export const resolveCardFailedNotice = cache\(resolveCardFailedNoticeNow\);/);
    expect(typeof resolveCardFailedNotice).toBe("function");
    expect(source.match(/readAccountEntitlement\(/g)).toHaveLength(1);
  });

  it("asks nothing of Stripe and writes nothing", () => {
    expect(source).not.toMatch(/stripe-client|server-deps|syncForOwner|from "stripe"|billing-writes/);
    expect(source).not.toMatch(/\.\s*(insert|update|delete|batch|execute|set)\s*\(/);
  });
});

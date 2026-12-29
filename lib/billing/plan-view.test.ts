import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CARD_GRACE_DAYS, PAID_SLACK_DAYS, entitlementsFor, paidStanding } from "@/lib/entitlements/reader";
import { TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { priceText } from "@/lib/pricing/price-text";
import {
  PLAN_READ_EVERY_MS,
  PLAN_VIEW_KINDS,
  PORTAL_PAGES,
  fixedPlanView,
  planButtonsOf,
  planDayText,
  planLastDayText,
  planReadDue,
  planViewDayText,
  planViewOf,
  portalPageOf,
  type PlanFacts,
  type PlanView,
} from "./plan-view";

/**
 * What the Your plan page says (Phase 29, plan 29-05; D-03, D-05, D-06): the stored facts about a shaper's plan, turned
 * into one view. Every rule is asked here with a row, a grant and a time, with no Stripe, no database and no screen.
 *
 * Every plan's name and price is read from the tier table, never typed.
 */

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2027-01-10T12:00:00.000Z");
const at = (days: number, from: Date = NOW) => new Date(from.getTime() + days * DAY);

const NO_PLAN: PlanFacts = { paidTier: null, paidInterval: null, paidStatus: null, paidPeriodEnd: null, paidCancelAt: null, pastDueSince: null };

/** A plan that renews, paid to twenty days from now. */
const renewing = (overrides: Partial<PlanFacts> = {}): PlanFacts => ({ ...NO_PLAN, paidTier: "low", paidInterval: "month", paidStatus: "active", paidPeriodEnd: at(20), ...overrides });
/** The same plan, cancelled, stopping ten days from now. */
const cancelled = (overrides: Partial<PlanFacts> = {}): PlanFacts => renewing({ paidPeriodEnd: at(10), paidCancelAt: at(10), ...overrides });
/** The same plan with a card that first failed two days ago. */
const failing = (overrides: Partial<PlanFacts> = {}): PlanFacts => renewing({ paidStatus: "past_due", paidPeriodEnd: at(-2), pastDueSince: at(-2), ...overrides });

const view = (row: PlanFacts | null, now: Date = NOW, grant: { grantTier: string | null; grantEndsAt: Date | null } | null = null) => planViewOf(row, grant, now);

describe("each view, from the facts the record keeps", () => {
  it("no row and no grant: the free plan, with nothing ended and no price", () => {
    for (const row of [null, NO_PLAN]) {
      expect(view(row)).toEqual<PlanView>({ kind: "none", tier: "free", name: TIER_NAMES.free, priceText: null, interval: null, day: null, fixBy: null, ended: false, payPage: false, canMoveUp: false });
    }
  });

  it.each([
    ["low", "month"],
    ["low", "year"],
    ["high", "month"],
    ["high", "year"],
  ] as const)("an active %s plan by the %s: paid, with the tier table's price and the day it renews", (tier, interval) => {
    const found = view(renewing({ paidTier: tier, paidInterval: interval }));
    expect(found).toEqual<PlanView>({
      kind: "paid",
      tier,
      name: TIER_NAMES[tier],
      priceText: priceText(TIER_PRICE_CENTS[tier][interval]),
      interval,
      day: at(20).toISOString(),
      fixBy: null,
      ended: false,
      payPage: false,
      // Only the lower paid plan has anywhere to move up to.
      canMoveUp: tier === "low",
    });
  });

  it("the day a paid plan renews is the end of its paid time, never the three days of room after it", () => {
    const found = view(renewing());
    expect(found.day).toBe(at(20).toISOString());
    expect(paidStanding({ grantTier: null, grantEndsAt: null, ...renewing() }, NOW)!.until).toEqual(at(20 + PAID_SLACK_DAYS));
  });

  it("a plan in its first, free days reads as a paid plan too", () => {
    expect(view(renewing({ paidStatus: "trialing" })).kind).toBe("paid");
  });

  it("a plan with a cancel time: ending, with that day and no renewal", () => {
    const found = view(cancelled());
    expect(found).toMatchObject({ kind: "ending", tier: "low", name: TIER_NAMES.low, day: at(10).toISOString(), fixBy: null, ended: false });
    expect(found.priceText).toBe(priceText(TIER_PRICE_CENTS.low.month));
  });

  it("past due inside the fourteen days: card failed, with the day to fix it by", () => {
    const found = view(failing());
    expect(found).toMatchObject({ kind: "card-failed", tier: "low", name: TIER_NAMES.low, fixBy: at(-2 + CARD_GRACE_DAYS).toISOString(), ended: false });
  });

  it("a failing card on a plan that is also cancelled is to be fixed by whichever comes first", () => {
    expect(view(failing({ paidCancelAt: at(3) })).fixBy).toBe(at(3).toISOString());
    expect(view(failing({ paidCancelAt: at(30) })).fixBy).toBe(at(-2 + CARD_GRACE_DAYS).toISOString());
  });

  it("past due after the fourteen days, while Stripe has not yet cancelled: stopped, with no day to fix it by", () => {
    const found = view(failing({ pastDueSince: at(-CARD_GRACE_DAYS - 1), paidPeriodEnd: at(-CARD_GRACE_DAYS - 1) }));
    expect(found).toMatchObject({ kind: "stopped", tier: "low", name: TIER_NAMES.low, fixBy: null, day: null, ended: false });
  });

  it("a failed card with no first-failure time stored: stopped, with no day, because there is nothing to count from", () => {
    const found = view(failing({ pastDueSince: null }));
    expect(found).toMatchObject({ kind: "stopped", fixBy: null, day: null });
  });

  it.each(["canceled", "unpaid"])("a plan Stripe has %s: no plan, with the ended sentence and the plan's own name", (status) => {
    const found = view(renewing({ paidStatus: status, paidCancelAt: at(-1), paidPeriodEnd: at(-1) }));
    expect(found).toMatchObject({ kind: "none", ended: true, name: TIER_NAMES.low, tier: "low", day: null, fixBy: null, priceText: null });
  });

  it("an ended plan whose tier was never stored still says it has ended, with no name", () => {
    expect(view({ ...NO_PLAN, paidStatus: "canceled" })).toMatchObject({ kind: "none", ended: true, name: null, tier: null });
  });

  it("a cancelled plan whose cancel time has passed has ended, even before Stripe's word for it arrives", () => {
    expect(view(cancelled(), at(10))).toMatchObject({ kind: "none", ended: true, name: TIER_NAMES.low });
    expect(view(cancelled(), at(10, new Date(NOW.getTime() - 1)))).toMatchObject({ kind: "ending" });
  });

  it.each(["incomplete", "incomplete_expired", "paused", "something-new", null])("a plan that never started (%s) is the free plan, with nothing ended", (status) => {
    expect(view(renewing({ paidStatus: status }))).toMatchObject({ kind: "none", ended: false, tier: "free", name: TIER_NAMES.free });
  });

  it("an active plan whose paid time ran out more than three days ago can't be trusted: the copy is out of date", () => {
    expect(view(renewing(), at(20 + PAID_SLACK_DAYS))).toMatchObject({ kind: "unreadable", name: null, day: null });
    expect(view(renewing(), at(20 + PAID_SLACK_DAYS, new Date(NOW.getTime() - 1)))).toMatchObject({ kind: "paid" });
    expect(view(renewing({ paidPeriodEnd: null }))).toMatchObject({ kind: "unreadable" });
  });

  it("an active plan on a tier the table does not know is no plan at all", () => {
    expect(view(renewing({ paidTier: "gold" }))).toMatchObject({ kind: "none", ended: false, tier: "free" });
  });

  it("a plan with no interval stored names its plan and types no price", () => {
    expect(view(renewing({ paidInterval: null }))).toMatchObject({ kind: "paid", priceText: null, interval: null, name: TIER_NAMES.low });
    expect(view(renewing({ paidInterval: "week" }))).toMatchObject({ kind: "paid", priceText: null, interval: null });
  });
});

describe("the day before, the day of and the day after the fix-by day (D-06)", () => {
  const row = failing();
  const fixBy = at(-2 + CARD_GRACE_DAYS);

  it("the day before: the card has failed and the fix-by day shows", () => {
    expect(view(row, at(-1, fixBy))).toMatchObject({ kind: "card-failed", fixBy: fixBy.toISOString() });
  });

  it("up to the very instant: still the fix-by day", () => {
    expect(view(row, new Date(fixBy.getTime() - 1))).toMatchObject({ kind: "card-failed", fixBy: fixBy.toISOString() });
  });

  it("from that instant the plan has stopped, exactly when the reader stops counting it", () => {
    expect(view(row, fixBy)).toMatchObject({ kind: "stopped", fixBy: null });
    expect(paidStanding({ grantTier: null, grantEndsAt: null, ...row }, fixBy)).toBeNull();
    expect(paidStanding({ grantTier: null, grantEndsAt: null, ...row }, new Date(fixBy.getTime() - 1))).not.toBeNull();
  });

  it("the day after, with Stripe still trying: stopped; and once Stripe has cancelled it: ended", () => {
    expect(view(row, at(1, fixBy))).toMatchObject({ kind: "stopped" });
    expect(view({ ...row, paidStatus: "canceled", pastDueSince: null, paidCancelAt: at(1, fixBy) }, at(2, fixBy))).toMatchObject({ kind: "none", ended: true });
  });

  it("a payment that goes through brings the plan back as a paid one", () => {
    expect(view(renewing({ paidPeriodEnd: at(28) }), at(1, fixBy))).toMatchObject({ kind: "paid" });
  });

  it("the view and the reader never disagree about whether the plan is in force", () => {
    const rows = [renewing(), cancelled(), failing(), failing({ pastDueSince: null }), renewing({ paidStatus: "canceled" }), renewing({ paidStatus: "unpaid" }), NO_PLAN];
    for (const facts of rows) {
      for (const days of [-30, -1, 0, 1, 9, 10, 11, 12, 13, 19, 20, 22, 23, 24, 40]) {
        const now = at(days);
        const inForce = paidStanding({ grantTier: null, grantEndsAt: null, ...facts }, now) !== null;
        const kind = view(facts, now).kind;
        expect(["paid", "ending", "card-failed"].includes(kind), `${facts.paidStatus} at ${days} days reads ${kind}`).toBe(inForce);
      }
    }
  });
});

describe("a tier held by a grant", () => {
  it("with no paid plan: the plan's name, given by Shaper Assistant, with its end day or none, and no price", () => {
    expect(view(null, NOW, { grantTier: "high", grantEndsAt: null })).toEqual<PlanView>({
      kind: "granted",
      tier: "high",
      name: TIER_NAMES.high,
      priceText: null,
      interval: null,
      day: null,
      fixBy: null,
      ended: false,
      payPage: false,
      canMoveUp: false,
    });
    expect(view(NO_PLAN, NOW, { grantTier: "low", grantEndsAt: at(30) })).toMatchObject({ kind: "granted", tier: "low", day: at(30).toISOString() });
  });

  it("a grant that has run out, or names no tier of the table, is no grant", () => {
    expect(view(null, NOW, { grantTier: "high", grantEndsAt: NOW })).toMatchObject({ kind: "none", tier: "free" });
    expect(view(null, NOW, { grantTier: "high", grantEndsAt: new Date(NOW.getTime() + 1) })).toMatchObject({ kind: "granted" });
    for (const grantTier of ["free", "pro", "HIGH", "", null]) expect(view(null, NOW, { grantTier, grantEndsAt: null })).toMatchObject({ kind: "none" });
  });

  it("a grant counts here exactly when the reader counts it", () => {
    const grants = [
      { grantTier: "low", grantEndsAt: null },
      { grantTier: "high", grantEndsAt: at(1) },
      { grantTier: "high", grantEndsAt: at(-1) },
      { grantTier: "high", grantEndsAt: NOW },
      { grantTier: "free", grantEndsAt: null },
      { grantTier: "nonsense", grantEndsAt: null },
    ];
    for (const grant of grants) {
      const reader = entitlementsFor({ record: grant, mode: "on", signedIn: true, view: null, now: NOW }).tier;
      const found = view(null, NOW, grant);
      expect(found.kind === "granted" ? found.tier : "free", JSON.stringify(grant)).toBe(reader);
    }
  });

  it("a paid plan and a grant together show the paid plan, whichever tier is higher", () => {
    expect(view(renewing(), NOW, { grantTier: "high", grantEndsAt: null })).toMatchObject({ kind: "paid", tier: "low" });
    expect(view(cancelled(), NOW, { grantTier: "high", grantEndsAt: null })).toMatchObject({ kind: "ending", tier: "low" });
    expect(view(failing(), NOW, { grantTier: "high", grantEndsAt: null })).toMatchObject({ kind: "card-failed" });
    expect(view(failing({ pastDueSince: at(-20) }), NOW, { grantTier: "high", grantEndsAt: null })).toMatchObject({ kind: "stopped" });
  });

  it("a paid plan that has ended gives way to a grant that is in force", () => {
    expect(view(renewing({ paidStatus: "canceled" }), NOW, { grantTier: "high", grantEndsAt: null })).toMatchObject({ kind: "granted", tier: "high" });
    expect(view(renewing({ paidStatus: "canceled" }), NOW, { grantTier: "high", grantEndsAt: at(-1) })).toMatchObject({ kind: "none", ended: true });
  });
});

describe("which view offers moving up (plan 29-06)", () => {
  it("the lower paid plan, paid up and renewing, by the month or the year, and no other", () => {
    expect(view(renewing()).canMoveUp).toBe(true);
    expect(view(renewing({ paidInterval: "year" })).canMoveUp).toBe(true);
    expect(view(renewing({ paidTier: "high" })).canMoveUp).toBe(false);
    expect(view(renewing({ paidTier: "high", paidInterval: "year" })).canMoveUp).toBe(false);
  });

  it("a plan that is ending, a failed card, a stopped plan, an ended plan and no plan are offered nothing", () => {
    expect(view(cancelled())).toMatchObject({ kind: "ending", canMoveUp: false });
    expect(view(failing())).toMatchObject({ kind: "card-failed", canMoveUp: false });
    expect(view(failing({ paidPeriodEnd: at(-20), pastDueSince: at(-20) }))).toMatchObject({ kind: "stopped", canMoveUp: false });
    expect(view(renewing({ paidStatus: "canceled" }))).toMatchObject({ kind: "none", canMoveUp: false });
    expect(view(null)).toMatchObject({ kind: "none", canMoveUp: false });
  });

  it("a tier that was given, a plan in its free first days and a plan with no period stored are offered nothing", () => {
    expect(view(null, NOW, { grantTier: "low", grantEndsAt: null })).toMatchObject({ kind: "granted", canMoveUp: false });
    expect(view(renewing({ paidStatus: "trialing" }))).toMatchObject({ kind: "paid", canMoveUp: false });
    expect(view(renewing({ paidInterval: null }))).toMatchObject({ kind: "paid", canMoveUp: false });
  });

  it("the lower paid plan held beside a gift of the higher one is still offered: the plan paid for is the one shown", () => {
    expect(view(renewing(), NOW, { grantTier: "high", grantEndsAt: null })).toMatchObject({ kind: "paid", tier: "low", canMoveUp: true });
  });

  it("the two views that carry nothing offer nothing", () => {
    for (const kind of ["not-open", "unreadable"] as const) expect(fixedPlanView(kind).canMoveUp).toBe(false);
  });
});

describe("the views that say only one thing", () => {
  it("there are eight kinds, and two of them carry nothing but their kind", () => {
    expect([...PLAN_VIEW_KINDS]).toEqual(["not-open", "unreadable", "none", "paid", "ending", "card-failed", "stopped", "granted"]);
    for (const kind of ["not-open", "unreadable"] as const) {
      expect(fixedPlanView(kind)).toEqual<PlanView>({ kind, tier: null, name: null, priceText: null, interval: null, day: null, fixBy: null, ended: false, payPage: false, canMoveUp: false });
    }
  });
});

describe("which buttons each view offers, and no others", () => {
  const withKind = (kind: PlanView["kind"], extra: Partial<PlanView> = {}): PlanView => ({ ...fixedPlanView("unreadable"), kind, ...extra });

  it("a paid plan: the card, the bills and cancelling", () => {
    expect(planButtonsOf(withKind("paid"))).toEqual(["card", "bills", "cancel"]);
  });

  it("an ending plan: the bills alone, where Stripe's own page holds the button that keeps the plan", () => {
    expect(planButtonsOf(withKind("ending"))).toEqual(["bills"]);
  });

  it("a failed card: the card first, the bill's own pay page only when there is one to open, the bills, and cancelling", () => {
    expect(planButtonsOf(withKind("card-failed", { payPage: true }))).toEqual(["card", "pay", "bills", "cancel"]);
    expect(planButtonsOf(withKind("card-failed"))).toEqual(["card", "bills", "cancel"]);
  });

  it("a stopped plan: the same as a failed card, since paying brings it back and Stripe is still trying", () => {
    expect(planButtonsOf(withKind("stopped", { payPage: true }))).toEqual(["card", "pay", "bills", "cancel"]);
    expect(planButtonsOf(withKind("stopped"))).toEqual(["card", "bills", "cancel"]);
  });

  it("the card is always the first button wherever it is offered, and the pay page always comes after it", () => {
    for (const kind of PLAN_VIEW_KINDS) {
      const buttons = planButtonsOf(withKind(kind, { payPage: true }));
      if (buttons.includes("card")) expect(buttons[0], kind).toBe("card");
      if (buttons.includes("pay")) expect(buttons.indexOf("pay"), kind).toBeGreaterThan(buttons.indexOf("card"));
    }
  });

  it("the free plan: See Plans; and after a plan has ended, the bills as well", () => {
    expect(planButtonsOf(withKind("none"))).toEqual(["see-plans"]);
    expect(planButtonsOf(withKind("none", { ended: true }))).toEqual(["see-plans", "bills"]);
  });

  it("a granted plan shows no card, pay or cancel button, and nor does a view with nothing to manage", () => {
    for (const kind of ["granted", "unreadable", "not-open"] as const) expect(planButtonsOf(withKind(kind, { payPage: true })), kind).toEqual([]);
  });

  it("the pay page is never offered on a plan whose card has not failed", () => {
    for (const kind of ["paid", "ending", "none", "granted"] as const) expect(planButtonsOf(withKind(kind, { payPage: true })), kind).not.toContain("pay");
  });

  // After a move up whose payment was declined, Stripe leaves the plan `active` with its latest bill OPEN and the
  // change waiting (the founder's sandbox sitting, 29-SANDBOX.md). That is not a failed renewal. The stored row holds
  // nothing about any bill, so `planViewOf` cannot see one: the view comes from Stripe's word for the plan alone.
  it("an active plan with an open latest bill is a paid plan like any other: only past due draws the failed-card or stopped view and the pay page", () => {
    const facts: PlanFacts = { paidTier: "low", paidInterval: "month", paidStatus: "active", paidPeriodEnd: at(20), paidCancelAt: null, pastDueSince: null };
    // The row's own names are all there is to hand in, and none of them is a bill.
    expect(Object.keys(facts).sort()).toEqual(["paidCancelAt", "paidInterval", "paidPeriodEnd", "paidStatus", "paidTier", "pastDueSince"]);
    const found = planViewOf(facts, null, NOW);
    expect(found).toMatchObject({ kind: "paid", fixBy: null, payPage: false });
    expect(planButtonsOf(found)).toEqual(["card", "bills", "cancel"]);
    // Even told there is a bill to pay, a paid plan never offers it.
    expect(planButtonsOf({ ...found, payPage: true })).toEqual(["card", "bills", "cancel"]);
    // Across every status Stripe has, only past due is ever a failed card or a stopped plan.
    for (const paidStatus of ["active", "trialing", "past_due", "canceled", "unpaid", "incomplete", "incomplete_expired", "paused"]) {
      for (const pastDueSince of [null, at(-2), at(-20)]) {
        const kind = planViewOf({ ...facts, paidStatus, pastDueSince }, null, NOW).kind;
        expect(kind === "card-failed" || kind === "stopped", `${paidStatus}`).toBe(paidStatus === "past_due");
      }
    }
  });
});

describe("the day a shaper reads is the calendar day of the stored instant where they are", () => {
  const instant = "2027-01-21T04:30:00.000Z";

  it("the same instant is one day in California and the next in London and Sydney", () => {
    expect(planDayText(instant, "America/Los_Angeles")).toBe("Jan 20, 2027");
    expect(planDayText(instant, "Europe/London")).toBe("Jan 21, 2027");
    expect(planDayText(instant, "Australia/Sydney")).toBe("Jan 21, 2027");
    expect(planDayText(new Date(instant), "UTC")).toBe("Jan 21, 2027");
  });

  it("nothing to read is no day, and a time zone the browser does not know falls back to the browser's own", () => {
    expect(planDayText(null, "UTC")).toBeNull();
    expect(planDayText("not a date", "UTC")).toBeNull();
    expect(planDayText(instant, "Not/AZone")).toMatch(/^Jan 2[01], 2027$/);
  });

  it("a last day is never later than the day access really ends: a plan that stops at the first instant of a day reads as the day before", () => {
    // Midnight in London: access ends as the 21st begins, so the last day of the plan is the 20th.
    const midnight = "2027-01-21T00:00:00.000Z";
    expect(planDayText(midnight, "Europe/London")).toBe("Jan 21, 2027");
    expect(planLastDayText(midnight, "Europe/London")).toBe("Jan 20, 2027");
    // Any later moment of the same day is that day.
    expect(planLastDayText("2027-01-21T00:00:00.001Z", "Europe/London")).toBe("Jan 21, 2027");
    expect(planLastDayText(instant, "America/Los_Angeles")).toBe("Jan 20, 2027");
  });

  it("for every hour of a day in every one of these zones, the last day shown is the day of the last instant the plan stands", () => {
    for (const timeZone of ["America/Los_Angeles", "UTC", "Europe/Berlin", "Asia/Tokyo", "Pacific/Auckland", "Pacific/Honolulu"]) {
      for (let hour = 0; hour < 24; hour += 1) {
        const stops = new Date(Date.UTC(2027, 2, 14, hour));
        const lastInstant = new Date(stops.getTime() - 1);
        expect(planLastDayText(stops.toISOString(), timeZone), `${timeZone} ${hour}`).toBe(planDayText(lastInstant, timeZone));
      }
    }
  });

  it("each view's own day: the renewal day as it is, and an end, a grant's end and a fix-by day as last days", () => {
    const midnight = "2027-01-21T00:00:00.000Z";
    const base = fixedPlanView("unreadable");
    expect(planViewDayText({ ...base, kind: "paid", day: midnight }, "UTC")).toBe("Jan 21, 2027");
    expect(planViewDayText({ ...base, kind: "ending", day: midnight }, "UTC")).toBe("Jan 20, 2027");
    expect(planViewDayText({ ...base, kind: "granted", day: midnight }, "UTC")).toBe("Jan 20, 2027");
    expect(planViewDayText({ ...base, kind: "card-failed", fixBy: midnight }, "UTC")).toBe("Jan 20, 2027");
    for (const kind of ["none", "stopped", "unreadable", "not-open"] as const) expect(planViewDayText({ ...base, kind, day: midnight, fixBy: midnight }, "UTC")).toBeNull();
    expect(planViewDayText({ ...base, kind: "granted", day: null }, "UTC")).toBeNull();
  });
});

describe("when Your plan asks Stripe again (T-29-29)", () => {
  it("a copy read less than a minute ago is fresh, and one a minute old is read again", () => {
    expect(PLAN_READ_EVERY_MS).toBe(60_000);
    expect(planReadDue(new Date(NOW.getTime() - 59_999), NOW)).toBe(false);
    expect(planReadDue(new Date(NOW.getTime() - 60_000), NOW)).toBe(true);
    expect(planReadDue(NOW, NOW)).toBe(false);
  });

  it("a copy never read, or stamped in the future by a clock set back, is read", () => {
    expect(planReadDue(null, NOW)).toBe(true);
    expect(planReadDue(new Date(Number.NaN), NOW)).toBe(true);
    expect(planReadDue(new Date(NOW.getTime() + 5_000), NOW)).toBe(true);
  });
});

describe("which of Stripe's pages a button asks for", () => {
  it("is one of four words, and anything else is none", () => {
    expect([...PORTAL_PAGES]).toEqual(["card", "cancel", "bills", "pay"]);
    for (const page of PORTAL_PAGES) expect(portalPageOf(page)).toBe(page);
    for (const other of ["", "Card", "move-up", "cus_123", null, undefined, 7, ["card"], { page: "card" }]) expect(portalPageOf(other)).toBeNull();
  });
});

describe("the file itself", () => {
  const source = readFileSync(join(fileURLToPath(new URL("../..", import.meta.url)), "lib/billing/plan-view.ts"), "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");

  it("is pure: the reader's rule, the tier table, the price writer and the words' own types, and nothing else", () => {
    const imports = [...code.matchAll(/from "([^"]+)"/g)].map((found) => found[1]).sort();
    expect(imports).toEqual(["./billing-copy", "@/lib/entitlements/reader", "@/lib/entitlements/tier-table", "@/lib/pricing/price-text"].sort());
    expect(code).not.toMatch(/\bDate\.now\(|new Date\(\)/);
  });

  it("types no plan's name and no price", () => {
    for (const name of Object.values(TIER_NAMES)) expect(code).not.toMatch(new RegExp(`\\b${name}\\b`));
    expect(code).not.toMatch(/\$\s*\d/);
  });
});

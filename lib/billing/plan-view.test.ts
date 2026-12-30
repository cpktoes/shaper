import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { foundingDates } from "@/lib/entitlements/founding";
import { CARD_GRACE_DAYS, PAID_SLACK_DAYS, earlyStanding, entitlementsFor, paidStanding, type EarlyStanding } from "@/lib/entitlements/reader";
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
 *
 * Phase 30 (plan 30-03) added three things to every view, in the open: `freeUntil` and `halfPriceUntil` (an early
 * user's two days, each null where it does not apply) and `halfPrice` (true when the plan is charged less than the
 * tier table's price). The four whole views pinned below from Phase 29 each gained those three lines, empty, and
 * nothing else about them changed: called with a row, a grant and a time, as every caller did, the view says exactly
 * what it said. A ninth kind, `free-month`, was added to the list. The new rules have describe blocks of their own.
 */

/** What every view holds of Phase 30's four when there is no early standing and no price below the table's. */
const NO_EARLY = { freeUntil: null, halfPriceUntil: null, halfPrice: false, firstPaymentAt: null } as const;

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
      expect(view(row)).toEqual<PlanView>({ kind: "none", tier: "free", name: TIER_NAMES.free, priceText: null, interval: null, day: null, fixBy: null, ended: false, payPage: false, canMoveUp: false, ...NO_EARLY });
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
      ...NO_EARLY,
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
      ...NO_EARLY,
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
  // Phase 30 (plan 30-03) brought the list from eight to nine, in the open: the early users' free month is a view of
  // its own, the last in the list.
  it("there are nine kinds, and two of them carry nothing but their kind", () => {
    expect([...PLAN_VIEW_KINDS]).toEqual(["not-open", "unreadable", "none", "paid", "ending", "card-failed", "stopped", "granted", "free-month"]);
    for (const kind of ["not-open", "unreadable"] as const) {
      expect(fixedPlanView(kind)).toEqual<PlanView>({ kind, tier: null, name: null, priceText: null, interval: null, day: null, fixBy: null, ended: false, payPage: false, canMoveUp: false, ...NO_EARLY });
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
    for (const kind of ["paid", "ending", "none", "granted", "free-month"] as const) expect(planButtonsOf(withKind(kind, { payPage: true })), kind).not.toContain("pay");
  });

  // Phase 30: the free month is the app's own record, with nothing at Stripe to open (D-05).
  it("the free month: See Plans, and nothing that opens one of Stripe's pages", () => {
    const buttons = planButtonsOf(withKind("free-month", { payPage: true, ended: true }));
    expect(buttons).toEqual(["see-plans"]);
    for (const button of buttons) expect(portalPageOf(button)).toBeNull();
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
    for (const kind of ["none", "stopped", "unreadable", "not-open", "free-month"] as const) expect(planViewDayText({ ...base, kind, day: midnight, fixBy: midnight }, "UTC")).toBeNull();
    expect(planViewDayText({ ...base, kind: "granted", day: null }, "UTC")).toBeNull();
  });
});

/**
 * The price a plan really charges (Phase 30, plan 30-03; D-15, T-30-24). The record now holds the figure on the plan's
 * own price at Stripe, and the price line is that figure. The figures here are made up or worked out from the tier
 * table's; none is one of the four half prices typed out.
 */
describe("the price shown is the price the plan really charges (Phase 30)", () => {
  const PLANS = [
    ["low", "month"],
    ["low", "year"],
    ["high", "month"],
    ["high", "year"],
  ] as const;

  it.each(PLANS)("a %s plan by the %s at half the tier table's price shows that half, and says it is charged less", (tier, interval) => {
    const half = TIER_PRICE_CENTS[tier][interval] / 2;
    const found = view(renewing({ paidTier: tier, paidInterval: interval, paidAmountCents: half }));
    expect(found).toMatchObject({ kind: "paid", tier, interval, priceText: priceText(half), halfPrice: true });
    expect(found.priceText).not.toBe(priceText(TIER_PRICE_CENTS[tier][interval]));
  });

  it.each(PLANS)("a %s plan by the %s stored at the tier table's own price shows it, and is not charged less", (tier, interval) => {
    const found = view(renewing({ paidTier: tier, paidInterval: interval, paidAmountCents: TIER_PRICE_CENTS[tier][interval] }));
    expect(found).toMatchObject({ kind: "paid", priceText: priceText(TIER_PRICE_CENTS[tier][interval]), halfPrice: false });
  });

  it.each([[undefined], [null]])("a row synced before the price was stored (%s) falls back to the tier table's price, and is not said to be charged less", (paidAmountCents) => {
    for (const [tier, interval] of PLANS) {
      const found = view(renewing({ paidTier: tier, paidInterval: interval, paidAmountCents }));
      expect(found).toMatchObject({ kind: "paid", priceText: priceText(TIER_PRICE_CENTS[tier][interval]), halfPrice: false });
    }
  });

  it.each([[0], [-300], [2.5], [Number.NaN], [Number.POSITIVE_INFINITY], ["300" as unknown as number]])("a stored figure that is no price (%s) is treated as none stored", (paidAmountCents) => {
    expect(view(renewing({ paidAmountCents }))).toMatchObject({ priceText: priceText(TIER_PRICE_CENTS.low.month), halfPrice: false });
  });

  it("it is any figure below the table's that counts as charged less, and one cent under is enough", () => {
    const listed = TIER_PRICE_CENTS.low.month;
    expect(view(renewing({ paidAmountCents: listed - 1 }))).toMatchObject({ priceText: priceText(listed - 1), halfPrice: true });
    expect(view(renewing({ paidAmountCents: listed }))).toMatchObject({ halfPrice: false });
    // A plan charged more than the table says (a price that rose, say) shows what it is charged.
    expect(view(renewing({ paidAmountCents: listed + 100 }))).toMatchObject({ priceText: priceText(listed + 100), halfPrice: false });
  });

  it("the comparison is with the table's price for the plan's own tier and period, never another's", () => {
    // The lower plan's yearly price is below the higher plan's monthly one only by accident of the figures: each is
    // judged against its own.
    const lowYear = TIER_PRICE_CENTS.low.year;
    expect(view(renewing({ paidTier: "low", paidInterval: "year", paidAmountCents: lowYear }))).toMatchObject({ halfPrice: false });
    expect(view(renewing({ paidTier: "high", paidInterval: "year", paidAmountCents: lowYear }))).toMatchObject({ halfPrice: true });
  });

  it("every view of a paid plan carries the same price: ending, a failed card and a stopped plan", () => {
    const half = TIER_PRICE_CENTS.low.month / 2;
    expect(view(cancelled({ paidAmountCents: half }))).toMatchObject({ kind: "ending", priceText: priceText(half), halfPrice: true });
    expect(view(failing({ paidAmountCents: half }))).toMatchObject({ kind: "card-failed", priceText: priceText(half), halfPrice: true });
    expect(view(failing({ paidAmountCents: half, pastDueSince: at(-CARD_GRACE_DAYS - 1) }))).toMatchObject({ kind: "stopped", priceText: priceText(half), halfPrice: true });
  });

  it("a plan with no period stored still types no price, stored figure or not", () => {
    expect(view(renewing({ paidInterval: null, paidAmountCents: 311 }))).toMatchObject({ kind: "paid", priceText: null, halfPrice: false });
  });

  it("a view that is not of a plan in force carries no price and is never said to be charged less", () => {
    const half = TIER_PRICE_CENTS.low.month / 2;
    expect(view(renewing({ paidStatus: "canceled", paidAmountCents: half }))).toMatchObject({ kind: "none", ended: true, priceText: null, halfPrice: false });
    expect(view({ ...NO_PLAN, paidAmountCents: half })).toMatchObject({ kind: "none", priceText: null, halfPrice: false });
    expect(view(renewing({ paidStatus: "canceled", paidAmountCents: half }), NOW, { grantTier: "high", grantEndsAt: null })).toMatchObject({ kind: "granted", priceText: null, halfPrice: false });
    for (const kind of ["not-open", "unreadable"] as const) expect(fixedPlanView(kind).halfPrice).toBe(false);
  });

  it("moving up is offered from the lower plan at either price", () => {
    expect(view(renewing({ paidAmountCents: TIER_PRICE_CENTS.low.month / 2 })).canMoveUp).toBe(true);
  });
});

/**
 * The early users' free month in Your plan's facts (Phase 30, plan 30-03; D-05, D-12). The view is handed where an
 * early user stands (`earlyStanding`, the reader's own rule) as a fourth, optional thing. The words and the finished
 * screen are plan 30-07's, and the actions hand the standing over in plan 30-04: until then no caller hands one.
 */
describe("the free month, and half price after it (Phase 30)", () => {
  const LAUNCH = at(-3);
  const DATES = foundingDates(LAUNCH)!;
  const early = (now: Date, record: { grantTier?: string | null; grantEndsAt?: Date | null } & Partial<PlanFacts> = {}): EarlyStanding | null =>
    earlyStanding({ grantTier: null, grantEndsAt: null, ...record, foundingLaunchAt: LAUNCH }, now);
  /** The same plan at the early user's price for its tier and period: half the tier table's, never typed. */
  const atEarlyPrice = (row: PlanFacts): PlanFacts => ({ ...row, paidAmountCents: TIER_PRICE_CENTS[row.paidTier as "low" | "high"][row.paidInterval as "month" | "year"] / 2 });
  const FREE_MONTH_VIEW: PlanView = {
    kind: "free-month",
    tier: "low",
    name: TIER_NAMES.low,
    priceText: null,
    interval: null,
    day: null,
    fixBy: null,
    ended: false,
    payPage: false,
    canMoveUp: false,
    freeUntil: DATES.freeUntil.toISOString(),
    halfPriceUntil: DATES.halfPriceUntil.toISOString(),
    halfPrice: false,
    firstPaymentAt: null,
  };

  it("an early user in the free month, with no paid plan and no grant: the free-month view, on the lower paid plan, with both days", () => {
    for (const row of [null, NO_PLAN]) expect(planViewOf(row, null, NOW, early(NOW))).toEqual<PlanView>(FREE_MONTH_VIEW);
    expect(FREE_MONTH_VIEW.freeUntil).not.toBe(FREE_MONTH_VIEW.halfPriceUntil);
  });

  it("the free month counts here exactly when the reader counts it, to the instant", () => {
    const lastInstant = new Date(DATES.freeUntil.getTime() - 1);
    expect(planViewOf(null, null, lastInstant, early(lastInstant))).toMatchObject({ kind: "free-month" });
    expect(entitlementsFor({ record: { grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCH }, mode: "on", signedIn: true, view: null, now: lastInstant }).tier).toBe("low");
    expect(planViewOf(null, null, DATES.freeUntil, early(DATES.freeUntil))).toMatchObject({ kind: "none", tier: "free" });
    expect(entitlementsFor({ record: { grantTier: null, grantEndsAt: null, foundingLaunchAt: LAUNCH }, mode: "on", signedIn: true, view: null, now: DATES.freeUntil }).tier).toBe("free");
  });

  it("the free month over and half price still open, on no plan: the free plan's view, with the last day of half price", () => {
    const later = at(1, DATES.freeUntil);
    expect(planViewOf(null, null, later, early(later))).toEqual<PlanView>({
      kind: "none",
      tier: "free",
      name: TIER_NAMES.free,
      priceText: null,
      interval: null,
      day: null,
      fixBy: null,
      ended: false,
      payPage: false,
      canMoveUp: false,
      freeUntil: null,
      halfPriceUntil: DATES.halfPriceUntil.toISOString(),
      halfPrice: false,
      firstPaymentAt: null,
    });
  });

  it("a plan that ended inside the 60 days can be started again at half price until that same day (D-20)", () => {
    const later = at(1, DATES.freeUntil);
    const ended = renewing({ paidStatus: "canceled", paidCancelAt: at(-1, later), paidPeriodEnd: at(-1, later) });
    expect(planViewOf(ended, null, later, early(later, ended))).toMatchObject({ kind: "none", ended: true, name: TIER_NAMES.low, freeUntil: null, halfPriceUntil: DATES.halfPriceUntil.toISOString() });
  });

  it("with the free month and the 60 days both over: exactly the answer with no standing at all", () => {
    const over = DATES.halfPriceUntil;
    expect(early(over)).toMatchObject({ freeUntil: null, halfPriceUntil: null });
    for (const row of [null, NO_PLAN, renewing({ paidPeriodEnd: at(20, over) }), renewing({ paidStatus: "canceled" })]) {
      expect(planViewOf(row, null, over, early(over, row ?? {}))).toEqual(planViewOf(row, null, over));
    }
    // And one instant before the end, the day is still there.
    const justBefore = new Date(over.getTime() - 1);
    expect(planViewOf(null, null, justBefore, early(justBefore))).toMatchObject({ kind: "none", halfPriceUntil: over.toISOString() });
  });

  it("a grant in force: the granted view, with no free month and nothing urging a plan", () => {
    for (const grant of [
      { grantTier: "high", grantEndsAt: null },
      { grantTier: "low", grantEndsAt: at(30) },
    ]) {
      const found = planViewOf(null, grant, NOW, early(NOW, grant));
      expect(found).toEqual(planViewOf(null, grant, NOW));
      expect(found).toMatchObject({ kind: "granted", freeUntil: null, halfPriceUntil: null });
    }
    // Even handed a standing that claims a free month, a grant in force is what is shown.
    const claimed: EarlyStanding = { freeUntil: DATES.freeUntil, halfPriceUntil: DATES.halfPriceUntil, halfPriceEndedAt: null };
    expect(planViewOf(null, { grantTier: "high", grantEndsAt: null }, NOW, claimed)).toMatchObject({ kind: "granted", tier: "high", freeUntil: null, halfPriceUntil: null });
  });

  it("a grant that has run out inside the free month leaves the free month", () => {
    const grant = { grantTier: "high", grantEndsAt: at(-1) };
    expect(planViewOf(null, grant, NOW, early(NOW, grant))).toMatchObject({ kind: "free-month", tier: "low" });
  });

  it("a paid plan in force is the view, with the free month given up and no day of half price on it (D-11)", () => {
    // A plan at the early user's price whose paid time ends inside the free month is one bought in it and not yet
    // charged (plan 30-11, D-24): its view carries the moment of that first payment, read from the standing, and is
    // otherwise the very same view. A plan whose card has failed has been billed, so it carries none. Nor does the
    // top plan, ever: it is paid for the day it is bought (plan 32-10, 32-CONTEXT D-14).
    for (const [row, firstPaymentAt] of [
      [atEarlyPrice(renewing()), at(20)],
      [atEarlyPrice(cancelled()), at(10)],
      [atEarlyPrice(failing()), null],
      [atEarlyPrice(renewing({ paidTier: "high", paidInterval: "year" })), null],
    ] as const) {
      const found = planViewOf(row, null, NOW, early(NOW, row));
      expect(found).toEqual({ ...planViewOf(row, null, NOW), firstPaymentAt: firstPaymentAt?.toISOString() ?? null });
      expect(found).toMatchObject({ freeUntil: null, halfPriceUntil: null });
    }
    // 30-REVIEW WR-01. The same plans at the usual price, or with no price stored, were paid for before the launch
    // moment and renew inside the free month: no first payment is ahead, and the view is the same with the standing
    // and without it.
    for (const row of [renewing(), cancelled(), renewing({ paidTier: "high", paidInterval: "year" })]) {
      for (const paidAmountCents of [TIER_PRICE_CENTS[row.paidTier as "low" | "high"][row.paidInterval as "month" | "year"], null]) {
        const charged = { ...row, paidAmountCents };
        expect(planViewOf(charged, null, NOW, early(NOW, charged))).toEqual(planViewOf(charged, null, NOW));
        expect(planViewOf(charged, null, NOW, early(NOW, charged)).firstPaymentAt).toBeNull();
      }
    }
    // The same plans paid to a day after the free month ends were charged when they were bought: the view is the same
    // with the standing and without it.
    for (const row of [renewing({ paidPeriodEnd: at(1, DATES.freeUntil) }), cancelled({ paidPeriodEnd: at(1, DATES.freeUntil), paidCancelAt: at(1, DATES.freeUntil) })]) {
      expect(planViewOf(row, null, NOW, early(NOW, row))).toEqual(planViewOf(row, null, NOW));
    }
    // Even handed a standing that claims a free month, the plan that is paid for is what is shown.
    const claimed: EarlyStanding = { freeUntil: DATES.freeUntil, halfPriceUntil: DATES.halfPriceUntil, halfPriceEndedAt: null };
    expect(planViewOf(renewing(), null, NOW, claimed)).toMatchObject({ kind: "paid", freeUntil: null, halfPriceUntil: null });
    expect(planViewOf(failing({ pastDueSince: at(-20) }), null, NOW, claimed)).toMatchObject({ kind: "stopped", freeUntil: null, halfPriceUntil: null });
  });

  it("the lower plan, bought in the free month and not yet charged, can move up while a first payment can still wait, and not in the month's last two hours (plan 30-12)", () => {
    const ends = DATES.freeUntil;
    const TWO_HOURS = 2 * 60 * 60 * 1000;
    const seen = (row: PlanFacts, now: Date) => planViewOf(row, null, now, early(now, row));
    for (const paidInterval of ["month", "year"] as const) {
      const waiting = atEarlyPrice(renewing({ paidInterval, paidPeriodEnd: ends }));
      // Ten days in, and to the last moment a first payment can wait: the page offers the top plan.
      for (const now of [NOW, new Date(ends.getTime() - TWO_HOURS)]) {
        expect(seen(waiting, now), now.toISOString()).toMatchObject({ kind: "paid", interval: paidInterval, canMoveUp: true, firstPaymentAt: ends.toISOString() });
      }
      // Inside the last two hours a plan bought now would be charged at once, and this one can't move through Stripe's
      // page before its first payment: nothing is offered until that payment is taken.
      for (const before of [TWO_HOURS - 1, 60 * 60 * 1000, 1000]) {
        const now = new Date(ends.getTime() - before);
        expect(seen(waiting, now), `${before} ms before`).toMatchObject({ kind: "paid", canMoveUp: false, firstPaymentAt: ends.toISOString() });
      }
      // Cancelled, it is on its way out: no offer, as for any cancelled plan.
      expect(seen(cancelled({ paidInterval, paidPeriodEnd: ends, paidCancelAt: ends }), NOW)).toMatchObject({ kind: "ending", canMoveUp: false });
      // 30-REVIEW WR-01. The lower plan at the usual price, paid for before the launch moment and renewing inside the
      // free month, is a plan that renews: no first payment on its view, and it moves up as any paid plan does, in
      // the month's last two hours too.
      const charged = renewing({ paidInterval, paidPeriodEnd: at(-5, ends), paidAmountCents: TIER_PRICE_CENTS.low[paidInterval] });
      for (const now of [NOW, new Date(at(-5, ends).getTime() - 1000)]) {
        expect(seen(charged, now), now.toISOString()).toMatchObject({ kind: "paid", canMoveUp: true, firstPaymentAt: null, halfPrice: false });
      }
    }
    // The top plan has nothing above it, and never a first payment ahead: it was paid for the day it was bought.
    expect(seen(atEarlyPrice(renewing({ paidTier: "high", paidPeriodEnd: ends })), NOW)).toMatchObject({ kind: "paid", canMoveUp: false, firstPaymentAt: null });
    // The first payment taken: the plan renews a month on, and moves up as any paid plan does, at any hour.
    const charged = renewing({ paidPeriodEnd: at(31, ends) });
    for (const now of [new Date(ends.getTime() - 1000), new Date(ends.getTime() + 1000)]) {
      expect(seen(charged, now), now.toISOString()).toMatchObject({ kind: "paid", canMoveUp: true, firstPaymentAt: null });
    }
    // With no standing handed in, the view is what it always was.
    expect(planViewOf(renewing({ paidPeriodEnd: ends }), null, new Date(ends.getTime() - 1000))).toMatchObject({ kind: "paid", canMoveUp: true, firstPaymentAt: null });
  });

  it("a paid plan that ended inside the free month leaves the free month, as the reader does", () => {
    const ended = renewing({ paidStatus: "canceled", paidCancelAt: at(-1), paidPeriodEnd: at(-1) });
    expect(planViewOf(ended, null, NOW, early(NOW, ended))).toEqual<PlanView>(FREE_MONTH_VIEW);
    expect(entitlementsFor({ record: { grantTier: null, grantEndsAt: null, ...ended, foundingLaunchAt: LAUNCH }, mode: "on", signedIn: true, view: null, now: NOW }).tier).toBe("low");
  });

  it("no standing, in each way a caller can say so, is today's answer", () => {
    const rows = [null, NO_PLAN, renewing(), cancelled(), failing(), failing({ pastDueSince: null }), renewing({ paidStatus: "canceled" }), renewing({ paidStatus: "unpaid" }), renewing({ paidPeriodEnd: null })];
    const grants = [null, { grantTier: "high", grantEndsAt: null }, { grantTier: "low", grantEndsAt: at(-1) }];
    for (const row of rows) {
      for (const grant of grants) {
        const three = planViewOf(row, grant, NOW);
        expect(planViewOf(row, grant, NOW, null)).toEqual(three);
        expect(planViewOf(row, grant, NOW, undefined)).toEqual(three);
        // An account that is not an early user's has no standing, and one whose days are all over has an empty one.
        expect(planViewOf(row, grant, NOW, earlyStanding({ grantTier: null, grantEndsAt: null }, NOW))).toEqual(three);
        expect(planViewOf(row, grant, NOW, { freeUntil: null, halfPriceUntil: null, halfPriceEndedAt: at(-1) })).toEqual(three);
        expect(three).toMatchObject({ freeUntil: null, halfPriceUntil: null });
      }
    }
  });

  it("a day that has passed, or is not a time, is never shown: the view checks each day against its own clock", () => {
    const stale: EarlyStanding = { freeUntil: NOW, halfPriceUntil: NOW, halfPriceEndedAt: null };
    expect(planViewOf(null, null, NOW, stale)).toEqual(planViewOf(null, null, NOW));
    const notATime: EarlyStanding = { freeUntil: new Date(Number.NaN), halfPriceUntil: new Date(Number.NaN), halfPriceEndedAt: null };
    expect(planViewOf(null, null, NOW, notATime)).toEqual(planViewOf(null, null, NOW));
    // A free month with its end ahead and half price already over cannot happen by the dates; if handed one, the free
    // month still shows and no day of half price does.
    const odd: EarlyStanding = { freeUntil: at(5), halfPriceUntil: at(-1), halfPriceEndedAt: null };
    expect(planViewOf(null, null, NOW, odd)).toMatchObject({ kind: "free-month", freeUntil: at(5).toISOString(), halfPriceUntil: null });
  });

  it("the view and the reader never disagree about the free month, across the launch, both ends and every state of a plan", () => {
    const rows = [null, renewing(), cancelled(), failing(), renewing({ paidStatus: "canceled" })];
    for (const row of rows) {
      for (const days of [-5, -3, -2, 0, 10, 27, 28, 29, 40, 56, 57, 58, 80]) {
        const now = at(days);
        const record = { grantTier: null, grantEndsAt: null, ...(row ?? {}), foundingLaunchAt: LAUNCH };
        const standing = earlyStanding(record, now);
        const found = planViewOf(row, null, now, standing);
        const said = `${row?.paidStatus ?? "no plan"} at ${days} days reads ${found.kind}`;
        // The view never claims a free month the reader does not give, and whoever it shows one to is on the lower
        // paid plan by the reader's own rule.
        if (found.kind === "free-month") {
          expect(standing?.freeUntil, said).not.toBeNull();
          expect(entitlementsFor({ record, mode: "on", signedIn: true, view: null, now }).tier, said).toBe("low");
        }
        // And whoever the reader gives the free month to is shown it, with one exception: a plan the record still
        // holds as running, whose payment is owed or whose copy is out of date, stays in view (see the next case).
        if (standing?.freeUntil != null) expect(["free-month", "stopped", "unreadable"], said).toContain(found.kind);
        expect(found.freeUntil === null, said).toBe(found.kind !== "free-month");
      }
    }
  });

  // By the dates this cannot happen: a card can only fail at a renewal, and the first renewal is a month after the
  // launch at the earliest, which is when the free month ends. If the record ever said so all the same, the plan with
  // a payment owed is what the page shows, because Stripe is still trying to charge it and the shaper needs its card
  // and cancel buttons.
  it("a plan whose payment is still owed stays in view even where the reader gives the free month", () => {
    const stopped = failing({ pastDueSince: at(-CARD_GRACE_DAYS - 1), paidPeriodEnd: at(-CARD_GRACE_DAYS - 1) });
    const standing = earlyStanding({ grantTier: null, grantEndsAt: null, ...stopped, foundingLaunchAt: at(-20) }, NOW);
    expect(standing?.freeUntil).not.toBeNull();
    const found = planViewOf(stopped, null, NOW, standing);
    expect(found).toMatchObject({ kind: "stopped", freeUntil: null, halfPriceUntil: null });
    expect(planButtonsOf(found)).toContain("card");
  });

  // The same for a copy that is out of date: Stripe's word is still "active" and the paid time ran out days ago, so
  // nothing can be said of the plan until it is read again, and a free month is not claimed over it.
  it("a plan whose copy is out of date still reads as one that can't be read", () => {
    const stale = renewing({ paidPeriodEnd: at(-PAID_SLACK_DAYS - 1) });
    const standing = earlyStanding({ grantTier: null, grantEndsAt: null, ...stale, foundingLaunchAt: at(-20) }, NOW);
    expect(standing?.freeUntil).not.toBeNull();
    expect(planViewOf(stale, null, NOW, standing)).toEqual(fixedPlanView("unreadable"));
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

  it("is pure: the reader's rule, the tier table, the price writer, the words' own types and (plan 30-12) the rule for when a first payment can wait, and nothing else", () => {
    const imports = [...code.matchAll(/from "([^"]+)"/g)].map((found) => found[1]).sort();
    expect(imports).toEqual(["./billing-copy", "./first-payment", "@/lib/entitlements/reader", "@/lib/entitlements/tier-table", "@/lib/pricing/price-text"].sort());
    expect(code).not.toMatch(/\bDate\.now\(|new Date\(\)/);
  });

  it("types no plan's name and no price", () => {
    for (const name of Object.values(TIER_NAMES)) expect(code).not.toMatch(new RegExp(`\\b${name}\\b`));
    expect(code).not.toMatch(/\$\s*\d/);
  });
});

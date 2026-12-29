import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { planChangesOf, type PlanSnapshot } from "./plan-change";

/**
 * What one write of a plan's copy changed, as the founder would want to hear it (Phase 29, plan 29-04, D-09). Pure:
 * two copies of the stored facts go in, a list of changes comes out.
 *
 * Phase 30 (plan 30-03): a copy also holds what the plan really charges and whether the account is an early user. The
 * older cases below are built with no price stored, so every change they pin is exactly what it was. The cases at the
 * end are the price a change carries and the one new thing to tell: a plan at the early user's price on an account
 * that is not an early user's. No price is typed here: each is read from the tier table, and half of it worked out.
 */

const AT = new Date("2027-02-10T12:00:00.000Z");

const NOTHING: PlanSnapshot = { tier: null, interval: null, status: null, cancelAt: null, liveCount: null, amountCents: null, early: false };

function plan(overrides: Partial<PlanSnapshot> = {}): PlanSnapshot {
  return { tier: "low", interval: "month", status: "active", cancelAt: null, liveCount: 1, amountCents: null, early: false, ...overrides };
}

/** The normal price of the lower plan by the month, and the early user's: half of it. Read and worked out, never typed. */
const NORMAL = TIER_PRICE_CENTS.low.month;
const HALF = NORMAL / 2;

const kinds = (before: PlanSnapshot, after: PlanSnapshot) => planChangesOf(before, after).map((change) => change.kind);

describe("a new plan", () => {
  it("no plan before and a paid plan after", () => {
    expect(planChangesOf(NOTHING, plan())).toEqual([{ kind: "new-plan", tier: "low", interval: "month" }]);
  });

  it("an account that had a customer and no plan (a count of none) and now has one", () => {
    expect(kinds({ ...NOTHING, liveCount: 0 }, plan({ tier: "high", interval: "year" }))).toEqual(["new-plan"]);
  });

  it("the higher tier bought first is a new plan, by the year as stored", () => {
    expect(planChangesOf(NOTHING, plan({ tier: "high", interval: "year" }))).toEqual([{ kind: "new-plan", tier: "high", interval: "year" }]);
  });

  it("a first purchase whose card has not gone through yet is no plan: nothing until it is paid", () => {
    const unpaid = plan({ tier: null, status: "incomplete" });
    expect(planChangesOf(NOTHING, unpaid)).toEqual([]);
    expect(kinds(unpaid, plan())).toEqual(["new-plan"]);
  });

  it.each([["canceled"], ["incomplete_expired"], ["paused"], [null], ["something Stripe adds next year"]])(
    "a stored plan that is no longer live (%s) counts as no plan before: bought again, it is exactly one new plan",
    (status) => {
      const ended = plan({ status, cancelAt: AT, liveCount: 0 });
      expect(planChangesOf(ended, plan())).toEqual([{ kind: "new-plan", tier: "low", interval: "month" }]);
    },
  );

  it("an ended lower plan followed by a bought higher one is a new plan, and never a move up", () => {
    const ended = plan({ tier: "low", status: "canceled", cancelAt: AT, liveCount: 0 });
    expect(planChangesOf(ended, plan({ tier: "high" }))).toEqual([{ kind: "new-plan", tier: "high", interval: "month" }]);
  });
});

describe("a move up", () => {
  it("the lower tier before and the higher after", () => {
    expect(planChangesOf(plan(), plan({ tier: "high" }))).toEqual([{ kind: "moved-up", tier: "high", interval: "month" }]);
  });

  it("a move up that has not been paid for keeps the stored tier, so it is no change yet", () => {
    expect(planChangesOf(plan(), plan())).toEqual([]);
  });

  it("the higher tier before and the lower after is not told: moving down is not offered", () => {
    expect(planChangesOf(plan({ tier: "high" }), plan({ tier: "low" }))).toEqual([]);
  });
});

describe("a cancellation", () => {
  it("a time to stop newly set on a plan in force, with when it ends", () => {
    expect(planChangesOf(plan(), plan({ cancelAt: AT }))).toEqual([{ kind: "cancelled", tier: "low", interval: "month", endsAt: AT }]);
  });

  it("read again while still set to stop: nothing more", () => {
    expect(planChangesOf(plan({ cancelAt: AT }), plan({ cancelAt: AT }))).toEqual([]);
  });

  it("the time it stops moving, or being taken off again, is not a second cancellation", () => {
    const later = new Date(AT.getTime() + 24 * 60 * 60 * 1000);
    expect(planChangesOf(plan({ cancelAt: AT }), plan({ cancelAt: later }))).toEqual([]);
    expect(planChangesOf(plan({ cancelAt: AT }), plan())).toEqual([]);
  });

  it("a plan first seen already set to stop is both a new plan and a cancellation", () => {
    expect(kinds(NOTHING, plan({ cancelAt: AT }))).toEqual(["new-plan", "cancelled"]);
  });

  it("a plan bought again after an ended one's stored end time is a new plan, and not a cancellation", () => {
    const ended = plan({ status: "canceled", cancelAt: AT, liveCount: 0 });
    expect(kinds(ended, plan())).toEqual(["new-plan"]);
  });
});

describe("two plans on one account", () => {
  it("a count of live plans that rises above one, once", () => {
    expect(planChangesOf(plan({ tier: "high" }), plan({ tier: "high", liveCount: 2 }))).toEqual([{ kind: "two-plans", tier: "high", interval: "month" }]);
  });

  it("still two on the next read: nothing more", () => {
    expect(planChangesOf(plan({ liveCount: 2 }), plan({ liveCount: 2 }))).toEqual([]);
  });

  it("two becoming three is not told again, and back to one is nothing", () => {
    expect(planChangesOf(plan({ liveCount: 2 }), plan({ liveCount: 3 }))).toEqual([]);
    expect(planChangesOf(plan({ liveCount: 2 }), plan({ liveCount: 1 }))).toEqual([]);
  });

  it("two plans found on an account whose record had none: a new plan and two plans", () => {
    expect(kinds(NOTHING, plan({ liveCount: 2 }))).toEqual(["new-plan", "two-plans"]);
  });
});

describe("what is not told", () => {
  it("a renewal: the same plan, a later end to its paid time", () => {
    expect(planChangesOf(plan(), plan())).toEqual([]);
  });

  it("a card that failed, and a payment that restored the plan", () => {
    expect(planChangesOf(plan(), plan({ status: "past_due" }))).toEqual([]);
    expect(planChangesOf(plan({ status: "past_due" }), plan())).toEqual([]);
  });

  it("a plan simply ending, whether or not it had been set to stop", () => {
    expect(planChangesOf(plan(), plan({ status: "canceled", cancelAt: AT, liveCount: 0 }))).toEqual([]);
    expect(planChangesOf(plan({ cancelAt: AT }), plan({ status: "canceled", cancelAt: AT, liveCount: 0 }))).toEqual([]);
  });

  it("a plan going away altogether", () => {
    expect(planChangesOf(plan(), { ...NOTHING, liveCount: 0 })).toEqual([]);
  });

  it("a write that changed nothing", () => {
    expect(planChangesOf(NOTHING, NOTHING)).toEqual([]);
    expect(planChangesOf(plan({ tier: "high", interval: "year" }), plan({ tier: "high", interval: "year" }))).toEqual([]);
  });

  it("a tier or a period the app does not know is carried as not known, never as a made-up one", () => {
    expect(planChangesOf(NOTHING, plan({ tier: "platinum" }))).toEqual([]);
    expect(planChangesOf(NOTHING, plan({ interval: "week" }))).toEqual([{ kind: "new-plan", tier: "low", interval: null }]);
  });
});

describe("the price a plan really charges rides on what the founder is told (Phase 30)", () => {
  it("a new plan carries the price stored with it", () => {
    expect(planChangesOf(NOTHING, plan({ amountCents: NORMAL, early: true }))).toEqual([{ kind: "new-plan", tier: "low", interval: "month", amountCents: NORMAL }]);
    expect(planChangesOf(NOTHING, plan({ amountCents: HALF, early: true }))).toEqual([{ kind: "new-plan", tier: "low", interval: "month", amountCents: HALF }]);
  });

  it("a move up carries the price of the plan moved up to, never the one left behind", () => {
    const high = TIER_PRICE_CENTS.high.month;
    expect(planChangesOf(plan({ amountCents: NORMAL }), plan({ tier: "high", amountCents: high }))).toEqual([{ kind: "moved-up", tier: "high", interval: "month", amountCents: high }]);
  });

  it("a cancellation carries it beside the day the plan ends", () => {
    expect(planChangesOf(plan({ amountCents: HALF, early: true }), plan({ amountCents: HALF, early: true, cancelAt: AT }))).toEqual([
      { kind: "cancelled", tier: "low", interval: "month", endsAt: AT, amountCents: HALF },
    ]);
  });

  it("two plans on one account names no price: the note is about the account, and each plan has its own", () => {
    const [change] = planChangesOf(plan({ amountCents: NORMAL }), plan({ amountCents: NORMAL, liveCount: 2 }));
    expect(change.kind).toBe("two-plans");
    expect("amountCents" in change).toBe(false);
  });

  it("a plan stored with no price tells none: the change has no price on it at all, so its note is word for word the old one", () => {
    for (const change of [...planChangesOf(NOTHING, plan({ cancelAt: AT })), ...planChangesOf(plan(), plan({ tier: "high" }))]) {
      expect("amountCents" in change, change.kind).toBe(false);
    }
  });

  it.each([[0], [-300], [1.5], [Number.NaN], [Number.POSITIVE_INFINITY]])("a stored price that is not a whole number of cents above zero (%s) is told as none", (amountCents) => {
    const [change] = planChangesOf(NOTHING, plan({ amountCents, early: true }));
    expect(change).toEqual({ kind: "new-plan", tier: "low", interval: "month" });
    expect("amountCents" in change).toBe(false);
  });
});

describe("a plan at the early user's price on an account that is not an early user's (Phase 30, T-30-22)", () => {
  const TIERS = ["low", "high"] as const;
  const INTERVALS = ["month", "year"] as const;
  const EVERY_PLAN = TIERS.flatMap((tier) => INTERVALS.map((interval) => [tier, interval] as const));

  it("is told once, after the new plan, with the plan and the price it is at", () => {
    expect(planChangesOf(NOTHING, plan({ amountCents: HALF }))).toEqual([
      { kind: "new-plan", tier: "low", interval: "month", amountCents: HALF },
      { kind: "unearned-price", tier: "low", interval: "month", amountCents: HALF },
    ]);
  });

  it("read again and stored the same: nothing more is told", () => {
    expect(planChangesOf(plan({ amountCents: HALF }), plan({ amountCents: HALF }))).toEqual([]);
  });

  it("the same plan on an account that holds a launch moment is no such thing: an early user is owed that price", () => {
    expect(kinds(NOTHING, plan({ amountCents: HALF, early: true }))).toEqual(["new-plan"]);
    expect(planChangesOf(plan({ amountCents: HALF, early: true }), plan({ amountCents: HALF, early: true }))).toEqual([]);
  });

  it.each(EVERY_PLAN)("the %s plan by the %s: half the tier table's price is told, the table's own price and anything above it are not", (tier, interval) => {
    const normal = TIER_PRICE_CENTS[tier][interval];
    expect(kinds(NOTHING, plan({ tier, interval, amountCents: normal / 2 }))).toEqual(["new-plan", "unearned-price"]);
    expect(kinds(NOTHING, plan({ tier, interval, amountCents: normal - 1 }))).toEqual(["new-plan", "unearned-price"]);
    expect(kinds(NOTHING, plan({ tier, interval, amountCents: normal }))).toEqual(["new-plan"]);
    expect(kinds(NOTHING, plan({ tier, interval, amountCents: normal + 1 }))).toEqual(["new-plan"]);
  });

  it("a plan at the normal price whose price is later found lower (changed somewhere the app never saw) is told then", () => {
    expect(planChangesOf(plan({ amountCents: NORMAL }), plan({ amountCents: HALF }))).toEqual([{ kind: "unearned-price", tier: "low", interval: "month", amountCents: HALF }]);
  });

  it("a plan read before the app kept prices holds none, so it is told the first time its lower price is stored, and once", () => {
    expect(kinds(plan(), plan({ amountCents: HALF }))).toEqual(["unearned-price"]);
    expect(kinds(plan({ amountCents: HALF }), plan({ amountCents: HALF }))).toEqual([]);
  });

  it("a plan with a payment owed is still a plan in force, so it is told", () => {
    expect(kinds(NOTHING, plan({ status: "past_due", amountCents: HALF }))).toEqual(["new-plan", "unearned-price"]);
  });

  it("it stays told through a move up, a failed card and a cancellation: one note, not one for each", () => {
    const found = plan({ amountCents: HALF });
    expect(kinds(found, plan({ tier: "high", amountCents: TIER_PRICE_CENTS.high.month / 2 }))).toEqual(["moved-up"]);
    expect(kinds(found, plan({ status: "past_due", amountCents: HALF }))).toEqual([]);
    expect(kinds(found, plan({ amountCents: HALF, cancelAt: AT }))).toEqual(["cancelled"]);
  });

  it("the plan ends and another is bought at that price: that is a new plan, and it is told again", () => {
    const ended = plan({ status: "canceled", cancelAt: AT, liveCount: 0, amountCents: HALF });
    expect(kinds(ended, plan({ amountCents: HALF }))).toEqual(["new-plan", "unearned-price"]);
  });

  it("put right at Stripe (the normal price again), or the account marked an early user: nothing is told", () => {
    expect(planChangesOf(plan({ amountCents: HALF }), plan({ amountCents: NORMAL }))).toEqual([]);
    expect(planChangesOf(plan({ amountCents: HALF }), plan({ amountCents: HALF, early: true }))).toEqual([]);
  });

  it.each([["canceled"], ["incomplete_expired"], ["paused"], [null]])("a plan that is not in force (%s) is not told, whatever price is stored", (status) => {
    expect(planChangesOf(NOTHING, plan({ status, amountCents: HALF, liveCount: 0 }))).toEqual([]);
  });

  it("what cannot be judged is not told: no price stored, a plan the app does not know, or a period it does not know", () => {
    expect(kinds(NOTHING, plan())).toEqual(["new-plan"]);
    expect(planChangesOf(NOTHING, plan({ tier: "platinum", amountCents: 1 }))).toEqual([]);
    expect(kinds(NOTHING, plan({ interval: "week", amountCents: 1 }))).toEqual(["new-plan"]);
    expect(kinds(NOTHING, plan({ amountCents: 1.5 }))).toEqual(["new-plan"]);
  });
});

describe("the file itself", () => {
  // Changed in the open by Phase 30 (plan 30-03): the rule for a price an account is not owed compares the stored price
  // with the tier table's, so the tier table joins the list. It is the one place the normal prices are typed.
  it("is pure: it imports the plan's other rules, the price list's types and the tier table, and nothing else", () => {
    const source = readFileSync(resolve(process.cwd(), "lib/billing/plan-change.ts"), "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
    const imports = [...code.matchAll(/\bfrom\s*["']([^"']+)["']/g)].map((found) => found[1]);
    expect(imports.sort()).toEqual(["./plan-state", "./stripe-catalog", "@/lib/entitlements/tier-table"]);
    expect(code).not.toMatch(/Date\.now\(\)|new Date\(\)|process\.env/);
  });
});

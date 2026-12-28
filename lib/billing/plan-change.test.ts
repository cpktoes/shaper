import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { planChangesOf, type PlanSnapshot } from "./plan-change";

/**
 * What one write of a plan's copy changed, as the founder would want to hear it (Phase 29, plan 29-04, D-09). Pure:
 * two copies of the stored facts go in, a list of changes comes out.
 */

const AT = new Date("2027-02-10T12:00:00.000Z");

const NOTHING: PlanSnapshot = { tier: null, interval: null, status: null, cancelAt: null, liveCount: null };

function plan(overrides: Partial<PlanSnapshot> = {}): PlanSnapshot {
  return { tier: "low", interval: "month", status: "active", cancelAt: null, liveCount: 1, ...overrides };
}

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

describe("the file itself", () => {
  it("is pure: it imports the plan's other rules and the price list's types, and nothing else", () => {
    const source = readFileSync(resolve(process.cwd(), "lib/billing/plan-change.ts"), "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
    const imports = [...code.matchAll(/\bfrom\s*["']([^"']+)["']/g)].map((found) => found[1]);
    expect(imports.sort()).toEqual(["./plan-state", "./stripe-catalog"]);
    expect(code).not.toMatch(/Date\.now\(\)|new Date\(\)|process\.env/);
  });
});

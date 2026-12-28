import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { FAKE_START, fakeBilling } from "./__fixtures__/fake-billing";
import { syncForOwner, syncFromStripe } from "./sync";

/**
 * Reading a customer's plan from Stripe and writing the copy (Phase 29, plan 29-01), pinned as sentences about a
 * shaper's plan. Stripe and the record are the stand-ins in `__fixtures__/fake-billing.ts`: no network, no database.
 */

const USER = "user_test_shaper";
const DAY = 24 * 60 * 60 * 1000;
const seconds = (date: Date) => Math.floor(date.getTime() / 1000);

/** An account with a Stripe customer and nothing else, as it stands after its first press on Choose. */
function account() {
  const fake = fakeBilling();
  const customerId = fake.stripe.addCustomer(USER);
  fake.store.addRow(USER, { stripeCustomerId: customerId });
  return { fake, customerId, row: () => fake.store.rows.get(USER)! };
}

describe("syncFromStripe: what Stripe says is what is stored", () => {
  it("a plan that was paid for: its tier, monthly, active, the period's end and one live plan", async () => {
    const { fake, customerId, row } = account();
    const plan = fake.stripe.addSubscription(customerId);
    const outcome = await syncFromStripe(fake.deps, customerId);

    expect(outcome).toMatchObject({ kind: "synced", clerkUserId: USER, written: true, liveCount: 1 });
    expect(row()).toMatchObject({
      stripeSubscriptionId: plan.id,
      paidTier: "low",
      paidInterval: "month",
      paidStatus: "active",
      paidPeriodEnd: new Date(plan.items.data[0].current_period_end * 1000),
      paidCancelAt: null,
      pastDueSince: null,
      paidPlanCount: 1,
    });
    expect(outcome.kind === "synced" && outcome.standing?.tier).toBe("low");
  });

  it("a yearly plan on the higher tier", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId, { lookupKey: "high_year" });
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: "high", paidInterval: "year", paidStatus: "active" });
  });

  it("the time written is the time noted before Stripe was asked, not after it answered", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId);
    const before = fake.clock.peek();
    await syncFromStripe(fake.deps, customerId);
    expect(row().billingSyncedAt).toEqual(before);
    expect(fake.calls.indexOf("stripe.listSubscriptions")).toBeLessThan(fake.calls.indexOf("store.writePaidFacts"));
  });

  it("asks Stripe once and writes once", async () => {
    const { fake, customerId } = account();
    fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);
    expect(fake.calls).toEqual(["store.rowOfCustomer", "stripe.listSubscriptions", "store.writePaidFacts"]);
  });

  it("run twice, nothing changes but the time of the read", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);
    const first = { ...row() };
    const second = await syncFromStripe(fake.deps, customerId);
    expect(second).toMatchObject({ kind: "synced", written: true });
    expect({ ...row(), billingSyncedAt: null }).toEqual({ ...first, billingSyncedAt: null });
    expect(row().billingSyncedAt!.getTime()).toBeGreaterThan(first.billingSyncedAt!.getTime());
  });

  it("no plan at Stripe: every paid column is empty, the count is none, and nothing is in force", async () => {
    const { fake, customerId, row } = account();
    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ stripeSubscriptionId: null, paidTier: null, paidInterval: null, paidStatus: null, paidPeriodEnd: null, paidCancelAt: null, pastDueSince: null, paidPlanCount: 0 });
    expect(outcome).toMatchObject({ kind: "synced", written: true, liveCount: 0, standing: null });
  });

  it("a customer Stripe no longer has reads as no plan: a stored plan is emptied", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);
    expect(row().paidTier).toBe("low");
    fake.stripe.loseCustomer(customerId);
    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: null, paidStatus: null, stripeSubscriptionId: null, paidPlanCount: 0 });
    expect(outcome).toMatchObject({ kind: "synced", standing: null });
  });

  it("the grant beside the plan is never touched", async () => {
    const { fake, customerId, row } = account();
    const ends = new Date("2027-06-01T00:00:00Z");
    Object.assign(row(), { grantTier: "high", grantEndsAt: ends });
    fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ grantTier: "high", grantEndsAt: ends, paidTier: "low", stripeCustomerId: customerId });
  });
});

describe("a tier only goes up on a paid invoice", () => {
  it("a first purchase whose card was declined stores no tier and unlocks nothing", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId, { status: "incomplete", latest_invoice: { status: "open", created: seconds(FAKE_START) } });
    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: null, paidStatus: "incomplete", paidPlanCount: 1 });
    expect(outcome).toMatchObject({ kind: "synced", standing: null });
  });

  it("a move up that has not been paid keeps the tier the record held, and one that has been paid raises it", async () => {
    const { fake, customerId, row } = account();
    const plan = fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);

    const high = fake.stripe.prices.find((price) => price.lookupKey === "high_month")!;
    plan.items.data[0].price.product = high.product;
    plan.latest_invoice = { status: "open", created: seconds(fake.clock.peek()) };
    await syncFromStripe(fake.deps, customerId);
    expect(row().paidTier).toBe("low");

    plan.latest_invoice = { status: "paid", created: seconds(fake.clock.peek()) };
    await syncFromStripe(fake.deps, customerId);
    expect(row().paidTier).toBe("high");
  });

  it("buying again after a plan ended is a first purchase: unpaid, it unlocks nothing", async () => {
    const { fake, customerId, row } = account();
    const old = fake.stripe.addSubscription(customerId, { lookupKey: "high_month" });
    await syncFromStripe(fake.deps, customerId);
    Object.assign(old, { status: "canceled", ended_at: seconds(fake.clock.peek()) });
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: "high", paidStatus: "canceled" });

    fake.clock.advance(DAY);
    fake.stripe.addSubscription(customerId, { lookupKey: "high_month", status: "incomplete", latest_invoice: { status: "open", created: seconds(fake.clock.peek()) } });
    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: null, paidStatus: "incomplete" });
    expect(outcome).toMatchObject({ kind: "synced", standing: null });
  });
});

describe("a card that fails (D-06)", () => {
  it("the first failure's time is stored once, a later failure never moves it, and paying clears it", async () => {
    const { fake, customerId, row } = account();
    const plan = fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);

    fake.clock.advance(30 * DAY);
    const firstFailed = seconds(fake.clock.peek());
    Object.assign(plan, { status: "past_due", latest_invoice: { status: "open", created: firstFailed } });
    const first = await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidStatus: "past_due", pastDueSince: new Date(firstFailed * 1000), paidTier: "low" });
    expect(first.kind === "synced" && first.standing?.fixBy).toEqual(new Date(firstFailed * 1000 + 14 * DAY));

    fake.clock.advance(5 * DAY);
    plan.latest_invoice = { status: "open", created: seconds(fake.clock.peek()) };
    await syncFromStripe(fake.deps, customerId);
    expect(row().pastDueSince).toEqual(new Date(firstFailed * 1000));

    Object.assign(plan, { status: "active", latest_invoice: { status: "paid", created: seconds(fake.clock.peek()) } });
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidStatus: "active", pastDueSince: null });
  });

  it("14 days after the first failure the plan is still stored as past due, and nothing is in force", async () => {
    const { fake, customerId, row } = account();
    const plan = fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);
    Object.assign(plan, { status: "past_due", latest_invoice: { status: "open", created: seconds(fake.clock.peek()) } });
    const day0 = await syncFromStripe(fake.deps, customerId);
    expect(day0.kind === "synced" && day0.standing?.tier).toBe("low");
    fake.clock.advance(14 * DAY);
    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidStatus: "past_due", paidTier: "low" });
    expect(outcome).toMatchObject({ kind: "synced", standing: null });
  });

  it("a plan first seen already past due, with nothing ever paid, stores no tier: a failed card is not a way in", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId, { status: "past_due", latest_invoice: { status: "open", created: seconds(FAKE_START) } });
    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidStatus: "past_due", paidTier: null, pastDueSince: FAKE_START });
    expect(outcome).toMatchObject({ kind: "synced", standing: null });
  });
});

describe("a plan that ends", () => {
  it("cancelled for the period's end: still in force, with the time it stops", async () => {
    const { fake, customerId, row } = account();
    const plan = fake.stripe.addSubscription(customerId);
    plan.cancel_at = plan.items.data[0].current_period_end;
    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidStatus: "active", paidCancelAt: new Date(plan.cancel_at * 1000) });
    expect(outcome.kind === "synced" && outcome.standing?.until).toEqual(new Date(plan.cancel_at * 1000));
  });

  it("ended: its status and end time are stored as Stripe gives them, and nothing is in force", async () => {
    const { fake, customerId, row } = account();
    const plan = fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);
    const ended = seconds(fake.clock.peek());
    Object.assign(plan, { status: "canceled", ended_at: ended, canceled_at: ended });
    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidStatus: "canceled", paidCancelAt: new Date(ended * 1000), paidPlanCount: 0 });
    expect(outcome).toMatchObject({ kind: "synced", standing: null, liveCount: 0 });
  });
});

describe("more than one plan", () => {
  it("two live plans: the higher tier governs, and the count stored is two", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId, { lookupKey: "high_month" });
    fake.clock.advance(DAY);
    fake.stripe.addSubscription(customerId, { lookupKey: "low_month" });
    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: "high", paidPlanCount: 2 });
    expect(outcome).toMatchObject({ kind: "synced", liveCount: 2 });
  });

  it("an ended plan beside a live one: the live one governs", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId, { lookupKey: "high_month", status: "canceled", ended_at: seconds(FAKE_START) });
    const live = fake.stripe.addSubscription(customerId, { lookupKey: "low_month" });
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: "low", stripeSubscriptionId: live.id, paidPlanCount: 1 });
  });
});

describe("the latest read of Stripe wins", () => {
  it("a read that began before the one already stored is left out, and the answer is what is stored", async () => {
    const { fake, customerId, row } = account();
    const plan = fake.stripe.addSubscription(customerId);
    // A newer read has already been written: the plan had been cancelled by then.
    const newer = new Date(fake.clock.peek().getTime() + 60_000);
    Object.assign(row(), { stripeSubscriptionId: plan.id, paidTier: "low", paidInterval: "month", paidStatus: "canceled", paidCancelAt: newer, billingSyncedAt: newer, paidPlanCount: 0 });

    // This read is older, and Stripe's answer to it still showed the plan active.
    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(outcome).toMatchObject({ kind: "synced", written: false, standing: null });
    expect(outcome.kind === "synced" && outcome.facts.status).toBe("canceled");
    expect(row()).toMatchObject({ paidStatus: "canceled", billingSyncedAt: newer });
  });

  it("a read at the very same moment as the stored one is left out too: only an earlier stored read is overwritten", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId);
    Object.assign(row(), { billingSyncedAt: fake.clock.peek() });
    expect(await syncFromStripe(fake.deps, customerId)).toMatchObject({ kind: "synced", written: false });
    expect(row().paidTier).toBeNull();
  });
});

describe("what is not synced", () => {
  it("a customer no account's record holds: nothing is written and Stripe is not asked", async () => {
    const fake = fakeBilling();
    const stray = fake.stripe.addCustomer("user_someone_else");
    fake.stripe.addSubscription(stray);
    expect(await syncFromStripe(fake.deps, stray)).toEqual({ kind: "no-record" });
    expect(fake.calls).toEqual(["store.rowOfCustomer"]);
  });

  it("an account with no record, or a record with no customer, has nothing to read: Stripe is not asked", async () => {
    const fake = fakeBilling();
    expect(await syncForOwner(fake.deps, USER)).toEqual({ kind: "no-customer" });
    fake.store.addRow(USER, { grantTier: "high" });
    expect(await syncForOwner(fake.deps, USER)).toEqual({ kind: "no-customer" });
    expect(fake.calls.filter((call) => call.startsWith("stripe."))).toEqual([]);
  });

  it("syncForOwner reads the account's own stored customer and no other", async () => {
    const { fake, customerId, row } = account();
    const other = fake.stripe.addCustomer("user_someone_else");
    fake.store.addRow("user_someone_else", { stripeCustomerId: other });
    fake.stripe.addSubscription(other, { lookupKey: "high_year" });
    fake.stripe.addSubscription(customerId);
    await syncForOwner(fake.deps, USER);
    expect(row().paidTier).toBe("low");
    expect(fake.store.rows.get("user_someone_else")!.paidTier).toBeNull();
  });

  it("when Stripe fails, the failure is the caller's to handle and nothing is written", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId);
    fake.stripe.failNext("listSubscriptions", new Error("Stripe is down"));
    await expect(syncFromStripe(fake.deps, customerId)).rejects.toThrow("Stripe is down");
    expect(row().paidTier).toBeNull();
    expect(fake.calls).not.toContain("store.writePaidFacts");
  });
});

describe("the files themselves", () => {
  const strip = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");

  it.each([["lib/billing/sync.ts"], ["lib/billing/checkout.ts"], ["lib/billing/server-deps.ts"], ["lib/billing/plan-state.ts"], ["lib/db/billing-writes.ts"]])(
    "%s never reads the go-live switch, a setting or the clock for itself",
    (path) => {
      const code = strip(readFileSync(resolve(process.cwd(), path), "utf8"));
      expect(code).not.toMatch(/SHAPER_TIERS_LIVE|switchMode|TIERS_LIVE_ENV|process\.env/);
      if (path !== "lib/billing/server-deps.ts") expect(code).not.toMatch(/Date\.now\(\)|new Date\(\)/);
    },
  );

  it.each([["lib/billing/sync.ts"], ["lib/billing/checkout.ts"]])("%s imports neither Stripe's SDK nor a database connection", (path) => {
    const code = strip(readFileSync(resolve(process.cwd(), path), "utf8"));
    const imports = [...code.matchAll(/\bfrom\s*["']([^"']+)["']/g)].map((found) => found[1]);
    expect(imports).not.toContain("stripe");
    expect(imports.filter((name) => /db\/client|stripe-client|server-deps/.test(name))).toEqual([]);
  });
});

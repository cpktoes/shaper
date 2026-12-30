import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { foundingDates } from "@/lib/entitlements/founding";
import { earlyStanding, entitlementsFor } from "@/lib/entitlements/reader";
import { TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { FAKE_START, fakeBilling, paidInvoice, type FakeBilling, type FakeSubscription } from "./__fixtures__/fake-billing";
import { LIVE_STATUSES } from "./plan-state";
import { PRICES, lookupKeyFor } from "./stripe-catalog";
import { customerHasLivePlan, syncForOwner, syncFromStripe, type SyncDeps } from "./sync";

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

  // 29-REVIEW WR-04: the stamp used to be taken before the record was read, so a read that was slow to find its
  // record carried an older stamp than the answer it held.
  it("the time is noted after the record is read and just before Stripe is asked, with nothing between", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId);
    const order: string[] = [];
    const { store, stripe, now } = fake.deps;
    const deps: SyncDeps = {
      ...fake.deps,
      now: () => {
        order.push("now");
        return now();
      },
      store: { ...store, rowOfCustomer: async (id) => (order.push("record"), store.rowOfCustomer(id)), writePaidFacts: async (...args) => (order.push("write"), store.writePaidFacts(...args)) },
      stripe: { ...stripe, listSubscriptions: async (id) => (order.push("stripe"), stripe.listSubscriptions(id)) },
    };
    const stamp = fake.clock.peek();
    await syncFromStripe(deps, customerId);
    expect(order).toEqual(["record", "now", "stripe", "write"]);
    // One reading of the clock, and it is the time written.
    expect(row().billingSyncedAt).toEqual(stamp);
  });

  it("a read that was slow to find its record is stamped when it asks Stripe, so the fresher answer it holds is the one kept", async () => {
    const { fake, customerId, row } = account();
    const plan = fake.stripe.addSubscription(customerId);
    // The slow read begins first, and waits on the record.
    let letRecordGo: () => void = () => undefined;
    const waiting = new Promise<void>((letGo) => (letRecordGo = letGo));
    const { store } = fake.deps;
    const slow: SyncDeps = { ...fake.deps, store: { ...store, rowOfCustomer: async (id) => (await waiting, store.rowOfCustomer(id)) } };
    const first = syncFromStripe(slow, customerId);

    // A second read begins after it, asks Stripe while the plan is still active, and is written.
    expect(await syncFromStripe(fake.deps, customerId)).toMatchObject({ kind: "synced", written: true });
    expect(row()).toMatchObject({ paidStatus: "active" });

    // The plan ends at Stripe. Only now does the slow read find its record and ask Stripe: it holds the newer answer.
    Object.assign(plan, { status: "canceled", ended_at: seconds(fake.clock.peek()) });
    letRecordGo();
    expect(await first).toMatchObject({ kind: "synced", written: true });
    expect(row()).toMatchObject({ paidStatus: "canceled", paidPlanCount: 0 });
  });

  it("an account with no record never reads the clock or Stripe", async () => {
    const fake = fakeBilling();
    const now = vi.fn(fake.deps.now);
    expect(await syncFromStripe({ ...fake.deps, now }, "cus_nobody_at_all")).toEqual({ kind: "no-record" });
    expect(now).not.toHaveBeenCalled();
    expect(fake.calls).toEqual(["store.rowOfCustomer"]);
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

  // Changed in the open by Phase 32 (plan 32-02, D-08): a stored LIVE plan used to be emptied here too. Now only a
  // record with no live plan reads this way; over a live one the read is refused (the group of its own below).
  it("a customer Stripe no longer has reads as no plan, where the record holds no live plan: an ended plan is emptied", async () => {
    const { fake, customerId, row } = account();
    const plan = fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);
    Object.assign(plan, { status: "canceled", ended_at: seconds(fake.clock.peek()) });
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: "low", paidStatus: "canceled" });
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

  // 29-REVIEW WR-03.
  it("a paid plan beside a higher one whose first payment was never finished: the paid one governs, the shaper stays unlocked, and the founder gets no two-plans note", async () => {
    const { fake, customerId, row } = account();
    const paid = fake.stripe.addSubscription(customerId, { lookupKey: "low_month" });
    await syncFromStripe(fake.deps, customerId);
    fake.notes.length = 0;
    fake.clock.advance(DAY);
    fake.stripe.addSubscription(customerId, { lookupKey: "high_month", status: "incomplete", latest_invoice: { status: "open", created: seconds(fake.clock.peek()) } });

    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ stripeSubscriptionId: paid.id, paidTier: "low", paidStatus: "active", paidPlanCount: 1 });
    expect(outcome).toMatchObject({ kind: "synced", liveCount: 1 });
    expect(outcome.kind === "synced" && outcome.standing?.tier).toBe("low");
    expect(fake.notes).toEqual([]);
  });

  it("a paid plan beside a higher one Stripe gave up charging: the paid one governs, and the founder is told of two plans", async () => {
    const { fake, customerId, row } = account();
    const paid = fake.stripe.addSubscription(customerId, { lookupKey: "low_month" });
    await syncFromStripe(fake.deps, customerId);
    fake.notes.length = 0;
    fake.clock.advance(DAY);
    fake.stripe.addSubscription(customerId, { lookupKey: "high_month", status: "unpaid", latest_invoice: { status: "open", created: seconds(fake.clock.peek()) } });

    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ stripeSubscriptionId: paid.id, paidTier: "low", paidStatus: "active", paidPlanCount: 2 });
    expect(outcome.kind === "synced" && outcome.standing?.tier).toBe("low");
    expect(fake.notes.map((note) => note.change.kind)).toEqual(["two-plans"]);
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

describe("the founder's note is sent by whichever read makes the change, once (D-09)", () => {
  /** Holds each read of Stripe at the moment Stripe has answered and nothing has been written, until the test lets it go. */
  function holdAfterStripeAnswers(fake: ReturnType<typeof fakeBilling>) {
    const held: (() => void)[] = [];
    const ask = fake.deps.stripe.listSubscriptions;
    fake.deps.stripe.listSubscriptions = async (customerId) => {
      const listed = await ask(customerId);
      await new Promise<void>((letGo) => held.push(letGo));
      return listed;
    };
    return held;
  }

  it("a plan that was paid for: one note, for a new plan, naming the customer it is about", async () => {
    const { fake, customerId } = account();
    fake.stripe.addSubscription(customerId);
    const outcome = await syncFromStripe(fake.deps, customerId);
    // Changed in the open by Phase 30 (plan 30-03): a new plan's note now carries what the plan really charges. Here
    // that is the tier table's own price, read from the table.
    const change = { kind: "new-plan", tier: "low", interval: "month", amountCents: TIER_PRICE_CENTS.low.month };
    expect(fake.notes).toEqual([{ change, stripeCustomerId: customerId }]);
    expect(outcome.kind === "synced" && outcome.changes).toEqual([change]);
  });

  it("the note is sent after the write, never before it", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId);
    const storedWhenTold: (string | null)[] = [];
    const notify = vi.fn(() => {
      storedWhenTold.push(row().paidTier);
    });
    await syncFromStripe({ ...fake.deps, notify }, customerId);
    expect(storedWhenTold).toEqual(["low"]);
  });

  it("the shaper's return first, then Stripe's message: one note in all", async () => {
    const { fake, customerId } = account();
    fake.stripe.addSubscription(customerId);
    const returned = await syncForOwner(fake.deps, USER);
    const message = await syncFromStripe(fake.deps, customerId);
    expect(fake.notes).toHaveLength(1);
    expect(fake.notes[0].change.kind).toBe("new-plan");
    expect(returned.kind === "synced" && returned.changes).toHaveLength(1);
    expect(message).toMatchObject({ kind: "synced", written: true, changes: [] });
  });

  it("Stripe's message first, then the shaper's return: one note in all", async () => {
    const { fake, customerId } = account();
    fake.stripe.addSubscription(customerId);
    const message = await syncFromStripe(fake.deps, customerId);
    const returned = await syncForOwner(fake.deps, USER);
    expect(fake.notes).toHaveLength(1);
    expect(message.kind === "synced" && message.changes).toHaveLength(1);
    expect(returned).toMatchObject({ kind: "synced", written: true, changes: [] });
  });

  it("two reads at once, the later one written first: one note, and the earlier read is left out by the guard", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId);
    const held = holdAfterStripeAnswers(fake);
    const earlier = syncFromStripe(fake.deps, customerId);
    const later = syncFromStripe(fake.deps, customerId);
    await vi.waitFor(() => expect(held).toHaveLength(2));

    held[1]();
    expect(await later).toMatchObject({ kind: "synced", written: true });
    held[0]();
    expect(await earlier).toMatchObject({ kind: "synced", written: false, changes: [] });

    expect(fake.notes).toHaveLength(1);
    expect(row()).toMatchObject({ paidTier: "low", paidStatus: "active" });
  });

  it("two reads at once, the earlier one written first: one note, because the later write finds nothing changed", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId);
    const held = holdAfterStripeAnswers(fake);
    const earlier = syncFromStripe(fake.deps, customerId);
    const later = syncFromStripe(fake.deps, customerId);
    await vi.waitFor(() => expect(held).toHaveLength(2));

    held[0]();
    expect(await earlier).toMatchObject({ kind: "synced", written: true });
    held[1]();
    expect(await later).toMatchObject({ kind: "synced", written: true, changes: [] });

    expect(fake.notes).toHaveLength(1);
    expect(row()).toMatchObject({ paidTier: "low", paidStatus: "active" });
  });

  it("the note is decided by what the write found stored, not by what this read saw when it began", async () => {
    const { fake, customerId } = account();
    fake.stripe.addSubscription(customerId);
    const held = holdAfterStripeAnswers(fake);
    // Both reads began when the record was empty. Had each compared against that, there would be two notes.
    const first = syncFromStripe(fake.deps, customerId);
    const second = syncFromStripe(fake.deps, customerId);
    await vi.waitFor(() => expect(held).toHaveLength(2));
    held[0]();
    held[1]();
    await Promise.all([first, second]);
    expect(fake.notes).toHaveLength(1);
  });

  it("a move up, once it is paid for: one note", async () => {
    const { fake, customerId } = account();
    const plan = fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);
    fake.notes.length = 0;

    // Changed in the open by Phase 30 (plan 30-03): a move up puts the plan on the higher plan's price, so the test now
    // moves the whole price (it used to swap the product alone and leave the old figure on it), and the note carries
    // the price moved up to.
    const higher = fake.stripe.prices.find((price) => price.lookupKey === "high_month")!;
    Object.assign(plan.items.data[0].price, { id: higher.id, unit_amount: higher.unit_amount, product: higher.product });
    plan.latest_invoice = { status: "open", created: seconds(fake.clock.peek()) };
    await syncFromStripe(fake.deps, customerId);
    expect(fake.notes).toEqual([]);

    plan.latest_invoice = { status: "paid", created: seconds(fake.clock.peek()) };
    await syncFromStripe(fake.deps, customerId);
    await syncFromStripe(fake.deps, customerId);
    expect(fake.notes.map((note) => note.change)).toEqual([{ kind: "moved-up", tier: "high", interval: "month", amountCents: TIER_PRICE_CENTS.high.month }]);
  });

  it("a cancellation: one note when the plan is set to stop, with the day, and none when it then ends", async () => {
    const { fake, customerId } = account();
    const plan = fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);
    fake.notes.length = 0;

    plan.cancel_at = plan.items.data[0].current_period_end;
    await syncFromStripe(fake.deps, customerId);
    await syncFromStripe(fake.deps, customerId);
    // Changed in the open by Phase 30 (plan 30-03): a cancellation's note carries the plan's price too.
    expect(fake.notes.map((note) => note.change)).toEqual([
      { kind: "cancelled", tier: "low", interval: "month", endsAt: new Date(plan.cancel_at * 1000), amountCents: TIER_PRICE_CENTS.low.month },
    ]);

    Object.assign(plan, { status: "canceled", ended_at: plan.cancel_at, canceled_at: plan.cancel_at });
    await syncFromStripe(fake.deps, customerId);
    expect(fake.notes).toHaveLength(1);
  });

  it("a second live plan: one note when it first appears, and none on the next read", async () => {
    const { fake, customerId } = account();
    fake.stripe.addSubscription(customerId, { lookupKey: "high_month" });
    await syncFromStripe(fake.deps, customerId);
    fake.notes.length = 0;

    fake.stripe.addSubscription(customerId, { lookupKey: "low_month" });
    const found = await syncFromStripe(fake.deps, customerId);
    expect(found.kind === "synced" && found.changes).toEqual([{ kind: "two-plans", tier: "high", interval: "month" }]);
    await syncFromStripe(fake.deps, customerId);
    expect(fake.notes.map((note) => note.change.kind)).toEqual(["two-plans"]);
  });

  it("a renewal, a failed card, a payment that restores the plan and a plan ending send nothing", async () => {
    const { fake, customerId } = account();
    const plan = fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);
    fake.notes.length = 0;

    plan.items.data[0].current_period_end += 30 * 24 * 60 * 60;
    await syncFromStripe(fake.deps, customerId);
    Object.assign(plan, { status: "past_due", latest_invoice: { status: "open", created: seconds(fake.clock.peek()) } });
    await syncFromStripe(fake.deps, customerId);
    Object.assign(plan, { status: "active", latest_invoice: { status: "paid", created: seconds(fake.clock.peek()) } });
    await syncFromStripe(fake.deps, customerId);
    Object.assign(plan, { status: "canceled", ended_at: seconds(fake.clock.peek()) });
    await syncFromStripe(fake.deps, customerId);
    expect(fake.notes).toEqual([]);
  });

  it("a plan that ended and is bought again is exactly one new plan", async () => {
    const { fake, customerId } = account();
    const old = fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);
    Object.assign(old, { status: "canceled", ended_at: seconds(fake.clock.peek()) });
    await syncFromStripe(fake.deps, customerId);
    fake.notes.length = 0;

    fake.clock.advance(DAY);
    fake.stripe.addSubscription(customerId, { lookupKey: "high_month" });
    await syncFromStripe(fake.deps, customerId);
    await syncFromStripe(fake.deps, customerId);
    // Changed in the open by Phase 30 (plan 30-03): the price rides on the note.
    expect(fake.notes.map((note) => note.change)).toEqual([{ kind: "new-plan", tier: "high", interval: "month", amountCents: TIER_PRICE_CENTS.high.month }]);
  });

  it("a note that throws changes neither the write nor the answer", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId);
    const notify = vi.fn(() => {
      throw new Error("the mail is down");
    });
    const outcome = await syncFromStripe({ ...fake.deps, notify }, customerId);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(outcome).toMatchObject({ kind: "synced", written: true, changes: [{ kind: "new-plan", tier: "low", interval: "month" }] });
    expect(outcome.kind === "synced" && outcome.standing?.tier).toBe("low");
    expect(row()).toMatchObject({ paidTier: "low", paidStatus: "active" });
  });

  it("a note that fails later, as a rejected promise, changes nothing either, and the next note is still tried", async () => {
    const { fake, customerId } = account();
    fake.stripe.addSubscription(customerId, { cancel_at: seconds(fake.clock.peek()) + 30 * 24 * 60 * 60 });
    const notify = vi.fn(async () => Promise.reject(new Error("the mail is down")));
    const outcome = await syncFromStripe({ ...fake.deps, notify }, customerId);
    // A new plan already set to stop is two changes: each is tried in its own guard.
    expect(notify).toHaveBeenCalledTimes(2);
    expect(outcome.kind === "synced" && outcome.changes.map((change) => change.kind)).toEqual(["new-plan", "cancelled"]);
  });

  it("the outcome of a note is never read: a note that answers something odd changes nothing", async () => {
    const { fake, customerId } = account();
    fake.stripe.addSubscription(customerId);
    const notify = vi.fn(() => "failed" as unknown as void);
    expect(await syncFromStripe({ ...fake.deps, notify }, customerId)).toMatchObject({ kind: "synced", written: true });
  });

  it("nothing is sent for a customer no account holds, or when Stripe could not be read", async () => {
    const fake = fakeBilling();
    const stray = fake.stripe.addCustomer("user_someone_else");
    fake.stripe.addSubscription(stray);
    await syncFromStripe(fake.deps, stray);

    const customerId = fake.stripe.addCustomer(USER);
    fake.store.addRow(USER, { stripeCustomerId: customerId });
    fake.stripe.addSubscription(customerId);
    fake.stripe.failNext("listSubscriptions", new Error("Stripe is down"));
    await expect(syncFromStripe(fake.deps, customerId)).rejects.toThrow("Stripe is down");
    expect(fake.notes).toEqual([]);
  });

  it("a sync cannot be handed dependencies with no note in them: the type checker refuses it", () => {
    const { fake } = account();
    const { notify: _notify, ...without } = fake.deps;
    void _notify;
    // @ts-expect-error notify is required, so no caller of the sync can leave the founder's note out.
    const refused: SyncDeps = without;
    expect("notify" in refused).toBe(false);
  });
});

/**
 * What a plan really charges (Phase 30, plan 30-03; D-15). An early user's plan is on one of the four prices at half,
 * so the record keeps the figure on the plan's own price at Stripe, and never the tier table's. Every figure here is
 * read from the price list, never typed.
 */
describe("what a plan really charges is stored beside its other facts (Phase 30)", () => {
  const centsOf = (lookupKey: string) => PRICES.find((price) => price.lookupKey === lookupKey)!.cents;
  const LAUNCH = new Date("2027-01-02T17:00:00.000Z");

  it.each(PRICES.map((price) => [price.lookupKey, price.tier, price.interval] as const))("a plan on the price %s stores that price's own figure", async (lookupKey, tier, interval) => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId, { lookupKey });
    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: tier, paidInterval: interval, paidStatus: "active", paidAmountCents: centsOf(lookupKey) });
    expect(outcome.kind === "synced" && outcome.facts.amountCents).toBe(centsOf(lookupKey));
  });

  it("an early user's plan is stored at the half price it is charged, never at the tier table's", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
    await syncFromStripe(fake.deps, customerId);
    expect(row().paidAmountCents).toBe(centsOf("founders_low_month"));
    expect(row().paidAmountCents).toBe(TIER_PRICE_CENTS.low.month / 2);
    expect(row().paidAmountCents).not.toBe(TIER_PRICE_CENTS.low.month);
  });

  it("it is written in the plan's one guarded write, and no other request is made for it", async () => {
    const { fake, customerId } = account();
    fake.stripe.addSubscription(customerId, { lookupKey: "founders_high_year" });
    await syncFromStripe(fake.deps, customerId);
    expect(fake.calls).toEqual(["store.rowOfCustomer", "stripe.listSubscriptions", "store.writePaidFacts"]);
  });

  it("no plan at Stripe, or a customer Stripe no longer has: the price is cleared with the rest", async () => {
    const { fake, customerId, row } = account();
    const plan = fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
    await syncFromStripe(fake.deps, customerId);
    expect(row().paidAmountCents).toBe(centsOf("founders_low_month"));
    fake.stripe.subscriptions.splice(fake.stripe.subscriptions.indexOf(plan), 1);
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: null, paidStatus: null, paidAmountCents: null, paidPlanCount: 0 });

    // A customer Stripe no longer has, once the plan on the record has ended (over a live one the read is refused).
    const ended = fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
    Object.assign(ended, { status: "canceled", ended_at: seconds(fake.clock.peek()) });
    await syncFromStripe(fake.deps, customerId);
    expect(row().paidAmountCents).toBe(centsOf("founders_low_month"));
    fake.stripe.loseCustomer(customerId);
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: null, paidAmountCents: null });
  });

  it("a customer swapped for a new one empties what the old customer's plan charged", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
    await syncFromStripe(fake.deps, customerId);
    await fake.deps.store.replaceCustomer(USER, customerId, "cus_fake_the_new_one", fake.clock.peek());
    expect(row()).toMatchObject({ stripeCustomerId: "cus_fake_the_new_one", paidTier: null, paidAmountCents: null });
  });

  it("a price with no figure at Stripe stores none, and the plan is stored all the same", async () => {
    const { fake, customerId, row } = account();
    const plan = fake.stripe.addSubscription(customerId);
    plan.items.data[0].price.unit_amount = null;
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: "low", paidStatus: "active", paidAmountCents: null });
  });

  it("a move up that has not been paid keeps the price with the tier the record held", async () => {
    const { fake, customerId, row } = account();
    const plan = fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
    await syncFromStripe(fake.deps, customerId);

    const high = fake.stripe.prices.find((price) => price.lookupKey === "founders_high_month")!;
    Object.assign(plan.items.data[0].price, { id: high.id, unit_amount: high.unit_amount, product: high.product });
    plan.latest_invoice = { status: "open", created: seconds(fake.clock.peek()) };
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: "low", paidAmountCents: centsOf("founders_low_month") });

    plan.latest_invoice = { status: "paid", created: seconds(fake.clock.peek()) };
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: "high", paidAmountCents: centsOf("founders_high_month") });
  });

  it("a read left out by the guard answers the price that is stored", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_year" });
    await syncFromStripe(fake.deps, customerId);
    // A read that began before the one already stored.
    const early = new Date(row().billingSyncedAt!.getTime() - 60_000);
    const outcome = await syncFromStripe({ ...fake.deps, now: () => early }, customerId);
    expect(outcome).toMatchObject({ kind: "synced", written: false });
    expect(outcome.kind === "synced" && outcome.facts.amountCents).toBe(centsOf("founders_low_year"));
  });

  it("the launch moment is read beside the plan's facts and is never written: a sync, a plan ending and no plan at all leave it as it was", async () => {
    const { fake, customerId, row } = account();
    row().foundingLaunchAt = LAUNCH;
    expect((await fake.deps.store.rowOfCustomer(customerId))!.foundingLaunchAt).toEqual(LAUNCH);
    expect((await fake.deps.store.rowOfOwner(USER))!.foundingLaunchAt).toEqual(LAUNCH);

    const plan = fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
    await syncFromStripe(fake.deps, customerId);
    expect(row().foundingLaunchAt).toEqual(LAUNCH);
    Object.assign(plan, { status: "canceled", ended_at: seconds(fake.clock.peek()) });
    await syncFromStripe(fake.deps, customerId);
    expect(row().foundingLaunchAt).toEqual(LAUNCH);
    fake.stripe.loseCustomer(customerId);
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: null, paidAmountCents: null, foundingLaunchAt: LAUNCH });
  });

  it("the write answers the plan as it was and as it is with its price, and the row's own launch moment on both", async () => {
    const { fake, customerId, row } = account();
    row().foundingLaunchAt = LAUNCH;
    fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
    const writes: unknown[] = [];
    const { store } = fake.deps;
    await syncFromStripe({ ...fake.deps, store: { ...store, writePaidFacts: async (...args) => (writes.push(await store.writePaidFacts(...args)), writes[0] as Awaited<ReturnType<typeof store.writePaidFacts>>) } }, customerId);
    expect(writes[0]).toMatchObject({
      before: { tier: null, amountCents: null, foundingLaunchAt: LAUNCH },
      after: { tier: "low", amountCents: centsOf("founders_low_month"), foundingLaunchAt: LAUNCH },
    });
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

// 29-SECURITY UF-10 (Phase 32, plan 32-02; D-08). "No such customer" is also what Stripe answers a key of the wrong
// kind or of another account, so over a live record it is never read as "no plan".
describe("Stripe does not know the customer, and the record holds a live plan: the read is refused (UF-10, T-32-10)", () => {
  const REFUSED = "plan not read: Stripe does not know this customer, and the record holds a live plan";
  const REFUSED_LINE = "billing: a plan was not read, because Stripe does not know this customer and the record holds a live plan; nothing was changed";

  /** An early user with a plan that was read and stored, and then a server whose key Stripe answers "no such customer". */
  async function wrongKey(status = "active") {
    const { fake, customerId, row } = account();
    row().foundingLaunchAt = new Date("2027-01-05T17:00:00.000Z");
    fake.stripe.addSubscription(customerId, { status, lookupKey: "founders_low_month" });
    await syncFromStripe(fake.deps, customerId);
    fake.stripe.loseCustomer(customerId);
    fake.calls.length = 0;
    fake.notes.length = 0;
    return { fake, customerId, row };
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(LIVE_STATUSES)("a stored plan that is %s: it throws one fixed sentence, logs one fixed line, and the record reads back exactly as before", async (status) => {
    const { fake, customerId, row } = await wrongKey(status);
    const before = structuredClone(row());
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(syncFromStripe(fake.deps, customerId)).rejects.toThrow(new Error(REFUSED));
    expect(row()).toEqual(before);
    expect(row().paidStatus).toBe(status);
    expect(logged.mock.calls).toEqual([[REFUSED_LINE]]);
    // Nothing was written, nobody was told and no plan was ended.
    expect(fake.calls).toEqual(["store.rowOfCustomer", "stripe.listSubscriptions", "stripe.customerExists"]);
    expect(fake.notes).toEqual([]);
    for (const said of [REFUSED, REFUSED_LINE]) expect(said).not.toMatch(/cus_|user_/);
  });

  it("syncForOwner refuses the same way: it is the same read", async () => {
    const { fake, row } = await wrongKey();
    const before = structuredClone(row());
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(syncForOwner(fake.deps, USER)).rejects.toThrow(new Error(REFUSED));
    expect(row()).toEqual(before);
  });

  it("once the right key is back, the next read goes through and the plan is as it was", async () => {
    const { fake, customerId, row } = await wrongKey();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(syncFromStripe(fake.deps, customerId)).rejects.toThrow(REFUSED);
    for (const customer of fake.stripe.customers) customer.gone = false;
    expect(await syncFromStripe(fake.deps, customerId)).toMatchObject({ kind: "synced", written: true, liveCount: 1, changes: [] });
    expect(row()).toMatchObject({ paidTier: "low", paidStatus: "active" });
  });

  it("the list is empty and Stripe does know the customer: the read goes on and stores what Stripe holds", async () => {
    const { fake, customerId, row } = await wrongKey();
    for (const customer of fake.stripe.customers) customer.gone = false;
    fake.stripe.subscriptions.length = 0;
    expect(await syncFromStripe(fake.deps, customerId)).toMatchObject({ kind: "synced", written: true, liveCount: 0, standing: null });
    expect(row()).toMatchObject({ paidTier: null, paidStatus: null, stripeSubscriptionId: null, paidPlanCount: 0 });
    expect(fake.calls).toEqual(["store.rowOfCustomer", "stripe.listSubscriptions", "stripe.customerExists", "store.writePaidFacts"]);
  });

  it.each([[null], ["canceled"], ["incomplete_expired"], ["paused"]])("the record holds no live plan (%s) and the list is empty: the extra question is not asked", async (paidStatus) => {
    const { fake, customerId, row } = account();
    Object.assign(row(), { paidStatus });
    fake.stripe.loseCustomer(customerId);
    expect(await syncFromStripe(fake.deps, customerId)).toMatchObject({ kind: "synced", written: true, standing: null });
    expect(fake.calls).toEqual(["store.rowOfCustomer", "stripe.listSubscriptions", "store.writePaidFacts"]);
  });

  it("the list is not empty: the extra question is never asked, whatever the record holds", async () => {
    const { fake, customerId } = account();
    const plan = fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);
    await syncFromStripe(fake.deps, customerId);
    // Over a live record, a list that holds only an ended plan is Stripe's own word for this customer.
    Object.assign(plan, { status: "canceled", ended_at: seconds(fake.clock.peek()) });
    expect(await syncFromStripe(fake.deps, customerId)).toMatchObject({ kind: "synced", written: true, standing: null });
    expect(fake.calls).not.toContain("stripe.customerExists");
  });

  it("the question itself fails: the failure is the caller's, and nothing is written", async () => {
    const { fake, customerId, row } = await wrongKey();
    const before = structuredClone(row());
    fake.stripe.failNext("customerExists", new Error("Stripe is down"));
    await expect(syncFromStripe(fake.deps, customerId)).rejects.toThrow("Stripe is down");
    expect(row()).toEqual(before);
  });
});

describe("customerHasLivePlan: does Stripe hold a live plan for a customer (Phase 32, plan 32-02)", () => {
  it.each(LIVE_STATUSES)("a plan that is %s is live", async (status) => {
    const fake = fakeBilling();
    const customerId = fake.stripe.addCustomer("user_nobody_here_knows");
    fake.stripe.addSubscription(customerId, { status: "canceled" });
    fake.stripe.addSubscription(customerId, { status });
    expect(await customerHasLivePlan(fake.deps, customerId)).toBe(true);
    expect(fake.calls).toEqual(["stripe.listSubscriptions"]);
  });

  it("no plan, only plans that have ended, and a customer Stripe does not know: false", async () => {
    const fake = fakeBilling();
    const customerId = fake.stripe.addCustomer("user_nobody_here_knows");
    expect(await customerHasLivePlan(fake.deps, customerId)).toBe(false);
    fake.stripe.addSubscription(customerId, { status: "canceled" });
    fake.stripe.addSubscription(customerId, { status: "incomplete_expired" });
    expect(await customerHasLivePlan(fake.deps, customerId)).toBe(false);
    expect(await customerHasLivePlan(fake.deps, "cus_nobody_at_all")).toBe(false);
  });

  it("when Stripe cannot be asked, the failure is the caller's", async () => {
    const fake = fakeBilling();
    fake.stripe.failNext("listSubscriptions", new Error("Stripe is down"));
    await expect(customerHasLivePlan(fake.deps, "cus_nobody_at_all")).rejects.toThrow("Stripe is down");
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

describe("the founder is told the price a plan really charges, and a price an account is not owed (Phase 30)", () => {
  const centsOf = (lookupKey: string) => PRICES.find((price) => price.lookupKey === lookupKey)!.cents;
  const LAUNCH = new Date("2027-01-02T17:00:00.000Z");
  const HALF = centsOf("founders_low_month");

  /** An early user's account: its record holds a launch moment. */
  function earlyAccount() {
    const made = account();
    made.row().foundingLaunchAt = LAUNCH;
    return made;
  }

  it("an early user's new plan: one note, with the half price it is charged", async () => {
    const { fake, customerId } = earlyAccount();
    fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
    await syncFromStripe(fake.deps, customerId);
    await syncFromStripe(fake.deps, customerId);
    expect(HALF).toBe(TIER_PRICE_CENTS.low.month / 2);
    expect(fake.notes).toEqual([{ change: { kind: "new-plan", tier: "low", interval: "month", amountCents: HALF }, stripeCustomerId: customerId }]);
  });

  it.each(PRICES.filter((price) => price.set === "founders").map((price) => [price.lookupKey, price.tier, price.interval] as const))(
    "the early user's price %s on an account that is not an early user's: the founder is told, once",
    async (lookupKey, tier, interval) => {
      const { fake, customerId, row } = account();
      const plan = fake.stripe.addSubscription(customerId, { lookupKey });
      const first = await syncFromStripe(fake.deps, customerId);
      const amountCents = centsOf(lookupKey);
      expect(first.kind === "synced" && first.changes).toEqual([
        { kind: "new-plan", tier, interval, amountCents },
        { kind: "unearned-price", tier, interval, amountCents },
      ]);
      expect(fake.notes.map((note) => note.stripeCustomerId)).toEqual([customerId, customerId]);

      // Read again, renewed, a card failing and paid, set to stop: nothing more is said about the price.
      fake.notes.length = 0;
      await syncFromStripe(fake.deps, customerId);
      plan.items.data[0].current_period_end += 30 * 24 * 60 * 60;
      await syncFromStripe(fake.deps, customerId);
      Object.assign(plan, { status: "past_due", latest_invoice: { status: "open", created: seconds(fake.clock.peek()) } });
      await syncFromStripe(fake.deps, customerId);
      Object.assign(plan, { status: "active", latest_invoice: { status: "paid", created: seconds(fake.clock.peek()) } });
      await syncFromStripe(fake.deps, customerId);
      expect(fake.notes).toEqual([]);

      // Nothing was changed by telling him: the plan is still there, at that price, and nothing was asked of Stripe but the read.
      expect(row()).toMatchObject({ paidTier: tier, paidStatus: "active", paidAmountCents: amountCents });
      expect(plan.status).toBe("active");
      expect(fake.calls.filter((call) => call.startsWith("stripe.") && call !== "stripe.listSubscriptions")).toEqual([]);
    },
  );

  it("the same prices on an early user's account are theirs by right: no such note", async () => {
    for (const price of PRICES.filter((one) => one.set === "founders")) {
      const { fake, customerId } = earlyAccount();
      fake.stripe.addSubscription(customerId, { lookupKey: price.lookupKey });
      await syncFromStripe(fake.deps, customerId);
      expect(fake.notes.map((note) => note.change.kind), price.lookupKey).toEqual(["new-plan"]);
    }
  });

  it("a plan at a normal price is never such a note, early user or not", async () => {
    for (const price of PRICES.filter((one) => one.set === "normal")) {
      for (const make of [account, earlyAccount]) {
        const { fake, customerId } = make();
        fake.stripe.addSubscription(customerId, { lookupKey: price.lookupKey });
        await syncFromStripe(fake.deps, customerId);
        expect(fake.notes.map((note) => note.change.kind), price.lookupKey).toEqual(["new-plan"]);
      }
    }
  });

  it("a plan at the normal price later found at the lower one, on an account not owed it: told then, once", async () => {
    const { fake, customerId } = account();
    const plan = fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);
    fake.notes.length = 0;

    const lower = fake.stripe.prices.find((price) => price.lookupKey === "founders_low_month")!;
    Object.assign(plan.items.data[0].price, { id: lower.id, unit_amount: lower.unit_amount });
    await syncFromStripe(fake.deps, customerId);
    await syncFromStripe(fake.deps, customerId);
    expect(fake.notes.map((note) => note.change)).toEqual([{ kind: "unearned-price", tier: "low", interval: "month", amountCents: HALF }]);
  });

  it("a note about it that throws changes neither the write nor the answer", async () => {
    const { fake, customerId, row } = account();
    fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
    const notify = vi.fn(() => {
      throw new Error("the mail is down");
    });
    const outcome = await syncFromStripe({ ...fake.deps, notify }, customerId);
    expect(notify).toHaveBeenCalledTimes(2);
    expect(outcome).toMatchObject({ kind: "synced", written: true });
    expect(row()).toMatchObject({ paidTier: "low", paidStatus: "active", paidAmountCents: HALF });
  });
});

describe("an early user's half-price plan on the roads that need no new code (Phase 30)", () => {
  const LAUNCH = new Date("2027-01-02T17:00:00.000Z");
  const HALF = PRICES.find((price) => price.lookupKey === "founders_low_month")!.cents;

  /** An early user who has started the lower plan by the month at half price, read once. */
  async function started() {
    const made = account();
    made.row().foundingLaunchAt = LAUNCH;
    const plan = made.fake.stripe.addSubscription(made.customerId, { lookupKey: "founders_low_month" });
    await syncFromStripe(made.fake.deps, made.customerId);
    made.fake.notes.length = 0;
    return { ...made, plan };
  }

  it("a renewal: the paid time moves on, the price stays the half price Stripe charges, and nobody is told", async () => {
    const { fake, customerId, row, plan } = await started();
    for (let month = 0; month < 3; month += 1) {
      plan.items.data[0].current_period_end += 30 * 24 * 60 * 60;
      plan.latest_invoice = { status: "paid", created: seconds(fake.clock.peek()) };
      await syncFromStripe(fake.deps, customerId);
      expect(row()).toMatchObject({
        paidTier: "low",
        paidStatus: "active",
        paidAmountCents: HALF,
        paidPeriodEnd: new Date(plan.items.data[0].current_period_end * 1000),
        foundingLaunchAt: LAUNCH,
      });
    }
    expect(fake.notes).toEqual([]);
  });

  it("a card that fails and is then paid: the plan stays at half price through both, and nobody is told", async () => {
    const { fake, customerId, row, plan } = await started();

    Object.assign(plan, { status: "past_due", latest_invoice: { status: "open", created: seconds(fake.clock.peek()) } });
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: "low", paidStatus: "past_due", paidAmountCents: HALF, foundingLaunchAt: LAUNCH });
    expect(row().pastDueSince).not.toBeNull();

    Object.assign(plan, { status: "active", latest_invoice: { status: "paid", created: seconds(fake.clock.peek()) } });
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: "low", paidStatus: "active", paidAmountCents: HALF, pastDueSince: null, foundingLaunchAt: LAUNCH });
    expect(fake.notes).toEqual([]);
  });

  it("a cancellation that runs out: told once with the half price, and the record follows Stripe to the end", async () => {
    const { fake, customerId, row, plan } = await started();

    plan.cancel_at = plan.items.data[0].current_period_end;
    await syncFromStripe(fake.deps, customerId);
    await syncFromStripe(fake.deps, customerId);
    expect(fake.notes.map((note) => note.change)).toEqual([
      { kind: "cancelled", tier: "low", interval: "month", endsAt: new Date(plan.cancel_at * 1000), amountCents: HALF },
    ]);
    expect(row()).toMatchObject({ paidStatus: "active", paidAmountCents: HALF, paidCancelAt: new Date(plan.cancel_at * 1000) });

    // The paid time runs out and Stripe ends the plan. The ended plan is still the one Stripe has, at its own price.
    Object.assign(plan, { status: "canceled", ended_at: plan.cancel_at, canceled_at: plan.cancel_at });
    const ended = await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidStatus: "canceled", paidPlanCount: 0, paidAmountCents: plan.items.data[0].price.unit_amount, foundingLaunchAt: LAUNCH });
    expect(row().paidAmountCents).toBe(HALF);
    // What that is worth to the shaper is nothing: an ended plan unlocks no paid plan.
    expect(ended.kind === "synced" && ended.standing).toBeNull();
    expect(fake.notes).toHaveLength(1);
  });

  it("through all of it the launch moment is read and never written: it is what it was at the start", async () => {
    const { fake, customerId, row, plan } = await started();
    plan.cancel_at = plan.items.data[0].current_period_end;
    await syncFromStripe(fake.deps, customerId);
    Object.assign(plan, { status: "canceled", ended_at: plan.cancel_at, canceled_at: plan.cancel_at });
    await syncFromStripe(fake.deps, customerId);
    // And a customer Stripe no longer has: the plan's facts are cleared, the launch moment is not.
    for (const customer of fake.stripe.customers) customer.gone = true;
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: null, paidAmountCents: null });
    expect(row().foundingLaunchAt).toBe(LAUNCH);
  });
});

describe("the GOOD plan bought in the free month is stored before its first payment, by the account's own launch moment (plan 30-11, D-24; plan 32-10, D-14)", () => {
  /** Launch day: Jan 5, 2027 at 9:00 AM Pacific. The pretend clock starts five days later, at noon UTC on Jan 10. */
  const LAUNCH = new Date("2027-01-05T17:00:00.000Z");
  const ENDS = foundingDates(LAUNCH)!.freeUntil;
  const ANCHOR = seconds(ENDS);
  const PLANS = [
    ["low", "month", 300],
    ["low", "year", 2400],
    ["high", "month", 750],
    ["high", "year", 6000],
  ] as const;

  /** An account with a Stripe customer and a launch moment on its record (or none). */
  function earlyAccount(launch: Date | null = LAUNCH) {
    const fake = fakeBilling();
    const customerId = fake.stripe.addCustomer(USER);
    fake.store.addRow(USER, { stripeCustomerId: customerId, foundingLaunchAt: launch });
    return { fake, customerId, row: () => fake.store.rows.get(USER)! };
  }
  /** A plan at Stripe as one bought in the free month is expected to stand: in force, no bill, the first payment ahead. */
  function waitingPlan(fake: FakeBilling, customerId: string, tier: "low" | "high" = "low", interval: "month" | "year" = "month", set: "founders" | "normal" = "founders"): FakeSubscription {
    const plan = fake.stripe.addSubscription(customerId, { lookupKey: lookupKeyFor(set, tier, interval), billing_cycle_anchor: ANCHOR, latest_invoice: null });
    plan.items.data[0].current_period_end = ANCHOR;
    return plan;
  }
  /** What the account may open at a moment, by the reader, from its stored record. */
  const opens = (fake: FakeBilling, now: Date) => entitlementsFor({ record: fake.store.recordOf(USER), mode: "on", signedIn: true, view: null, now }).tier;

  // The EPIC plan is paid for the day it is bought (32-CONTEXT D-14): one with no paid bill is no plan, whatever
  // moment its first payment is set for. The account opens what its free month gives, and nothing more.
  it.each(PLANS.filter(([tier]) => tier === "high"))("the %s plan by the %s with a first payment ahead and no paid bill stores no plan, and a paid bill stores it at %i cents", async (tier, interval, cents) => {
    const { fake, customerId, row } = earlyAccount();
    const plan = waitingPlan(fake, customerId, tier, interval);
    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(outcome.kind === "synced" && outcome.standing).toBeNull();
    expect(row()).toMatchObject({ stripeSubscriptionId: plan.id, paidTier: null, paidAmountCents: null, paidStatus: "active" });
    expect(opens(fake, fake.clock.peek())).toBe("low");
    expect(fake.notes).toEqual([]);

    plan.latest_invoice = paidInvoice(seconds(FAKE_START));
    fake.clock.advance(60_000);
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: tier, paidInterval: interval, paidAmountCents: cents });
    expect(opens(fake, fake.clock.peek())).toBe("high");
  });

  it.each(PLANS.filter(([tier]) => tier === "low"))("the %s plan by the %s: stored at %i cents and paid up to the free month's end, and the account opens it", async (tier, interval, cents) => {
    const { fake, customerId, row } = earlyAccount();
    const plan = waitingPlan(fake, customerId, tier, interval);
    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(outcome).toMatchObject({ kind: "synced", written: true, liveCount: 1 });
    expect(outcome.kind === "synced" && outcome.standing?.tier).toBe(tier);
    expect(row()).toMatchObject({ stripeSubscriptionId: plan.id, paidTier: tier, paidInterval: interval, paidStatus: "active", paidAmountCents: cents, paidCancelAt: null, pastDueSince: null });
    expect(row().paidPeriodEnd).toEqual(ENDS);
    expect(opens(fake, fake.clock.peek())).toBe(tier);
  });

  it("the launch moment used is the one on the account's own row, read with the plan's facts, and it is never written", async () => {
    const { fake, customerId, row } = earlyAccount();
    waitingPlan(fake, customerId, "high", "month");
    await syncFromStripe(fake.deps, customerId);
    expect(row().foundingLaunchAt).toEqual(LAUNCH);
    expect(fake.calls.filter((call) => call.startsWith("store."))).toEqual(["store.rowOfCustomer", "store.writePaidFacts"]);
  });

  it.each([
    ["an account with no launch moment", null],
    ["an early user whose free month ended before this first payment's moment", new Date("2026-12-01T17:00:00.000Z")],
    ["an account whose launch moment is after this first payment's moment", new Date("2027-03-01T17:00:00.000Z")],
  ])("%s: the same plan at Stripe stores no plan and opens nothing it did not have", async (_name, launch) => {
    const { fake, customerId, row } = earlyAccount(launch);
    waitingPlan(fake, customerId, "low", "month");
    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(outcome.kind === "synced" && outcome.standing).toBeNull();
    expect(row()).toMatchObject({ paidTier: null, paidAmountCents: null, paidStatus: "active" });
    expect(opens(fake, fake.clock.peek())).toBe("free");
  });

  it("a plan at the usual price with a first payment ahead stores no plan: only the early user's price opens before it is paid", async () => {
    const { fake, customerId, row } = earlyAccount();
    waitingPlan(fake, customerId, "high", "month", "normal");
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: null, paidAmountCents: null });
    // Paid for, it is stored as any plan is.
    fake.stripe.subscriptions[0].latest_invoice = paidInvoice(seconds(FAKE_START));
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: "high", paidAmountCents: TIER_PRICE_CENTS.high.month });
  });

  it("one second before the first payment's moment the read still stores it; at that moment a plan never stored is not", async () => {
    const first = earlyAccount();
    first.fake.clock.set(new Date(ENDS.getTime() - 1000));
    waitingPlan(first.fake, first.customerId, "low", "month");
    await syncFromStripe(first.fake.deps, first.customerId);
    expect(first.row().paidTier).toBe("low");

    const second = earlyAccount();
    second.fake.clock.set(ENDS);
    waitingPlan(second.fake, second.customerId, "low", "month");
    await syncFromStripe(second.fake.deps, second.customerId);
    expect(second.row().paidTier).toBeNull();
  });

  describe("after the first payment's moment", () => {
    /** The plan stored before its first payment, then the clock moved a minute past that moment. */
    async function storedThenDue(tier: "low" | "low" = "low") {
      const account = earlyAccount();
      const plan = waitingPlan(account.fake, account.customerId, tier, "month");
      await syncFromStripe(account.fake.deps, account.customerId);
      account.fake.clock.set(new Date(ENDS.getTime() + 60_000));
      account.fake.notes.length = 0;
      return { ...account, plan };
    }

    it("a plan already stored keeps its plan while the first bill is open and unpaid", async () => {
      const { fake, customerId, row, plan } = await storedThenDue();
      plan.latest_invoice = { status: "open", created: ANCHOR };
      plan.items.data[0].current_period_start = ANCHOR;
      plan.items.data[0].current_period_end = ANCHOR + 30 * 24 * 60 * 60;
      await syncFromStripe(fake.deps, customerId);
      expect(row()).toMatchObject({ paidTier: "low", paidStatus: "active", paidAmountCents: 300 });
      expect(row().paidPeriodEnd).toEqual(new Date(ENDS.getTime() + 30 * DAY));
      expect(opens(fake, fake.clock.peek())).toBe("low");
      expect(fake.notes).toEqual([]);
    });

    it("with nothing new read from Stripe the stored plan is still held just after that moment, by the reader's own days of slack", async () => {
      const { fake } = await storedThenDue();
      expect(opens(fake, fake.clock.peek())).toBe("low");
      expect(opens(fake, new Date(ENDS.getTime() + 3 * DAY - 1000))).toBe("low");
      expect(opens(fake, new Date(ENDS.getTime() + 3 * DAY))).not.toBe("low");
    });

    it("a plan never stored gets nothing until the bill is paid, and a paid bill stores it as ever", async () => {
      const { fake, customerId, row } = earlyAccount();
      fake.clock.set(new Date(ENDS.getTime() + 60_000));
      const plan = waitingPlan(fake, customerId, "high", "month");
      plan.latest_invoice = { status: "open", created: ANCHOR };
      await syncFromStripe(fake.deps, customerId);
      expect(row()).toMatchObject({ paidTier: null, paidAmountCents: null });
      expect(opens(fake, fake.clock.peek())).not.toBe("high");

      plan.latest_invoice = paidInvoice(ANCHOR);
      await syncFromStripe(fake.deps, customerId);
      expect(row()).toMatchObject({ paidTier: "high", paidAmountCents: 750, paidStatus: "active" });
      expect(opens(fake, fake.clock.peek())).toBe("high");
    });

    it("a first bill that fails: past due from the bill's own time, held for 14 days from it and no longer, and paying restores it", async () => {
      const { fake, customerId, row, plan } = await storedThenDue();
      fake.stripe.billFirstPayment(plan.id, { paid: false });
      await syncFromStripe(fake.deps, customerId);
      expect(row()).toMatchObject({ paidTier: "low", paidStatus: "past_due", paidAmountCents: 300 });
      expect(row().pastDueSince).toEqual(ENDS);
      expect(opens(fake, new Date(ENDS.getTime() + 14 * DAY - 1000))).toBe("low");
      expect(opens(fake, new Date(ENDS.getTime() + 14 * DAY))).not.toBe("low");

      // A later read never moves the first failure's time.
      fake.clock.set(new Date(ENDS.getTime() + 5 * DAY));
      plan.latest_invoice = { status: "open", created: ANCHOR + 4 * 24 * 60 * 60 };
      await syncFromStripe(fake.deps, customerId);
      expect(row().pastDueSince).toEqual(ENDS);

      plan.status = "active";
      plan.latest_invoice = paidInvoice(ANCHOR + 5 * 24 * 60 * 60);
      fake.clock.set(new Date(ENDS.getTime() + 5 * DAY + 60_000));
      await syncFromStripe(fake.deps, customerId);
      expect(row()).toMatchObject({ paidTier: "low", paidStatus: "active", pastDueSince: null });
    });
  });

  it("cancelled before the first payment: the stored end is that moment, and the account holds the plan until it exactly and not a second more", async () => {
    const { fake, customerId, row } = earlyAccount();
    const plan = waitingPlan(fake, customerId, "low", "month");
    await syncFromStripe(fake.deps, customerId);
    plan.cancel_at_period_end = true;
    // Whatever period Stripe reports for it before the first payment.
    plan.items.data[0].current_period_end = ANCHOR + 30 * 24 * 60 * 60;
    fake.clock.advance(60_000);
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: "low", paidStatus: "active" });
    expect(row().paidCancelAt).toEqual(ENDS);
    expect(row().paidPeriodEnd).toEqual(ENDS);
    expect(opens(fake, new Date(ENDS.getTime() - 1000))).toBe("low");
    expect(opens(fake, ENDS)).not.toBe("low");
    expect(opens(fake, new Date(ENDS.getTime() + 1000))).not.toBe("low");
  });
});

// 30-REVIEW WR-01. An account that paid for a plan before the launch moment keeps it, and it renews inside the free
// month. Its stored copy has the shape of a plan bought in the free month, and it used to be read as one: the
// founder's cancellation note said nothing was charged, beside a price that was.
describe("a plan paid for before the launch moment is never read as one bought in the free month (30-REVIEW WR-01)", () => {
  /** Launch day: Jan 12, 2027. The pretend clock starts two days before it, and the plan is bought then. */
  const LAUNCH = new Date("2027-01-12T17:00:00.000Z");
  const ENDS = foundingDates(LAUNCH)!.freeUntil;
  /** By the month, bought on Jan 10: it renews on Feb 9, inside the free month. */
  const RENEWS = seconds(new Date("2027-02-09T12:00:00.000Z"));
  const TEN_DAYS_IN = new Date(LAUNCH.getTime() + 10 * DAY);

  /** The account as the marking script leaves it: a plan at the usual price, charged, and a launch moment on the record. */
  async function paidBeforeLaunch(lookupKey = "low_month") {
    const made = account();
    const plan = made.fake.stripe.addSubscription(made.customerId, { lookupKey });
    plan.items.data[0].current_period_end = RENEWS;
    await syncFromStripe(made.fake.deps, made.customerId);
    made.row().foundingLaunchAt = LAUNCH;
    made.fake.clock.set(TEN_DAYS_IN);
    made.fake.notes.length = 0;
    return { ...made, plan };
  }

  it("the premise: the stored plan renews after the launch moment and before the free month ends, at the usual price", async () => {
    const { row } = await paidBeforeLaunch();
    expect(row()).toMatchObject({ paidTier: "low", paidStatus: "active", paidAmountCents: TIER_PRICE_CENTS.low.month });
    expect(row().paidPeriodEnd!.getTime()).toBeGreaterThan(LAUNCH.getTime());
    expect(row().paidPeriodEnd!.getTime()).toBeLessThan(ENDS.getTime());
  });

  it("cancelled in the free month: the founder's note carries the price that was charged, and never says it came before a first payment", async () => {
    const { fake, customerId, plan } = await paidBeforeLaunch();
    plan.cancel_at = RENEWS;
    const outcome = await syncFromStripe(fake.deps, customerId);
    expect(outcome.kind === "synced" && outcome.changes).toEqual([{ kind: "cancelled", tier: "low", interval: "month", endsAt: new Date(RENEWS * 1000), amountCents: TIER_PRICE_CENTS.low.month }]);
  });

  it("where the account stands: no first payment ahead, and it still opens the plan it pays for", async () => {
    const { fake } = await paidBeforeLaunch("high_month");
    const record = fake.store.recordOf(USER);
    const standing = earlyStanding(record, TEN_DAYS_IN)!;
    expect(standing.firstPaymentAt).toBeNull();
    expect(Object.keys(standing)).not.toContain("firstPaymentTier");
    expect(entitlementsFor({ record, mode: "on", signedIn: true, view: null, now: TEN_DAYS_IN }).tier).toBe("high");
  });

  it("a plan bought in the free month at the early user's price is still read as one: its cancellation says nothing was charged", async () => {
    const made = account();
    made.row().foundingLaunchAt = LAUNCH;
    made.fake.clock.set(TEN_DAYS_IN);
    const anchor = seconds(ENDS);
    const plan = made.fake.stripe.addSubscription(made.customerId, { lookupKey: "founders_low_month", billing_cycle_anchor: anchor, latest_invoice: null });
    plan.items.data[0].current_period_end = anchor;
    await syncFromStripe(made.fake.deps, made.customerId);
    expect(earlyStanding(made.fake.store.recordOf(USER), made.fake.clock.peek())).toMatchObject({ firstPaymentAt: new Date(anchor * 1000), firstPaymentTier: "low" });

    plan.cancel_at = anchor;
    const outcome = await syncFromStripe(made.fake.deps, made.customerId);
    expect(outcome.kind === "synced" && outcome.changes).toEqual([
      { kind: "cancelled", tier: "low", interval: "month", endsAt: new Date(anchor * 1000), amountCents: TIER_PRICE_CENTS.low.month / 2, beforeFirstPayment: true },
    ]);
  });
});

describe("the lower plan, not yet charged, gives way to a top plan that is paid for (plan 30-12; plan 32-10, 32-CONTEXT D-14)", () => {
  /** Launch day: Jan 5, 2027 at 9:00 AM Pacific. The pretend clock starts five days later, at noon UTC on Jan 10. */
  const LAUNCH = new Date("2027-01-05T17:00:00.000Z");
  const ENDS = foundingDates(LAUNCH)!.freeUntil;
  const ANCHOR = seconds(ENDS);

  function earlyAccount(launch: Date | null = LAUNCH) {
    const fake = fakeBilling();
    const customerId = fake.stripe.addCustomer(USER);
    fake.store.addRow(USER, { stripeCustomerId: customerId, foundingLaunchAt: launch });
    return { fake, customerId, row: () => fake.store.rows.get(USER)! };
  }
  /** A plan at Stripe as one bought in the free month is expected to stand: in force, no bill, the first payment ahead. */
  function waitingPlan(fake: FakeBilling, customerId: string, tier: "low" | "high", interval: "month" | "year" = "month", overrides: Partial<Omit<FakeSubscription, "items" | "customer">> = {}): FakeSubscription {
    const plan = fake.stripe.addSubscription(customerId, { lookupKey: lookupKeyFor("founders", tier, interval), billing_cycle_anchor: ANCHOR, latest_invoice: null, ...overrides });
    plan.items.data[0].current_period_end = ANCHOR;
    return plan;
  }
  /** The top plan as it is sold: charged the day it is bought, in force, with its bill paid and a period from that day. */
  function paidTop(fake: FakeBilling, customerId: string, interval: "month" | "year" = "month", overrides: Partial<Omit<FakeSubscription, "items" | "customer">> = {}): FakeSubscription {
    return fake.stripe.addSubscription(customerId, { lookupKey: lookupKeyFor("founders", "high", interval), ...overrides });
  }
  const cancels = (fake: FakeBilling) => fake.calls.filter((call) => call === "stripe.cancelSubscriptionNow").length;

  it("the pretend dependencies carry the request that ends a plan, as the server's own do", () => {
    expect(typeof fakeBilling().deps.ending?.cancelSubscriptionNow).toBe("function");
  });

  it.each([
    ["month", "month"],
    ["month", "year"],
    ["year", "month"],
    ["year", "year"],
  ] as const)("the lower plan by the %s beside the top plan by the %s: the lower one is ended before anything is written, and one plan is stored", async (lowerBy, topBy) => {
    const { fake, customerId, row } = earlyAccount();
    const lower = waitingPlan(fake, customerId, "low", lowerBy);
    const top = paidTop(fake, customerId, topBy);
    const outcome = await syncFromStripe(fake.deps, customerId);

    expect(lower.status).toBe("canceled");
    expect(top.status).toBe("active");
    expect(outcome).toMatchObject({ kind: "synced", written: true, liveCount: 1 });
    expect(row()).toMatchObject({ stripeSubscriptionId: top.id, paidTier: "high", paidInterval: topBy, paidPlanCount: 1 });
    // The list is asked for, the plan is ended, the list is asked for again, and only then is anything written.
    expect(fake.calls.filter((call) => /listSubscriptions|cancelSubscriptionNow|writePaidFacts/.test(call))).toEqual([
      "stripe.listSubscriptions",
      "stripe.cancelSubscriptionNow",
      "stripe.listSubscriptions",
      "store.writePaidFacts",
    ]);
  });

  it("the lower plan was cancelled for its first payment's day and is still live: it gives way all the same", async () => {
    const { fake, customerId, row } = earlyAccount();
    const lower = waitingPlan(fake, customerId, "low", "month", { cancel_at: ANCHOR });
    const top = paidTop(fake, customerId);
    await syncFromStripe(fake.deps, customerId);
    expect(lower.status).toBe("canceled");
    expect(row()).toMatchObject({ stripeSubscriptionId: top.id, paidTier: "high", paidPlanCount: 1, paidCancelAt: null });
  });

  it("where both are live, the top plan governs", async () => {
    const { fake, customerId, row } = earlyAccount();
    waitingPlan(fake, customerId, "low");
    const top = paidTop(fake, customerId);
    // No request that ends a plan was handed to this read.
    const outcome = await syncFromStripe({ ...fake.deps, ending: undefined }, customerId);
    expect(outcome).toMatchObject({ kind: "synced", liveCount: 2 });
    expect(row()).toMatchObject({ stripeSubscriptionId: top.id, paidTier: "high", paidAmountCents: 750, paidPlanCount: 2 });
    expect(cancels(fake)).toBe(0);
  });

  describe("no other plan is ever ended by a read", () => {
    type Account = ReturnType<typeof earlyAccount>;
    const SHAPES: [string, (account: Account) => void][] = [
      ["the lower plan has a paid bill", ({ fake, customerId }) => (waitingPlan(fake, customerId, "low", "month", { latest_invoice: paidInvoice(seconds(FAKE_START)) }), void paidTop(fake, customerId))],
      ["the lower plan's bill is named only by its id", ({ fake, customerId }) => (waitingPlan(fake, customerId, "low", "month", { latest_invoice: "in_fake_unread" }), void paidTop(fake, customerId))],
      [
        "the lower plan is at the usual price",
        ({ fake, customerId }) => {
          const lower = fake.stripe.addSubscription(customerId, { lookupKey: "low_month", billing_cycle_anchor: ANCHOR, latest_invoice: null });
          lower.items.data[0].current_period_end = ANCHOR;
          paidTop(fake, customerId);
        },
      ],
      ["the lower plan's first payment was set for after the free month", ({ fake, customerId }) => (waitingPlan(fake, customerId, "low", "month", { billing_cycle_anchor: ANCHOR + 3600 }), void paidTop(fake, customerId))],
      ["the lower plan was paid for the day it was bought", ({ fake, customerId }) => (fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" }), void paidTop(fake, customerId))],
      // The top plan must be PAID before the lower one is ended (32-CONTEXT D-14). Each of these is a top plan nobody is known to have paid for.
      ["the top plan waits for a first payment with no bill, as it was once sold", ({ fake, customerId }) => (waitingPlan(fake, customerId, "low"), void waitingPlan(fake, customerId, "high", "month", {}))],
      ["the top plan's bill is open", ({ fake, customerId }) => (waitingPlan(fake, customerId, "low"), void paidTop(fake, customerId, "month", { latest_invoice: { status: "open", created: seconds(FAKE_START) } }))],
      ["the top plan's bill is named only by its id", ({ fake, customerId }) => (waitingPlan(fake, customerId, "low"), void paidTop(fake, customerId, "year", { latest_invoice: "in_fake_unread" }))],
      ["the top plan has no bill at all", ({ fake, customerId }) => (waitingPlan(fake, customerId, "low"), void paidTop(fake, customerId, "month", { latest_invoice: null }))],
      ["the top plan is unpaid, in Stripe's own word", ({ fake, customerId }) => (waitingPlan(fake, customerId, "low"), void paidTop(fake, customerId, "month", { status: "unpaid", latest_invoice: { status: "open", created: seconds(FAKE_START) } }))],
      ["the paid plan beside it is not one of ours above it: a second lower plan, paid", ({ fake, customerId }) => (waitingPlan(fake, customerId, "low"), void fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_year" }))],
      ["the top plan's first payment was never finished", ({ fake, customerId }) => (waitingPlan(fake, customerId, "low"), void waitingPlan(fake, customerId, "high", "month", { status: "incomplete", latest_invoice: { status: "open", created: seconds(FAKE_START) } }))],
      ["the top plan's card has failed", ({ fake, customerId }) => (waitingPlan(fake, customerId, "low"), void waitingPlan(fake, customerId, "high", "month", { status: "past_due", latest_invoice: { status: "open", created: seconds(FAKE_START) } }))],
      ["two top plans", ({ fake, customerId }) => (paidTop(fake, customerId), void paidTop(fake, customerId, "year"))],
      ["two lower plans", ({ fake, customerId }) => (waitingPlan(fake, customerId, "low"), void waitingPlan(fake, customerId, "low", "year"))],
      ["three plans", ({ fake, customerId }) => (waitingPlan(fake, customerId, "low"), waitingPlan(fake, customerId, "low", "year"), void paidTop(fake, customerId))],
      ["the lower plan alone", ({ fake, customerId }) => void waitingPlan(fake, customerId, "low")],
      ["the top plan alone", ({ fake, customerId }) => void paidTop(fake, customerId)],
    ];

    it.each(SHAPES)("%s", async (_name, arrange) => {
      const account = earlyAccount();
      arrange(account);
      const before = account.fake.stripe.subscriptions.map((plan) => plan.status);
      await syncFromStripe(account.fake.deps, account.customerId);
      expect(cancels(account.fake)).toBe(0);
      expect(account.fake.stripe.subscriptions.map((plan) => plan.status)).toEqual(before);
      expect(account.fake.calls.filter((call) => call === "stripe.listSubscriptions")).toHaveLength(1);
    });

    it("an account that is not an early user's: the same two plans, and neither is ended", async () => {
      const { fake, customerId } = earlyAccount(null);
      waitingPlan(fake, customerId, "low");
      paidTop(fake, customerId);
      await syncFromStripe(fake.deps, customerId);
      expect(cancels(fake)).toBe(0);
    });

    it("the first payment's moment has come: neither is ended, a second before it the lower one still is", async () => {
      const late = earlyAccount();
      waitingPlan(late.fake, late.customerId, "low");
      paidTop(late.fake, late.customerId);
      late.fake.clock.set(ENDS);
      await syncFromStripe(late.fake.deps, late.customerId);
      expect(cancels(late.fake)).toBe(0);
      expect(late.row().paidPlanCount).toBe(2);

      const justBefore = earlyAccount();
      const lower = waitingPlan(justBefore.fake, justBefore.customerId, "low");
      paidTop(justBefore.fake, justBefore.customerId);
      justBefore.fake.clock.set(new Date(ENDS.getTime() - 1000));
      await syncFromStripe(justBefore.fake.deps, justBefore.customerId);
      expect(lower.status).toBe("canceled");
    });
  });

  // 30-REVIEW CR-01. The ending used to be caught and forgotten: the read answered as if it had worked, Stripe's
  // message was answered 200, and after the first payment's day both plans were charged for good.
  describe("the lower plan could not be ended (30-REVIEW CR-01)", () => {
    const NOT_ENDED_LINE = "billing: the lower plan that gives way to the top plan could not be ended; the next read tries again";
    const kindsTold = (fake: FakeBilling) => fake.notes.map((note) => note.change.kind);
    const twoPlansNotes = (fake: FakeBilling) => fake.notes.filter((note) => note.change.kind === "two-plans");
    /** A shaper who holds the lower plan, stored, and has just bought the top one. */
    async function boughtTheTopPlan() {
      const account = earlyAccount();
      const lower = waitingPlan(account.fake, account.customerId, "low");
      await syncFromStripe(account.fake.deps, account.customerId);
      const top = paidTop(account.fake, account.customerId);
      return { ...account, lower, top };
    }

    it("Stripe refuses the request and the plan is still live: both are stored as Stripe holds them, the founder is told, and the answer says the lower plan was not ended", async () => {
      const { fake, customerId, row, lower, top } = await boughtTheTopPlan();
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        fake.stripe.failNext("cancelSubscriptionNow", new Error("Stripe is not answering for cus_secret_name"));
        const outcome = await syncFromStripe(fake.deps, customerId);

        expect(lower.status).toBe("active");
        expect(outcome).toMatchObject({ kind: "synced", written: true, liveCount: 2, lowerPlanNotEnded: true });
        expect(row()).toMatchObject({ stripeSubscriptionId: top.id, paidTier: "high", paidAmountCents: 750, paidPlanCount: 2 });
        // A new plan when the lower one was bought, then the move up and the two plans, as before.
        expect(kindsTold(fake)).toEqual(["new-plan", "moved-up", "two-plans"]);
        // One fixed line, with nothing of what Stripe said in it.
        expect(logged.mock.calls).toEqual([[NOT_ENDED_LINE]]);
      } finally {
        logged.mockRestore();
      }
    });

    it("the founder's two-plans note then carries the day both plans will be charged: the lower plan's own first payment", async () => {
      const { fake, customerId } = await boughtTheTopPlan();
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        fake.stripe.failNext("cancelSubscriptionNow", new Error("refused"));
        await syncFromStripe(fake.deps, customerId);
        expect(twoPlansNotes(fake).map((note) => note.change)).toEqual([{ kind: "two-plans", tier: "high", interval: "month", lowerPlanChargesAt: new Date(ANCHOR * 1000) }]);
      } finally {
        logged.mockRestore();
      }
    });

    it("refused on every read: each answer says not ended, and the founder is told of the two plans once, never once per read", async () => {
      const { fake, customerId } = await boughtTheTopPlan();
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        for (let read = 0; read < 3; read += 1) {
          fake.clock.set(new Date(FAKE_START.getTime() + (read + 1) * 60_000));
          fake.stripe.failNext("cancelSubscriptionNow", new Error("refused"));
          expect(await syncFromStripe(fake.deps, customerId)).toMatchObject({ kind: "synced", liveCount: 2, lowerPlanNotEnded: true });
        }
        expect(cancels(fake)).toBe(3);
        expect(kindsTold(fake)).toEqual(["new-plan", "moved-up", "two-plans"]);
        expect(logged).toHaveBeenCalledTimes(3);
      } finally {
        logged.mockRestore();
      }
    });

    it("the read after a refusal ends it: one plan is stored, and that answer does not say not ended", async () => {
      const { fake, customerId, row, lower, top } = await boughtTheTopPlan();
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        fake.stripe.failNext("cancelSubscriptionNow", new Error("refused"));
        await syncFromStripe(fake.deps, customerId);
        fake.clock.set(new Date(FAKE_START.getTime() + 60_000));
        const outcome = await syncFromStripe(fake.deps, customerId);
        expect(lower.status).toBe("canceled");
        expect(outcome).toMatchObject({ kind: "synced", liveCount: 1 });
        expect(outcome).not.toHaveProperty("lowerPlanNotEnded");
        expect(row()).toMatchObject({ stripeSubscriptionId: top.id, paidTier: "high", paidPlanCount: 1 });
        expect(logged).toHaveBeenCalledTimes(1);
      } finally {
        logged.mockRestore();
      }
    });

    it("the request fails but the plan is gone by the list read after it: all is well, nothing is logged and nobody is told of two plans", async () => {
      const { fake, customerId, row, lower } = await boughtTheTopPlan();
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        // Stripe ended the plan and the answer was lost on the way back.
        const ending = {
          cancelSubscriptionNow: async (id: string) => {
            await fake.deps.ending!.cancelSubscriptionNow(id);
            throw new Error("the connection dropped");
          },
        };
        const outcome = await syncFromStripe({ ...fake.deps, ending }, customerId);
        expect(lower.status).toBe("canceled");
        expect(outcome).toMatchObject({ kind: "synced", liveCount: 1 });
        expect(outcome).not.toHaveProperty("lowerPlanNotEnded");
        expect(row().paidPlanCount).toBe(1);
        expect(twoPlansNotes(fake)).toEqual([]);
        expect(logged).not.toHaveBeenCalled();
      } finally {
        logged.mockRestore();
      }
    });

    it.each([
      ["answers that it ended the plan", true],
      ["answers that the plan had already ended", false],
    ])("the request %s but the plan is still live in the list read after it: that is not ended", async (_name, answer) => {
      const { fake, customerId, lower } = await boughtTheTopPlan();
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        const outcome = await syncFromStripe({ ...fake.deps, ending: { cancelSubscriptionNow: async () => answer } }, customerId);
        expect(lower.status).toBe("active");
        expect(outcome).toMatchObject({ kind: "synced", liveCount: 2, lowerPlanNotEnded: true });
        expect(twoPlansNotes(fake).map((note) => note.change.lowerPlanChargesAt)).toEqual([new Date(ANCHOR * 1000)]);
        expect(logged.mock.calls).toEqual([[NOT_ENDED_LINE]]);
      } finally {
        logged.mockRestore();
      }
    });

    it("the list read after the attempt is the one that is judged: it is asked for whether the request worked or not", async () => {
      const { fake, customerId } = await boughtTheTopPlan();
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        const from = fake.calls.length;
        fake.stripe.failNext("cancelSubscriptionNow", new Error("refused"));
        await syncFromStripe(fake.deps, customerId);
        expect(fake.calls.slice(from).filter((call) => /listSubscriptions|cancelSubscriptionNow|writePaidFacts/.test(call))).toEqual([
          "stripe.listSubscriptions",
          "stripe.cancelSubscriptionNow",
          "stripe.listSubscriptions",
          "store.writePaidFacts",
        ]);
      } finally {
        logged.mockRestore();
      }
    });

    it("a read that ends nothing never says so: two plans of any other shape, a read handed no way to end a plan, and one plan alone", async () => {
      // Two plans once the first payment's moment has come: no read ends either, and nothing was attempted.
      const late = earlyAccount();
      waitingPlan(late.fake, late.customerId, "low");
      paidTop(late.fake, late.customerId);
      late.fake.clock.set(ENDS);
      const afterTheDay = await syncFromStripe(late.fake.deps, late.customerId);
      expect(afterTheDay).toMatchObject({ kind: "synced", liveCount: 2 });
      expect(afterTheDay).not.toHaveProperty("lowerPlanNotEnded");
      // Neither plan has a paid bill yet, so no tier is stored: the note is the plain two-plans note, with no day on it.
      expect(twoPlansNotes(late.fake)).toHaveLength(1);
      expect(twoPlansNotes(late.fake)[0].change).not.toHaveProperty("lowerPlanChargesAt");

      const unarmed = earlyAccount();
      waitingPlan(unarmed.fake, unarmed.customerId, "low");
      paidTop(unarmed.fake, unarmed.customerId);
      const noWayToEnd = await syncFromStripe({ ...unarmed.fake.deps, ending: undefined }, unarmed.customerId);
      expect(noWayToEnd).not.toHaveProperty("lowerPlanNotEnded");
      expect(twoPlansNotes(unarmed.fake).map((note) => note.change)).toEqual([{ kind: "two-plans", tier: "high", interval: "month" }]);

      const alone = earlyAccount();
      waitingPlan(alone.fake, alone.customerId, "low");
      expect(await syncFromStripe(alone.fake.deps, alone.customerId)).not.toHaveProperty("lowerPlanNotEnded");
    });
  });

  it("the read's file ends a plan in one place, and never voids a bill or refunds anything", () => {
    const code = readFileSync(resolve(process.cwd(), "lib/billing/sync.ts"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
    expect(code.match(/cancelSubscriptionNow\(/g)).toHaveLength(1);
    expect(code).not.toMatch(/voidInvoice|refund|chargeOf|planOf\(/i);
  });
});

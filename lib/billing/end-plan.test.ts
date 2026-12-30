import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";
import { FAKE_PRODUCT, fakeBilling } from "./__fixtures__/fake-billing";
import { endPlanForOwner, endPlanOfCharge } from "./end-plan";
import { LIVE_STATUSES } from "./plan-state";
import { lookupKeyFor } from "./stripe-catalog";
import { planEndingStripeOn } from "./stripe-client";
import { syncFromStripe, type CheckoutParams } from "./sync";

/**
 * Ending a plan at once (Phase 29, plan 29-04, D-07; T-29-49). A charge refunded in full or disputed with the buyer's
 * bank ends the plan that charge paid for, and only that one. An account being deleted ends every plan it has.
 *
 * Nothing here reaches Stripe: the rules run against the pretend Stripe in `__fixtures__/fake-billing.ts`, and the
 * four real requests are checked against a pretend SDK client that records what it was asked.
 */

const USER = "user_test_shaper";

function account() {
  const fake = fakeBilling();
  const customerId = fake.stripe.addCustomer(USER);
  fake.store.addRow(USER, { stripeCustomerId: customerId });
  return { fake, customerId, row: () => fake.store.rows.get(USER)! };
}

/** What the two functions are handed: the sync's own dependencies and the four requests that end a plan. */
const ends = (fake: ReturnType<typeof fakeBilling>, previewDeployment = false) => ({ ...fake.deps, ending: fake.ending, previewDeployment });

/** Only what was asked of Stripe to end a plan, in order. */
const endingCalls = (calls: string[]) => calls.filter((call) => /chargeOf|subscriptionOfCharge|planOf|cancelSubscriptionNow/.test(call));

describe("endPlanOfCharge: the plan a charge paid for is ended, and only that one", () => {
  it("finds the plan the charge's own bill belongs to and cancels it at once", async () => {
    const { fake, customerId } = account();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan });

    expect(await endPlanOfCharge(ends(fake), charge)).toEqual({ outcome: "ended", planFound: true, subscriptionId: plan.id, tier: "low", interval: "month" });
    expect(plan.status).toBe("canceled");
    expect(plan.ended_at).not.toBeNull();
    expect(endingCalls(fake.calls)).toEqual(["stripe.subscriptionOfCharge", "stripe.planOf", "stripe.cancelSubscriptionNow"]);
  });

  it.each([...LIVE_STATUSES, "paused"] as string[])("a plan that is %s is ended", async (status) => {
    const { fake, customerId } = account();
    const plan = fake.stripe.addSubscription(customerId, { status });
    const charge = fake.stripe.addCharge(customerId, { subscription: plan });
    expect((await endPlanOfCharge(ends(fake), charge)).outcome).toBe("ended");
    expect(plan.status).toBe("canceled");
  });

  it("a charge with no payment behind it that Stripe can name is no plan's bill: nothing is asked and nothing ends", async () => {
    const { fake, customerId } = account();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: null, paymentIntent: null });
    expect(await endPlanOfCharge(ends(fake), charge)).toEqual({ outcome: "nothing-to-end", planFound: false, subscriptionId: null, tier: null, interval: null });
    expect(endingCalls(fake.calls)).toEqual([]);
    expect(plan.status).toBe("active");
  });

  it("a charge that is no plan's bill ends nothing, whatever plans the customer has", async () => {
    const { fake, customerId } = account();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: null });
    expect(await endPlanOfCharge(ends(fake), charge)).toEqual({ outcome: "nothing-to-end", planFound: false, subscriptionId: null, tier: null, interval: null });
    expect(endingCalls(fake.calls)).toEqual(["stripe.subscriptionOfCharge"]);
    expect(plan.status).toBe("active");
  });

  it.each([["canceled"], ["incomplete_expired"]])("a plan already %s counts as done: it is not cancelled again", async (status) => {
    const { fake, customerId } = account();
    const plan = fake.stripe.addSubscription(customerId, { status });
    const charge = fake.stripe.addCharge(customerId, { subscription: plan });
    expect(await endPlanOfCharge(ends(fake), charge)).toEqual({ outcome: "nothing-to-end", planFound: true, subscriptionId: plan.id, tier: "low", interval: "month" });
    expect(endingCalls(fake.calls)).toEqual(["stripe.subscriptionOfCharge", "stripe.planOf"]);
  });

  it("the same charge a second time finds nothing left to end", async () => {
    const { fake, customerId } = account();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan });
    expect((await endPlanOfCharge(ends(fake), charge)).outcome).toBe("ended");
    expect((await endPlanOfCharge(ends(fake), charge)).outcome).toBe("nothing-to-end");
  });

  it("a plan Stripe cannot show ends nothing, and is told apart from one that had already ended: no plan was found", async () => {
    const { fake, customerId } = account();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan });
    fake.stripe.subscriptions.length = 0;
    expect(await endPlanOfCharge(ends(fake), charge)).toEqual({ outcome: "nothing-to-end", planFound: false, subscriptionId: plan.id, tier: null, interval: null });
    expect(endingCalls(fake.calls)).toEqual(["stripe.subscriptionOfCharge", "stripe.planOf"]);
  });

  it("a plan that ended between the look and the cancel counts as done", async () => {
    const { fake, customerId } = account();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan });
    const cancel = fake.ending.cancelSubscriptionNow;
    const racing = {
      ...fake.ending,
      cancelSubscriptionNow: async (id: string) => {
        // Another delivery of the same message got there first.
        await cancel(id);
        return cancel(id);
      },
    };
    expect(await endPlanOfCharge({ ending: racing }, charge)).toEqual({ outcome: "nothing-to-end", planFound: true, subscriptionId: plan.id, tier: "low", interval: "month" });
  });

  it.each([["subscriptionOfCharge"], ["planOf"], ["cancelSubscriptionNow"]] as const)(
    "any other answer from Stripe (%s fails) is thrown, so the caller can ask for the message again",
    async (call) => {
      const { fake, customerId } = account();
      const plan = fake.stripe.addSubscription(customerId);
      const charge = fake.stripe.addCharge(customerId, { subscription: plan });
      fake.stripe.failNext(call, new Error("Stripe is down"));
      await expect(endPlanOfCharge(ends(fake), charge)).rejects.toThrow("Stripe is down");
    },
  );

  it("two live plans, one charge refunded: only that charge's plan is cancelled, and the account reads as the other's tier (T-29-49)", async () => {
    const { fake, customerId, row } = account();
    const kept = fake.stripe.addSubscription(customerId, { lookupKey: "low_month" });
    fake.clock.advance(60_000);
    const refunded = fake.stripe.addSubscription(customerId, { lookupKey: "high_month" });
    const charge = fake.stripe.addCharge(customerId, { subscription: refunded, refunded: true });
    await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ paidTier: "high", paidPlanCount: 2 });

    expect(await endPlanOfCharge(ends(fake), charge)).toEqual({ outcome: "ended", planFound: true, subscriptionId: refunded.id, tier: "high", interval: "month" });
    expect(refunded.status).toBe("canceled");
    expect(kept.status).toBe("active");
    expect(kept.ended_at).toBeNull();

    const after = await syncFromStripe(fake.deps, customerId);
    expect(row()).toMatchObject({ stripeSubscriptionId: kept.id, paidTier: "low", paidStatus: "active", paidPlanCount: 1 });
    expect(after.kind === "synced" && after.standing?.tier).toBe("low");
  });

  it("the other way round: the lower plan's charge refunded leaves the higher one in force", async () => {
    const { fake, customerId, row } = account();
    const refunded = fake.stripe.addSubscription(customerId, { lookupKey: "low_month" });
    const kept = fake.stripe.addSubscription(customerId, { lookupKey: "high_year" });
    const charge = fake.stripe.addCharge(customerId, { subscription: refunded, refunded: true });

    await endPlanOfCharge(ends(fake), charge);
    const after = await syncFromStripe(fake.deps, customerId);
    expect(kept.status).toBe("active");
    expect(row()).toMatchObject({ stripeSubscriptionId: kept.id, paidTier: "high", paidInterval: "year" });
    expect(after.kind === "synced" && after.standing?.tier).toBe("high");
  });

  it("another customer's plan is never touched", async () => {
    const { fake, customerId } = account();
    const other = fake.stripe.addCustomer("user_someone_else");
    const theirs = fake.stripe.addSubscription(other);
    const mine = fake.stripe.addSubscription(customerId);
    await endPlanOfCharge(ends(fake), fake.stripe.addCharge(customerId, { subscription: mine }));
    expect(theirs.status).toBe("active");
  });
});

describe("endPlanForOwner: an account that is going away ends everything it has at Stripe", () => {
  const checkoutFor = (customerId: string): CheckoutParams => ({
    mode: "subscription",
    managed_payments: { enabled: true },
    customer: customerId,
    client_reference_id: USER,
    line_items: [{ price: "price_fake_low_month", quantity: 1 }],
    metadata: {},
    subscription_data: { metadata: {} },
    success_url: "https://www.shaperassistant.com/pricing",
    cancel_url: "https://www.shaperassistant.com/pricing",
    expires_at: 0,
  });

  it("cancels every plan that has not ended and expires every open checkout", async () => {
    const { fake, customerId } = account();
    const first = fake.stripe.addSubscription(customerId);
    const second = fake.stripe.addSubscription(customerId, { lookupKey: "high_month", status: "past_due" });
    const ended = fake.stripe.addSubscription(customerId, { status: "canceled" });
    const open = await fake.deps.stripe.createCheckoutSession(checkoutFor(customerId), "key-one");
    fake.calls.length = 0;

    expect(await endPlanForOwner(ends(fake), USER)).toEqual({ kind: "done", plansEnded: 2, checkoutsExpired: 1 });
    expect(first.status).toBe("canceled");
    expect(second.status).toBe("canceled");
    expect(fake.stripe.sessions.find((session) => session.id === open.id)?.status).toBe("expired");
    // The plan that had already ended is not cancelled again.
    expect(fake.calls.filter((call) => call === "stripe.cancelSubscriptionNow")).toHaveLength(2);
    expect(ended.status).toBe("canceled");
  });

  // Plan 30-12 (D-24): proved, not changed. A plan bought in the free month has no bill until its first payment, and
  // the one request that ends a plan asks for no last bill and no part bill ("a plan is cancelled at once", below).
  it.each(["low", "high"] as const)("the %s plan bought in the free month and not yet charged is ended now like any other, with no bill made and nothing charged", async (tier) => {
    const { fake, customerId } = account();
    const firstPayment = Math.floor(fake.clock.peek().getTime() / 1000) + 20 * 24 * 60 * 60;
    const waiting = fake.stripe.addSubscription(customerId, { lookupKey: lookupKeyFor("founders", tier, "month"), billing_cycle_anchor: firstPayment, latest_invoice: null });
    fake.calls.length = 0;

    expect(await endPlanForOwner(ends(fake), USER)).toEqual({ kind: "done", plansEnded: 1, checkoutsExpired: 0 });
    expect(waiting.status).toBe("canceled");
    expect(waiting.ended_at).not.toBeNull();
    expect(waiting.latest_invoice).toBeNull();
    expect(fake.stripe.charges).toEqual([]);
    expect(endingCalls(fake.calls)).toEqual(["stripe.cancelSubscriptionNow"]);
  });

  it("checkouts are closed before plans are listed, so a plan paid for a moment earlier is still found and ended", async () => {
    const { fake, customerId } = account();
    fake.stripe.addSubscription(customerId);
    await fake.deps.stripe.createCheckoutSession(checkoutFor(customerId), "key-one");
    fake.calls.length = 0;
    await endPlanForOwner(ends(fake), USER);
    const order = fake.calls.filter((call) => /expireCheckoutSession|listSubscriptions/.test(call));
    expect(order).toEqual(["stripe.expireCheckoutSession", "stripe.listSubscriptions"]);
  });

  it("a checkout that can no longer be closed (paid or expired a moment ago) does not stop the rest", async () => {
    const { fake, customerId } = account();
    const plan = fake.stripe.addSubscription(customerId);
    await fake.deps.stripe.createCheckoutSession(checkoutFor(customerId), "key-one");
    fake.stripe.failNext("expireCheckoutSession", new Error("only an open checkout can be expired"));
    expect(await endPlanForOwner(ends(fake), USER)).toEqual({ kind: "done", plansEnded: 1, checkoutsExpired: 0 });
    expect(plan.status).toBe("canceled");
  });

  it("an account with no record, or with no customer at Stripe, has nothing to end and Stripe is not asked", async () => {
    const fake = fakeBilling();
    expect(await endPlanForOwner(ends(fake), USER)).toEqual({ kind: "no-customer" });
    fake.store.addRow(USER);
    expect(await endPlanForOwner(ends(fake), USER)).toEqual({ kind: "no-customer" });
    expect(fake.calls.filter((call) => call.startsWith("stripe."))).toEqual([]);
  });

  it("a customer Stripe no longer has counts as done, on a record that holds no live plan", async () => {
    const { fake, customerId } = account();
    fake.stripe.addSubscription(customerId);
    fake.stripe.loseCustomer(customerId);
    expect(await endPlanForOwner(ends(fake), USER)).toEqual({ kind: "done", plansEnded: 0, checkoutsExpired: 0 });
    expect(fake.calls).not.toContain("stripe.cancelSubscriptionNow");
    expect(fake.calls).not.toContain("stripe.openCheckoutSessions");
  });

  it.each([null, "canceled", "incomplete_expired", "paused"])("the same when the record's plan is %s: there is nothing that could still charge", async (paidStatus) => {
    const { fake, customerId, row } = account();
    row().paidStatus = paidStatus;
    fake.stripe.loseCustomer(customerId);
    expect(await endPlanForOwner(ends(fake), USER)).toEqual({ kind: "done", plansEnded: 0, checkoutsExpired: 0 });
  });

  // 29-REVIEW WR-01: "no such customer" is also what Stripe says to a key of the other kind.
  it.each([...LIVE_STATUSES])("Stripe does not know the customer and the record still says the plan is %s: refused, so the account is not closed", async (paidStatus) => {
    const { fake, customerId, row } = account();
    const plan = fake.stripe.addSubscription(customerId);
    row().paidStatus = paidStatus;
    fake.stripe.loseCustomer(customerId);
    await expect(endPlanForOwner(ends(fake), USER)).rejects.toThrow("plan not ended");
    expect(plan.status).toBe("active");
    expect(fake.calls).not.toContain("stripe.cancelSubscriptionNow");
  });

  it("what is thrown then names no account and no customer", async () => {
    const { fake, customerId, row } = account();
    row().paidStatus = "active";
    fake.stripe.loseCustomer(customerId);
    const thrown = await endPlanForOwner(ends(fake), USER).catch((error: unknown) => error);
    expect(String(thrown)).not.toContain(customerId);
    expect(String(thrown)).not.toContain(USER);
  });

  it("on a Preview deployment an account with a customer at Stripe is refused, and Stripe is never asked", async () => {
    const { fake, customerId } = account();
    const plan = fake.stripe.addSubscription(customerId);
    fake.calls.length = 0;
    await expect(endPlanForOwner(ends(fake, true), USER)).rejects.toThrow("plan not ended");
    expect(fake.calls.filter((call) => call.startsWith("stripe."))).toEqual([]);
    expect(plan.status).toBe("active");
  });

  it("on a Preview deployment an account with no customer at Stripe has nothing to end, as anywhere", async () => {
    const fake = fakeBilling();
    expect(await endPlanForOwner(ends(fake, true), USER)).toEqual({ kind: "no-customer" });
    fake.store.addRow(USER);
    expect(await endPlanForOwner(ends(fake, true), USER)).toEqual({ kind: "no-customer" });
  });

  it("another account's plans and checkouts are left alone", async () => {
    const { fake, customerId } = account();
    fake.stripe.addSubscription(customerId);
    const other = fake.stripe.addCustomer("user_someone_else");
    fake.store.addRow("user_someone_else", { stripeCustomerId: other });
    const theirs = fake.stripe.addSubscription(other);
    const theirCheckout = await fake.deps.stripe.createCheckoutSession(checkoutFor(other), "key-theirs");
    await endPlanForOwner(ends(fake), USER);
    expect(theirs.status).toBe("active");
    expect(fake.stripe.sessions.find((session) => session.id === theirCheckout.id)?.status).toBe("open");
  });

  it("a plan that could not be cancelled is thrown, so the caller knows it is not done", async () => {
    const { fake, customerId } = account();
    fake.stripe.addSubscription(customerId);
    fake.stripe.failNext("cancelSubscriptionNow", new Error("Stripe is down"));
    await expect(endPlanForOwner(ends(fake), USER)).rejects.toThrow("Stripe is down");
  });

  it("run a second time it finds nothing left", async () => {
    const { fake, customerId } = account();
    fake.stripe.addSubscription(customerId);
    await endPlanForOwner(ends(fake), USER);
    expect(await endPlanForOwner(ends(fake), USER)).toEqual({ kind: "done", plansEnded: 0, checkoutsExpired: 0 });
  });

  // Phase 30 (plan 30-03): the same road with an early user's half-price plan. No new code: the cases prove it. The
  // record itself (the launch moment and the stored price with it) is then deleted whole by the account's deletion,
  // which `lib/db/account-deletion.test.ts` holds.
  describe("an early user's account that is going away (Phase 30)", () => {
    const LAUNCH = new Date("2026-12-01T17:00:00.000Z");
    const HALF_PRICES = ["founders_low_month", "founders_low_year", "founders_high_month", "founders_high_year"] as const;

    it.each(HALF_PRICES)("a half-price plan on the price %s is ended at Stripe, so a deleted account is never charged again", async (lookupKey) => {
      const { fake, customerId, row } = account();
      row().foundingLaunchAt = LAUNCH;
      const plan = fake.stripe.addSubscription(customerId, { lookupKey });
      await syncFromStripe(fake.deps, customerId);
      expect(row().paidAmountCents).toBe(plan.items.data[0].price.unit_amount);
      fake.calls.length = 0;

      expect(await endPlanForOwner(ends(fake), USER)).toEqual({ kind: "done", plansEnded: 1, checkoutsExpired: 0 });
      expect(plan.status).toBe("canceled");
      expect(plan.ended_at).not.toBeNull();
      expect(fake.calls.filter((call) => call === "stripe.cancelSubscriptionNow")).toHaveLength(1);
    });

    it("ending it asks Stripe to cancel and nothing else: no refund, no charge, no change of price", async () => {
      const { fake, customerId, row } = account();
      row().foundingLaunchAt = LAUNCH;
      fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
      await syncFromStripe(fake.deps, customerId);
      fake.calls.length = 0;
      await endPlanForOwner(ends(fake), USER);
      const asked = fake.calls.filter((call) => call.startsWith("stripe."));
      const allowed = ["stripe.openCheckoutSessions", "stripe.listSubscriptions", "stripe.customerExists", "stripe.cancelSubscriptionNow", "stripe.expireCheckoutSession"];
      expect(asked.filter((call) => !allowed.includes(call))).toEqual([]);
      expect(asked.filter((call) => call === "stripe.cancelSubscriptionNow")).toHaveLength(1);
    });

    it("an early user with a plan with a payment owed, and one already set to stop: both are ended", async () => {
      for (const overrides of [{ status: "past_due" }, { cancel_at: Math.floor(LAUNCH.getTime() / 1000) + 90 * 24 * 60 * 60 }]) {
        const { fake, customerId, row } = account();
        row().foundingLaunchAt = LAUNCH;
        const plan = fake.stripe.addSubscription(customerId, { lookupKey: "founders_high_month", ...overrides });
        expect(await endPlanForOwner(ends(fake), USER)).toMatchObject({ kind: "done", plansEnded: 1 });
        expect(plan.status).toBe("canceled");
      }
    });

    it("an early user who never started a plan has nothing to end, and Stripe is not asked", async () => {
      const fake = fakeBilling();
      fake.store.addRow(USER, { foundingLaunchAt: LAUNCH });
      expect(await endPlanForOwner(ends(fake), USER)).toEqual({ kind: "no-customer" });
      expect(fake.calls.filter((call) => call.startsWith("stripe."))).toEqual([]);
    });

    it("ending the plan writes nothing to the record: the launch moment is left for the deletion to take with the row", async () => {
      const { fake, customerId, row } = account();
      row().foundingLaunchAt = LAUNCH;
      fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
      await endPlanForOwner(ends(fake), USER);
      expect(row().foundingLaunchAt).toBe(LAUNCH);
    });
  });
});

describe("the four real requests, against a pretend SDK client", () => {
  const missing = () => Object.assign(new Error("No such thing"), { type: "StripeInvalidRequestError", code: "resource_missing" });
  const down = () => Object.assign(new Error("Stripe is down"), { type: "StripeAPIError" });

  function pretendClient(parts: Record<string, unknown>) {
    return parts as unknown as Stripe;
  }

  it("a charge is read by its id and cut down to what the app reads", async () => {
    const retrieve = vi.fn(async () => ({
      id: "ch_test_1",
      customer: "cus_test_1",
      payment_intent: "pi_test_1",
      refunded: true,
      amount: 600,
      amount_refunded: 600,
      billing_details: { email: "shaper@example.com" },
    }));
    const ending = planEndingStripeOn(pretendClient({ charges: { retrieve } }));
    expect(await ending.chargeOf("ch_test_1")).toEqual({ id: "ch_test_1", customer: "cus_test_1", paymentIntent: "pi_test_1", refunded: true });
    expect(retrieve).toHaveBeenCalledExactlyOnceWith("ch_test_1");
  });

  it("a customer or a payment Stripe sent along whole is read by its id, and one that is missing is null", async () => {
    const whole = planEndingStripeOn(
      pretendClient({ charges: { retrieve: async () => ({ id: "ch_test_1", customer: { id: "cus_test_1" }, payment_intent: { id: "pi_test_1" }, refunded: false, amount: 600, amount_refunded: 0 }) } }),
    );
    expect(await whole.chargeOf("ch_test_1")).toMatchObject({ customer: "cus_test_1", paymentIntent: "pi_test_1", refunded: false });
    const bare = planEndingStripeOn(pretendClient({ charges: { retrieve: async () => ({ id: "ch_test_2", customer: null, payment_intent: null, refunded: false, amount: 600, amount_refunded: 0 }) } }));
    expect(await bare.chargeOf("ch_test_2")).toMatchObject({ customer: null, paymentIntent: null });
  });

  it("a charge Stripe does not have is null, and any other failure is thrown", async () => {
    expect(await planEndingStripeOn(pretendClient({ charges: { retrieve: async () => Promise.reject(missing()) } })).chargeOf("ch_none")).toBeNull();
    await expect(planEndingStripeOn(pretendClient({ charges: { retrieve: async () => Promise.reject(down()) } })).chargeOf("ch_test_1")).rejects.toThrow("Stripe is down");
  });

  it("the plan behind a payment is found through the bill that payment paid", async () => {
    const list = vi.fn(async () => ({
      data: [{ invoice: { id: "in_test_1", parent: { type: "subscription_details", subscription_details: { subscription: "sub_test_1" } } } }],
    }));
    const ending = planEndingStripeOn(pretendClient({ invoicePayments: { list } }));
    expect(await ending.subscriptionOfCharge("pi_test_1")).toBe("sub_test_1");
    expect(list).toHaveBeenCalledExactlyOnceWith({ payment: { type: "payment_intent", payment_intent: "pi_test_1" }, expand: ["data.invoice"], limit: 100 });
  });

  it.each([
    ["a plan Stripe sent along whole", [{ invoice: { id: "in_1", parent: { subscription_details: { subscription: { id: "sub_test_2" } } } } }], "sub_test_2"],
    ["no bill at all", [], null],
    ["a bill that is no plan's (a one-off)", [{ invoice: { id: "in_1", parent: null } }], null],
    ["a bill that was not sent along", [{ invoice: "in_1" }], null],
    ["a deleted bill", [{ invoice: { id: "in_1", deleted: true } }], null],
    ["the first bill a one-off and the second a plan's", [{ invoice: { id: "in_1", parent: null } }, { invoice: { id: "in_2", parent: { subscription_details: { subscription: "sub_test_3" } } } }], "sub_test_3"],
  ])("%s", async (_name, data, expected) => {
    const ending = planEndingStripeOn(pretendClient({ invoicePayments: { list: async () => ({ data }) } }));
    expect(await ending.subscriptionOfCharge("pi_test_1")).toBe(expected);
  });

  // 29-REVIEW WR-05. Every shape above was written by hand to suit the lookup. This one was not: the file is what
  // Stripe's sandbox really answered when asked for the bill a payment paid (API version as the app pins it), with
  // its ids replaced by made-up ones and nothing else changed. The real lookup is run over it.
  describe("the charge-to-plan lookup over Stripe's own answer (29-REVIEW WR-05)", () => {
    type Answer = { object: string; data: Record<string, unknown>[]; has_more: boolean; url: string };
    const real = (): Answer => JSON.parse(readFileSync(resolve(process.cwd(), "lib/billing/__fixtures__/invoice-payment-answer.json"), "utf8"));
    /** The real answer with one thing about its bill changed. */
    const withBill = (change: (bill: Record<string, unknown>) => unknown): Answer => {
      const answer = real();
      answer.data[0].invoice = change(answer.data[0].invoice as Record<string, unknown>);
      return answer;
    };
    const lookedUp = (answer: Answer) => planEndingStripeOn(pretendClient({ invoicePayments: { list: async () => answer } })).subscriptionOfCharge("pi_example_payment");

    it("the file is Stripe's list of invoice payments, one of them, with the bill sent along whole", () => {
      const answer = real();
      expect(answer).toMatchObject({ object: "list", has_more: false, url: "/v1/invoice_payments" });
      expect(answer.data).toHaveLength(1);
      expect(answer.data[0]).toMatchObject({
        object: "invoice_payment",
        status: "paid",
        payment: { type: "payment_intent", payment_intent: "pi_example_payment" },
        invoice: { object: "invoice", id: "in_example_bill", parent: { type: "subscription_details", subscription_details: { subscription: "sub_example_plan" } } },
      });
      // No real id is kept in it: every id is one of the made-up ones.
      const ids = readFileSync(resolve(process.cwd(), "lib/billing/__fixtures__/invoice-payment-answer.json"), "utf8").match(/"(?:inpay|pi|in|sub|cus|ch)_[^"]*"/g);
      expect(ids).toEqual(['"inpay_example_payment"', '"pi_example_payment"', '"in_example_bill"', '"sub_example_plan"']);
    });

    it("the real lookup finds the plan in it", async () => {
      expect(await lookedUp(real())).toBe("sub_example_plan");
    });

    it("the question the app asks names the payment the way Stripe's own answer does", async () => {
      const list = vi.fn(async () => real());
      await planEndingStripeOn(pretendClient({ invoicePayments: { list } })).subscriptionOfCharge("pi_example_payment");
      expect(list).toHaveBeenCalledExactlyOnceWith({ payment: real().data[0].payment, expand: ["data.invoice"], limit: 100 });
    });

    it.each<[string, () => Answer]>([
      ["Stripe lists no bill for the payment", () => ({ ...real(), data: [] })],
      ["the bill was not sent along whole, only its id", () => withBill((bill) => bill.id)],
      ["the bill has no parent: a one-off bill, no plan's", () => withBill((bill) => ({ ...bill, parent: null }))],
      ["the bill's parent is a quote, with no plan's details", () => withBill((bill) => ({ ...bill, parent: { type: "quote_details", quote_details: { quote: "qt_example_quote" }, subscription_details: null } }))],
      ["the plan's details name no plan", () => withBill((bill) => ({ ...bill, parent: { type: "subscription_details", quote_details: null, subscription_details: { metadata: {}, subscription: null } } }))],
      ["the bill was deleted", () => withBill((bill) => ({ id: bill.id, object: "invoice", deleted: true }))],
      ["the plan sits on the bill itself, where Stripe kept it before bills had a parent: that older shape is not read", () => withBill((bill) => ({ ...bill, parent: undefined, subscription: "sub_example_plan" }))],
    ])("the same answer, but %s: no plan is found", async (_name, answer) => {
      expect(await lookedUp(answer())).toBeNull();
    });

    it("a plan sent along whole in the same answer is read by its id", async () => {
      const whole = withBill((bill) => ({ ...bill, parent: { type: "subscription_details", quote_details: null, subscription_details: { metadata: {}, subscription: { id: "sub_example_plan", object: "subscription" } } } }));
      expect(await lookedUp(whole)).toBe("sub_example_plan");
    });

    it("a refund of that payment ends the plan the answer names, through the real lookup", async () => {
      const { fake, customerId, row } = account();
      const plan = fake.stripe.addSubscription(customerId, { id: "sub_example_plan" });
      await syncFromStripe(fake.deps, customerId);
      const lookup = planEndingStripeOn(pretendClient({ invoicePayments: { list: async () => real() } }));
      const ending = { ...fake.ending, subscriptionOfCharge: lookup.subscriptionOfCharge };
      const ended = await endPlanOfCharge({ ending }, { id: "ch_example_charge", customer: customerId, paymentIntent: "pi_example_payment", refunded: true });
      expect(ended).toMatchObject({ outcome: "ended", planFound: true, subscriptionId: plan.id });
      await syncFromStripe(fake.deps, customerId);
      expect(row()).toMatchObject({ paidStatus: "canceled", paidPlanCount: 0 });
    });
  });

  it("a plan is read by its id, cut down as the sync reads one; a plan Stripe does not have is null; any other failure is thrown", async () => {
    const retrieve = vi.fn(async () => ({
      id: "sub_test_1",
      status: "past_due",
      created: 1_800_000_000,
      cancel_at: null,
      cancel_at_period_end: false,
      canceled_at: null,
      ended_at: null,
      latest_invoice: "in_test_1",
      customer: "cus_test_1",
      items: { data: [{ current_period_start: 1_800_000_000, current_period_end: 1_802_592_000, price: { product: FAKE_PRODUCT.high, recurring: { interval: "year" } } }] },
    }));
    const plan = await planEndingStripeOn(pretendClient({ subscriptions: { retrieve } })).planOf("sub_test_1");
    expect(plan).toMatchObject({ id: "sub_test_1", status: "past_due", items: { data: [{ price: { product: FAKE_PRODUCT.high, recurring: { interval: "year" } } }] } });
    expect(plan).not.toHaveProperty("customer");
    expect(retrieve).toHaveBeenCalledExactlyOnceWith("sub_test_1");
    expect(await planEndingStripeOn(pretendClient({ subscriptions: { retrieve: async () => Promise.reject(missing()) } })).planOf("sub_none")).toBeNull();
    await expect(planEndingStripeOn(pretendClient({ subscriptions: { retrieve: async () => Promise.reject(down()) } })).planOf("sub_test_1")).rejects.toThrow("Stripe is down");
  });

  it("a plan is cancelled at once, with no part bill and no final bill", async () => {
    const cancel = vi.fn(async () => ({ id: "sub_test_1", status: "canceled" }));
    expect(await planEndingStripeOn(pretendClient({ subscriptions: { cancel } })).cancelSubscriptionNow("sub_test_1")).toBe(true);
    expect(cancel).toHaveBeenCalledExactlyOnceWith("sub_test_1", { prorate: false, invoice_now: false });
  });

  it("cancelling a plan Stripe no longer has answers false, and any other failure is thrown", async () => {
    expect(await planEndingStripeOn(pretendClient({ subscriptions: { cancel: async () => Promise.reject(missing()) } })).cancelSubscriptionNow("sub_none")).toBe(false);
    await expect(planEndingStripeOn(pretendClient({ subscriptions: { cancel: async () => Promise.reject(down()) } })).cancelSubscriptionNow("sub_test_1")).rejects.toThrow("Stripe is down");
  });

  it("there are exactly four, and none of them refunds, charges or changes a price", () => {
    expect(Object.keys(planEndingStripeOn(pretendClient({}))).sort()).toEqual(["cancelSubscriptionNow", "chargeOf", "planOf", "subscriptionOfCharge"]);
    const source = readFileSync(resolve(process.cwd(), "lib/billing/stripe-client.ts"), "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
    expect(code).not.toMatch(/\.refunds\b|\.charges\.(create|update|capture)|\.subscriptions\.(create|update)\b|\.disputes\b/);
  });
});

describe("the file itself", () => {
  const source = readFileSync(resolve(process.cwd(), "lib/billing/end-plan.ts"), "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");

  it("imports no SDK, no database connection and no framework: its Stripe requests arrive in deps", () => {
    const imports = [...code.matchAll(/\bfrom\s*["']([^"']+)["']/g)].map((found) => found[1]);
    expect(imports.filter((name) => !/^\.\/(sync|plan-state|stripe-catalog)$|^@\/lib\/db\/billing-writes$/.test(name))).toEqual([]);
    expect(code).not.toMatch(/process\.env|console\.|Date\.now\(\)|new Date\(\)/);
  });

  it("decides nothing about whether a refund was due: it reads no amount and no date", () => {
    expect(code).not.toMatch(/amountRefunded|\.amount\b|periodEnd|created/);
  });
});

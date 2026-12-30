import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";
import { STRIPE_KEY_ENV } from "./stripe-catalog";
import { LIVE_SITE_ENV, PREVIEW_ENV, billingStripeOn, describeStripeError, isPreviewDeployment, keyPlace, stripeForServer, subscriptionLike } from "./stripe-client";
import type { CheckoutParams } from "./sync";

/**
 * The one place the app holds Stripe's key (Phase 29, plan 29-01). Nothing here reaches Stripe: the key rules are
 * asked with made-up settings, and the seven requests are asked of a stand-in for the SDK's client.
 *
 * The keys below are made up, with words and hyphens in them, so nothing that scans for a real key can mistake one.
 */

const TEST_KEY = ["sk", "test", "made-up-for-a-unit-test"].join("_");
const LIVE_KEY = ["sk", "live", "made-up-for-a-unit-test"].join("_");
const RESTRICTED_TEST_KEY = ["rk", "test", "made-up-for-a-unit-test"].join("_");

describe("keyPlace: which key may be used where", () => {
  it.each([
    ["a live key on the live site", "live", "production", true],
    ["a live key on a preview build", "live", "preview", false],
    ["a live key on Vercel's development", "live", "development", false],
    ["a live key on a developer's machine", "live", undefined, false],
    ["a live key where the place is an empty text", "live", "", false],
    ["a live key where the place is spelled in capitals", "live", "Production", false],
    ["a test key on the live site", "test", "production", false],
    ["a test key on a preview build", "test", "preview", true],
    ["a test key on Vercel's development", "test", "development", true],
    ["a test key on a developer's machine", "test", undefined, true],
  ] as const)("%s: %s", (_name, mode, place, allowed) => {
    expect(keyPlace(mode, place)).toBe(allowed);
  });

  it("the live site is Vercel's production environment", () => {
    expect(LIVE_SITE_ENV).toBe("production");
  });
});

describe("stripeForServer: a client only where there is a key that may be used", () => {
  it("the key's setting is the one name the price list spells", () => {
    expect(STRIPE_KEY_ENV).toBe("STRIPE_SECRET_KEY");
  });

  it.each([
    ["no key set", {}],
    ["an empty key", { [STRIPE_KEY_ENV]: "" }],
    ["a key that is not a Stripe secret key", { [STRIPE_KEY_ENV]: "not-a-key-at-all" }],
    ["a publishable key", { [STRIPE_KEY_ENV]: ["pk", "test", "made-up-for-a-unit-test"].join("_") }],
    ["Vercel's blank for a Sensitive value", { [STRIPE_KEY_ENV]: "[SENSITIVE]" }],
    ["a live key on a preview build", { [STRIPE_KEY_ENV]: LIVE_KEY, VERCEL_ENV: "preview" }],
    ["a live key on a developer's machine", { [STRIPE_KEY_ENV]: LIVE_KEY }],
    ["a test key on the live site", { [STRIPE_KEY_ENV]: TEST_KEY, VERCEL_ENV: "production" }],
    ["a restricted test key on the live site", { [STRIPE_KEY_ENV]: RESTRICTED_TEST_KEY, VERCEL_ENV: "production" }],
  ])("%s: no client", (_name, settings) => {
    expect(stripeForServer(settings)).toBeNull();
  });

  it.each([
    ["a test key on a developer's machine", { [STRIPE_KEY_ENV]: TEST_KEY }, "test"],
    ["a test key on a preview build", { [STRIPE_KEY_ENV]: TEST_KEY, VERCEL_ENV: "preview" }, "test"],
    ["a restricted test key on a preview build", { [STRIPE_KEY_ENV]: RESTRICTED_TEST_KEY, VERCEL_ENV: "preview" }, "test"],
    ["a live key on the live site", { [STRIPE_KEY_ENV]: LIVE_KEY, VERCEL_ENV: "production" }, "live"],
  ] as const)("%s: a client, and nothing has been asked of Stripe to make it", (_name, settings, mode) => {
    const made = stripeForServer(settings);
    expect(made?.mode).toBe(mode);
    expect(Object.keys(made!.stripe).sort()).toEqual(
      ["activePrices", "createCheckoutSession", "createCustomer", "customerExists", "expireCheckoutSession", "listSubscriptions", "openCheckoutSessions"],
    );
  });

  it("what it answers holds the mode and the seven requests, and the key is nowhere in it", () => {
    const made = stripeForServer({ [STRIPE_KEY_ENV]: TEST_KEY })!;
    expect(Object.keys(made).sort()).toEqual(["mode", "stripe"]);
    expect(JSON.stringify(made)).not.toContain("made-up-for-a-unit-test");
  });
});

describe("describeStripeError: what may be logged about a failure", () => {
  it("the kind of error and Stripe's short code, and never its message", () => {
    const error = Object.assign(new Error(`No such customer: cus_123, key ${TEST_KEY}`), { type: "StripeInvalidRequestError", code: "resource_missing" });
    expect(describeStripeError(error)).toBe("StripeInvalidRequestError resource_missing");
  });

  it("an error with no kind or code is just an error", () => {
    expect(describeStripeError(new Error("anything at all"))).toBe("Error");
    expect(describeStripeError({ type: 7, code: {} })).toBe("Error");
  });

  it("anything shaped like a key is struck out, wherever it turns up", () => {
    expect(describeStripeError({ type: `Bad ${LIVE_KEY}`, code: TEST_KEY })).not.toMatch(/made-up|sk_/);
    expect(describeStripeError({ type: `Bad ${LIVE_KEY}`, code: TEST_KEY })).toContain("<key>");
  });

  it.each([[null], [undefined], ["a text"], [42]])("a thrown value that is not an object (%s) says so and nothing more", (thrown) => {
    expect(describeStripeError(thrown)).toBe("an error that is not an object");
  });
});

/** A stand-in for the SDK's client: each request is recorded and answers what the test hands it. */
function sdk() {
  const calls = {
    subscriptionsList: vi.fn(),
    customersRetrieve: vi.fn(),
    customersCreate: vi.fn(),
    pricesList: vi.fn(),
    sessionsCreate: vi.fn(),
    sessionsList: vi.fn(),
    sessionsExpire: vi.fn(),
  };
  const client = {
    subscriptions: { list: calls.subscriptionsList },
    customers: { retrieve: calls.customersRetrieve, create: calls.customersCreate },
    prices: { list: calls.pricesList },
    checkout: { sessions: { create: calls.sessionsCreate, list: calls.sessionsList, expire: calls.sessionsExpire } },
  };
  return { calls, stripe: billingStripeOn(client as unknown as Stripe) };
}

const missing = () => Object.assign(new Error("No such customer"), { type: "StripeInvalidRequestError", code: "resource_missing" });
const down = () => Object.assign(new Error("Stripe is down"), { type: "StripeAPIError" });

/** One of the SDK's subscriptions, with more on it than the app reads. */
function sdkSubscription(overrides: Record<string, unknown> = {}) {
  return {
    id: "sub_test",
    object: "subscription",
    status: "active",
    created: 1_800_000_000,
    cancel_at: null,
    cancel_at_period_end: false,
    canceled_at: null,
    ended_at: null,
    billing_cycle_anchor: 1_800_000_000,
    customer: "cus_test",
    default_payment_method: "pm_never_read",
    latest_invoice: { id: "in_test", status: "paid", created: 1_800_000_001, amount_paid: 600, hosted_invoice_url: "https://invoice.example/never-read" },
    items: {
      data: [
        {
          id: "si_test",
          current_period_start: 1_800_000_000,
          current_period_end: 1_802_592_000,
          price: { id: "price_test", product: "shaper_low", recurring: { interval: "month", interval_count: 1 }, lookup_key: null, unit_amount: 311, currency: "usd", nickname: "never read" },
        },
      ],
    },
    ...overrides,
  } as unknown as Stripe.Subscription;
}

describe("the seven requests, as the SDK is asked them", () => {
  it("a customer's plans: every status, the latest invoice sent along", async () => {
    const { calls, stripe } = sdk();
    calls.subscriptionsList.mockResolvedValue({ data: [sdkSubscription()] });
    const plans = await stripe.listSubscriptions("cus_test");
    expect(calls.subscriptionsList).toHaveBeenCalledWith({ customer: "cus_test", status: "all", expand: ["data.latest_invoice"], limit: 100 });
    expect(plans).toEqual([
      {
        id: "sub_test",
        status: "active",
        created: 1_800_000_000,
        cancel_at: null,
        cancel_at_period_end: false,
        canceled_at: null,
        ended_at: null,
        // The moment billing is counted from rides along (plan 30-11): a plan bought in the free month is known by it.
        billing_cycle_anchor: 1_800_000_000,
        latest_invoice: { status: "paid", created: 1_800_000_001 },
        // The price's own id and what it charges ride along (Phase 30): the figure a plan really charges is Stripe's.
        items: { data: [{ current_period_start: 1_800_000_000, current_period_end: 1_802_592_000, price: { id: "price_test", unit_amount: 311, product: "shaper_low", recurring: { interval: "month" } } }] },
      },
    ]);
  });

  it("the moment a plan's billing is counted from is handed over as Stripe gives it, and anything that is not a number is none", async () => {
    const { calls, stripe } = sdk();
    calls.subscriptionsList.mockResolvedValue({
      data: [sdkSubscription({ billing_cycle_anchor: 1_802_000_000 }), sdkSubscription({ billing_cycle_anchor: undefined }), sdkSubscription({ billing_cycle_anchor: "1802000000" })],
    });
    expect((await stripe.listSubscriptions("cus_test")).map((plan) => plan.billing_cycle_anchor)).toEqual([1_802_000_000, null, null]);
  });

  it("a customer Stripe no longer has is a customer with no plans, and any other failure is the caller's", async () => {
    const { calls, stripe } = sdk();
    calls.subscriptionsList.mockRejectedValueOnce(missing());
    expect(await stripe.listSubscriptions("cus_gone")).toEqual([]);
    calls.subscriptionsList.mockRejectedValueOnce(down());
    await expect(stripe.listSubscriptions("cus_test")).rejects.toThrow("Stripe is down");
  });

  it("whether a customer exists: yes for one Stripe has, no for one it deleted or never had", async () => {
    const { calls, stripe } = sdk();
    calls.customersRetrieve.mockResolvedValueOnce({ id: "cus_test" });
    expect(await stripe.customerExists("cus_test")).toBe(true);
    expect(calls.customersRetrieve).toHaveBeenCalledWith("cus_test");
    calls.customersRetrieve.mockResolvedValueOnce({ id: "cus_test", deleted: true });
    expect(await stripe.customerExists("cus_test")).toBe(false);
    calls.customersRetrieve.mockRejectedValueOnce(missing());
    expect(await stripe.customerExists("cus_never")).toBe(false);
    calls.customersRetrieve.mockRejectedValueOnce(down());
    await expect(stripe.customerExists("cus_test")).rejects.toThrow("Stripe is down");
  });

  it("a new customer carries the account's id and nothing else about the shaper, under the idempotency key handed in", async () => {
    const { calls, stripe } = sdk();
    calls.customersCreate.mockResolvedValue({ id: "cus_new" });
    expect(await stripe.createCustomer("user_test", "customer:user_test")).toBe("cus_new");
    expect(calls.customersCreate).toHaveBeenCalledWith({ metadata: { clerk_user_id: "user_test" } }, { idempotencyKey: "customer:user_test" });
  });

  it("a price is asked for by its lookup key, active ones only", async () => {
    const { calls, stripe } = sdk();
    calls.pricesList.mockResolvedValue({
      data: [{ id: "price_test", active: true, currency: "usd", unit_amount: 600, product: { id: "shaper_low", name: "never read" }, recurring: { interval: "month" }, lookup_key: "low_month" }],
    });
    expect(await stripe.activePrices("low_month")).toEqual([{ id: "price_test", active: true, currency: "usd", unit_amount: 600, product: "shaper_low", interval: "month" }]);
    expect(calls.pricesList).toHaveBeenCalledWith({ lookup_keys: ["low_month"], active: true, limit: 100 });
  });

  it("a price charged once has no interval", async () => {
    const { calls, stripe } = sdk();
    calls.pricesList.mockResolvedValue({ data: [{ id: "price_once", active: true, currency: "usd", unit_amount: 600, product: "shaper_low", recurring: null }] });
    expect((await stripe.activePrices("low_month"))[0].interval).toBeNull();
  });

  it("a checkout is asked for with the request as built and the idempotency key handed in", async () => {
    const { calls, stripe } = sdk();
    const params = { mode: "subscription", customer: "cus_test" } as unknown as CheckoutParams;
    calls.sessionsCreate.mockResolvedValue({ id: "cs_test", url: "https://checkout.stripe.example/cs_test", created: 1_800_000_000, payment_status: "unpaid" });
    expect(await stripe.createCheckoutSession(params, "checkout:consent-id")).toEqual({ id: "cs_test", url: "https://checkout.stripe.example/cs_test", created: 1_800_000_000 });
    expect(calls.sessionsCreate).toHaveBeenCalledWith(params, { idempotencyKey: "checkout:consent-id" });
  });

  it("a customer's open checkouts, and closing one", async () => {
    const { calls, stripe } = sdk();
    calls.sessionsList.mockResolvedValue({ data: [{ id: "cs_open", url: null, created: 1_800_000_000 }] });
    expect(await stripe.openCheckoutSessions("cus_test")).toEqual([{ id: "cs_open", url: null, created: 1_800_000_000 }]);
    expect(calls.sessionsList).toHaveBeenCalledWith({ customer: "cus_test", status: "open", limit: 100 });
    calls.sessionsExpire.mockResolvedValue({ id: "cs_open", status: "expired" });
    expect(await stripe.expireCheckoutSession("cs_open")).toBeUndefined();
    expect(calls.sessionsExpire).toHaveBeenCalledWith("cs_open");
  });
});

describe("subscriptionLike: one of the SDK's subscriptions, cut down to what the app reads", () => {
  it("an invoice Stripe did not send along stays its id alone, and none stays none", () => {
    expect(subscriptionLike(sdkSubscription({ latest_invoice: "in_test" })).latest_invoice).toBe("in_test");
    expect(subscriptionLike(sdkSubscription({ latest_invoice: null })).latest_invoice).toBeNull();
  });

  it("a product Stripe sent along whole is read by its id", () => {
    const whole = sdkSubscription();
    (whole.items.data[0].price as unknown as { product: unknown }).product = { id: "shaper_high", name: "never read" };
    expect(subscriptionLike(whole).items.data[0].price.product).toBe("shaper_high");
  });

  it("a plan that is ending carries both of Stripe's ways of saying so", () => {
    const ending = subscriptionLike(sdkSubscription({ cancel_at: 1_802_592_000, cancel_at_period_end: true, canceled_at: 1_800_100_000 }));
    expect(ending).toMatchObject({ cancel_at: 1_802_592_000, cancel_at_period_end: true, canceled_at: 1_800_100_000, ended_at: null });
  });

  it("nothing about the card, the invoice's address or the customer rides along", () => {
    expect(JSON.stringify(subscriptionLike(sdkSubscription()))).not.toMatch(/pm_never_read|never-read|cus_test|amount_paid/);
  });

  // Phase 30 (plan 30-03): what a plan really charges is read from the price on the plan, so an early user's half
  // price is stored and shown as it is.
  it("each item's price carries its own id and what it charges, and nothing else of the price", () => {
    const [item] = subscriptionLike(sdkSubscription()).items.data;
    expect(item.price).toEqual({ id: "price_test", unit_amount: 311, product: "shaper_low", recurring: { interval: "month" } });
  });

  it("a price with no single figure (one charged by tiers, say) reads as no figure, never as nothing at all", () => {
    for (const unitAmount of [null, undefined]) {
      const tiered = sdkSubscription();
      (tiered.items.data[0].price as unknown as { unit_amount: unknown }).unit_amount = unitAmount;
      expect(subscriptionLike(tiered).items.data[0].price.unit_amount, String(unitAmount)).toBeNull();
    }
  });
});

describe("isPreviewDeployment: where an account with a customer at Stripe is never deleted (29-REVIEW WR-01)", () => {
  it("is Vercel's own word for a Preview, and nothing else", () => {
    expect(PREVIEW_ENV).toBe("preview");
    expect(isPreviewDeployment({ VERCEL_ENV: "preview" })).toBe(true);
    for (const place of ["production", "development", "", "Preview", undefined]) expect(isPreviewDeployment({ VERCEL_ENV: place }), String(place)).toBe(false);
  });
});

describe("the file itself", () => {
  const source = readFileSync(resolve(process.cwd(), "lib/billing/stripe-client.ts"), "utf8");
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");

  it("passes no API version: the SDK's own pinned version is the contract", () => {
    expect(code).toMatch(/new Stripe\(key\)/);
    expect(code).not.toMatch(/apiVersion/);
  });

  it("never logs anything, so it can never log the key", () => {
    expect(code).not.toMatch(/console\./);
  });

  it("reads the key by the one name the price list spells, and names no other setting but where it is running", () => {
    expect(code).toMatch(/settings\[STRIPE_KEY_ENV\]/);
    expect(code).not.toContain("STRIPE_SECRET_KEY");
    expect([...code.matchAll(/settings\.(\w+)/g)].map((found) => found[1])).toEqual(["VERCEL_ENV"]);
    expect([...code.matchAll(/process\.env\b(\.\w+|\[)?/g)].map((found) => found[0])).toEqual(["process.env"]);
  });
});

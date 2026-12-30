import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { dollars, isCatalogueLookupKey, isFoundersLookupKey, LOOKUP_KEYS, PRICES, STRIPE_TAX_BEHAVIOR, STRIPE_TAX_CODE } from "./stripe-catalog";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { buildCheckoutParams } from "./checkout";
import { FIRST_PAYMENT_LEAD_MS, firstPaymentLaterAt, firstPaymentSeconds } from "./first-payment";
import { offeredLookupKey } from "./founders-guard";
import { MOVE_UP_SETUP_NAMES, PORTAL_SETUP_NAMES, RETIRED_PORTAL_MARKS } from "./portal-configs";
import {
  type CheckoutPath,
  type ObservedBill,
  type ObservedBillCharge,
  type ObservedCharge,
  type ObservedCheckout,
  type ObservedInvoicePayment,
  type ObservedSubscription,
  type TestCase,
  bankCheckLine,
  buildTestCheckoutParams,
  cardInGroups,
  CHECKOUT_PATHS,
  chooseRenew,
  DEFAULT_FIRST_PAYMENT_MINUTES,
  EARLY_USER_CASE,
  firstPaymentLines,
  firstPaymentMomentIn,
  LEAST_FIRST_PAYMENT_MINUTES,
  MOST_FIRST_PAYMENT_MINUTES,
  classifyCheckoutRefusal,
  ENDED_PLAN_STATUSES,
  MANAGED_PAYMENTS_UNSUPPORTED_PARAMS,
  money,
  onePlanOf,
  OPTIONAL_CHECKOUT_PARAMS,
  optionalParamsIn,
  ownChargeOf,
  ownPaymentOf,
  PORTAL_FLOWS,
  readTestCommand,
  refusedParamsIn,
  RENEW_BEHAVIOURS,
  RENEW_LEAST_CENTS,
  renewOutcomeLines,
  renewPreviewParams,
  subscriptionLines,
  summariseCheckout,
  summariseSubscription,
  TAX_STAND_IN,
  TEST_CANCEL_URL,
  TEST_CARD_NOTE,
  TEST_CASES,
  TEST_COMMANDS,
  TEST_PORTAL_RETURN_URL,
  RETIRED_TEST_SETUPS,
  TEST_PORTAL_SETUPS,
  TEST_SUCCESS_URL,
  testCaseAddressLine,
  yearlyKeyFor,
} from "./test-checkout";

/**
 * Phase 24: the four test checkouts, the two ways to make one, the tool's command reader and the sums it reads back. All
 * of it is data and pure functions, so it is proven here with no Stripe account; the real run is plans 24-05 and 24-06.
 */

const PRICE_ID = "price_x1";

function caseOf(id: string): TestCase {
  const found = TEST_CASES.find((testCase) => testCase.id === id);
  if (!found) throw new Error(`no test case ${id}`);
  return found;
}

/** The early-user case's first payment in these tests, in the whole seconds Stripe counts in. */
const ANCHOR = 1_800_012_000;

/**
 * One test checkout, built the only way each case can be (plan 30-12, D-24): the early-user case with the moment of its
 * first payment, every other case with none.
 */
function build(input: Parameters<typeof buildTestCheckoutParams>[0]) {
  return buildTestCheckoutParams(input.testCase.id === EARLY_USER_CASE ? { firstPaymentSeconds: ANCHOR, ...input } : input);
}

/** Every case with each path: eight pairs. */
const PAIRS = TEST_CASES.flatMap((testCase) => CHECKOUT_PATHS.map((path) => ({ id: testCase.id, path, testCase })));

/** Every key name in an object, at any depth, lists included. */
function keysAtAnyDepth(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysAtAnyDepth);
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, inner]) => [key, ...keysAtAnyDepth(inner)]);
}

/** The reason of a refusal, or a failure when the command was accepted. */
function refusal(args: string[]): string {
  const answer = readTestCommand(args);
  if (answer.status !== "refused") throw new Error(`accepted: ${JSON.stringify(answer)}`);
  return answer.reason;
}

describe("the four test cases", () => {
  it("are exactly A ca, B uk, C eu and D founders, each at its own price", () => {
    expect(TEST_CASES.map((testCase) => [testCase.letter, testCase.id, testCase.lookupKey])).toEqual([
      ["A", "ca", "low_month"],
      ["B", "uk", "low_year"],
      ["C", "eu", "high_month"],
      ["D", "founders", "founders_low_month"],
    ]);
  });

  it("every case's lookup key is a catalogue key; D's is a founders' key and the other three are not", () => {
    for (const testCase of TEST_CASES) expect(isCatalogueLookupKey(testCase.lookupKey)).toBe(true);
    expect(TEST_CASES.map((testCase) => isFoundersLookupKey(testCase.lookupKey))).toEqual([false, false, false, true]);
  });

  it("A, B and C are what an account with no founders' offer is offered; D is what a founding shaper is offered (D-09, D-11)", () => {
    const tierAndPeriod = (testCase: TestCase) => {
      const price = PRICES.find((entry) => entry.lookupKey === testCase.lookupKey);
      return { tier: price?.tier, interval: price?.interval };
    };
    for (const id of ["ca", "uk", "eu"]) {
      const testCase = caseOf(id);
      expect(offeredLookupKey({ foundersOffer: "none", ...tierAndPeriod(testCase) })).toEqual({
        status: "ok",
        lookupKey: testCase.lookupKey,
      });
    }
    // Plan 30-04: there is one founders' offer now. The old one-tier offer was walked here too, and is refused.
    const founders = caseOf("founders");
    expect(offeredLookupKey({ foundersOffer: "low-and-high", ...tierAndPeriod(founders) })).toEqual({
      status: "ok",
      lookupKey: "founders_low_month",
    });
    expect(offeredLookupKey({ foundersOffer: "low-only", ...tierAndPeriod(founders) }).status).toBe("refused");
  });

  it("carry the labels, emails, cards and addresses on the founder's checklist", () => {
    expect(caseOf("ca")).toEqual({
      id: "ca",
      letter: "A",
      lookupKey: "low_month",
      label: "GOOD monthly, $6.00",
      email: "shaper-ca@example.com",
      cardNumber: "4242424242424242",
      buyerCountry: "United States",
      address: { line1: "510 Townsend St", city: "San Francisco", state: "CA", postalCode: "94103", country: "US" },
      expect: "tax $0.00 today (California taxes this software from 2027-01-01)",
    });
    expect(caseOf("uk")).toEqual({
      id: "uk",
      letter: "B",
      lookupKey: "low_year",
      label: "GOOD yearly, $48.00",
      email: "shaper-uk@example.com",
      cardNumber: "4000002760003184",
      buyerCountry: "United Kingdom",
      address: { line1: "10 Downing Street", city: "London", state: null, postalCode: "SW1A 2AA", country: "GB" },
      expect: "VAT 20% added, and the bank's extra check",
    });
    expect(caseOf("eu")).toEqual({
      id: "eu",
      letter: "C",
      lookupKey: "high_month",
      label: "EPIC monthly, $15.00",
      email: "shaper-de@example.com",
      cardNumber: "4000000000003220",
      buyerCountry: "Germany",
      address: { line1: "Unter den Linden 77", city: "Berlin", state: null, postalCode: "10117", country: "DE" },
      expect: "German VAT added (19% expected; the figure read back is the record), and the bank's extra check",
    });
    expect(caseOf("founders")).toEqual({
      id: "founders",
      letter: "D",
      lookupKey: "founders_low_month",
      label: "Founders' GOOD monthly, $3.00",
      email: "founding-shaper@example.com",
      cardNumber: "4242424242424242",
      buyerCountry: "United States",
      address: { line1: "510 Townsend St", city: "San Francisco", state: "CA", postalCode: "94103", country: "US" },
      // Plan 30-12 (D-24): the case paid at once, as "start paying now". A plan bought in the free month waits now.
      expect: "Stripe's page should say $0.00 due today, then $3.00 starting on the first payment's date (D-24)",
    });
  });

  it("each address reads on one line exactly as the founder's checklist writes it", () => {
    expect(testCaseAddressLine(caseOf("ca"))).toBe("510 Townsend St, San Francisco, CA 94103, United States");
    expect(testCaseAddressLine(caseOf("uk"))).toBe("10 Downing Street, London, SW1A 2AA, United Kingdom");
    expect(testCaseAddressLine(caseOf("eu"))).toBe("Unter den Linden 77, 10117 Berlin, Germany");
    expect(testCaseAddressLine(caseOf("founders"))).toBe("510 Townsend St, San Francisco, CA 94103, United States");
  });

  it("each card reads in groups of four exactly as the founder's checklist writes it", () => {
    expect(TEST_CASES.map((testCase) => cardInGroups(testCase.cardNumber))).toEqual([
      "4242 4242 4242 4242",
      "4000 0027 6000 3184",
      "4000 0000 0000 3220",
      "4242 4242 4242 4242",
    ]);
  });

  it("each label is built from the tier table's name and the catalogue's price, with nothing typed (Phase 27, D-02)", () => {
    for (const testCase of TEST_CASES) {
      const price = PRICES.find((entry) => entry.lookupKey === testCase.lookupKey);
      if (!price) throw new Error(`no catalogue price for ${testCase.lookupKey}`);
      const lead = price.set === "founders" ? "Founders' " : "";
      const period = price.interval === "year" ? "yearly" : "monthly";
      expect(testCase.label).toBe(`${lead}${TIER_NAMES[price.tier]} ${period}, ${dollars(price.cents)}`);
    }
    const source = readFileSync(fileURLToPath(new URL("./test-checkout.ts", import.meta.url)), "utf8");
    expect(source).not.toMatch(/label:\s*["'`]/);
    expect(source).toMatch(/label:\s*testCaseLabel\(/);
  });

  it("the founding shaper's line quotes the founders' price from the catalogue, so that figure is typed in one file", () => {
    const founders = PRICES.find((entry) => entry.lookupKey === "founders_low_month");
    // Plan 30-12 (D-24): the line led with the price, which was charged at once. Nothing is due today now.
    const line = TEST_CASES.find((testCase) => testCase.id === "founders")?.expect ?? "";
    expect(line.startsWith("Stripe's page should say $0.00 due today, ")).toBe(true);
    expect(line).toContain(`then ${dollars(founders?.cents ?? 0)} starting on the first payment's date`);
    expect(line).not.toContain("start paying now");
  });

  it("each label quotes the catalogue's own price for its lookup key", () => {
    for (const testCase of TEST_CASES) {
      const price = PRICES.find((entry) => entry.lookupKey === testCase.lookupKey);
      expect(testCase.label).toContain(`$${((price?.cents ?? 0) / 100).toFixed(2)}`);
      expect(testCase.label).toContain(price?.interval === "year" ? "yearly" : "monthly");
    }
  });

  it("every test buyer is an example.com address, so no real person is ever written into Stripe (T-24-14)", () => {
    for (const testCase of TEST_CASES) expect(testCase.email).toMatch(/^[a-z-]+@example\.com$/);
  });

  it("the note for every card gives the expiry, the CVC and the name", () => {
    expect(TEST_CARD_NOTE).toContain("CVC 123");
    expect(TEST_CARD_NOTE).toContain("Test Shaper");
    expect(TEST_CARD_NOTE).toContain("future expiry");
  });

  it("a finished test lands on the site's own home page, which ignores the query", () => {
    expect(TEST_SUCCESS_URL).toBe("https://www.shaperassistant.com/?stripe-test=paid");
    expect(TEST_CANCEL_URL).toBe("https://www.shaperassistant.com/?stripe-test=cancelled");
    expect(TEST_PORTAL_RETURN_URL).toBe("https://www.shaperassistant.com/?stripe-test=portal");
  });
});

describe("the two ways to check out (D-21)", () => {
  it("there are two paths: managed and stand-in", () => {
    expect(CHECKOUT_PATHS).toEqual(["managed", "stand-in"]);
  });

  it.each(TEST_CASES.map((testCase) => [testCase.id, testCase] as const))(
    "case %s on the managed path: a subscription, one item, Managed Payments on, and no automatic tax",
    (_id, testCase) => {
      const params = build({ testCase, path: "managed", priceId: PRICE_ID });
      expect(params.mode).toBe("subscription");
      expect(params.line_items).toEqual([{ price: PRICE_ID, quantity: 1 }]);
      expect(params.managed_payments).toEqual({ enabled: true });
      expect(params.success_url).toBe(TEST_SUCCESS_URL);
      expect(params.cancel_url).toBe(TEST_CANCEL_URL);
      expect("automatic_tax" in params).toBe(false);
      expect("billing_address_collection" in params).toBe(false);
      expect(refusedParamsIn(params)).toEqual([]);
    },
  );

  it.each(TEST_CASES.map((testCase) => [testCase.id, testCase] as const))(
    "case %s on the stand-in path: automatic tax on, a required billing address, and no Managed Payments",
    (_id, testCase) => {
      const params = build({ testCase, path: "stand-in", priceId: PRICE_ID });
      expect(params.mode).toBe("subscription");
      expect(params.line_items).toEqual([{ price: PRICE_ID, quantity: 1 }]);
      expect(params.automatic_tax).toEqual({ enabled: true });
      expect(params.billing_address_collection).toBe("required");
      expect(params.success_url).toBe(TEST_SUCCESS_URL);
      expect(params.cancel_url).toBe(TEST_CANCEL_URL);
      expect("managed_payments" in params).toBe(false);
      // The stand-in carries a parameter Managed Payments refuses, so it can never be mistaken for the real thing.
      expect(refusedParamsIn(params)).toEqual(["automatic_tax"]);
    },
  );

  it("all eight case-and-path pairs are built, and none carries a trial of any kind at any depth (D-10)", () => {
    expect(PAIRS).toHaveLength(8);
    for (const { testCase, path } of PAIRS) {
      for (const customerId of [undefined, "cus_x1"]) {
        const params = build({ testCase, path, priceId: PRICE_ID, customerId });
        const keys = keysAtAnyDepth(params);
        expect(keys.length).toBeGreaterThan(8);
        expect(keys.filter((key) => /trial/i.test(key))).toEqual([]);
        expect(JSON.stringify(params)).not.toMatch(/trial/i);
      }
    }
  });

  it("no pair carries a discount, a promotion code or tax id collection", () => {
    for (const { testCase, path } of PAIRS) {
      const keys = keysAtAnyDepth(build({ testCase, path, priceId: PRICE_ID }));
      for (const never of ["discounts", "allow_promotion_codes", "tax_id_collection", "price_data", "payment_method_types"]) {
        expect(keys).not.toContain(never);
      }
    }
  });

  it("the names sent are exactly the required ones, the path's own and the optional ones", () => {
    const managed = buildTestCheckoutParams({ testCase: caseOf("ca"), path: "managed", priceId: PRICE_ID });
    expect(Object.keys(managed).sort()).toEqual(
      ["cancel_url", "client_reference_id", "customer_email", "line_items", "managed_payments", "metadata", "mode", "subscription_data", "success_url"].sort(),
    );
    const standIn = buildTestCheckoutParams({ testCase: caseOf("ca"), path: "stand-in", priceId: PRICE_ID });
    expect(Object.keys(standIn).sort()).toEqual(
      [
        "automatic_tax",
        "billing_address_collection",
        "cancel_url",
        "client_reference_id",
        "customer_email",
        "line_items",
        "metadata",
        "mode",
        "subscription_data",
        "success_url",
      ].sort(),
    );
  });

  it("the optional part ties the test to its case: a reference, a mark on the checkout and on the plan, and the email", () => {
    for (const { testCase, path } of PAIRS) {
      const params = build({ testCase, path, priceId: PRICE_ID });
      expect(params.client_reference_id).toBe(`phase24-${testCase.id}`);
      expect(params.metadata).toEqual({ shaper_test: testCase.id });
      // Plan 30-12: the mark is still the plan's own; the early-user case carries its first payment beside it.
      expect(params.subscription_data?.metadata).toEqual({ shaper_test: testCase.id });
      expect(Object.keys(params.subscription_data ?? {}).sort()).toEqual(
        testCase.id === EARLY_USER_CASE ? ["billing_cycle_anchor", "metadata", "proration_behavior"] : ["metadata"],
      );
      expect(params.customer_email).toBe(testCase.email);
      expect("customer" in params).toBe(false);
    }
  });

  it("the five optional parameters are the ones Stripe's pages neither allow nor refuse under Managed Payments", () => {
    expect(OPTIONAL_CHECKOUT_PARAMS).toEqual(["client_reference_id", "metadata", "subscription_data.metadata", "customer_email", "customer"]);
    for (const optional of OPTIONAL_CHECKOUT_PARAMS) expect(MANAGED_PAYMENTS_UNSUPPORTED_PARAMS).not.toContain(optional);
  });

  it("with a customer made beforehand the customer is sent and the email is not: never both", () => {
    const params = build({ testCase: caseOf("founders"), path: "managed", priceId: PRICE_ID, customerId: "cus_x1" });
    expect(params.customer).toBe("cus_x1");
    expect("customer_email" in params).toBe(false);
  });

  it("dropping the customer falls back to the email", () => {
    const params = build({
      testCase: caseOf("founders"),
      path: "managed",
      priceId: PRICE_ID,
      customerId: "cus_x1",
      drop: ["customer"],
    });
    expect("customer" in params).toBe(false);
    expect(params.customer_email).toBe("founding-shaper@example.com");
  });

  it("customer and customer_email never appear together, whatever is dropped", () => {
    const dropLists: string[][] = [[], ["customer"], ["customer_email"], ["customer", "customer_email"], ["metadata"]];
    for (const { testCase, path } of PAIRS) {
      for (const customerId of [undefined, null, "cus_x1"]) {
        for (const drop of dropLists) {
          const params = build({ testCase, path, priceId: PRICE_ID, customerId, drop });
          expect("customer" in params && "customer_email" in params).toBe(false);
        }
      }
    }
  });

  it.each([
    ["client_reference_id", ["client_reference_id"]],
    ["metadata", ["metadata"]],
    ["subscription_data.metadata", ["subscription_data"]],
    ["customer_email", ["customer_email"]],
  ])("dropping %s leaves out that one name and nothing else", (dropped, gone) => {
    const whole = buildTestCheckoutParams({ testCase: caseOf("uk"), path: "managed", priceId: PRICE_ID });
    const params = buildTestCheckoutParams({ testCase: caseOf("uk"), path: "managed", priceId: PRICE_ID, drop: [dropped] });
    expect(Object.keys(params).sort()).toEqual(
      Object.keys(whole)
        .filter((key) => !gone.includes(key))
        .sort(),
    );
    for (const key of Object.keys(params)) {
      expect(params[key as keyof typeof params]).toEqual(whole[key as keyof typeof whole]);
    }
  });

  it("with all five dropped only the required part and the path's own are left", () => {
    const params = build({
      testCase: caseOf("founders"),
      path: "managed",
      priceId: PRICE_ID,
      customerId: "cus_x1",
      drop: [...OPTIONAL_CHECKOUT_PARAMS],
    });
    expect(params).toEqual({
      mode: "subscription",
      line_items: [{ price: PRICE_ID, quantity: 1 }],
      success_url: TEST_SUCCESS_URL,
      cancel_url: TEST_CANCEL_URL,
      managed_payments: { enabled: true },
      // Plan 30-12 (D-24): the early-user case's first payment is part of the case, never an optional mark, so it stays.
      subscription_data: { billing_cycle_anchor: ANCHOR, proration_behavior: "none" },
    });
    // A case that is charged at the purchase is left with the required part and the path's own, and nothing else.
    expect(buildTestCheckoutParams({ testCase: caseOf("ca"), path: "managed", priceId: PRICE_ID, drop: [...OPTIONAL_CHECKOUT_PARAMS] })).toEqual({
      mode: "subscription",
      line_items: [{ price: PRICE_ID, quantity: 1 }],
      success_url: TEST_SUCCESS_URL,
      cancel_url: TEST_CANCEL_URL,
      managed_payments: { enabled: true },
    });
  });

  it.each([["mode"], ["line_items"], ["managed_payments"], ["automatic_tax"], ["success_url"], ["subscription_data"], [""]])(
    "refuses to drop %s: only the five optional parameters can be left out",
    (name) => {
      expect(() => buildTestCheckoutParams({ testCase: caseOf("ca"), path: "managed", priceId: PRICE_ID, drop: [name] })).toThrow(
        /only the optional/i,
      );
    },
  );

  it.each([["a lookup key", "low_month"], ["an empty string", ""], ["a product id", "prod_x1"], ["a price id with a space", "price_x 1"]])(
    "refuses %s in place of a price id",
    (_name, priceId) => {
      expect(() => buildTestCheckoutParams({ testCase: caseOf("ca"), path: "managed", priceId })).toThrow(/price id/i);
    },
  );

  it("refuses a customer id that is not one, and a path that is neither of the two", () => {
    expect(() => buildTestCheckoutParams({ testCase: caseOf("ca"), path: "managed", priceId: PRICE_ID, customerId: "sub_x1" })).toThrow(
      /customer id/i,
    );
    expect(() => buildTestCheckoutParams({ testCase: caseOf("ca"), path: "both" as CheckoutPath, priceId: PRICE_ID })).toThrow(/path/i);
  });
});

describe("the early-user case is bought as the app sells a plan in the free month (plan 30-12, D-24)", () => {
  const early = caseOf("founders");

  it("the early-user case is D, at the early price of the lower plan by the month", () => {
    expect(EARLY_USER_CASE).toBe("founders");
    expect(isFoundersLookupKey(early.lookupKey)).toBe(true);
    expect(PRICES.find((price) => price.lookupKey === early.lookupKey)).toMatchObject({ tier: "low", interval: "month", set: "founders" });
  });

  it.each(CHECKOUT_PATHS.map((path) => [path] as const))("on the %s path it carries the first payment's moment and no part-charge before it", (path) => {
    const params = buildTestCheckoutParams({ testCase: early, path, priceId: PRICE_ID, firstPaymentSeconds: ANCHOR });
    expect(params.subscription_data).toEqual({
      metadata: { shaper_test: "founders" },
      billing_cycle_anchor: ANCHOR,
      proration_behavior: "none",
    });
    expect(params.line_items).toEqual([{ price: PRICE_ID, quantity: 1 }]);
  });

  it("those are the very two settings the app sends for a plan bought in the free month, and the same moment", () => {
    const moment = new Date(ANCHOR * 1000);
    const app = buildCheckoutParams({
      customerId: "cus_x1",
      clerkUserId: "user_x1",
      priceId: PRICE_ID,
      consentId: "consent-x1",
      origin: "https://www.shaperassistant.com",
      returnPath: "/",
      now: new Date(ANCHOR * 1000 - 200 * 60 * 1000),
      firstPaymentAt: moment,
    });
    const tool = buildTestCheckoutParams({ testCase: early, path: "managed", priceId: PRICE_ID, firstPaymentSeconds: firstPaymentSeconds(moment) });
    /** A plan's own part without its marks, which name the buyer and differ between the app and the tool by design. */
    const withoutMarks = (plan: object | undefined) => Object.fromEntries(Object.entries(plan ?? {}).filter(([name]) => name !== "metadata"));
    expect(withoutMarks(tool.subscription_data)).toEqual(withoutMarks(app.subscription_data));
    expect(withoutMarks(tool.subscription_data)).toEqual({ billing_cycle_anchor: ANCHOR, proration_behavior: "none" });
  });

  it("it carries no trial of any kind, at any depth, on either path, with a customer or without, whatever is dropped (D-10)", () => {
    for (const path of CHECKOUT_PATHS) {
      for (const customerId of [undefined, "cus_x1"]) {
        for (const drop of [[], [...OPTIONAL_CHECKOUT_PARAMS]]) {
          const params = buildTestCheckoutParams({ testCase: early, path, priceId: PRICE_ID, customerId, drop, firstPaymentSeconds: ANCHOR });
          expect(keysAtAnyDepth(params).filter((key) => /trial/i.test(key))).toEqual([]);
          expect(JSON.stringify(params)).not.toMatch(/trial/i);
          expect(params.subscription_data).toMatchObject({ billing_cycle_anchor: ANCHOR, proration_behavior: "none" });
        }
      }
    }
  });

  it("neither the tool nor the script names a trial setting anywhere in its code", () => {
    const strip = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    for (const path of ["./test-checkout.ts", "../../scripts/stripe-test-checkout.ts"]) {
      const code = strip(readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8"));
      expect(code, path).not.toMatch(/trial_(?:period_days|end|settings|from_plan)/);
    }
  });

  it("neither new setting is one of the sixteen Managed Payments refuses, and the managed checkout carries none of them", () => {
    expect(MANAGED_PAYMENTS_UNSUPPORTED_PARAMS).toHaveLength(16);
    expect(MANAGED_PAYMENTS_UNSUPPORTED_PARAMS).not.toContain("subscription_data.billing_cycle_anchor");
    expect(MANAGED_PAYMENTS_UNSUPPORTED_PARAMS).not.toContain("subscription_data.proration_behavior");
    for (const refused of MANAGED_PAYMENTS_UNSUPPORTED_PARAMS) expect(refused).not.toMatch(/billing_cycle_anchor|proration_behavior/);
    expect(refusedParamsIn(buildTestCheckoutParams({ testCase: early, path: "managed", priceId: PRICE_ID, firstPaymentSeconds: ANCHOR }))).toEqual([]);
  });

  it("neither is an optional mark, so neither is ever dropped when Stripe refuses a mark", () => {
    expect(OPTIONAL_CHECKOUT_PARAMS).not.toContain("subscription_data.billing_cycle_anchor");
    expect(OPTIONAL_CHECKOUT_PARAMS).not.toContain("subscription_data.proration_behavior");
    const params = buildTestCheckoutParams({ testCase: early, path: "managed", priceId: PRICE_ID, drop: ["subscription_data.metadata"], firstPaymentSeconds: ANCHOR });
    expect(params.subscription_data).toEqual({ billing_cycle_anchor: ANCHOR, proration_behavior: "none" });
    expect(optionalParamsIn(params)).not.toContain("subscription_data.metadata");
  });

  it("the early-user case is never built without its first payment's moment: it would be a plan charged at once in the free month", () => {
    expect(() => buildTestCheckoutParams({ testCase: early, path: "managed", priceId: PRICE_ID })).toThrow(/first payment/i);
    expect(() => buildTestCheckoutParams({ testCase: early, path: "stand-in", priceId: PRICE_ID, firstPaymentSeconds: null })).toThrow(/first payment/i);
  });

  it.each([["zero", 0], ["a negative number", -5], ["a part of a second", ANCHOR + 0.5], ["not a number", Number.NaN], ["milliseconds", ANCHOR * 1000]])(
    "a first payment's moment that is %s is refused: Stripe counts in whole seconds",
    (_name, seconds) => {
      expect(() => buildTestCheckoutParams({ testCase: early, path: "managed", priceId: PRICE_ID, firstPaymentSeconds: seconds })).toThrow(/whole seconds/i);
    },
  );

  it.each(["ca", "uk", "eu"])("case %s is charged at the purchase: it takes no first payment's moment", (id) => {
    expect(() => buildTestCheckoutParams({ testCase: caseOf(id), path: "managed", priceId: PRICE_ID, firstPaymentSeconds: ANCHOR })).toThrow(/only the early-user case/i);
    const params = buildTestCheckoutParams({ testCase: caseOf(id), path: "managed", priceId: PRICE_ID });
    expect(keysAtAnyDepth(params)).not.toContain("billing_cycle_anchor");
    expect(keysAtAnyDepth(params)).not.toContain("proration_behavior");
  });

  describe("how far ahead the first payment is set", () => {
    it("200 minutes unless told, never under 125, and never as far as a month", () => {
      expect(DEFAULT_FIRST_PAYMENT_MINUTES).toBe(200);
      expect(LEAST_FIRST_PAYMENT_MINUTES).toBe(125);
      expect(MOST_FIRST_PAYMENT_MINUTES).toBe(27 * 24 * 60);
      expect(DEFAULT_FIRST_PAYMENT_MINUTES).toBeGreaterThanOrEqual(LEAST_FIRST_PAYMENT_MINUTES);
    });

    it("the least is past the two hours in which the app charges a plan at once, with minutes to spare for buying", () => {
      expect(LEAST_FIRST_PAYMENT_MINUTES * 60 * 1000).toBeGreaterThan(FIRST_PAYMENT_LEAD_MS);
      const clock = Date.UTC(2027, 0, 5, 17, 0, 0, 250);
      const moment = firstPaymentMomentIn(clock, LEAST_FIRST_PAYMENT_MINUTES);
      // The app, asked at the tool's clock and for four minutes after, would also make this plan wait.
      expect(firstPaymentLaterAt(moment, clock)).toEqual(moment);
      expect(firstPaymentLaterAt(moment, clock + 4 * 60 * 1000)).toEqual(moment);
    });

    it("the moment is the tool's clock and the minutes asked for, to the millisecond", () => {
      const clock = Date.UTC(2027, 0, 5, 17, 0, 0, 250);
      expect(firstPaymentMomentIn(clock, 200).getTime()).toBe(clock + 200 * 60 * 1000);
      // Rounded up to the second for Stripe, it is never before the moment itself.
      expect(firstPaymentSeconds(firstPaymentMomentIn(clock, 200)) * 1000).toBeGreaterThanOrEqual(clock + 200 * 60 * 1000);
      expect(firstPaymentSeconds(firstPaymentMomentIn(clock, 200))).toBe(Math.floor(clock / 1000) + 1 + 200 * 60);
    });

    it.each([["under the least", 124], ["nothing", 0], ["a part of a minute", 200.5], ["past the most", MOST_FIRST_PAYMENT_MINUTES + 1], ["not a number", Number.NaN]])(
      "a number of minutes that is %s is refused",
      (_name, minutes) => {
        expect(() => firstPaymentMomentIn(Date.UTC(2027, 0, 5), minutes)).toThrow(/minutes/i);
      },
    );

    it("a clock that is not a time is refused", () => {
      expect(() => firstPaymentMomentIn(Number.NaN, 200)).toThrow(/clock/i);
    });

    it("the script works the moment out from its own clock and rounds it up the way the app does, before the checkout is built", () => {
      const script = readFileSync(fileURLToPath(new URL("../../scripts/stripe-test-checkout.ts", import.meta.url)), "utf8");
      const open = script.slice(script.indexOf("async function openCheckout("), script.indexOf("// read\n"));
      expect(open).toContain("firstPaymentSeconds(firstPaymentMomentIn(Date.now(), firstPaymentInMinutes))");
      expect(open.indexOf("firstPaymentSeconds(firstPaymentMomentIn(")).toBeLessThan(open.indexOf("buildTestCheckoutParams({"));
      expect(open).toContain("firstPaymentSeconds: anchor");
      expect(script).toContain('from "../lib/billing/first-payment"');
      // What is sent is copied name by name, and both settings are among the names.
      expect(script).toContain("billing_cycle_anchor");
      expect(script).toContain("proration_behavior");
    });
  });

  describe("what the tool prints for it", () => {
    const when = (seconds: number) => `<${seconds}>`;

    it("the case's own line says what Stripe's page should say: nothing today, then the price from the first payment's date", () => {
      const price = PRICES.find((entry) => entry.lookupKey === early.lookupKey);
      expect(early.expect).toBe(`Stripe's page should say $0.00 due today, then ${dollars(price?.cents ?? 0)} starting on the first payment's date (D-24)`);
    });

    it("an opened checkout says when the first payment is set for, how far ahead, and what the page should say with that date", () => {
      const price = PRICES.find((entry) => entry.lookupKey === early.lookupKey);
      expect(firstPaymentLines(early, ANCHOR, 200, when)).toEqual([
        `first payment set for: <${ANCHOR}>, 200 minutes ahead`,
        `Stripe's page should say: $0.00 due today, then ${dollars(price?.cents ?? 0)} starting on that date`,
        "no trial is sent, and nothing is charged for the time before the first payment",
      ]);
    });

    it("a case charged at the purchase prints none of it", () => {
      expect(firstPaymentLines(caseOf("ca"), ANCHOR, 200, when)).toEqual([]);
      expect(firstPaymentLines(early, null, null, when)).toEqual([]);
    });
  });

  describe("open's --first-payment-in", () => {
    it("the early-user case takes a number of minutes, on either path, the option before or after the case", () => {
      expect(readTestCommand(["open", "founders", "--first-payment-in", "125"])).toEqual({
        status: "ok",
        command: "open",
        testCase: early,
        path: "managed",
        firstPaymentInMinutes: 125,
      });
      expect(readTestCommand(["open", "--first-payment-in", "480", "--path", "stand-in", "founders"])).toEqual({
        status: "ok",
        command: "open",
        testCase: early,
        path: "stand-in",
        firstPaymentInMinutes: 480,
      });
      expect(readTestCommand(["open", "founders", "--first-payment-in", String(MOST_FIRST_PAYMENT_MINUTES)])).toMatchObject({
        status: "ok",
        firstPaymentInMinutes: MOST_FIRST_PAYMENT_MINUTES,
      });
    });

    it.each([["124"], ["0"], ["-200"], ["200.5"], ["2h"], ["two hundred"], [""], ["1e3"], ["0200"], [String(27 * 24 * 60 + 1)], ["99999999999"]])(
      "refuses %s minutes: a whole number from 125",
      (minutes) => {
        const said = refusal(["open", "founders", "--first-payment-in", minutes]);
        expect(said).toContain(`a whole number of minutes from ${LEAST_FIRST_PAYMENT_MINUTES} to ${MOST_FIRST_PAYMENT_MINUTES}`);
        expect(said).toContain("Nothing was read or changed.");
      },
    );

    it("refuses it with nothing after it, and given twice", () => {
      expect(refusal(["open", "founders", "--first-payment-in"])).toContain("--first-payment-in");
      expect(refusal(["open", "founders", "--first-payment-in", "200", "--first-payment-in", "300"])).toContain("twice");
    });

    it.each(["ca", "uk", "eu"])("refuses it for case %s, which is charged at the purchase", (id) => {
      const said = refusal(["open", id, "--first-payment-in", "200"]);
      expect(said).toContain("--first-payment-in only goes with the founders case");
      expect(said).toContain("Nothing was read or changed.");
    });

    it.each([
      ["read", ["read", "cs_test_a1", "--first-payment-in", "200"]],
      ["subscription", ["subscription", "cus_x1", "--first-payment-in", "200"]],
      ["renew", ["renew", "cus_x1", "--first-payment-in", "200"]],
      ["cases", ["cases", "--first-payment-in", "200"]],
    ])("refuses it on %s", (_name, args) => {
      expect(refusal(args)).toContain("Unknown option");
    });

    it("the way open is typed names it", () => {
      expect(refusal(["open", "ca", "uk"])).toContain("open <case> [--path managed|stand-in] [--first-payment-in <minutes>]");
    });
  });

  describe("the two headers say what the case does now", () => {
    const header = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8").split("*/")[0].replace(/\s*\n \*\s*/g, " ");

    it.each(["./test-checkout.ts", "../../scripts/stripe-test-checkout.ts"])("%s no longer says the early user starts paying now", (path) => {
      expect(header(path)).not.toMatch(/starts? paying now/);
      expect(header(path)).toContain("first payment");
      expect(header(path)).toContain("$0.00 due today");
    });

    it("the script's header says how the minutes are typed, the default and the least", () => {
      const said = header("../../scripts/stripe-test-checkout.ts");
      expect(said).toContain("--first-payment-in <minutes>");
      expect(said).toContain(`${DEFAULT_FIRST_PAYMENT_MINUTES} unless told`);
      expect(said).toContain(`never under ${LEAST_FIRST_PAYMENT_MINUTES}`);
    });

    it("the script's header says the read-back of a plan shows the anchor and ends nothing", () => {
      const said = header("../../scripts/stripe-test-checkout.ts");
      expect(said).toContain("billing anchor and whether it is still ahead");
      expect(said).toContain("cancels nothing by itself");
    });
  });
});

describe("the sixteen parameters Managed Payments refuses", () => {
  it("are the sixteen on Stripe's own list", () => {
    expect(MANAGED_PAYMENTS_UNSUPPORTED_PARAMS).toEqual([
      "adaptive_pricing",
      "automatic_tax",
      "tax_id_collection",
      "subscription_data.default_tax_rates",
      "payment_method_configuration",
      "payment_method_types",
      "customer_update.name",
      "customer_update.address",
      "shipping_address_collection",
      "shipping_options",
      "subscription_data.application_fee_percent",
      "subscription_data.on_behalf_of",
      "subscription_data.transfer_data",
      "custom_text.submit.message",
      "subscription_data.invoice_settings",
      "invoice_creation",
    ]);
    expect(new Set(MANAGED_PAYMENTS_UNSUPPORTED_PARAMS).size).toBe(16);
  });

  /** An object holding one value at a dotted path, and nothing else. */
  function planted(path: string): Record<string, unknown> {
    const names = path.split(".");
    const root: Record<string, unknown> = {};
    let at = root;
    names.forEach((name, index) => {
      if (index === names.length - 1) {
        at[name] = "x";
        return;
      }
      const next: Record<string, unknown> = {};
      at[name] = next;
      at = next;
    });
    return root;
  }

  it.each(MANAGED_PAYMENTS_UNSUPPORTED_PARAMS.map((path) => [path]))("refusedParamsIn finds %s when it is planted", (path) => {
    expect(refusedParamsIn(planted(path))).toEqual([path]);
  });

  it("finds a planted name beside a real checkout's own", () => {
    const params = buildTestCheckoutParams({ testCase: caseOf("ca"), path: "managed", priceId: PRICE_ID });
    expect(refusedParamsIn({ ...params, subscription_data: { ...params.subscription_data, invoice_settings: {} } })).toEqual([
      "subscription_data.invoice_settings",
    ]);
    expect(refusedParamsIn({ ...params, custom_text: { submit: { message: "x" } }, customer_update: { address: "auto" } })).toEqual([
      "customer_update.address",
      "custom_text.submit.message",
    ]);
  });

  it("finds a name whose value is false, null or empty: sending it at all is what Stripe refuses", () => {
    expect(refusedParamsIn({ automatic_tax: { enabled: false } })).toEqual(["automatic_tax"]);
    expect(refusedParamsIn({ tax_id_collection: null })).toEqual(["tax_id_collection"]);
    expect(refusedParamsIn({ payment_method_types: [] })).toEqual(["payment_method_types"]);
  });

  it("does not take a parent for its child, or an allowed sibling for a refused one", () => {
    expect(refusedParamsIn({ subscription_data: { metadata: { a: "b" } } })).toEqual([]);
    expect(refusedParamsIn({ custom_text: { submit: {} } })).toEqual([]);
    expect(refusedParamsIn({ custom_text: { after_submit: { message: "x" } } })).toEqual([]);
    expect(refusedParamsIn({ customer_update: { shipping: "auto" } })).toEqual([]);
    expect(refusedParamsIn({ automatic_tax: undefined })).toEqual([]);
  });

  it.each([["nothing", undefined], ["null", null], ["a string", "automatic_tax"], ["a number", 1]])("finds none in %s", (_name, value) => {
    expect(refusedParamsIn(value)).toEqual([]);
  });
});

describe("when Stripe refuses a test checkout: drop one optional parameter, give up on Managed Payments, or stop", () => {
  const ALL_SENT = ["client_reference_id", "metadata", "subscription_data.metadata", "customer_email"];

  it("optionalParamsIn lists the optional parameters a checkout carries", () => {
    const withEmail = buildTestCheckoutParams({ testCase: caseOf("ca"), path: "managed", priceId: PRICE_ID });
    expect(optionalParamsIn(withEmail)).toEqual(ALL_SENT);
    const withCustomer = build({ testCase: caseOf("founders"), path: "managed", priceId: PRICE_ID, customerId: "cus_x1" });
    expect(optionalParamsIn(withCustomer)).toEqual(["client_reference_id", "metadata", "subscription_data.metadata", "customer"]);
    const bare = buildTestCheckoutParams({ testCase: caseOf("ca"), path: "managed", priceId: PRICE_ID, drop: [...OPTIONAL_CHECKOUT_PARAMS] });
    expect(optionalParamsIn(bare)).toEqual([]);
    expect(optionalParamsIn(null)).toEqual([]);
  });

  it.each([
    ["client_reference_id", "client_reference_id"],
    ["metadata", "metadata"],
    ["metadata[shaper_test]", "metadata"],
    ["subscription_data[metadata]", "subscription_data.metadata"],
    ["subscription_data[metadata][shaper_test]", "subscription_data.metadata"],
    ["subscription_data.metadata", "subscription_data.metadata"],
    ["subscription_data", "subscription_data.metadata"],
    ["customer_email", "customer_email"],
  ])("a refusal naming %s drops %s and tries again", (param, dropped) => {
    for (const path of CHECKOUT_PATHS) {
      expect(classifyCheckoutRefusal({ path, param, message: "Received unknown parameter", sent: ALL_SENT })).toEqual({ kind: "drop", param: dropped });
    }
  });

  it("a refused customer made beforehand is dropped, so the next try uses the email", () => {
    const sent = ["client_reference_id", "metadata", "subscription_data.metadata", "customer"];
    expect(classifyCheckoutRefusal({ path: "managed", param: "customer", message: "x", sent })).toEqual({ kind: "drop", param: "customer" });
  });

  it("an optional parameter is dropped even when Stripe's message mentions Managed Payments", () => {
    const message = "customer_email is not supported when managed_payments is enabled";
    expect(classifyCheckoutRefusal({ path: "managed", param: "customer_email", message, sent: ALL_SENT })).toEqual({ kind: "drop", param: "customer_email" });
  });

  it("a parameter is dropped at most once: one that is no longer sent cannot be dropped again (T-24-16)", () => {
    const sent = ["client_reference_id"];
    expect(classifyCheckoutRefusal({ path: "managed", param: "metadata", message: "x", sent })).toEqual({ kind: "other" });
    expect(classifyCheckoutRefusal({ path: "managed", param: "customer", message: "x", sent: ALL_SENT })).toEqual({ kind: "other" });
  });

  it.each([
    ["the parameter itself", "managed_payments", "Invalid parameter"],
    ["the parameter's own switch", "managed_payments[enabled]", "Invalid parameter"],
    ["a message with no parameter", undefined, "Managed Payments is not enabled for this account."],
    ["a message in Stripe's own spelling of the name", null, "You do not have access to managed_payments on this account"],
  ])("Stripe refusing Managed Payments by %s is told apart from everything else", (_name, param, message) => {
    expect(classifyCheckoutRefusal({ path: "managed", param, message, sent: ALL_SENT })).toEqual({ kind: "managed-payments" });
  });

  it("the stand-in path can never be read as Managed Payments being refused", () => {
    expect(classifyCheckoutRefusal({ path: "stand-in", param: "managed_payments", message: "Managed Payments is not enabled", sent: ALL_SENT })).toEqual({
      kind: "other",
    });
  });

  it.each([
    ["a required parameter", "line_items[0][price]", "No such price"],
    ["a parameter that only starts like an optional one", "customer_emails", "Received unknown parameter"],
    ["a parameter that only starts like the switch", "managed_payments_x", "Invalid"],
    ["nothing at all", undefined, undefined],
    ["values that are not text", 7, { text: "managed payments" }],
  ])("any other refusal (%s) is not retried", (_name, param, message) => {
    expect(classifyCheckoutRefusal({ path: "managed", param, message, sent: ALL_SENT })).toEqual({ kind: "other" });
  });
});

describe("readTestCommand: the tool's command reader", () => {
  it("knows eight commands", () => {
    expect(TEST_COMMANDS).toEqual(["cases", "open", "read", "portal", "subscription", "renew", "events", "tax-stand-in"]);
  });

  it("accepts cases and tax-stand-in on their own", () => {
    expect(readTestCommand(["cases"])).toEqual({ status: "ok", command: "cases" });
    expect(readTestCommand(["tax-stand-in"])).toEqual({ status: "ok", command: "tax-stand-in" });
  });

  it.each(TEST_CASES.map((testCase) => [testCase.id, testCase] as const))("accepts open %s and defaults to the managed path", (id, testCase) => {
    // Plan 30-12: the answer also says how far ahead the first payment is set. Only the early-user case has one.
    expect(readTestCommand(["open", id])).toEqual({
      status: "ok",
      command: "open",
      testCase,
      path: "managed",
      firstPaymentInMinutes: id === EARLY_USER_CASE ? DEFAULT_FIRST_PAYMENT_MINUTES : null,
    });
  });

  it("accepts open with either path, the option before or after the case", () => {
    expect(readTestCommand(["open", "uk", "--path", "stand-in"])).toEqual({ status: "ok", command: "open", testCase: caseOf("uk"), path: "stand-in", firstPaymentInMinutes: null });
    expect(readTestCommand(["open", "--path", "managed", "eu"])).toEqual({ status: "ok", command: "open", testCase: caseOf("eu"), path: "managed", firstPaymentInMinutes: null });
  });

  it("accepts read with a test session id", () => {
    expect(readTestCommand(["read", "cs_test_a1B2"])).toEqual({ status: "ok", command: "read", sessionId: "cs_test_a1B2" });
  });

  // Plan 30-04 made this list seven on purpose: the old free-choice `founders` setup is retired, and four early
  // move-up setups took its place. It was manage, the two move-up ones and founders.
  it("the portal setups it opens are the seven the catalogue script keeps, by the same names, and never a retired one", () => {
    expect(TEST_PORTAL_SETUPS).toEqual([
      "manage",
      "move-up-month",
      "move-up-year",
      "founders-move-up-month",
      "founders-move-up-year",
      "founders-late-move-up-month",
      "founders-late-move-up-year",
    ]);
    expect(TEST_PORTAL_SETUPS).toEqual(PORTAL_SETUP_NAMES);
    expect(TEST_PORTAL_SETUPS.filter((name) => RETIRED_PORTAL_MARKS.includes(name))).toEqual([]);
    // The setups it refuses by name are exactly the retired ones, and what took each one's place is a setup it opens.
    expect(Object.keys(RETIRED_TEST_SETUPS)).toEqual(RETIRED_PORTAL_MARKS);
    for (const inItsPlace of Object.values(RETIRED_TEST_SETUPS)) {
      for (const name of inItsPlace) expect(TEST_PORTAL_SETUPS).toContain(name);
    }
  });

  it("a portal link opens on one of three things: the portal's own page, a new card, or cancelling", () => {
    expect(PORTAL_FLOWS).toEqual(["home", "card", "cancel"]);
  });

  it.each(TEST_PORTAL_SETUPS.map((setup) => [setup] as const))("accepts portal with a customer id and the %s setup, opening the portal's own page", (setup) => {
    expect(readTestCommand(["portal", "cus_x1", setup])).toEqual({ status: "ok", command: "portal", customerId: "cus_x1", setup, flow: "home", to: null });
  });

  it("accepts portal manage straight on a new card, and straight on cancelling", () => {
    expect(readTestCommand(["portal", "cus_x1", "manage", "--flow", "card"])).toEqual({
      status: "ok",
      command: "portal",
      customerId: "cus_x1",
      setup: "manage",
      flow: "card",
      to: null,
    });
    expect(readTestCommand(["portal", "cus_x1", "manage", "--flow", "cancel"])).toEqual({
      status: "ok",
      command: "portal",
      customerId: "cus_x1",
      setup: "manage",
      flow: "cancel",
      to: null,
    });
  });

  it("accepts --flow before the words, and home as the same as leaving it out", () => {
    expect(readTestCommand(["portal", "--flow", "cancel", "cus_x1", "manage"])).toMatchObject({ status: "ok", setup: "manage", flow: "cancel" });
    expect(readTestCommand(["portal", "cus_x1", "manage", "--flow", "home"])).toEqual(readTestCommand(["portal", "cus_x1", "manage"]));
  });

  it("--flow is taken by manage alone: a plan on any price, a founders' one included, has its card and cancelling looked after there", () => {
    for (const setup of TEST_PORTAL_SETUPS) {
      const answer = readTestCommand(["portal", "cus_x1", setup, "--flow", "card"]);
      expect(answer.status, setup).toBe(setup === "manage" ? "ok" : "refused");
    }
  });

  it("accepts a move-up setup straight on confirming the move to a price", () => {
    expect(readTestCommand(["portal", "cus_x1", "move-up-month", "--to", "high_month"])).toEqual({
      status: "ok",
      command: "portal",
      customerId: "cus_x1",
      setup: "move-up-month",
      flow: "home",
      to: "high_month",
    });
    expect(readTestCommand(["portal", "cus_x1", "move-up-year", "--to", "high_year"])).toMatchObject({ status: "ok", setup: "move-up-year", to: "high_year" });
  });

  it.each([
    ["founders-move-up-month", "founders_high_month"],
    ["founders-move-up-year", "founders_high_year"],
    ["founders-late-move-up-month", "high_month"],
    ["founders-late-move-up-year", "high_year"],
  ] as const)("accepts the early move-up setup %s straight on confirming the move to %s", (setup, to) => {
    expect(readTestCommand(["portal", "cus_x1", setup, "--to", to])).toEqual({ status: "ok", command: "portal", customerId: "cus_x1", setup, flow: "home", to });
  });

  it.each(LOOKUP_KEYS.map((key) => [key]))("accepts --to %s on a move-up setup: what Stripe makes of a price outside the setup is worth seeing", (key) => {
    const answer = readTestCommand(["portal", "cus_x1", "move-up-month", "--to", key]);
    expect(answer).toMatchObject({ status: "ok", setup: "move-up-month", to: key });
  });

  // Plan 30-04: the move-up setups were two, and are six.
  it("--to is taken by exactly the setups a plan is moved up in, as the portal setups themselves name them", () => {
    const moveUps = new Set<string>(MOVE_UP_SETUP_NAMES);
    expect(moveUps.size).toBe(6);
    for (const setup of TEST_PORTAL_SETUPS) {
      const answer = readTestCommand(["portal", "cus_x1", setup, "--to", "high_month"]);
      expect(answer.status).toBe(moveUps.has(setup) ? "ok" : "refused");
    }
  });

  it("refuses --to with the manage setup: it is not a move-up one", () => {
    const reason = refusal(["portal", "cus_x1", "manage", "--to", "high_month"]);
    expect(reason).toContain("--to");
    expect(reason).toContain(MOVE_UP_SETUP_NAMES.join(", "));
    expect(refusal(["portal", "cus_x1", "manage", "--to", "founders_high_month"])).toContain("the manage setup is not one");
  });

  it.each([
    ["move-up-month", "card"],
    ["move-up-month", "cancel"],
    ["move-up-year", "cancel"],
    ["move-up-year", "home"],
    ["founders-move-up-month", "cancel"],
    ["founders-late-move-up-year", "card"],
  ])("refuses --flow with the %s setup (%s): a move-up setup has no flow of its own", (setup, flow) => {
    const reason = refusal(["portal", "cus_x1", setup, "--flow", flow]);
    expect(reason).toContain("--flow");
    expect(reason).toContain("manage");
  });

  it.each([
    [["portal", "cus_x1", "move-up-month", "--to", "high_month", "--flow", "card"]],
    [["portal", "cus_x1", "manage", "--flow", "cancel", "--to", "high_month"]],
    [["portal", "--to", "high_year", "--flow", "cancel", "cus_x1", "move-up-year"]],
  ])("refuses --to and --flow together: %j", (args) => {
    expect(refusal(args)).toContain("--to and --flow");
  });

  it("refuses the old normal setup by name, saying what took its place", () => {
    const reason = refusal(["portal", "cus_x1", "normal"]);
    expect(reason).toContain("no normal portal setup");
    expect(reason).toContain("manage, move-up-month, move-up-year");
    expect(refusal(["portal", "cus_x1", "normal", "--to", "high_month"])).toContain("no normal portal setup");
    expect(refusal(["portal", "cus_x1", "normal", "--flow", "cancel"])).toContain("no normal portal setup");
  });

  it("refuses the old free-choice founders' setup by name, saying what took its place: no link is ever made for a retired setup", () => {
    const reason = refusal(["portal", "cus_x1", "founders"]);
    expect(reason).toContain("no founders portal setup");
    expect(reason).toContain("manage, founders-move-up-month, founders-move-up-year, founders-late-move-up-month, founders-late-move-up-year");
    expect(refusal(["portal", "cus_x1", "founders", "--to", "founders_high_month"])).toContain("no founders portal setup");
    expect(refusal(["portal", "cus_x1", "founders", "--flow", "cancel"])).toContain("no founders portal setup");
    expect(refusal(["portal", "cus_x1", "founders", "--flow", "card"])).toContain("no founders portal setup");
  });

  it.each([["pay"], ["Card"], ["update"], ["cancel-now"], ["subscription_cancel"], [""]])("refuses the unknown flow %j", (flow) => {
    expect(refusal(["portal", "cus_x1", "manage", "--flow", flow])).toContain("card or cancel");
  });

  it("refuses --flow and --to with nothing after them, and either given twice", () => {
    expect(refusal(["portal", "cus_x1", "manage", "--flow"])).toContain("--flow needs");
    expect(refusal(["portal", "cus_x1", "move-up-month", "--to"])).toContain("--to needs");
    expect(refusal(["portal", "cus_x1", "manage", "--flow", "card", "--flow", "cancel"])).toContain("--flow was given twice");
    expect(refusal(["portal", "cus_x1", "move-up-month", "--to", "high_month", "--to", "high_year"])).toContain("--to was given twice");
  });

  it("accepts subscription with a customer id", () => {
    expect(readTestCommand(["subscription", "cus_x1"])).toEqual({ status: "ok", command: "subscription", customerId: "cus_x1" });
  });

  it("accepts renew with a customer id, and nothing else", () => {
    expect(readTestCommand(["renew", "cus_x1"])).toEqual({ status: "ok", command: "renew", customerId: "cus_x1" });
    expect(refusal(["renew"])).toContain("renew <customer id>");
    expect(refusal(["renew", "cus_x1", "now"])).toContain("renew <customer id>");
    expect(refusal(["renew", "sub_x1"])).toContain("cus_");
    expect(refusal(["renew", "cus_x1", "--to", "high_month"])).toContain("Unknown option");
    expect(refusal(["renew", "cus_x1", "--flow", "cancel"])).toContain("Unknown option");
  });

  it("accepts events, defaulting to the last 60 minutes", () => {
    expect(readTestCommand(["events"])).toEqual({ status: "ok", command: "events", minutes: 60 });
    expect(readTestCommand(["events", "--minutes", "120"])).toEqual({ status: "ok", command: "events", minutes: 120 });
    expect(readTestCommand(["events", "--minutes", "1"])).toEqual({ status: "ok", command: "events", minutes: 1 });
    expect(readTestCommand(["events", "--minutes", "1440"])).toEqual({ status: "ok", command: "events", minutes: 1440 });
  });

  it("refuses no command, listing the eight it knows", () => {
    const reason = refusal([]);
    for (const command of TEST_COMMANDS) expect(reason).toContain(command);
    expect(reason).toContain("Nothing was read or changed.");
  });

  it.each([["check"], ["--check"], ["--describe"], ["Open"], ["checkout"], [""]])("refuses the unknown command %s, listing the eight it knows", (command) => {
    const reason = refusal([command]);
    for (const known of TEST_COMMANDS) expect(reason).toContain(known);
  });

  it.each([["mars"], ["CA"], ["us"], ["low_month"], ["a"], ["A"]])("refuses the unknown case %s", (id) => {
    expect(refusal(["open", id])).toContain("ca, uk, eu, founders");
  });

  it("refuses open with no case, and with two", () => {
    expect(refusal(["open"])).toContain("ca, uk, eu, founders");
    expect(refusal(["open", "ca", "uk"])).toContain("open <case>");
  });

  it.each([["both"], ["live"], ["Managed"], ["standin"], [""]])("refuses the path %s", (path) => {
    expect(refusal(["open", "ca", "--path", path])).toContain("managed or stand-in");
  });

  it("refuses --path with nothing after it, and given twice", () => {
    expect(refusal(["open", "ca", "--path"])).toContain("--path");
    expect(refusal(["open", "ca", "--path", "managed", "--path", "stand-in"])).toContain("--path");
  });

  it.each([["abc"], ["sub_x1"], ["cus_x1"], ["cs_"], ["cs_test_a b"], ["pi_x1"], ["https://checkout.stripe.com/c/pay/cs_test_a1"]])(
    "refuses read %s: a session id starts cs_",
    (id) => {
      expect(refusal(["read", id])).toContain("cs_");
    },
  );

  it("refuses a live checkout's id", () => {
    expect(refusal(["read", "cs_live_a1B2"])).toContain("live");
  });

  it("refuses read with no id", () => {
    expect(refusal(["read"])).toContain("read <session id>");
  });

  it.each([["abc"], ["cs_test_a1"], ["cus_"], ["sub_x1"], ["cus_x 1"], ["founding-shaper@example.com"]])(
    "refuses the customer id %s for portal, for subscription and for renew",
    (id) => {
      expect(refusal(["portal", id, "manage"])).toContain("cus_");
      expect(refusal(["subscription", id])).toContain("cus_");
      expect(refusal(["renew", id])).toContain("cus_");
    },
  );

  it.each([["both"], ["founder"], ["Founders"], ["low_month"], ["move-up"], ["move-up-week"], ["Manage"], ["bpc_x1"], [""]])(
    "refuses the unknown portal setup %j, listing the seven it opens",
    (setup) => {
      expect(refusal(["portal", "cus_x1", setup])).toContain(
        "manage, move-up-month, move-up-year, founders-move-up-month, founders-move-up-year, founders-late-move-up-month, founders-late-move-up-year",
      );
    },
  );

  it("refuses portal with no set, and subscription with no customer", () => {
    expect(refusal(["portal", "cus_x1"])).toContain("portal <customer id>");
    expect(refusal(["subscription"])).toContain("subscription <customer id>");
  });

  it.each([["price_123"], ["founders_low_week"], ["founders_"], ["low"], ["Low_Month"], ["shaper_low"], [""]])(
    "refuses --to %s: the target must be one of the eight lookup keys",
    (to) => {
      const reason = refusal(["portal", "cus_x1", "move-up-year", "--to", to]);
      expect(reason).toContain("lookup key");
      expect(reason).toContain("founders_low_year");
    },
  );

  it.each([["0"], ["1441"], ["-5"], ["1.5"], ["sixty"], ["60m"], [""], ["1e2"], ["99999999999"]])(
    "refuses --minutes %s: a whole number from 1 to 1440",
    (minutes) => {
      expect(refusal(["events", "--minutes", minutes])).toContain("1 to 1440");
    },
  );

  it.each([
    ["an unknown option", ["cases", "--verbose"]],
    ["a mistyped option", ["open", "ca", "--paht", "managed"]],
    ["an option with its value joined on", ["open", "ca", "--path=stand-in"]],
    ["an option that belongs to another command", ["read", "cs_test_a1", "--path", "managed"]],
    ["--to on open", ["open", "ca", "--to", "low_year"]],
    ["--flow on open", ["open", "ca", "--flow", "cancel"]],
    ["--flow on subscription", ["subscription", "cus_x1", "--flow", "cancel"]],
    ["--path on portal", ["portal", "cus_x1", "manage", "--path", "managed"]],
    ["an option with its value joined on, for portal", ["portal", "cus_x1", "manage", "--flow=cancel"]],
    ["an extra word after a portal setup", ["portal", "cus_x1", "manage", "cancel"]],
    ["--minutes on read", ["read", "cs_test_a1", "--minutes", "5"]],
    ["--check", ["cases", "--check"]],
    ["a single-dash option", ["events", "-m", "5"]],
    ["an extra word after cases", ["cases", "ca"]],
    ["an extra word after events", ["events", "60"]],
    ["an extra word after tax-stand-in", ["tax-stand-in", "now"]],
  ])("refuses %s", (_name, args) => {
    expect(refusal(args)).toContain("Nothing was read or changed.");
  });

  it.each([
    [["open", "ca", "--live"]],
    [["--live", "open", "ca"]],
    [["open", "--live", "ca"]],
    [["cases", "--live"]],
    [["read", "cs_test_a1", "--live"]],
    [["portal", "cus_x1", "founders-move-up-month", "--live"]],
    [["portal", "cus_x1", "manage", "--live"]],
    [["portal", "--live", "cus_x1", "manage", "--flow", "cancel"]],
    [["portal", "cus_x1", "manage", "--flow", "--live"]],
    [["portal", "cus_x1", "move-up-month", "--to", "high_month", "--live"]],
    [["portal", "cus_x1", "move-up-year", "--to", "--live"]],
    [["renew", "cus_x1", "--live"]],
    [["renew", "--live"]],
    [["subscription", "cus_x1", "--live"]],
    [["events", "--live"]],
    [["tax-stand-in", "--live"]],
    [["--live"]],
    [["open", "ca", "--path", "--live"]],
  ])("refuses --live wherever it is put: %j (T-24-13)", (args) => {
    const reason = refusal(args);
    expect(reason).toContain("--live");
    expect(reason).toContain("sandbox");
  });

  it("never repeats anything shaped like a key in a refusal", () => {
    const key = "sk_test_x1y2z3";
    for (const args of [
      [key],
      ["open", key],
      ["read", key],
      ["portal", key, "manage"],
      ["portal", "cus_x1", key],
      ["portal", "cus_x1", "manage", "--flow", key],
      ["portal", "cus_x1", "move-up-month", "--to", key],
      ["renew", key],
      ["cases", `--${key}`],
      ["events", "--minutes", key],
    ]) {
      expect(refusal(args)).not.toContain("x1y2z3");
    }
  });

  it("every refusal is one line", () => {
    for (const args of [
      [],
      ["nope"],
      ["open"],
      ["open", "mars"],
      ["read", "abc"],
      ["open", "ca", "--live"],
      ["events", "--minutes", "0"],
      ["portal", "cus_x1", "normal"],
      ["portal", "cus_x1", "founders"],
      ["portal", "cus_x1", "nope"],
      ["portal", "cus_x1", "manage", "--to", "high_month"],
      ["portal", "cus_x1", "move-up-month", "--flow", "card"],
      ["portal", "cus_x1", "manage", "--flow", "nope"],
      ["portal", "cus_x1", "move-up-month", "--to", "high_month", "--flow", "card"],
      ["renew"],
      ["renew", "cus_x1", "--live"],
    ]) {
      const reason = refusal(args);
      expect(reason).not.toContain("\n");
      expect(reason).toContain("Nothing was read or changed.");
    }
  });
});

describe("summariseCheckout: what a finished checkout came to", () => {
  const observed = (over: Partial<ObservedCheckout>): ObservedCheckout => ({
    id: "cs_test_a1",
    status: "complete",
    paymentStatus: "paid",
    livemode: false,
    currency: "usd",
    amountSubtotal: 600,
    amountTax: 0,
    amountTotal: 600,
    country: "US",
    managedPayments: true,
    customerId: "cus_x1",
    subscriptionId: "sub_x1",
    presentedIn: null,
    ...over,
  });

  it.each([
    [4800, 960, 20],
    [1500, 285, 19],
    [600, 0, 0],
    [300, 0, 0],
    [1500, 345, 23],
    [600, 44, 7.33],
    [4800, 348, 7.25],
  ])("a subtotal of %i and tax of %i is a tax share of %f", (amountSubtotal, amountTax, expected) => {
    expect(summariseCheckout(observed({ amountSubtotal, amountTax })).taxPercent).toBe(expected);
  });

  it("the share reads 20.00, 19.00 and 0.00 to two decimals", () => {
    expect(summariseCheckout(observed({ amountSubtotal: 4800, amountTax: 960 })).taxPercent?.toFixed(2)).toBe("20.00");
    expect(summariseCheckout(observed({ amountSubtotal: 1500, amountTax: 285 })).taxPercent?.toFixed(2)).toBe("19.00");
    expect(summariseCheckout(observed({ amountSubtotal: 600, amountTax: 0 })).taxPercent?.toFixed(2)).toBe("0.00");
  });

  it.each([
    ["a zero subtotal", 0, 0],
    ["a missing subtotal", null, 960],
    ["missing tax", 4800, null],
    ["a negative subtotal", -100, 0],
  ])("%s gives no share at all, never a made-up one", (_name, amountSubtotal, amountTax) => {
    expect(summariseCheckout(observed({ amountSubtotal, amountTax })).taxPercent).toBeNull();
  });

  it("reports the currency as read, so a checkout shown in pounds still gives the right share", () => {
    const summary = summariseCheckout(observed({ currency: "gbp", amountSubtotal: 3790, amountTax: 758, amountTotal: 4548, country: "GB" }));
    expect(summary.currency).toBe("gbp");
    expect(summary.taxPercent).toBe(20);
    expect(summary.amountSubtotal).toBe(3790);
  });

  it("carries what the buyer was shown when Stripe showed another currency", () => {
    const presentedIn = { currency: "gbp", subtotal: null, tax: null, total: 4548 };
    const summary = summariseCheckout(observed({ amountSubtotal: 4800, amountTax: 960, amountTotal: 5760, presentedIn }));
    expect(summary.presentedIn).toEqual(presentedIn);
    expect(summary.currency).toBe("usd");
    expect(summary.taxPercent).toBe(20);
  });

  it("is paid only when the checkout is complete and the payment is paid", () => {
    expect(summariseCheckout(observed({})).paid).toBe(true);
    expect(summariseCheckout(observed({ status: "open", paymentStatus: "unpaid" })).paid).toBe(false);
    expect(summariseCheckout(observed({ status: "complete", paymentStatus: "unpaid" })).paid).toBe(false);
    expect(summariseCheckout(observed({ status: "complete", paymentStatus: "no_payment_required" })).paid).toBe(false);
    expect(summariseCheckout(observed({ status: "expired", paymentStatus: "paid" })).paid).toBe(false);
    expect(summariseCheckout(observed({ status: null, paymentStatus: "paid" })).paid).toBe(false);
  });

  it("keeps every field it was handed", () => {
    const given = observed({ managedPayments: null, country: null });
    expect(summariseCheckout(given)).toEqual({ ...given, taxPercent: 0, paid: true });
  });
});

describe("the bank's extra check is read from the checkout's own payment, never the customer's newest charge (WR-09)", () => {
  const paid = (over: Partial<ObservedInvoicePayment> = {}): ObservedInvoicePayment => ({
    status: "paid",
    paymentIntentId: "pi_first",
    chargeId: null,
    ...over,
  });
  const charge = (over: Partial<ObservedCharge> = {}): ObservedCharge => ({
    id: "ch_first",
    status: "succeeded",
    threeDSecureResult: "authenticated",
    ...over,
  });

  describe("ownPaymentOf", () => {
    it("is the one paid payment on the checkout's invoice, by its payment intent", () => {
      expect(ownPaymentOf("in_first", [paid()])).toEqual({ status: "found", paymentIntentId: "pi_first", chargeId: null });
    });

    it("is the one paid payment by its charge when Stripe names the charge", () => {
      expect(ownPaymentOf("in_first", [paid({ paymentIntentId: null, chargeId: "ch_first" })])).toEqual({
        status: "found",
        paymentIntentId: null,
        chargeId: "ch_first",
      });
    });

    it("ignores a payment that was tried and not paid", () => {
      const own = ownPaymentOf("in_first", [paid({ status: "canceled", paymentIntentId: "pi_failed" }), paid()]);
      expect(own).toEqual({ status: "found", paymentIntentId: "pi_first", chargeId: null });
    });

    it.each([
      ["no invoice", null, [paid()], "no invoice"],
      ["nothing on the invoice", "in_first", [], "no paid payment"],
      ["nothing paid yet", "in_first", [paid({ status: "open" })], "no paid payment"],
      ["two paid payments", "in_first", [paid(), paid({ paymentIntentId: "pi_other" })], "2 paid payments"],
      ["a payment naming nothing", "in_first", [paid({ paymentIntentId: null, chargeId: null })], "neither a payment intent nor a charge"],
    ] as [string, string | null, ObservedInvoicePayment[], string][])("is not found for %s, and says why", (_name, invoice, payments, why) => {
      const own = ownPaymentOf(invoice, payments);
      expect(own.status).toBe("not-found");
      expect(own.status === "not-found" ? own.reason : "").toContain(why);
    });
  });

  describe("ownChargeOf", () => {
    const found = ownPaymentOf("in_first", [paid()]);

    it("is the charge the payment names, even when the customer has newer ones", () => {
      const own = ownPaymentOf("in_first", [paid({ paymentIntentId: null, chargeId: "ch_first" })]);
      const newer = charge({ id: "ch_renewal", threeDSecureResult: "not_supported" });
      expect(ownChargeOf(own, [newer, charge()])?.id).toBe("ch_first");
    });

    it("is the one charge that succeeded when a payment was declined first and then paid", () => {
      const declined = charge({ id: "ch_declined", status: "failed", threeDSecureResult: null });
      expect(ownChargeOf(found, [declined, charge()])?.id).toBe("ch_first");
    });

    it("is nothing when it cannot be told which charge, or when the payment is not found", () => {
      expect(ownChargeOf(found, [charge(), charge({ id: "ch_second" })])).toBeNull();
      expect(ownChargeOf(found, [])).toBeNull();
      expect(ownChargeOf(ownPaymentOf(null, []), [charge()])).toBeNull();
      expect(ownChargeOf(ownPaymentOf("in_first", [paid({ paymentIntentId: null, chargeId: "ch_x" })]), [charge()])).toBeNull();
    });
  });

  describe("bankCheckLine", () => {
    it("names the result and the charge it came from", () => {
      expect(bankCheckLine(ownPaymentOf("in_first", [paid()]), charge())).toBe(
        "bank's extra check: authenticated (charge ch_first, this checkout's own payment)",
      );
    });

    it("says not readable, and names the charge looked at, when the charge carries no result", () => {
      const line = bankCheckLine(ownPaymentOf("in_first", [paid()]), charge({ threeDSecureResult: null }));
      expect(line).toContain("not readable here");
      expect(line).toContain("charge ch_first");
      expect(line).toContain("card 4242");
    });

    it("says not readable, and why, when the payment cannot be followed", () => {
      expect(bankCheckLine(ownPaymentOf(null, []), null)).toBe(
        "bank's extra check: not readable here (this checkout has no invoice, so its own payment cannot be followed)",
      );
    });

    it("says not readable, naming the payment, when no charge was found for it", () => {
      expect(bankCheckLine(ownPaymentOf("in_first", [paid()]), null)).toBe(
        "bank's extra check: not readable here (no charge could be found for this checkout's own payment pi_first)",
      );
    });

    it("a later renewal's charge can never be reported as this checkout's", () => {
      const own = ownPaymentOf("in_first", [paid({ paymentIntentId: null, chargeId: "ch_first" })]);
      const renewal = charge({ id: "ch_renewal", threeDSecureResult: "not_supported" });
      const line = bankCheckLine(own, ownChargeOf(own, [renewal]));
      expect(line).not.toContain("ch_renewal");
      expect(line).not.toContain("not_supported");
      expect(line).toContain("not readable here");
    });
  });

  it("the tool follows the checkout to its own payment and no longer lists the customer's charges", () => {
    const script = readFileSync(fileURLToPath(new URL("../../scripts/stripe-test-checkout.ts", import.meta.url)), "utf8");
    expect(script).toContain("stripe.invoicePayments.list({ invoice: invoiceId");
    expect(script).toContain("bankCheckLine(own, ownChargeOf(own, charges))");
    expect(script).not.toMatch(/charges\.list\(\{\s*customer/);
  });
});

describe("summariseSubscription: what a plan is on, and where it is going", () => {
  const observed = (over: Partial<ObservedSubscription>): ObservedSubscription => ({
    id: "sub_x1",
    status: "active",
    livemode: false,
    lookupKey: "founders_low_month",
    unitAmount: 300,
    interval: "month",
    cancelAtPeriodEnd: false,
    managedPayments: true,
    scheduled: [],
    pendingUpdate: false,
    billingAnchor: 1797408000,
    periodStart: 1797408000,
    periodEnd: 1800000000,
    cancelAt: null,
    canceledAt: null,
    cancelFeedback: null,
    latestBill: null,
    charges: [],
    ...over,
  });

  it("a plan on a founders' price is in the founders' set, and every price is a founders' price", () => {
    expect(summariseSubscription(observed({}))).toMatchObject({ set: "founders", everFounders: true });
  });

  it("a plan on a normal price is in the normal set", () => {
    expect(summariseSubscription(observed({ lookupKey: "low_month", unitAmount: 600 }))).toMatchObject({ set: "normal", everFounders: false });
  });

  it("a founders' plan scheduled onto another founders' price is still all founders' prices", () => {
    const scheduled = [{ lookupKey: "founders_low_year", startsAt: 1800000000 }];
    expect(summariseSubscription(observed({ scheduled }))).toMatchObject({ set: "founders", everFounders: true });
  });

  it("a founders' plan scheduled onto a normal price is caught: this is the failure D-09 forbids", () => {
    const scheduled = [
      { lookupKey: "founders_low_year", startsAt: 1800000000 },
      { lookupKey: "low_year", startsAt: 1900000000 },
    ];
    expect(summariseSubscription(observed({ scheduled }))).toMatchObject({ set: "founders", everFounders: false });
  });

  it("a scheduled price with no lookup key is not a founders' price", () => {
    expect(summariseSubscription(observed({ scheduled: [{ lookupKey: null, startsAt: null }] })).everFounders).toBe(false);
  });

  it.each([["no lookup key", null], ["a made-up key", "founders_low_week"], ["a price id", "price_123"]])(
    "a plan on a price with %s belongs to no set",
    (_name, lookupKey) => {
      expect(summariseSubscription(observed({ lookupKey }))).toMatchObject({ set: null, everFounders: false });
    },
  );

  it("keeps every field it was handed", () => {
    const given = observed({ cancelAtPeriodEnd: true, pendingUpdate: true, managedPayments: null });
    expect(summariseSubscription(given)).toEqual({ ...given, set: "founders", everFounders: true, ending: true, payNowUrl: null });
  });

  it("carries the period's end, the cancel times, the last bill and its charges through untouched", () => {
    const given = observed({
      status: "past_due",
      periodEnd: 1802000000,
      cancelAt: 1802000000,
      canceledAt: 1800500000,
      cancelFeedback: "too_expensive",
      latestBill: bill({ status: "open", amountPaid: 0 }),
      charges: [charge({ status: "failed" })],
    });
    expect(summariseSubscription(given)).toMatchObject({
      status: "past_due",
      periodEnd: 1802000000,
      cancelAt: 1802000000,
      canceledAt: 1800500000,
      cancelFeedback: "too_expensive",
      latestBill: given.latestBill,
      charges: given.charges,
    });
  });

  it.each([
    ["neither field says so", { cancelAt: null, cancelAtPeriodEnd: false }, false],
    ["a time to end at is set, the way Stripe's page cancels a plan today", { cancelAt: 1802000000, cancelAtPeriodEnd: false }, true],
    ["the older end-of-period mark is set", { cancelAt: null, cancelAtPeriodEnd: true }, true],
    ["both are set", { cancelAt: 1802000000, cancelAtPeriodEnd: true }, true],
  ] as [string, Partial<ObservedSubscription>, boolean][])("a plan is ending when %s", (_name, over, ending) => {
    expect(summariseSubscription(observed(over)).ending).toBe(ending);
  });

  it.each([
    ["an unpaid bill with a pay page", bill({ status: "open", amountPaid: 0 }), "https://invoice.stripe.com/i/test-pay-page"],
    ["an unpaid bill with no pay page", bill({ status: "open", amountPaid: 0, payPageUrl: null }), null],
    ["a paid bill", bill({ status: "paid" }), null],
    ["a bill still being drawn up", bill({ status: "draft", amountPaid: 0 }), null],
    ["a bill that was voided", bill({ status: "void", amountPaid: 0 }), null],
    ["a bill with no status", bill({ status: null, amountPaid: 0 }), null],
  ] as [string, ObservedBill, string | null][])("the pay-now link is offered only for an unpaid bill that has a pay page: %s", (_name, latestBill, payNowUrl) => {
    expect(summariseSubscription(observed({ latestBill })).payNowUrl).toBe(payNowUrl);
  });

  it("with no bill there is no pay-now link", () => {
    expect(summariseSubscription(observed({ latestBill: null })).payNowUrl).toBeNull();
  });
});

/** A bill as the tool reads it. The figures are made up and are nobody's price. */
function bill(over: Partial<ObservedBill> = {}): ObservedBill {
  return {
    id: "in_x1",
    status: "paid",
    total: 450,
    amountPaid: 450,
    currency: "usd",
    payPageUrl: "https://invoice.stripe.com/i/test-pay-page",
    ...over,
  };
}

/** A charge on a bill as the tool reads it. */
function charge(over: Partial<ObservedBillCharge> = {}): ObservedBillCharge {
  return { id: "ch_x1", amount: 450, currency: "usd", status: "succeeded", refunded: false, amountRefunded: 0, disputed: false, ...over };
}

describe("subscriptionLines: what the tool prints for a plan's state, its last bill and that bill's charges", () => {
  /** A stand-in for the script's own way of writing a moment, so the lines are the same on any machine. */
  const when = (seconds: number) => `<${seconds}>`;

  const plan = (over: Partial<ObservedSubscription>): ObservedSubscription => ({
    id: "sub_x1",
    status: "active",
    livemode: false,
    lookupKey: "low_month",
    unitAmount: PRICES.find((price) => price.lookupKey === "low_month")?.cents ?? null,
    interval: "month",
    cancelAtPeriodEnd: false,
    managedPayments: true,
    scheduled: [],
    pendingUpdate: false,
    billingAnchor: 1797408000,
    periodStart: 1797408000,
    periodEnd: 1800000000,
    cancelAt: null,
    canceledAt: null,
    cancelFeedback: null,
    latestBill: bill(),
    charges: [charge()],
    ...over,
  });

  /** The tool's own clock in these tests, in seconds: part-way through the plan's first period. */
  const NOW = 1798000000;
  const lines = (over: Partial<ObservedSubscription>, now = NOW) => subscriptionLines(summariseSubscription(plan(over)), when, now);

  // Plan 30-12 (D-24): the read-back also says the billing anchor, whether it is still ahead, and the period's start.
  it("a paid-up plan: status, the anchor behind it, the period's start and end, not ending, the bill and its one charge", () => {
    expect(lines({})).toEqual([
      "status: active",
      "billing anchor: <1797408000>, passed",
      "period started: <1797408000>",
      "paid period ends: <1800000000>",
      "set to end: no",
      "cancelled on: not cancelled",
      "last bill: in_x1, paid, total 4.50 usd (450), paid 4.50 usd (450), pay page: yes",
      "charge ch_x1: 4.50 usd (450), succeeded, refunded: no, disputed: no",
    ]);
  });

  it("a plan cancelled on Stripe's page: when it ends, when cancel was pressed and the reason given", () => {
    const said = lines({ cancelAt: 1800000000, canceledAt: 1799000000, cancelFeedback: "too_expensive" });
    expect(said).toContain("set to end: <1800000000>");
    expect(said).toContain("cancelled on: <1799000000> (reason given: too_expensive)");
  });

  it("a plan cancelled with the question skipped says no reason was given", () => {
    expect(lines({ cancelAt: 1800000000, canceledAt: 1799000000 })).toContain("cancelled on: <1799000000> (reason given: none)");
  });

  it("a plan marked the older way reads as ending at the end of the paid period", () => {
    expect(lines({ cancelAtPeriodEnd: true })).toContain("set to end: at the end of the paid period");
  });

  it("a plan whose item reports no period says so, never a made-up date", () => {
    expect(lines({ periodEnd: null })).toContain("paid period ends: not reported");
  });

  it("a renewal whose card failed: the status, the unpaid bill, its pay-now link and the failed charge", () => {
    const said = lines({
      status: "past_due",
      latestBill: bill({ id: "in_x2", status: "open", amountPaid: 0 }),
      charges: [charge({ id: "ch_x2", status: "failed" })],
    });
    expect(said).toEqual([
      "status: past_due",
      "billing anchor: <1797408000>, passed",
      "period started: <1797408000>",
      "paid period ends: <1800000000>",
      "set to end: no",
      "cancelled on: not cancelled",
      "last bill: in_x2, open, total 4.50 usd (450), paid 0.00 usd (0), pay page: yes",
      "the last bill is unpaid; its pay-now link:",
      "https://invoice.stripe.com/i/test-pay-page",
      "charge ch_x2: 4.50 usd (450), failed, refunded: no, disputed: no",
    ]);
  });

  it("an unpaid bill with no pay page prints no link", () => {
    const said = lines({ latestBill: bill({ status: "open", amountPaid: 0, payPageUrl: null }) });
    expect(said).toContain("last bill: in_x1, open, total 4.50 usd (450), paid 0.00 usd (0), pay page: no");
    expect(said.join("\n")).not.toContain("pay-now link");
    expect(said.join("\n")).not.toContain("https://");
  });

  it("a paid bill never prints its pay page's link, only that it has one", () => {
    expect(lines({}).join("\n")).not.toContain("https://");
  });

  it("a refunded charge says in full or in part, and a disputed one says so", () => {
    expect(lines({ charges: [charge({ refunded: true, amountRefunded: 450 })] })).toContain(
      "charge ch_x1: 4.50 usd (450), succeeded, refunded: in full, disputed: no",
    );
    expect(lines({ charges: [charge({ amountRefunded: 200 })] })).toContain(
      "charge ch_x1: 4.50 usd (450), succeeded, refunded: in part, 2.00 usd (200), disputed: no",
    );
    expect(lines({ charges: [charge({ disputed: true })] })).toContain("charge ch_x1: 4.50 usd (450), succeeded, refunded: no, disputed: yes");
  });

  it("every charge tried for the bill is printed, in the order handed in", () => {
    const said = lines({ charges: [charge({ id: "ch_new" }), charge({ id: "ch_old", status: "failed" })] });
    expect(said.filter((line) => line.startsWith("charge "))).toEqual([
      "charge ch_new: 4.50 usd (450), succeeded, refunded: no, disputed: no",
      "charge ch_old: 4.50 usd (450), failed, refunded: no, disputed: no",
    ]);
  });

  it("a bill with no charge, charges that could not be read, and no bill at all each say which", () => {
    expect(lines({ charges: [] })).toContain("charges on the last bill: none found");
    expect(lines({ charges: null })).toContain("charges on the last bill: not readable here");
    const none = lines({ latestBill: null, charges: [] });
    expect(none).toContain("last bill: none");
    expect(none.join("\n")).not.toContain("charges on the last bill");
  });

  describe("a plan bought in the free month, before its first payment (plan 30-12, D-24)", () => {
    /** As the sitting hopes to read it: the anchor ahead, and no bill yet. What Stripe really reports is what is being learned. */
    const waiting = { billingAnchor: 1800012000, periodStart: 1800000000, periodEnd: 1800012000, latestBill: null, charges: [] };

    it("says Stripe's state, the anchor and that it is still ahead, the period's start and end, no bill, and that it is not set to end", () => {
      expect(lines(waiting, 1800000600)).toEqual([
        "status: active",
        "billing anchor: <1800012000>, still ahead",
        "period started: <1800000000>",
        "paid period ends: <1800012000>",
        "set to end: no",
        "cancelled on: not cancelled",
        "last bill: none",
      ]);
    });

    it("the anchor is ahead up to the second before it, and passed at its own second and after", () => {
      expect(lines(waiting, 1800011999)).toContain("billing anchor: <1800012000>, still ahead");
      expect(lines(waiting, 1800012000)).toContain("billing anchor: <1800012000>, passed");
      expect(lines(waiting, 1800012001)).toContain("billing anchor: <1800012000>, passed");
    });

    it("a first bill of nothing, if Stripe makes one, is printed with its state and amount like any other", () => {
      const said = lines({ ...waiting, latestBill: bill({ id: "in_x0", total: 0, amountPaid: 0 }), charges: [] }, 1800000600);
      expect(said).toContain("last bill: in_x0, paid, total 0.00 usd (0), paid 0.00 usd (0), pay page: yes");
      expect(said).toContain("charges on the last bill: none found");
    });

    it("cancelled before the first payment: it says when it is set to end, beside the anchor", () => {
      const said = lines({ ...waiting, cancelAt: 1800012000, canceledAt: 1800000300 }, 1800000600);
      expect(said).toContain("billing anchor: <1800012000>, still ahead");
      expect(said).toContain("set to end: <1800012000>");
      expect(said).toContain("cancelled on: <1800000300> (reason given: none)");
    });

    it("an anchor or a period's start Stripe does not report says so, never a made-up time", () => {
      expect(lines({ billingAnchor: null })).toContain("billing anchor: not reported");
      expect(lines({ periodStart: null })).toContain("period started: not reported");
    });

    it("a clock that is not a time says nothing about ahead or passed", () => {
      expect(lines(waiting, Number.NaN)).toContain("billing anchor: <1800012000>");
    });

    it("the read-back ends nothing: it only makes lines, and the script reads the plan and writes nothing for it", () => {
      const script = readFileSync(fileURLToPath(new URL("../../scripts/stripe-test-checkout.ts", import.meta.url)), "utf8");
      const show = script.slice(script.indexOf("async function observeSubscription("), script.indexOf("// renew"));
      expect(show).toContain("billingAnchor:");
      expect(show).toContain("periodStart:");
      expect(show).toContain("subscriptionLines(summary, when, ");
      expect(show).not.toMatch(/\.(?:update|create|cancel|del|delete)\s*\(/);
    });
  });

  it("a bill with no status says so", () => {
    expect(lines({ latestBill: bill({ status: null }) })).toContain("last bill: in_x1, no status, total 4.50 usd (450), paid 4.50 usd (450), pay page: yes");
  });

  it("every line is one line", () => {
    for (const line of lines({ status: "past_due", latestBill: bill({ status: "open" }) })) expect(line).not.toContain("\n");
  });
});

describe("money: an amount in a currency's smallest unit, with the raw figure beside it", () => {
  it("reads as money and keeps the figure Stripe gave", () => {
    expect(money(450, "usd")).toBe("4.50 usd (450)");
    expect(money(0, "gbp")).toBe("0.00 gbp (0)");
    expect(money(12345, "eur")).toBe("123.45 eur (12345)");
  });

  it("says so when there is no amount or no currency", () => {
    expect(money(null, "usd")).toBe("not reported");
    expect(money(450, null)).toBe("4.50 (no currency) (450)");
  });
});

describe("onePlanOf: the customer's one plan that is still running", () => {
  const plans = (...statuses: string[]) => statuses.map((status, index) => ({ id: `sub_${index + 1}`, status }));

  it("a plan that is over is one that was cancelled or never got paid for", () => {
    expect(ENDED_PLAN_STATUSES).toEqual(["canceled", "incomplete_expired"]);
  });

  it.each([["active"], ["past_due"], ["trialing"], ["unpaid"], ["incomplete"], ["paused"]])("a plan that is %s is still running", (status) => {
    expect(onePlanOf(plans(status))).toEqual({ status: "found", plan: { id: "sub_1", status } });
  });

  it("plans that are over are passed by, so a customer who bought again has one plan", () => {
    expect(onePlanOf(plans("canceled", "active", "incomplete_expired"))).toEqual({ status: "found", plan: { id: "sub_2", status: "active" } });
  });

  it("hands back the very plan it was given, whatever else it carries", () => {
    const given = { id: "sub_x1", status: "past_due", items: ["an item"] };
    const found = onePlanOf([given]);
    expect(found.status === "found" && found.plan).toBe(given);
  });

  it("no plan, or only plans that are over, is not one plan, and the reason says so", () => {
    expect(onePlanOf([])).toEqual({ status: "not-found", reason: "this customer has no plan" });
    expect(onePlanOf(plans("canceled", "incomplete_expired"))).toEqual({
      status: "not-found",
      reason: "this customer has no plan that is still running (2 that are over)",
    });
  });

  it("two running plans is not one plan: it names them rather than pick", () => {
    expect(onePlanOf(plans("active", "canceled", "past_due"))).toEqual({
      status: "not-found",
      reason: "this customer has 2 plans still running (sub_1, sub_3)",
    });
  });
});

describe("renew: which way a plan is billed today, and what is sent", () => {
  const monthly = (over: Partial<Parameters<typeof chooseRenew>[0]> = {}) => ({
    previewDue: 0,
    currency: "usd",
    lookupKey: "low_month",
    itemId: "si_x1",
    yearlyPriceId: "price_low_year",
    ...over,
  });
  const bill = (over: Partial<ObservedBill> = {}): ObservedBill => ({ id: "in_new", status: "paid", total: 5400, amountPaid: 5400, currency: "usd", payPageUrl: null, ...over });

  it("one dollar is the least a moved billing date must bill, and both ways bill at once and change the plan even on a failed card", () => {
    expect(RENEW_LEAST_CENTS).toBe(100);
    expect(RENEW_BEHAVIOURS).toEqual({ proration_behavior: "always_invoice", payment_behavior: "allow_incomplete", expand: ["latest_invoice"] });
  });

  it("the preview asks about the billing date moved to now on this customer's plan, and nothing else", () => {
    expect(renewPreviewParams("cus_x1", "sub_x1")).toEqual({
      customer: "cus_x1",
      subscription: "sub_x1",
      subscription_details: { billing_cycle_anchor: { type: "now" }, proration_behavior: "always_invoice" },
    });
  });

  it.each([
    ["low_month", "low_year"],
    ["high_month", "high_year"],
    ["founders_low_month", "founders_low_year"],
    ["founders_high_month", "founders_high_year"],
  ])("the yearly price of %s is %s: the same tier in the same price list", (from, to) => {
    expect(LOOKUP_KEYS).toContain(from);
    expect(LOOKUP_KEYS).toContain(to);
    expect(yearlyKeyFor(from)).toBe(to);
  });

  it("every monthly price in the catalogue has a yearly one, and it costs more", () => {
    for (const price of PRICES.filter((entry) => entry.interval === "month")) {
      const yearly = PRICES.find((entry) => entry.lookupKey === yearlyKeyFor(price.lookupKey));
      expect(yearly, price.lookupKey).toMatchObject({ tier: price.tier, set: price.set, interval: "year" });
      expect(yearly!.cents, price.lookupKey).toBeGreaterThan(price.cents);
    }
  });

  it.each([["low_year"], ["high_year"], ["founders_low_year"], ["some_other_price"], [null], [undefined], [7], [""]])(
    "there is no yearly price to move to from %s",
    (from) => {
      expect(yearlyKeyFor(from)).toBeNull();
    },
  );

  it.each([[100], [101], [600], [12000]])("a preview of %i cents moves the billing date, whatever price the plan is on", (previewDue) => {
    for (const lookupKey of ["low_month", "high_year", "some_other_price", null]) {
      const choice = chooseRenew(monthly({ previewDue, lookupKey, itemId: null, yearlyPriceId: null }));
      expect(choice.way).toBe("billing-date");
      if (choice.way !== "billing-date") return;
      expect(choice.params).toEqual({
        billing_cycle_anchor: { type: "now" },
        proration_behavior: "always_invoice",
        payment_behavior: "allow_incomplete",
        expand: ["latest_invoice"],
      });
      expect(choice.says).toContain(money(previewDue, "usd"));
      expect(choice.says).toContain("the billing date is moved to now");
    }
  });

  it.each([[0], [1], [99], [-250], [null]])("a preview of %s cents moves a monthly plan to its yearly price instead", (previewDue) => {
    const choice = chooseRenew(monthly({ previewDue }));
    expect(choice.way).toBe("yearly-price");
    if (choice.way !== "yearly-price") return;
    expect(choice.yearlyLookupKey).toBe("low_year");
    expect(choice.params).toEqual({
      items: [{ id: "si_x1", price: "price_low_year" }],
      proration_behavior: "always_invoice",
      payment_behavior: "allow_incomplete",
      expand: ["latest_invoice"],
    });
    // The date is not moved as well: one change, not two.
    expect(choice.params).not.toHaveProperty("billing_cycle_anchor");
    expect(choice.says).toContain("from low_month to low_year");
    expect(choice.says).toContain("This leaves the test plan on the yearly price");
    expect(choice.says).toContain(previewDue === null ? "Stripe gave no figure" : money(previewDue, "usd"));
  });

  it("a founders' monthly plan moves to the founders' yearly price, never to a normal one", () => {
    const choice = chooseRenew(monthly({ lookupKey: "founders_high_month", yearlyPriceId: "price_founders_high_year" }));
    expect(choice).toMatchObject({ way: "yearly-price", yearlyLookupKey: "founders_high_year" });
  });

  it.each([
    ["a yearly plan", { lookupKey: "high_year", yearlyPriceId: null }, "has no yearly price in the catalogue to move to"],
    ["a price outside the catalogue", { lookupKey: "some_other_price", yearlyPriceId: null }, "has no yearly price in the catalogue to move to"],
    ["a price with no lookup key", { lookupKey: null, yearlyPriceId: null }, "a price with no lookup key"],
    ["a plan without exactly one item", { itemId: null }, "does not have exactly one item"],
    ["a sandbox without the yearly price", { yearlyPriceId: null }, "no switched-on price holds the lookup key low_year"],
  ] as const)("%s with a preview under a dollar cannot be billed today, and nothing is sent", (_name, over, why) => {
    for (const previewDue of [0, 99, null]) {
      const choice = chooseRenew(monthly({ ...over, previewDue }));
      expect(choice.way).toBe("none");
      expect(choice).not.toHaveProperty("params");
      expect(choice.says).toContain(why);
      expect(choice.says).toContain("This plan cannot be billed today");
    }
  });

  it("the two requests are never the same object twice: a caller that changes one does not change the next", () => {
    const first = chooseRenew(monthly({ previewDue: 500 }));
    const second = chooseRenew(monthly({ previewDue: 500 }));
    if (first.way !== "billing-date" || second.way !== "billing-date") throw new Error("expected the billing date");
    first.params.expand.push("customer");
    expect(second.params.expand).toEqual(["latest_invoice"]);
    expect(RENEW_BEHAVIOURS.expand).toEqual(["latest_invoice"]);
  });

  describe("what it says afterwards", () => {
    const dated = chooseRenew(monthly({ previewDue: 450 }));
    const yearly = chooseRenew(monthly());
    if (dated.way === "none" || yearly.way === "none") throw new Error("expected a change");

    it("a paid bill after moving the date: what was done, the status, the amount and that it was paid", () => {
      const { made, lines } = renewOutcomeLines(dated, { statusAfter: "active", lookupKeyAfter: "low_month", billBefore: "in_old", bill: bill({ total: 450, amountPaid: 450 }) });
      expect(made).toBe(true);
      expect(lines).toEqual([
        "done: the billing date was moved to now, billed at once",
        "plan, after: active, on low_month",
        `new bill: in_new, paid, amount ${money(450, "usd")}, paid ${money(450, "usd")}`,
        "the new bill was paid: yes",
      ]);
    });

    it("the yearly way says the test plan stays on the yearly price", () => {
      const { made, lines } = renewOutcomeLines(yearly, { statusAfter: "active", lookupKeyAfter: "low_year", billBefore: "in_old", bill: bill() });
      expect(made).toBe(true);
      expect(lines[0]).toBe("done: the plan was moved to low_year, with the difference billed at once");
      expect(lines[1]).toBe("plan, after: active, on low_year");
      expect(lines[2]).toBe("this test plan is now on the yearly price (low_year) and stays there: renew does not move it back");
      expect(lines[4]).toBe("the new bill was paid: yes");
    });

    it("a card that failed: the bill is there and it says plainly that it was not paid, with the plan's status", () => {
      const { made, lines } = renewOutcomeLines(dated, { statusAfter: "past_due", lookupKeyAfter: "low_month", billBefore: "in_old", bill: bill({ status: "open", amountPaid: 0 }) });
      expect(made).toBe(true);
      expect(lines).toContain("plan, after: past_due, on low_month");
      expect(lines).toContain(`new bill: in_new, open, amount ${money(5400, "usd")}, paid ${money(0, "usd")}`);
      expect(lines).toContain("the new bill was paid: no (open)");
    });

    it.each([
      ["the same bill as before", bill({ id: "in_old" }), "still in_old"],
      ["no bill at all", null, "none"],
    ])("%s is no new bill, and it never says one was paid", (_name, latest, said) => {
      const { made, lines } = renewOutcomeLines(dated, { statusAfter: "active", lookupKeyAfter: "low_month", billBefore: "in_old", bill: latest });
      expect(made).toBe(false);
      expect(lines.at(-1)).toContain("Stripe made no new bill");
      expect(lines.at(-1)).toContain(said);
      expect(lines.join("\n")).not.toContain("was paid");
    });
  });
});

describe("the two scripts never delete, and the tool reaches a plan's charges only through its own bill", () => {
  const read = (path: string) => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), "utf8");

  it.each(["scripts/stripe-catalog.ts", "scripts/stripe-test-checkout.ts"])("%s calls no delete on anything in Stripe", (path) => {
    const script = read(path);
    expect(script).not.toMatch(/\.del\s*\(/);
    expect(script).not.toMatch(/stripe\.[A-Za-z.]+\.(?:delete|cancel|remove)\s*\(/);
  });

  it("the catalogue script plans the setups, and switches an old one off by making it inactive", () => {
    const script = read("scripts/stripe-catalog.ts");
    expect(script).toContain("planPortalSetups(");
    expect(script).toContain("stripe.billingPortal.configurations.update(action.id, { active: false })");
    expect(script).toContain("as expected`");
    expect(script).toContain("PORTAL_SETUPS.length");
  });

  it("the tool finds a setup by its mark, never by a typed id, and checks a move up against the plan's own price", () => {
    const script = read("scripts/stripe-test-checkout.ts");
    expect(script).toContain("findPortalSetupId(");
    // Plan 30-04: a founders' price of the lower tier moves up in two setups, so the tool asks for every setup a plan
    // on the price moves up in. It asked `moveUpSetupFor(`, which answered one.
    expect(script).toContain("const own = moveUpSetupsFrom(planKey);");
    expect(script).toContain("if (!own.some((name) => name === setup)) {");
    // And it no longer picks a setup for a plan's card and cancelling by its price: that is always manage.
    expect(script).not.toContain("manageSetupFor");
    expect(script).not.toMatch(/["'`]bpc_/);
  });

  it("the tool opens straight on a new card, on cancelling and on confirming a move, by Stripe's own three names", () => {
    const script = read("scripts/stripe-test-checkout.ts");
    expect(script).toContain('type: "payment_method_update"');
    expect(script).toContain('type: "subscription_cancel"');
    expect(script).toContain('type: "subscription_update_confirm"');
  });

  it("renew changes a plan in one request only, the one the rule chose, after asking Stripe for a preview that changes nothing", () => {
    const script = read("scripts/stripe-test-checkout.ts");
    // The first sitting found that moving the date with nothing charged for the days left makes no bill: that way is gone.
    expect(script).not.toContain('proration_behavior: "none"');
    expect(script).toContain("stripe.subscriptions.update(plan.id, choice.params)");
    expect(script.match(/stripe\.subscriptions\.update\(/g) ?? []).toHaveLength(1);
    expect(script.match(/stripe\.subscriptions\.[A-Za-z]+\(/g)?.filter((call) => !/\.(?:list|retrieve|update)\($/.test(call)) ?? []).toEqual([]);

    const renew = script.slice(script.indexOf("async function renewPlan("), script.indexOf("// events"));
    const [asked, chosen, stopped, changed] = [
      renew.indexOf("previewOfBillingDate("),
      renew.indexOf("chooseRenew("),
      renew.indexOf('if (choice.way === "none")'),
      renew.indexOf("stripe.subscriptions.update("),
    ];
    expect(asked).toBeGreaterThan(0);
    expect(chosen).toBeGreaterThan(asked);
    expect(stopped).toBeGreaterThan(chosen);
    expect(changed).toBeGreaterThan(stopped);
    // The preview is Stripe's own "what would this bill" request, with the pure half's parameters.
    expect(script).toContain("stripe.invoices.createPreview(renewPreviewParams(customerId, planId))");
    expect(script.match(/stripe\.invoices\.[A-Za-z]+\(/g)?.filter((call) => !/\.(?:retrieve|createPreview)\($/.test(call)) ?? []).toEqual([]);
    // It still works on the customer's one plan only.
    expect(renew).toContain("onePlanOf(await plansOf(stripe, customerId))");
  });

  it("the tool's header says that renew charges the test card, and that the yearly way leaves the plan on the yearly price", () => {
    const header = read("scripts/stripe-test-checkout.ts").split("*/")[0];
    expect(header).toContain("THIS CHARGES THE TEST CARD");
    expect(header).toContain("LEAVES THE TEST PLAN ON THE YEARLY PRICE");
    expect(header).not.toContain("nothing\n *   charged");
    expect(header).not.toMatch(/nothing\s+\*?\s*charged or credited/);
  });

  it("a plan's charges are read from its latest bill's own payments, never from the customer's list of charges", () => {
    const script = read("scripts/stripe-test-checkout.ts");
    expect(script).toContain("stripe.invoicePayments.list({ invoice: billId");
    expect(script).not.toMatch(/charges\.list\(\{\s*customer/);
  });

  it("the tool still refuses a live key before Stripe's SDK is loaded, and has no option that lets one through (T-29-11)", () => {
    const script = read("scripts/stripe-test-checkout.ts");
    const refusal = script.indexOf('if (verdict.mode !== "test")');
    const sdk = script.indexOf('await import("stripe")');
    expect(refusal).toBeGreaterThan(0);
    expect(sdk).toBeGreaterThan(refusal);
    expect(script.match(/await import\("stripe"\)/g) ?? []).toHaveLength(1);
    expect(script).not.toMatch(/keyUse\(/);
  });

  it("every object the tool's new commands read is checked for test data", () => {
    const script = read("scripts/stripe-test-checkout.ts");
    for (const what of ["subscription ${", "invoice ${", "invoice payment ${", "charge ${", "portal session ${", "portal setup ${"]) {
      expect(script).toContain(`mustBeTestData(\`${what}`);
    }
  });
});

describe("the tax stand-in's data (D-21)", () => {
  it("uses a public business address in California as the head office, never the founder's own", () => {
    expect(TAX_STAND_IN.headOffice).toEqual({ line1: "510 Townsend St", city: "San Francisco", state: "CA", postalCode: "94103", country: "US" });
    expect(TAX_STAND_IN.headOffice).toEqual(caseOf("ca").address);
  });

  it("takes its tax behaviour and tax code from the catalogue", () => {
    expect(TAX_STAND_IN.taxBehavior).toBe(STRIPE_TAX_BEHAVIOR);
    expect(TAX_STAND_IN.taxBehavior).toBe("exclusive");
    expect(TAX_STAND_IN.taxCode).toBe(STRIPE_TAX_CODE);
  });

  it("registers in the three places the test cases buy from", () => {
    expect(TAX_STAND_IN.registrations).toEqual([
      { country: "GB", state: null, type: "standard", fallback: null },
      { country: "DE", state: null, type: "oss_non_union", fallback: { type: "standard", placeOfSupplyScheme: "standard" } },
      { country: "US", state: "CA", type: "state_sales_tax", fallback: null },
    ]);
    const bought = new Set(TEST_CASES.map((testCase) => testCase.address.country));
    expect(new Set(TAX_STAND_IN.registrations.map((registration) => registration.country))).toEqual(bought);
  });
});

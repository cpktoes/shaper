import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { dollars, isCatalogueLookupKey, isFoundersLookupKey, LOOKUP_KEYS, PRICES, STRIPE_TAX_BEHAVIOR, STRIPE_TAX_CODE } from "./stripe-catalog";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { offeredLookupKey } from "./founders-guard";
import {
  type CheckoutPath,
  type ObservedCharge,
  type ObservedCheckout,
  type ObservedInvoicePayment,
  type ObservedSubscription,
  type TestCase,
  bankCheckLine,
  buildTestCheckoutParams,
  cardInGroups,
  CHECKOUT_PATHS,
  classifyCheckoutRefusal,
  MANAGED_PAYMENTS_UNSUPPORTED_PARAMS,
  OPTIONAL_CHECKOUT_PARAMS,
  optionalParamsIn,
  ownChargeOf,
  ownPaymentOf,
  readTestCommand,
  refusedParamsIn,
  summariseCheckout,
  summariseSubscription,
  TAX_STAND_IN,
  TEST_CANCEL_URL,
  TEST_CARD_NOTE,
  TEST_CASES,
  TEST_COMMANDS,
  TEST_PORTAL_RETURN_URL,
  TEST_SUCCESS_URL,
  testCaseAddressLine,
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
    const founders = caseOf("founders");
    for (const foundersOffer of ["low-only", "low-and-high"]) {
      expect(offeredLookupKey({ foundersOffer, ...tierAndPeriod(founders) })).toEqual({
        status: "ok",
        lookupKey: "founders_low_month",
      });
    }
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
      expect: '$3.00 and tax $0.00 today: this is "start paying now" (D-11)',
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
    expect(TEST_CASES.find((testCase) => testCase.id === "founders")?.expect.startsWith(`${dollars(founders?.cents ?? 0)} and tax `)).toBe(true);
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
      const params = buildTestCheckoutParams({ testCase, path: "managed", priceId: PRICE_ID });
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
      const params = buildTestCheckoutParams({ testCase, path: "stand-in", priceId: PRICE_ID });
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
        const params = buildTestCheckoutParams({ testCase, path, priceId: PRICE_ID, customerId });
        const keys = keysAtAnyDepth(params);
        expect(keys.length).toBeGreaterThan(8);
        expect(keys.filter((key) => /trial/i.test(key))).toEqual([]);
        expect(JSON.stringify(params)).not.toMatch(/trial/i);
      }
    }
  });

  it("no pair carries a discount, a promotion code or tax id collection", () => {
    for (const { testCase, path } of PAIRS) {
      const keys = keysAtAnyDepth(buildTestCheckoutParams({ testCase, path, priceId: PRICE_ID }));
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
      const params = buildTestCheckoutParams({ testCase, path, priceId: PRICE_ID });
      expect(params.client_reference_id).toBe(`phase24-${testCase.id}`);
      expect(params.metadata).toEqual({ shaper_test: testCase.id });
      expect(params.subscription_data).toEqual({ metadata: { shaper_test: testCase.id } });
      expect(params.customer_email).toBe(testCase.email);
      expect("customer" in params).toBe(false);
    }
  });

  it("the five optional parameters are the ones Stripe's pages neither allow nor refuse under Managed Payments", () => {
    expect(OPTIONAL_CHECKOUT_PARAMS).toEqual(["client_reference_id", "metadata", "subscription_data.metadata", "customer_email", "customer"]);
    for (const optional of OPTIONAL_CHECKOUT_PARAMS) expect(MANAGED_PAYMENTS_UNSUPPORTED_PARAMS).not.toContain(optional);
  });

  it("with a customer made beforehand the customer is sent and the email is not: never both", () => {
    const params = buildTestCheckoutParams({ testCase: caseOf("founders"), path: "managed", priceId: PRICE_ID, customerId: "cus_x1" });
    expect(params.customer).toBe("cus_x1");
    expect("customer_email" in params).toBe(false);
  });

  it("dropping the customer falls back to the email", () => {
    const params = buildTestCheckoutParams({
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
          const params = buildTestCheckoutParams({ testCase, path, priceId: PRICE_ID, customerId, drop });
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
    const params = buildTestCheckoutParams({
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
    const withCustomer = buildTestCheckoutParams({ testCase: caseOf("founders"), path: "managed", priceId: PRICE_ID, customerId: "cus_x1" });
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
  it("knows seven commands", () => {
    expect(TEST_COMMANDS).toEqual(["cases", "open", "read", "portal", "subscription", "events", "tax-stand-in"]);
  });

  it("accepts cases and tax-stand-in on their own", () => {
    expect(readTestCommand(["cases"])).toEqual({ status: "ok", command: "cases" });
    expect(readTestCommand(["tax-stand-in"])).toEqual({ status: "ok", command: "tax-stand-in" });
  });

  it.each(TEST_CASES.map((testCase) => [testCase.id, testCase] as const))("accepts open %s and defaults to the managed path", (id, testCase) => {
    expect(readTestCommand(["open", id])).toEqual({ status: "ok", command: "open", testCase, path: "managed" });
  });

  it("accepts open with either path, the option before or after the case", () => {
    expect(readTestCommand(["open", "uk", "--path", "stand-in"])).toEqual({ status: "ok", command: "open", testCase: caseOf("uk"), path: "stand-in" });
    expect(readTestCommand(["open", "--path", "managed", "eu"])).toEqual({ status: "ok", command: "open", testCase: caseOf("eu"), path: "managed" });
  });

  it("accepts read with a test session id", () => {
    expect(readTestCommand(["read", "cs_test_a1B2"])).toEqual({ status: "ok", command: "read", sessionId: "cs_test_a1B2" });
  });

  it("accepts portal with a customer id and either set, with and without a target", () => {
    expect(readTestCommand(["portal", "cus_x1", "normal"])).toEqual({ status: "ok", command: "portal", customerId: "cus_x1", set: "normal", to: null });
    expect(readTestCommand(["portal", "cus_x1", "founders"])).toEqual({ status: "ok", command: "portal", customerId: "cus_x1", set: "founders", to: null });
    expect(readTestCommand(["portal", "cus_x1", "founders", "--to", "founders_low_year"])).toEqual({
      status: "ok",
      command: "portal",
      customerId: "cus_x1",
      set: "founders",
      to: "founders_low_year",
    });
  });

  it.each(LOOKUP_KEYS.map((key) => [key]))("accepts --to %s", (key) => {
    const answer = readTestCommand(["portal", "cus_x1", "normal", "--to", key]);
    expect(answer).toMatchObject({ status: "ok", to: key });
  });

  it("accepts subscription with a customer id", () => {
    expect(readTestCommand(["subscription", "cus_x1"])).toEqual({ status: "ok", command: "subscription", customerId: "cus_x1" });
  });

  it("accepts events, defaulting to the last 60 minutes", () => {
    expect(readTestCommand(["events"])).toEqual({ status: "ok", command: "events", minutes: 60 });
    expect(readTestCommand(["events", "--minutes", "120"])).toEqual({ status: "ok", command: "events", minutes: 120 });
    expect(readTestCommand(["events", "--minutes", "1"])).toEqual({ status: "ok", command: "events", minutes: 1 });
    expect(readTestCommand(["events", "--minutes", "1440"])).toEqual({ status: "ok", command: "events", minutes: 1440 });
  });

  it("refuses no command, listing the seven it knows", () => {
    const reason = refusal([]);
    for (const command of TEST_COMMANDS) expect(reason).toContain(command);
    expect(reason).toContain("Nothing was read or changed.");
  });

  it.each([["check"], ["--check"], ["--describe"], ["Open"], ["checkout"], [""]])("refuses the unknown command %s, listing the seven it knows", (command) => {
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
    "refuses the customer id %s for portal and for subscription",
    (id) => {
      expect(refusal(["portal", id, "normal"])).toContain("cus_");
      expect(refusal(["subscription", id])).toContain("cus_");
    },
  );

  it.each([["both"], ["founder"], ["Founders"], ["low_month"], [""]])("refuses the portal set %s", (set) => {
    expect(refusal(["portal", "cus_x1", set])).toContain("normal or founders");
  });

  it("refuses portal with no set, and subscription with no customer", () => {
    expect(refusal(["portal", "cus_x1"])).toContain("portal <customer id>");
    expect(refusal(["subscription"])).toContain("subscription <customer id>");
  });

  it.each([["price_123"], ["founders_low_week"], ["founders_"], ["low"], ["Low_Month"], ["shaper_low"], [""]])(
    "refuses --to %s: the target must be one of the eight lookup keys",
    (to) => {
      const reason = refusal(["portal", "cus_x1", "founders", "--to", to]);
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
    [["portal", "cus_x1", "founders", "--live"]],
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
    for (const args of [[key], ["open", key], ["read", key], ["portal", key, "normal"], ["cases", `--${key}`], ["events", "--minutes", key]]) {
      expect(refusal(args)).not.toContain("x1y2z3");
    }
  });

  it("every refusal is one line", () => {
    for (const args of [[], ["nope"], ["open"], ["open", "mars"], ["read", "abc"], ["open", "ca", "--live"], ["events", "--minutes", "0"]]) {
      expect(refusal(args)).not.toContain("\n");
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
    expect(summariseSubscription(given)).toEqual({ ...given, set: "founders", everFounders: true });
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

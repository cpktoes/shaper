import { describe, expect, it } from "vitest";
import {
  classifyStripeKey,
  FOUNDERS_KEY_PREFIX,
  isCatalogueLookupKey,
  isFoundersLookupKey,
  keyUse,
  LOOKUP_KEYS,
  lookupKeyFor,
  PRICES,
  PRODUCTS,
  readCatalogOptions,
  redactStripeKeys,
  STRIPE_CURRENCY,
  STRIPE_KEY_ENV,
  STRIPE_TAX_BEHAVIOR,
  STRIPE_TAX_CODE,
} from "./stripe-catalog";

// Key fixtures are short and plainly made up on purpose: nobody can take one for a real key and no secret scanner trips.

describe("the catalogue: two products and eight prices (D-08, D-13, D-14, D-16, D-20)", () => {
  it("the two products are the low and the high tier under their stand-in names", () => {
    expect(PRODUCTS).toEqual([
      { id: "shaper_low", tier: "low", name: "Low tier" },
      { id: "shaper_high", tier: "high", name: "High tier" },
    ]);
  });

  it("the eight lookup keys are these, in this order, each once", () => {
    expect(LOOKUP_KEYS).toEqual([
      "low_month",
      "low_year",
      "high_month",
      "high_year",
      "founders_low_month",
      "founders_low_year",
      "founders_high_month",
      "founders_high_year",
    ]);
    expect(new Set(LOOKUP_KEYS).size).toBe(8);
    expect(PRICES.map((price) => price.lookupKey)).toEqual(LOOKUP_KEYS);
  });

  it("the prices are 600, 4800, 1500, 12000 and, for founders, 300, 2400, 750, 6000 cents", () => {
    expect(PRICES.map((price) => price.cents)).toEqual([600, 4800, 1500, 12000, 300, 2400, 750, 6000]);
  });

  it("the first four prices are the normal set and the last four the founders' set", () => {
    expect(PRICES.map((price) => price.set)).toEqual([
      "normal",
      "normal",
      "normal",
      "normal",
      "founders",
      "founders",
      "founders",
      "founders",
    ]);
  });

  it.each(PRICES.filter((price) => price.set === "founders"))(
    "$lookupKey is exactly half the normal price of the same tier and interval, on the same product",
    (founders) => {
      const normal = PRICES.find(
        (price) => price.set === "normal" && price.tier === founders.tier && price.interval === founders.interval,
      );
      expect(normal).toBeDefined();
      expect(founders.cents * 2).toBe(normal?.cents);
      expect(founders.productId).toBe(normal?.productId);
    },
  );

  it.each(PRODUCTS)("$id carries four prices, all of its own tier: one per set and interval", (product) => {
    const own = PRICES.filter((price) => price.productId === product.id);
    expect(own).toHaveLength(4);
    expect(own.every((price) => price.tier === product.tier)).toBe(true);
    expect(new Set(own.map((price) => `${price.set} ${price.interval}`)).size).toBe(4);
  });

  it.each(PRICES)("lookupKeyFor gives back $lookupKey", (price) => {
    expect(lookupKeyFor(price.set, price.tier, price.interval)).toBe(price.lookupKey);
  });

  it("prices are in US dollars with tax added on top, under the software tax code, and the key arrives as STRIPE_SECRET_KEY", () => {
    expect(STRIPE_CURRENCY).toBe("usd");
    expect(STRIPE_TAX_BEHAVIOR).toBe("exclusive");
    expect(STRIPE_TAX_CODE).toBe("txcd_10103000");
    expect(STRIPE_KEY_ENV).toBe("STRIPE_SECRET_KEY");
    expect(FOUNDERS_KEY_PREFIX).toBe("founders_");
  });
});

describe("isCatalogueLookupKey and isFoundersLookupKey", () => {
  it.each(LOOKUP_KEYS.map((key) => [key]))("%s is a catalogue key", (key) => {
    expect(isCatalogueLookupKey(key)).toBe(true);
  });

  it("exactly the four founders' keys are founders' keys", () => {
    expect(LOOKUP_KEYS.filter((key) => isFoundersLookupKey(key))).toEqual([
      "founders_low_month",
      "founders_low_year",
      "founders_high_month",
      "founders_high_year",
    ]);
  });

  it.each([
    ["nothing", undefined],
    ["null", null],
    ["an empty string", ""],
    ["a key in capitals", "LOW_MONTH"],
    ["a key with a space after it", "low_month "],
    ["a founders' key that does not exist", "founders_low_week"],
    ["the founders' prefix alone", "founders_"],
    ["the old spelling without the s", "founder_low_month"],
    ["a price id", "price_x"],
    ["a number", 600],
    ["a key in a list", ["founders_low_month"]],
    ["an object", { lookupKey: "founders_low_month" }],
  ])("%s is neither a catalogue key nor a founders' key", (_name, value) => {
    expect(isCatalogueLookupKey(value)).toBe(false);
    expect(isFoundersLookupKey(value)).toBe(false);
  });
});

describe("classifyStripeKey: which key the script accepts (T-24-01, T-24-02)", () => {
  it.each([
    ["sk_test_x", "test", "sk_test"],
    ["rk_test_x", "test", "rk_test"],
    ["rkcs_test_x", "test", "rkcs_test"],
    ["sk_live_x", "live", "sk_live"],
    ["rk_live_x", "live", "rk_live"],
  ])("%s is a %s key of class %s", (key, mode, keyClass) => {
    expect(classifyStripeKey(key)).toEqual({ status: "ok", mode, keyClass });
  });

  it.each([
    ["no value", undefined],
    ["null", null],
    ["an empty string", ""],
  ])("%s is refused with the line that says how to run the script", (_name, key) => {
    expect(classifyStripeKey(key)).toEqual({
      status: "refused",
      reason:
        "No STRIPE_SECRET_KEY reached this script. Run it as: npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts",
    });
  });

  it.each([
    ["Vercel's blank for a Sensitive variable", "[SENSITIVE]"],
    ["a publishable key", "pk_test_x"],
    ["an organisation key", "sk_org_test_x"],
    ["a key with a leading space", " sk_test_x"],
    ["a key with a space after it", "sk_test_x "],
    ["a key with a line break after it", "sk_test_x\n"],
    ["a beginning with nothing after it", "sk_test_"],
    ["a key in capitals", "SK_TEST_X"],
    ["a number", 12345],
    ["an object", { key: "sk_test_x" }],
  ])("%s is refused as not a Stripe secret key, and the reason holds no part of the value", (_name, key) => {
    const verdict = classifyStripeKey(key);
    expect(verdict).toEqual({
      status: "refused",
      reason:
        "STRIPE_SECRET_KEY is set but is not a Stripe secret key. If it was saved in Vercel as Sensitive, Vercel hands back a blank in its place: save it again with Sensitive off.",
    });
    const reason = verdict.status === "refused" ? verdict.reason : "";
    for (const part of ["[SENSITIVE]", "pk_test", "sk_org", "sk_test_x", "SK_TEST", "12345"]) {
      expect(reason).not.toContain(part);
    }
  });
});

describe("keyUse: a live key needs --live, and --live needs a live key (T-24-01)", () => {
  it("a test key without --live may be used", () => {
    expect(keyUse("test", false)).toEqual({ status: "ok" });
  });

  it("a live key with --live may be used", () => {
    expect(keyUse("live", true)).toEqual({ status: "ok" });
  });

  it("a live key without --live is refused", () => {
    expect(keyUse("live", false)).toEqual({
      status: "refused",
      reason:
        "This is a live Stripe key. Nothing was read or changed. A live run needs --live, and only the founder runs it (Phase 32).",
    });
  });

  it("--live with a test key is refused", () => {
    expect(keyUse("test", true)).toEqual({
      status: "refused",
      reason: "--live was given but the key is a test key. Nothing was read or changed.",
    });
  });
});

describe("readCatalogOptions: the three options and nothing else (T-24-03)", () => {
  it.each([
    ["no option", [], { check: false, describe: false, live: false }],
    ["--check", ["--check"], { check: true, describe: false, live: false }],
    ["--describe", ["--describe"], { check: false, describe: true, live: false }],
    ["--live", ["--live"], { check: false, describe: false, live: true }],
    ["--check with --live", ["--check", "--live"], { check: true, describe: false, live: true }],
  ])("%s is read", (_name, args, expected) => {
    expect(readCatalogOptions(args)).toEqual({ status: "ok", ...expected });
  });

  it.each([
    ["a mistyped --check", ["--chek"], "--chek"],
    ["a single dash", ["-check"], "-check"],
    ["a word with no dash", ["check"], "check"],
    ["an option in capitals", ["--CHECK"], "--CHECK"],
    ["an option with a value", ["--check=true"], "--check=true"],
    ["an unknown option beside a known one", ["--check", "--prune"], "--prune"],
    ["an empty argument", [""], "Unknown option"],
  ])("%s is refused by name, with the three options listed", (_name, args, named) => {
    const options = readCatalogOptions(args);
    expect(options.status).toBe("refused");
    const reason = options.status === "refused" ? options.reason : "";
    expect(reason).toContain(named);
    expect(reason).toContain("--check, --describe, --live");
  });

  it.each([
    ["--check", ["--describe", "--check"]],
    ["--live", ["--live", "--describe"]],
    ["both", ["--describe", "--check", "--live"]],
  ])("--describe beside %s is refused", (_name, args) => {
    const options = readCatalogOptions(args);
    expect(options.status).toBe("refused");
    expect(options.status === "refused" ? options.reason : "").toContain("--describe");
  });
});

describe("redactStripeKeys: nothing shaped like a key is ever printed (T-24-02)", () => {
  it("takes the starred key out of Stripe's own invalid-key sentence", () => {
    const said = redactStripeKeys("Invalid API Key provided: sk_test_****************wxyz");
    expect(said).toBe("Invalid API Key provided: <key>");
    expect(said).not.toContain("sk_test_");
    expect(said).not.toContain("wxyz");
  });

  it.each([["sk_test_x"], ["rk_test_x"], ["rkcs_test_x"], ["sk_live_x"], ["rk_live_x"], ["pk_test_x"], ["pk_live_x"], ["sk_org_test_x"]])(
    "takes out %s wherever it sits in a sentence",
    (key) => {
      expect(redactStripeKeys(`before ${key} after, and again (${key}).`)).toBe("before <key> after, and again (<key>).");
    },
  );

  it("leaves a sentence with no key in it alone", () => {
    const sentence = "No such price: 'price_x'; the lookup key low_month is free.";
    expect(redactStripeKeys(sentence)).toBe(sentence);
  });
});

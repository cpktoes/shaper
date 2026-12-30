import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type CatalogueAction,
  type ObservedCatalogue,
  type ObservedPrice,
  type ObservedProduct,
  accountLine,
  accountUse,
  classifyStripeKey,
  describeCatalogueAction,
  dollars,
  FOUNDERS_KEY_PREFIX,
  isCatalogueLookupKey,
  isFoundersLookupKey,
  keyUse,
  LOOKUP_KEYS,
  lookupKeyFor,
  planCatalogue,
  priceInDollars,
  PRICE_LIST_EXPAND,
  PRICES,
  PRODUCTS,
  readCatalogOptions,
  redactStripeKeys,
  STRIPE_CURRENCY,
  STRIPE_KEY_ENV,
  STRIPE_TAX_BEHAVIOR,
  STRIPE_TAX_CODE,
} from "./stripe-catalog";
import { TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { catalogueCommand } from "../../scripts/stripe-catalog";

/** A product's name as the catalogue has it. Every test but the one that types the founder's wording reads the name through here. */
function nameOf(id: "shaper_low" | "shaper_high"): string {
  const found = PRODUCTS.find((entry) => entry.id === id);
  if (!found) throw new Error(`no such catalogue product: ${id}`);
  return found.name;
}

// Key fixtures are short and plainly made up on purpose: nobody can take one for a real key and no secret scanner trips.

describe("the catalogue: two products and eight prices (D-08, D-13, D-14, D-16, D-20)", () => {
  it("the two products carry the founder's words for a card receipt, with the ids they have always had (Phase 27, D-02)", () => {
    // Typed in full on purpose, here and nowhere else in the tests: this is the founder's own wording (2026-12-25), and
    // the code is held to it. Every other test reads the names from PRODUCTS.
    expect(PRODUCTS).toEqual([
      { id: "shaper_low", tier: "low", name: "Shaper Assistant Plan: GOOD" },
      { id: "shaper_high", tier: "high", name: "Shaper Assistant Plan: EPIC" },
    ]);
  });

  it("each product's name ends in its tier's name from the tier table, so the name is typed once", () => {
    for (const entry of PRODUCTS) {
      expect(entry.name.endsWith(`: ${TIER_NAMES[entry.tier]}`), entry.id).toBe(true);
      expect(entry.name.startsWith("Shaper Assistant "), entry.id).toBe(true);
    }
    expect(new Set(PRODUCTS.map((entry) => entry.name)).size).toBe(2);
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

  it("the four normal prices are the tier table's own figures, so the pricing page and Stripe cannot differ (Phase 27, D-02)", () => {
    const normal = PRICES.filter((price) => price.set === "normal");
    expect(normal).toHaveLength(4);
    for (const price of normal) expect(price.cents, price.lookupKey).toBe(TIER_PRICE_CENTS[price.tier][price.interval]);
    expect(normal.map((price) => price.cents)).toEqual([
      TIER_PRICE_CENTS.low.month,
      TIER_PRICE_CENTS.low.year,
      TIER_PRICE_CENTS.high.month,
      TIER_PRICE_CENTS.high.year,
    ]);
  });

  it("the four founders' prices are 300, 2400, 750 and 6000 cents as before, and are not in the tier table", () => {
    expect(PRICES.filter((price) => price.set === "founders").map((price) => price.cents)).toEqual([300, 2400, 750, 6000]);
    expect(JSON.stringify(TIER_PRICE_CENTS)).toBe('{"low":{"month":600,"year":4800},"high":{"month":1500,"year":12000}}');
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

describe("readCatalogOptions: the known options and nothing else (T-24-03)", () => {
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

  it("never repeats anything shaped like a key in a refusal, however it is typed", () => {
    for (const args of [
      ["sk_live_x1y2z3"],
      ["--key=sk_live_x1y2z3"],
      ["--check", "rk_live_x1y2z3"],
      ["--live", "sk_test_x1y2z3"],
      ["--api-key", "rkcs_test_x1y2z3"],
    ]) {
      const options = readCatalogOptions(args);
      expect(options.status).toBe("refused");
      const reason = options.status === "refused" ? options.reason : "";
      expect(reason).not.toContain("x1y2z3");
      expect(reason).toContain("Unknown option");
      expect(reason).toContain("--check, --describe, --live");
    }
    expect(readCatalogOptions(["--key=sk_live_x1y2z3"])).toEqual({
      status: "refused",
      reason: "Unknown option --key=<key>. This script knows only --check, --describe, --live, --account. Nothing was read or changed.",
    });
  });

  it("repeats a long or many-lined argument cut short and on one line", () => {
    const options = readCatalogOptions([`--${"x".repeat(100)}\nsecond line`]);
    const reason = options.status === "refused" ? options.reason : "";
    expect(reason).not.toContain("\n");
    expect(reason).not.toContain("x".repeat(41));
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

describe("readCatalogOptions: --account, the one option with a value (Phase 32, D-08, T-32-01)", () => {
  const reasonFor = (args: string[]) => {
    const options = readCatalogOptions(args);
    return options.status === "refused" ? options.reason : null;
  };

  it("reads the next word as the account's id, wherever it stands among the flags", () => {
    const wanted = { status: "ok", check: true, describe: false, live: true, account: "acct_1MadeUp" };
    expect(readCatalogOptions(["--live", "--check", "--account", "acct_1MadeUp"])).toEqual(wanted);
    expect(readCatalogOptions(["--account", "acct_1MadeUp", "--live", "--check"])).toEqual(wanted);
    expect(readCatalogOptions(["--live", "--check"])).not.toHaveProperty("account");
  });

  it("takes an id of 64 letters and digits, and not one of 65", () => {
    expect(readCatalogOptions(["--account", `acct_${"a".repeat(64)}`]).status).toBe("ok");
    expect(reasonFor(["--account", `acct_${"a".repeat(65)}`])).toMatch(/is not a Stripe account's id/);
  });

  it.each([
    ["a word that is no id", ["--account", "shaper"], "shaper"],
    ["the beginning with nothing after it", ["--account", "acct_"], "acct_"],
    ["an id with a dash in it", ["--account", "acct_1-2"], "acct_1-2"],
    ["an id with a line break after it", ["--account", "acct_12\n"], "acct_12"],
    ["an id with a space before it", ["--account", " acct_12"], "acct_12"],
    ["the next flag in the id's place", ["--account", "--check"], "--check"],
    ["an id in capitals", ["--account", "ACCT_12"], "ACCT_12"],
  ])("%s is refused in one sentence that says what was typed", (_name, args, typed) => {
    const reason = reasonFor(args) ?? "";
    expect(reason).toContain(typed);
    expect(reason).toMatch(/is not a Stripe account's id, which starts acct_\. Nothing was read or changed\.$/);
    expect(reason).not.toContain("\n");
  });

  it("nothing after it, and the option typed twice, are refused", () => {
    expect(reasonFor(["--live", "--account"])).toBe("--account needs the Stripe account's id after it. Nothing was read or changed.");
    expect(reasonFor(["--account", "acct_1", "--account", "acct_1"])).toBe("--account was given twice. Nothing was read or changed.");
  });

  it("a key typed in the id's place is never repeated back", () => {
    const reason = reasonFor(["--live", "--account", "sk_live_x1y2z3"]) ?? "";
    expect(reason).not.toContain("x1y2z3");
    expect(reason).toContain("<key>");
  });

  it("an id with no --account before it, or stuck to it with an equals sign, is an unknown option", () => {
    expect(reasonFor(["acct_1MadeUp"])).toContain("Unknown option acct_1MadeUp.");
    expect(reasonFor(["--account=acct_1MadeUp"])).toContain("Unknown option --account=acct_1MadeUp.");
  });

  it("--describe reaches no account, so it is refused beside --account", () => {
    expect(reasonFor(["--describe", "--account", "acct_1MadeUp"])).toContain("--describe");
  });
});

describe("accountLine: whose Stripe account this is, in one line (T-32-05)", () => {
  it("is the id and the name, or says there is no name", () => {
    expect(accountLine("acct_1MadeUp", "Shaper Assistant")).toBe("account: acct_1MadeUp (Shaper Assistant)");
    for (const none of [null, undefined, "", "   ", "\u0007\u200b"]) expect(accountLine("acct_1MadeUp", none)).toBe("account: acct_1MadeUp (no name)");
  });

  it("drops everything that is not a plain printable character, so a name can't change what the terminal shows", () => {
    expect(accountLine("acct_1", "Shaper\u001b[2K\r\nAssistant\u202e\u0000")).toBe("account: acct_1 (Shaper[2KAssistant)");
  });

  it("cuts a name at 80 characters", () => {
    expect(accountLine("acct_1", "x".repeat(200))).toBe(`account: acct_1 (${"x".repeat(80)})`);
  });
});

describe("accountUse: a live run needs the account typed, and a typed account must be the key's own (WR-03, T-32-01)", () => {
  it("a live key with no account typed is refused, and says what to type", () => {
    expect(accountUse("live", undefined, "acct_1")).toEqual({
      status: "refused",
      reason: "A live run needs --account and then the account's id, copied from the live Stripe dashboard. Nothing was changed.",
    });
  });

  it.each(["live", "test"] as const)("a typed account that is not the %s key's own is refused, naming both", (mode) => {
    expect(accountUse(mode, "acct_typed", "acct_real")).toEqual({
      status: "refused",
      reason: "This key belongs to the Stripe account acct_real, not acct_typed. Nothing was changed.",
    });
  });

  it("an id that differs only in capitals, or is only the beginning, is another account", () => {
    expect(accountUse("live", "acct_1aB", "acct_1ab").status).toBe("refused");
    expect(accountUse("live", "acct_1", "acct_12").status).toBe("refused");
    expect(accountUse("live", "acct_1", "").status).toBe("refused");
  });

  it("the key's own account typed is allowed with either kind of key, and a test key needs none typed", () => {
    expect(accountUse("live", "acct_1", "acct_1")).toEqual({ status: "ok" });
    expect(accountUse("test", "acct_1", "acct_1")).toEqual({ status: "ok" });
    expect(accountUse("test", undefined, "acct_1")).toEqual({ status: "ok" });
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

// ---------------------------------------------------------------------------------------------------------------------------
// The plan of work: what the script would make, repair or leave alone (D-13, D-14, D-16, D-20, T-24-04).
// ---------------------------------------------------------------------------------------------------------------------------

/** A product as a sandbox holding the whole catalogue would show it. */
function product(id: string, overrides: Partial<ObservedProduct> = {}): ObservedProduct {
  const desired = PRODUCTS.find((entry) => entry.id === id);
  return { id, name: desired?.name ?? id, active: true, taxCode: STRIPE_TAX_CODE, livemode: false, ...overrides };
}

/** A price as a sandbox holding the whole catalogue would show it, under the id `price_<lookup key>`. */
function price(lookupKey: string, overrides: Partial<ObservedPrice> = {}): ObservedPrice {
  const desired = PRICES.find((entry) => entry.lookupKey === lookupKey);
  if (!desired) throw new Error(`no such catalogue price: ${lookupKey}`);
  return {
    id: `price_${lookupKey}`,
    lookupKey,
    productId: desired.productId,
    active: true,
    currency: "usd",
    unitAmount: desired.cents,
    interval: desired.interval,
    intervalCount: 1,
    type: "recurring",
    taxBehavior: "exclusive",
    livemode: false,
    otherCurrencies: [],
    usageType: "licensed",
    billingScheme: "per_unit",
    ...overrides,
  };
}

/** A sandbox that already holds the whole catalogue, with one price or product swapped for a changed copy when asked. */
function wholeCatalogue(changes: { products?: ObservedProduct[]; prices?: ObservedPrice[] } = {}): ObservedCatalogue {
  const changedProducts = new Map((changes.products ?? []).map((entry) => [entry.id, entry]));
  const changedPrices = new Map((changes.prices ?? []).map((entry) => [entry.id, entry]));
  return {
    products: PRODUCTS.map((entry) => changedProducts.get(entry.id) ?? product(entry.id)),
    prices: [
      ...LOOKUP_KEYS.map((key) => changedPrices.get(`price_${key}`) ?? price(key)),
      ...(changes.prices ?? []).filter((entry) => !LOOKUP_KEYS.some((key) => entry.id === `price_${key}`)),
    ],
  };
}

/**
 * A small model of Stripe, enough to carry out a plan: a made product or price appears, a replacing price takes the lookup
 * key from the one it replaces, and switching on or off flips `active`. Nothing is ever removed, as in Stripe.
 */
function carryOut(observed: ObservedCatalogue, actions: readonly CatalogueAction[]): ObservedCatalogue {
  const products = observed.products.map((entry) => ({ ...entry }));
  const prices = observed.prices.map((entry) => ({ ...entry }));
  let made = 0;
  for (const action of actions) {
    if (action.kind === "create-product") {
      products.push({ id: action.id, name: action.name, active: true, taxCode: action.taxCode, livemode: false });
    } else if (action.kind === "update-product") {
      const found = products.find((entry) => entry.id === action.id);
      if (!found) throw new Error(`the plan updates a product that is not there: ${action.id}`);
      if (action.name !== undefined) found.name = action.name;
      if (action.taxCode !== undefined) found.taxCode = action.taxCode;
      if (action.active !== undefined) found.active = action.active;
    } else if (action.kind === "create-price") {
      if (!products.some((entry) => entry.id === action.productId)) {
        throw new Error(`the plan makes a price before its product: ${action.lookupKey}`);
      }
      const holder = prices.find((entry) => entry.lookupKey === action.lookupKey);
      if (holder && holder.id !== action.replaces) throw new Error(`the plan makes a second holder of ${action.lookupKey}`);
      if (holder) holder.lookupKey = null;
      made += 1;
      prices.push({
        id: `price_made_${made}`,
        lookupKey: action.lookupKey,
        productId: action.productId,
        active: true,
        currency: STRIPE_CURRENCY,
        unitAmount: action.cents,
        interval: action.interval,
        intervalCount: 1,
        type: "recurring",
        taxBehavior: STRIPE_TAX_BEHAVIOR,
        livemode: false,
        otherCurrencies: [],
        usageType: "licensed",
        billingScheme: "per_unit",
      });
    } else {
      const found = prices.find((entry) => entry.id === action.priceId);
      if (!found) throw new Error(`the plan switches a price that is not there: ${action.priceId}`);
      found.active = action.kind === "reactivate-price";
    }
  }
  return { products, prices };
}

describe("planCatalogue: an empty sandbox", () => {
  const plan = planCatalogue({ products: [], prices: [] }, "test");

  it("plans the two products and then the eight prices, with no problems and no extras", () => {
    expect(plan.problems).toEqual([]);
    expect(plan.extras).toEqual([]);
    expect(plan.actions.map((action) => action.kind)).toEqual([
      "create-product",
      "create-product",
      ...Array.from({ length: 8 }, () => "create-price"),
    ]);
    expect(plan.asExpected).toEqual({ products: 0, prices: 0 });
  });

  it("makes each product with its id, its name and the tax code", () => {
    expect(plan.actions.slice(0, 2)).toEqual([
      { kind: "create-product", id: "shaper_low", name: nameOf("shaper_low"), taxCode: "txcd_10103000" },
      { kind: "create-product", id: "shaper_high", name: nameOf("shaper_high"), taxCode: "txcd_10103000" },
    ]);
  });

  it("makes each price exactly as the catalogue has it, replacing nothing", () => {
    expect(plan.actions.slice(2)).toEqual(
      PRICES.map((entry) => ({ kind: "create-price", ...entry, replaces: null, differences: [] })),
    );
  });
});

describe("reading prices back from Stripe: the other currencies have to be asked for", () => {
  it("names the one thing Stripe leaves out of a list of prices unless asked", () => {
    expect(PRICE_LIST_EXPAND).toBe("data.currency_options");
  });

  it("every list of prices the script reads asks for it", () => {
    const script = readFileSync(fileURLToPath(new URL("../../scripts/stripe-catalog.ts", import.meta.url)), "utf8");
    const lists = script.match(/stripe\.prices\.list\([^)]*\)/g) ?? [];
    expect(lists).toHaveLength(3);
    for (const call of lists) expect(call).toContain("expand: [PRICE_LIST_EXPAND]");
  });

  it("the script carries the three fields across, with the price's own currency never counted as another", () => {
    const script = readFileSync(fileURLToPath(new URL("../../scripts/stripe-catalog.ts", import.meta.url)), "utf8");
    expect(script).toContain("price.currency_options");
    expect(script).toContain("code !== price.currency");
    expect(script).toContain("price.recurring?.usage_type");
    expect(script).toContain("price.billing_scheme");
  });
});

describe("planCatalogue: running twice changes nothing (D-13)", () => {
  it("a sandbox that already holds the catalogue plans nothing", () => {
    expect(planCatalogue(wholeCatalogue(), "test")).toEqual({
      actions: [],
      problems: [],
      extras: [],
      asExpected: { products: 2, prices: 8 },
    });
  });

  it("carrying out the empty sandbox's plan and planning again plans nothing", () => {
    const empty: ObservedCatalogue = { products: [], prices: [] };
    const after = carryOut(empty, planCatalogue(empty, "test").actions);
    expect(after.products).toHaveLength(2);
    expect(after.prices).toHaveLength(8);
    expect(planCatalogue(after, "test")).toEqual({
      actions: [],
      problems: [],
      extras: [],
      asExpected: { products: 2, prices: 8 },
    });
  });

  it("carrying out a repair and planning again plans nothing either", () => {
    const broken = wholeCatalogue({
      products: [product("shaper_low", { name: "Good", taxCode: null }), product("shaper_high", { active: false })],
      prices: [
        price("low_month", { unitAmount: 500 }),
        price("high_year", { active: false }),
        price("founders_low_year", { active: false, taxBehavior: "inclusive" }),
      ],
    });
    const first = planCatalogue(broken, "test");
    expect(first.actions.length).toBeGreaterThan(0);
    const second = planCatalogue(carryOut(broken, first.actions), "test");
    expect(second.actions).toEqual([]);
    expect(second.problems).toEqual([]);
    expect(second.extras).toEqual([]);
    expect(second.asExpected).toEqual({ products: 2, prices: 8 });
  });
});

describe("planCatalogue: a price that differs is replaced, never edited (D-13, D-16)", () => {
  it.each([
    ["at 500 cents", { unitAmount: 500 }, "500 cents instead of 600"],
    ["with no amount", { unitAmount: null }, "no amount instead of 600 cents"],
    ["in euros", { currency: "eur" }, "eur instead of usd"],
    ["billed by the year", { interval: "year" }, "billed per year instead of per month"],
    ["billed every three months", { intervalCount: 3 }, "billed every 3 months instead of every month"],
    ["on the other product", { productId: "shaper_high" }, "on shaper_high instead of shaper_low"],
    ["that is not recurring", { type: "one_time", interval: null, intervalCount: null }, "a one-off price, not a recurring one"],
    ["with tax included", { taxBehavior: "inclusive" }, "tax inclusive instead of exclusive"],
    ["with tax unspecified", { taxBehavior: "unspecified" }, "tax unspecified instead of exclusive"],
    ["with no tax behaviour", { taxBehavior: null }, "tax not set instead of exclusive"],
    ["with a hand-added price in pounds", { otherCurrencies: ["gbp"] }, "its own amounts in gbp, which the catalogue does not have"],
    ["with hand-added prices in pounds and euros", { otherCurrencies: ["gbp", "eur"] }, "its own amounts in gbp, eur, which the catalogue does not have"],
    ["billed by use", { usageType: "metered" }, "billed by use, not a flat price"],
    ["priced in tiers", { billingScheme: "tiered" }, "tiered pricing instead of one flat amount"],
  ] as [string, Partial<ObservedPrice>, string][])(
    "low_month found %s plans one new price that takes over the key and switches the old one off, and nothing else",
    (_name, overrides, difference) => {
      const plan = planCatalogue(wholeCatalogue({ prices: [price("low_month", overrides)] }), "test");
      expect(plan.problems).toEqual([]);
      expect(plan.extras).toEqual([]);
      expect(plan.actions).toEqual([
        {
          kind: "create-price",
          lookupKey: "low_month",
          productId: "shaper_low",
          tier: "low",
          interval: "month",
          set: "normal",
          cents: 600,
          replaces: "price_low_month",
          differences: [difference],
        },
        { kind: "deactivate-price", priceId: "price_low_month", lookupKey: "low_month" },
      ]);
      expect(plan.asExpected).toEqual({ products: 2, prices: 7 });
    },
  );

  it("names every difference when a price is wrong in more than one way", () => {
    const plan = planCatalogue(
      wholeCatalogue({ prices: [price("founders_high_year", { unitAmount: 12000, taxBehavior: "inclusive" })] }),
      "test",
    );
    const create = plan.actions.find((action) => action.kind === "create-price");
    expect(create && create.kind === "create-price" ? create.differences : []).toEqual([
      "12000 cents instead of 6000",
      "tax inclusive instead of exclusive",
    ]);
  });

  it("no plan ever holds an action that edits a price's amount, currency, interval or tax behaviour", () => {
    const kinds = new Set(
      [
        planCatalogue({ products: [], prices: [] }, "test"),
        planCatalogue(wholeCatalogue({ prices: [price("low_month", { unitAmount: 500 })] }), "test"),
        planCatalogue(wholeCatalogue({ prices: [price("low_year", { active: false })] }), "test"),
      ].flatMap((plan) => plan.actions.map((action) => action.kind)),
    );
    expect([...kinds].sort()).toEqual(["create-price", "create-product", "deactivate-price", "reactivate-price"]);
  });
});

describe("planCatalogue: with a live key a price is never replaced (WR-02, Phase 32 D-08, T-32-02)", () => {
  /** The whole catalogue as a live account would hold it, with one price swapped for a changed copy when asked. */
  const liveCatalogue = (key?: string, overrides: Partial<ObservedPrice> = {}): ObservedCatalogue => {
    const found = wholeCatalogue(key === undefined ? {} : { prices: [price(key, overrides)] });
    return {
      products: found.products.map((entry) => ({ ...entry, livemode: true })),
      prices: found.prices.map((entry) => ({ ...entry, livemode: true })),
    };
  };

  it("a live price at another amount plans nothing, and is a problem that names it and says why", () => {
    const plan = planCatalogue(liveCatalogue("low_month", { unitAmount: 500 }), "live");
    expect(plan.actions).toEqual([]);
    expect(plan.problems).toEqual([
      "differs: price low_month (price_low_month) is 500 cents instead of 600. A live price is never replaced by this command, because shapers may be paying it. Nothing was changed.",
    ]);
    expect(plan.asExpected).toEqual({ products: 2, prices: 7 });
  });

  it.each([
    ["with tax included", { taxBehavior: "inclusive" }],
    ["on the other product", { productId: "shaper_high" }],
    ["with a hand-added price in pounds", { otherCurrencies: ["gbp"] }],
    ["switched off as well, since plans on it still bill", { active: false, unitAmount: 500 }],
  ] as [string, Partial<ObservedPrice>][])("the same for a live price %s", (_name, overrides) => {
    const plan = planCatalogue(liveCatalogue("low_month", overrides), "live");
    expect(plan.actions).toEqual([]);
    expect(plan.problems).toHaveLength(1);
    expect(plan.problems[0]).toContain("low_month");
  });

  it("one such price stops everything else too: a missing product is not made beside it", () => {
    const found = liveCatalogue("low_month", { unitAmount: 500 });
    const plan = planCatalogue({ products: [], prices: found.prices }, "live");
    expect(plan.actions).toEqual([]);
    expect(plan.problems).toHaveLength(1);
  });

  it("the same account asked about with a practice key plans the replacement exactly as before", () => {
    const plan = planCatalogue(wholeCatalogue({ prices: [price("low_month", { unitAmount: 500 })] }), "test");
    expect(plan.problems).toEqual([]);
    expect(plan.actions.map((action) => action.kind)).toEqual(["create-price", "deactivate-price"]);
  });

  it("an empty live account plans two products and eight prices, replacing nothing, with no problem", () => {
    const plan = planCatalogue({ products: [], prices: [] }, "live");
    expect(plan.problems).toEqual([]);
    expect(plan.actions.map((action) => action.kind)).toEqual([...Array(2).fill("create-product"), ...Array(8).fill("create-price")]);
    expect(plan.actions.every((action) => action.kind !== "create-price" || action.replaces === null)).toBe(true);
  });

  it("a live account that is already right plans nothing, and a right price that was switched off is only switched on", () => {
    expect(planCatalogue(liveCatalogue(), "live").actions).toEqual([]);
    const off = planCatalogue(liveCatalogue("high_year", { active: false }), "live");
    expect(off.problems).toEqual([]);
    expect(off.actions).toEqual([{ kind: "reactivate-price", priceId: "price_high_year", lookupKey: "high_year" }]);
  });
});

describe("planCatalogue: a switched-off price that holds a lookup key", () => {
  it("is switched back on when it matches", () => {
    const plan = planCatalogue(wholeCatalogue({ prices: [price("high_year", { active: false })] }), "test");
    expect(plan.actions).toEqual([{ kind: "reactivate-price", priceId: "price_high_year", lookupKey: "high_year" }]);
    expect(plan.problems).toEqual([]);
    expect(plan.asExpected).toEqual({ products: 2, prices: 7 });
  });

  it("is replaced when it does not match, and is not switched off again", () => {
    const plan = planCatalogue(wholeCatalogue({ prices: [price("high_year", { active: false, unitAmount: 9900 })] }), "test");
    expect(plan.actions).toEqual([
      {
        kind: "create-price",
        lookupKey: "high_year",
        productId: "shaper_high",
        tier: "high",
        interval: "year",
        set: "normal",
        cents: 12000,
        replaces: "price_high_year",
        differences: ["9900 cents instead of 12000"],
      },
    ]);
  });
});

describe("planCatalogue: products (D-14, D-20)", () => {
  it("a product named Good is renamed, and no price is touched", () => {
    const plan = planCatalogue(wholeCatalogue({ products: [product("shaper_low", { name: "Good" })] }), "test");
    expect(plan.actions).toEqual([{ kind: "update-product", id: "shaper_low", name: nameOf("shaper_low") }]);
    expect(plan.asExpected).toEqual({ products: 1, prices: 8 });
  });

  it.each([
    ["missing", null],
    ["different", "txcd_10000000"],
  ])("a %s tax code is set, and nothing else is sent", (_name, taxCode) => {
    const plan = planCatalogue(wholeCatalogue({ products: [product("shaper_high", { taxCode })] }), "test");
    expect(plan.actions).toEqual([{ kind: "update-product", id: "shaper_high", taxCode: "txcd_10103000" }]);
  });

  it("a switched-off product is switched on", () => {
    const plan = planCatalogue(wholeCatalogue({ products: [product("shaper_high", { active: false })] }), "test");
    expect(plan.actions).toEqual([{ kind: "update-product", id: "shaper_high", active: true }]);
  });

  it("a product wrong in all three ways gets one update carrying all three", () => {
    const plan = planCatalogue(
      wholeCatalogue({ products: [product("shaper_low", { name: "Fair", taxCode: null, active: false })] }),
      "test",
    );
    expect(plan.actions).toEqual([
      { kind: "update-product", id: "shaper_low", name: nameOf("shaper_low"), taxCode: "txcd_10103000", active: true },
    ]);
  });

  it("a missing product is made before the prices that sit on it", () => {
    const observed: ObservedCatalogue = { products: [product("shaper_low")], prices: [price("low_month"), price("low_year")] };
    const plan = planCatalogue(observed, "test");
    expect(plan.actions[0]).toEqual({ kind: "create-product", id: "shaper_high", name: nameOf("shaper_high"), taxCode: "txcd_10103000" });
    expect(plan.actions.slice(1).map((action) => action.kind)).toEqual(Array.from({ length: 6 }, () => "create-price"));
    expect(plan.asExpected).toEqual({ products: 1, prices: 2 });
  });
});

describe("planCatalogue: the rename to the founder's words changes two names and nothing else (Phase 27, D-02)", () => {
  // What the sandbox holds today: the whole catalogue under the stand-in names Phase 24 gave the two products.
  const STAND_IN_NAMES = { shaper_low: "Low tier", shaper_high: "High tier" } as const;
  const underOldNames = () =>
    wholeCatalogue({
      products: [
        product("shaper_low", { name: STAND_IN_NAMES.shaper_low }),
        product("shaper_high", { name: STAND_IN_NAMES.shaper_high }),
      ],
    });

  it("an account that still holds the old names gets exactly two changes, each one product's name", () => {
    const plan = planCatalogue(underOldNames(), "test");
    expect(plan.actions).toEqual([
      { kind: "update-product", id: "shaper_low", name: nameOf("shaper_low") },
      { kind: "update-product", id: "shaper_high", name: nameOf("shaper_high") },
    ]);
    for (const action of plan.actions) expect(Object.keys(action).sort()).toEqual(["id", "kind", "name"]);
    expect(plan.problems).toEqual([]);
    expect(plan.extras).toEqual([]);
    expect(plan.asExpected).toEqual({ products: 0, prices: 8 });
  });

  it("no price is made, replaced, switched on or switched off, and no product is made", () => {
    const kinds = planCatalogue(underOldNames(), "test").actions.map((action) => action.kind);
    expect(kinds).toEqual(["update-product", "update-product"]);
  });

  it("carried out, the two products keep their ids and every price keeps its id, lookup key, product and amount", () => {
    const before = underOldNames();
    const after = carryOut(before, planCatalogue(before, "test").actions);
    expect(after.products.map((entry) => entry.id)).toEqual(["shaper_low", "shaper_high"]);
    expect(after.products.map((entry) => entry.name)).toEqual([nameOf("shaper_low"), nameOf("shaper_high")]);
    expect(after.prices).toEqual(before.prices);
    expect(after.prices.map((entry) => entry.lookupKey)).toEqual(LOOKUP_KEYS);
  });

  it("an account that already holds the new names has nothing to change, so a second run is safe", () => {
    const before = underOldNames();
    const renamed = carryOut(before, planCatalogue(before, "test").actions);
    for (const observed of [renamed, wholeCatalogue()]) {
      expect(planCatalogue(observed, "test")).toEqual({
        actions: [],
        problems: [],
        extras: [],
        asExpected: { products: 2, prices: 8 },
      });
    }
  });

  it("a check run reports only the two names as differing, each line naming the product and the new name in full", () => {
    const lines = planCatalogue(underOldNames(), "test").actions.map(describeCatalogueAction);
    expect(lines).toEqual([
      `differs: product shaper_low needs its name set to "${nameOf("shaper_low")}"`,
      `differs: product shaper_high needs its name set to "${nameOf("shaper_high")}"`,
    ]);
    expect(lines[0]).toContain(TIER_NAMES.low);
    expect(lines[1]).toContain(TIER_NAMES.high);
    for (const line of lines) {
      expect(line).not.toContain(STAND_IN_NAMES.shaper_low);
      expect(line).not.toContain(STAND_IN_NAMES.shaper_high);
    }
  });
});

describe("planCatalogue: the order the work must run in", () => {
  it("is products, then prices made or switched on, then old prices switched off", () => {
    const plan = planCatalogue(
      {
        products: [product("shaper_low", { name: "Good" })],
        prices: [price("low_month", { unitAmount: 500 }), price("low_year", { active: false }), price("founders_low_month", { unitAmount: 1 })],
      },
      "test",
    );
    const kinds = plan.actions.map((action) => action.kind);
    const rank = (kind: string) => (kind.endsWith("-product") ? 0 : kind === "deactivate-price" ? 2 : 1);
    expect(kinds.map(rank)).toEqual([...kinds.map(rank)].sort());
    expect(kinds.filter((kind) => kind === "deactivate-price")).toHaveLength(2);
    expect(kinds.slice(-2)).toEqual(["deactivate-price", "deactivate-price"]);
  });
});

describe("planCatalogue: extra prices are reported and never acted on", () => {
  it.each([
    ["with no lookup key", null, "price_stray (500 cents per month, no lookup key)"],
    ["with a lookup key that is not one of the eight", "old_low_month", "price_stray (500 cents per month, lookup key old_low_month)"],
  ])("an active price under shaper_low %s is named in extras", (_name, lookupKey, named) => {
    const stray = price("low_month", { id: "price_stray", lookupKey, unitAmount: 500 });
    const plan = planCatalogue(wholeCatalogue({ prices: [stray] }), "test");
    expect(plan.actions).toEqual([]);
    expect(plan.problems).toEqual([]);
    expect(plan.extras).toHaveLength(1);
    expect(plan.extras[0]).toContain(named);
    expect(plan.extras[0]).toContain("shaper_low");
    expect(plan.asExpected).toEqual({ products: 2, prices: 8 });
  });

  it("a switched-off price with no key, and a price under some other product, are not extras", () => {
    const plan = planCatalogue(
      wholeCatalogue({
        prices: [
          price("low_month", { id: "price_old", lookupKey: null, active: false }),
          price("low_month", { id: "price_elsewhere", lookupKey: null, productId: "prod_other" }),
        ],
      }),
      "test",
    );
    expect(plan).toEqual({ actions: [], problems: [], extras: [], asExpected: { products: 2, prices: 8 } });
  });
});

describe("planCatalogue: the wrong mode's data stops everything (T-24-01)", () => {
  it("a live product under a test key is a problem, and the plan has no actions", () => {
    const plan = planCatalogue(
      { products: [product("shaper_low", { livemode: true })], prices: [] },
      "test",
    );
    expect(plan.actions).toEqual([]);
    expect(plan.problems).toHaveLength(1);
    expect(plan.problems[0]).toContain("shaper_low");
    expect(plan.problems[0]).toContain("live");
    expect(plan.asExpected).toEqual({ products: 0, prices: 0 });
  });

  it("a live price under a test key is a problem, and the plan has no actions", () => {
    const plan = planCatalogue(wholeCatalogue({ prices: [price("low_month", { livemode: true, unitAmount: 500 })] }), "test");
    expect(plan.actions).toEqual([]);
    expect(plan.problems).toHaveLength(1);
    expect(plan.problems[0]).toContain("low_month");
  });

  it("test data under a live key is a problem too", () => {
    const plan = planCatalogue(wholeCatalogue(), "live");
    expect(plan.actions).toEqual([]);
    expect(plan.problems).toHaveLength(10);
    expect(plan.problems.every((problem) => problem.includes("test"))).toBe(true);
  });

  it("live data under a live key is planned like any other", () => {
    const live = wholeCatalogue();
    for (const entry of live.products) entry.livemode = true;
    for (const entry of live.prices) entry.livemode = true;
    expect(planCatalogue(live, "live")).toEqual({
      actions: [],
      problems: [],
      extras: [],
      asExpected: { products: 2, prices: 8 },
    });
  });

  it("two prices holding one lookup key is a problem, never a guess", () => {
    const twin = price("low_month", { id: "price_twin" });
    const plan = planCatalogue(wholeCatalogue({ prices: [twin] }), "test");
    expect(plan.actions).toEqual([]);
    expect(plan.problems).toHaveLength(1);
    expect(plan.problems[0]).toContain("low_month");
    expect(plan.problems[0]).toContain("price_low_month");
    expect(plan.problems[0]).toContain("price_twin");
  });
});

describe("money on the lines a person reads: dollars, never cents labelled with a currency (WR-08)", () => {
  it.each([
    [300, "$3.00"],
    [600, "$6.00"],
    [750, "$7.50"],
    [4800, "$48.00"],
    [12000, "$120.00"],
    [0, "$0.00"],
  ])("%i cents is %s", (cents, expected) => {
    expect(dollars(cents)).toBe(expected);
  });

  it("every one of the eight prices reads as the figure in the founder's price list, a month or a year", () => {
    expect(PRICES.map((price) => `${price.lookupKey} ${priceInDollars(price.cents, price.interval)}`)).toEqual([
      "low_month $6.00 a month",
      "low_year $48.00 a year",
      "high_month $15.00 a month",
      "high_year $120.00 a year",
      "founders_low_month $3.00 a month",
      "founders_low_year $24.00 a year",
      "founders_high_month $7.50 a month",
      "founders_high_year $60.00 a year",
    ]);
  });

  it("the missing-price line a check prints reads $120.00 a year, not 12000 usd", () => {
    const high = PRICES.find((price) => price.lookupKey === "high_year");
    if (!high) throw new Error("no high_year price");
    const line = describeCatalogueAction({ kind: "create-price", ...high, replaces: null, differences: [] });
    expect(line).toBe("missing: price high_year ($120.00 a year on shaper_high)");
    expect(line).not.toContain("usd");
  });

  it("the script prints the amounts it makes, replaces and describes through the same two helpers", () => {
    const script = readFileSync(fileURLToPath(new URL("../../scripts/stripe-catalog.ts", import.meta.url)), "utf8");
    expect(script).toContain("made price ${action.lookupKey} ${priceInDollars(action.cents, action.interval)}");
    expect(script).toContain("priceInDollars(price.cents, price.interval)");
    expect(script).toContain("dollars(old.unitAmount)");
    expect(script).not.toMatch(/cents\}\s*\$\{STRIPE_CURRENCY\}/);
  });
});

describe("describeCatalogueAction: one plain line for each thing a check finds missing or different", () => {
  it.each([
    [
      { kind: "create-product", id: "shaper_low", name: nameOf("shaper_low"), taxCode: "txcd_10103000" },
      `missing: product shaper_low (${nameOf("shaper_low")})`,
    ],
    [
      { kind: "update-product", id: "shaper_low", name: nameOf("shaper_low") },
      `differs: product shaper_low needs its name set to "${nameOf("shaper_low")}"`,
    ],
    [
      { kind: "update-product", id: "shaper_high", name: nameOf("shaper_high"), taxCode: "txcd_10103000", active: true },
      `differs: product shaper_high needs its name set to "${nameOf("shaper_high")}", its tax code set to txcd_10103000, switching on`,
    ],
    [
      { kind: "create-price", ...PRICES[0], replaces: null, differences: [] },
      "missing: price low_month ($6.00 a month on shaper_low)",
    ],
    [
      { kind: "create-price", ...PRICES[0], replaces: "price_x", differences: ["500 cents instead of 600"] },
      "differs: price low_month (price_x) is 500 cents instead of 600; a new price must take over the lookup key",
    ],
    [{ kind: "reactivate-price", priceId: "price_x", lookupKey: "high_year" }, "switched off: price high_year (price_x) needs switching on"],
    [
      { kind: "deactivate-price", priceId: "price_x", lookupKey: "low_month" },
      "to switch off: price_x, the price that held low_month before",
    ],
  ] as [CatalogueAction, string][])("%j reads as its line", (action, line) => {
    expect(describeCatalogueAction(action)).toBe(line);
  });
});

// ---------------------------------------------------------------------------------------------------------------------------
// The whole command (scripts/stripe-catalog.ts), with a made-up Stripe in the real one's place: no key, no network. What
// matters most here is the order of the requests, so the made-up Stripe writes down every one it is sent (Phase 32, D-08).
// ---------------------------------------------------------------------------------------------------------------------------

const OWN_ACCOUNT = "acct_1MadeUpShaper";
const TEST_KEY = ["sk", "test", "madeup"].join("_");
const ACCOUNT_LINE = `account: ${OWN_ACCOUNT} (Shaper Assistant)`;

/** Enough of Stripe for the command, held in memory: products, prices and portal setups that can be read, made and changed. */
function madeUpStripe(live: boolean) {
  const calls: string[] = [];
  const products = new Map<string, Record<string, unknown>>();
  const prices: Record<string, unknown>[] = [];
  const setups: Record<string, unknown>[] = [];
  const page = (data: unknown[]) => ({ data, has_more: false });
  const called = (name: string) => void calls.push(name);
  const account = { id: OWN_ACCOUNT, settings: { dashboard: { display_name: "Shaper Assistant" as string | null } }, business_profile: { name: "The business" } };
  const setupOf = (params: Record<string, unknown>) => {
    const features = params.features as { subscription_update: object; subscription_cancel: object };
    return {
      active: true,
      is_default: false,
      livemode: live,
      ...params,
      features: {
        ...features,
        subscription_update: { default_allowed_updates: [], products: null, proration_behavior: null, ...features.subscription_update },
        subscription_cancel: { mode: null, ...features.subscription_cancel },
      },
    };
  };
  const stripe = {
    accounts: { retrieveCurrent: async () => (called("read the account"), account) },
    products: {
      retrieve: async (id: string) => {
        called("read a product");
        const found = products.get(id);
        if (found === undefined) throw Object.assign(new Error("No such product"), { code: "resource_missing" });
        return found;
      },
      create: async (params: { id: string }) => {
        called("MAKE a product");
        products.set(params.id, { active: true, livemode: live, ...params });
      },
      update: async (id: string, params: object) => {
        called("CHANGE a product");
        products.set(id, { ...products.get(id), ...params });
      },
    },
    prices: {
      list: async (wanted: { lookup_keys?: string[]; active?: boolean; product?: string }) => {
        called("read prices");
        return page(
          prices.filter(
            (price) =>
              (wanted.lookup_keys === undefined || wanted.lookup_keys.includes(price.lookup_key as string)) &&
              (wanted.product === undefined || wanted.product === price.product) &&
              price.active === (wanted.active ?? true),
          ),
        );
      },
      create: async (params: { recurring: object; lookup_key: string }) => {
        called("MAKE a price");
        for (const price of prices) if (price.lookup_key === params.lookup_key) price.lookup_key = null;
        prices.push({
          id: `price_${prices.length + 1}`,
          active: true,
          livemode: live,
          type: "recurring",
          billing_scheme: "per_unit",
          ...params,
          recurring: { interval_count: 1, usage_type: "licensed", ...params.recurring },
        });
      },
      update: async (id: string, params: object) => {
        called("CHANGE a price");
        Object.assign(prices.find((price) => price.id === id) ?? {}, params);
      },
    },
    billingPortal: {
      configurations: {
        list: async () => (called("read portal setups"), page(setups.filter((setup) => setup.active))),
        create: async (params: Record<string, unknown>) => {
          called("MAKE a portal setup");
          setups.push({ id: `bpc_${setups.length + 1}`, ...setupOf(params) });
        },
        update: async (id: string, params: Record<string, unknown>) => {
          called("CHANGE a portal setup");
          Object.assign(setups.find((setup) => setup.id === id) ?? {}, params);
        },
      },
    },
  };
  return {
    calls,
    account,
    prices,
    writes: () => calls.filter((call) => /^(?:MAKE|CHANGE)/.test(call)),
    client: stripe as unknown as Stripe,
  };
}

describe("the command, with a made-up Stripe: the account comes first (WR-03, T-32-01)", () => {
  const said: string[] = [];
  beforeEach(() => {
    said.length = 0;
    vi.spyOn(console, "log").mockImplementation((line: string) => void said.push(line));
    vi.spyOn(console, "error").mockImplementation((line: string) => void said.push(line));
  });
  afterEach(() => void vi.restoreAllMocks());

  /** Runs the command with a practice key in its settings, and answers its exit code and the made-up Stripe. */
  async function practice(args: string[], made = madeUpStripe(false)) {
    const code = await catalogueCommand(args, { [STRIPE_KEY_ENV]: TEST_KEY }, async () => made.client);
    return { code, made };
  }

  it("a practice run makes everything as it always has, and says whose account it is in right after the key's line", async () => {
    const { code, made } = await practice([]);
    expect(code).toBe(0);
    expect(said.slice(0, 2)).toEqual(["key: sk_test (test mode)", ACCOUNT_LINE]);
    expect(said.at(-1)).toBe("catalogue as expected: 2 products, 8 prices, 7 portal setups; livemode false on every object");
    expect(made.calls[0]).toBe("read the account");
    expect(made.calls.filter((call) => call === "read the account")).toHaveLength(1);
    expect(made.writes()).toHaveLength(17);

    // And a second run, on the same account, changes nothing.
    said.length = 0;
    const again = await practice([], made);
    expect(again.code).toBe(0);
    expect(said).toContain("nothing to change");
    expect(made.writes()).toHaveLength(17);
  });

  it("a look reads the account first too, and writes nothing", async () => {
    const { code, made } = await practice(["--check", "--account", OWN_ACCOUNT]);
    expect(code).toBe(1);
    expect(said[1]).toBe(ACCOUNT_LINE);
    expect(made.calls[0]).toBe("read the account");
    expect(made.writes()).toEqual([]);
  });

  it.each([[["--check"]], [[]]])("another account typed (%j) stops the run after that one read, before anything else is asked", async (args) => {
    const { code, made } = await practice([...args, "--account", "acct_1SomebodyElse"]);
    expect(code).toBe(1);
    expect(made.calls).toEqual(["read the account"]);
    expect(said).toEqual([
      "key: sk_test (test mode)",
      ACCOUNT_LINE,
      `This key belongs to the Stripe account ${OWN_ACCOUNT}, not acct_1SomebodyElse. Nothing was changed.`,
    ]);
  });

  it("an account with no name of its own on the dashboard is shown by its business name", async () => {
    const made = madeUpStripe(false);
    made.account.settings.dashboard.display_name = null;
    await practice(["--check"], made);
    expect(said[1]).toBe(`account: ${OWN_ACCOUNT} (The business)`);
  });

  it("an account that can't be read ends the run there", async () => {
    const made = madeUpStripe(false);
    (made.client.accounts as { retrieveCurrent: unknown }).retrieveCurrent = async () => {
      throw new Error(`no answer for ${TEST_KEY}`);
    };
    const { code } = await practice([], made);
    expect(code).toBe(1);
    expect(made.calls).toEqual([]);
    expect(said.at(-1)).toBe("Could not finish: no answer for <key>");
  });

  it("--describe, a refused option and a missing key never make a client at all", async () => {
    const never = async (): Promise<Stripe> => {
      throw new Error("a client was made");
    };
    expect(await catalogueCommand(["--describe"], {}, never)).toBe(0);
    expect(await catalogueCommand(["--account"], { [STRIPE_KEY_ENV]: TEST_KEY }, never)).toBe(1);
    expect(await catalogueCommand([], {}, never)).toBe(1);
    expect(said.join("\n")).not.toContain("a client was made");
  });
});

describe("the command, with a made-up Stripe: a live price is never replaced (WR-02, T-32-02)", () => {
  const said: string[] = [];
  beforeEach(() => {
    said.length = 0;
    vi.spyOn(console, "log").mockImplementation((line: string) => void said.push(line));
    vi.spyOn(console, "error").mockImplementation((line: string) => void said.push(line));
  });
  afterEach(() => void vi.restoreAllMocks());

  it("a practice run replaces a price at another amount, as it always has", async () => {
    const made = madeUpStripe(false);
    const run = () => catalogueCommand([], { [STRIPE_KEY_ENV]: TEST_KEY }, async () => made.client);
    expect(await run()).toBe(0);
    made.prices[0].unit_amount = 500;
    const before = made.writes().length;
    expect(await run()).toBe(0);
    expect(said).toContain("replaced price low_month (was $5.00), because the old one was: 500 cents instead of 600");
    expect(made.writes().slice(before, before + 2)).toEqual(["MAKE a price", "CHANGE a price"]);
  });
});

describe("the live run, whole, with a made-up Stripe and a made-up key file (Phase 32, D-03, D-08)", () => {
  const LIVE_KEY = ["sk", "live", "madeup"].join("_");
  const said: string[] = [];
  let folder = "";
  let file = "";
  beforeEach(() => {
    said.length = 0;
    folder = mkdtempSync(join(tmpdir(), "catalogue-live-"));
    file = join(folder, "stripe-live-key.txt");
    writeFileSync(file, `${STRIPE_KEY_ENV}=${LIVE_KEY}\n`);
    vi.spyOn(console, "log").mockImplementation((line: string) => void said.push(line));
    vi.spyOn(console, "error").mockImplementation((line: string) => void said.push(line));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(folder, { recursive: true, force: true });
  });
  const live = (args: string[], made: ReturnType<typeof madeUpStripe>) =>
    catalogueCommand(["--live", ...args], { HOME: folder, CATALOG_ENV_FILE: file }, async () => made.client);

  it("the look at an empty account changes nothing, says what is missing, and keeps the file", async () => {
    const made = madeUpStripe(true);
    expect(await live(["--check", "--account", OWN_ACCOUNT], made)).toBe(1);
    expect(made.calls[0]).toBe("read the account");
    expect(made.writes()).toEqual([]);
    expect(said.slice(0, 6)).toEqual([
      "key: sk_live (live mode)",
      ACCOUNT_LINE,
      "LIVE MODE: reading the real catalogue; nothing is changed",
      "products: 0 of 2 as expected",
      "prices: 0 of 8 as expected",
      "portal setups: 0 of 7 as expected",
    ]);
    expect(said.at(-1)).toBe("The key file is still there for the next run. To delete it: rm ~/stripe-live-key.txt");
    expect(existsSync(file)).toBe(true);
  });

  it("the run makes two products, eight prices and seven portal setups, and the file is gone", async () => {
    const made = madeUpStripe(true);
    expect(await live(["--account", OWN_ACCOUNT], made)).toBe(0);
    expect(made.writes()).toEqual([...Array(2).fill("MAKE a product"), ...Array(8).fill("MAKE a price"), ...Array(7).fill("MAKE a portal setup")]);
    expect(said.slice(-5)).toEqual([
      "products: 2 of 2 as expected",
      "prices: 8 of 8 as expected",
      "portal setups: 7 of 7 as expected",
      "catalogue as expected: 2 products, 8 prices, 7 portal setups; livemode true on every object",
      "The key file ~/stripe-live-key.txt is deleted.",
    ]);
    expect(existsSync(file)).toBe(false);
    expect(said.join("\n")).not.toContain("madeup");
  });

  it.each([
    ["no account typed", [], "A live run needs --account and then the account's id, copied from the live Stripe dashboard. Nothing was changed."],
    ["another account typed", ["--account", "acct_1Other"], `This key belongs to the Stripe account ${OWN_ACCOUNT}, not acct_1Other. Nothing was changed.`],
  ])("%s: stopped after the one read of the account, for the look and the run alike", async (_name, typed, sentence) => {
    for (const look of [[], ["--check"]]) {
      said.length = 0;
      const made = madeUpStripe(true);
      expect(await live([...look, ...typed], made)).toBe(1);
      expect(made.calls).toEqual(["read the account"]);
      expect(said.slice(0, 3)).toEqual(["key: sk_live (live mode)", ACCOUNT_LINE, sentence]);
      expect(existsSync(file)).toBe(true);
    }
  });

  it("a live price at another amount stops the run before anything is made or changed, and the look names it", async () => {
    const made = madeUpStripe(true);
    await live(["--account", OWN_ACCOUNT], made);
    writeFileSync(file, `${STRIPE_KEY_ENV}=${LIVE_KEY}\n`);
    made.prices[0].unit_amount = 500;
    const before = made.writes().length;
    const sentence = "differs: price low_month (price_1) is 500 cents instead of 600. A live price is never replaced by this command, because shapers may be paying it. Nothing was changed.";

    said.length = 0;
    expect(await live(["--account", OWN_ACCOUNT], made)).toBe(1);
    expect(said.slice(2)).toEqual(["LIVE MODE: this makes real products and prices", sentence, "The key file is still there for the next run. To delete it: rm ~/stripe-live-key.txt"]);

    said.length = 0;
    expect(await live(["--check", "--account", OWN_ACCOUNT], made)).toBe(1);
    expect(said).toContain("prices: 7 of 8 as expected");
    expect(said).toContain(sentence);
    expect(made.writes()).toHaveLength(before);
    expect(existsSync(file)).toBe(true);
  });
});

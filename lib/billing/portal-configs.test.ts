import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  type ObservedPortalSetup,
  type PortalAction,
  type PortalSetupFromStripe,
  type PortalSetupName,
  CANCEL_REASON_ENABLED,
  CANCEL_REASON_OPTIONS,
  describePortalAction,
  describePortalSetup,
  findPortalSetupId,
  manageSetupFor,
  MOVE_UP_PRORATION,
  moveUpSetupFor,
  observedPortalSetup,
  planPortalSetups,
  PORTAL_HEADLINE,
  PORTAL_MARK_KEY,
  PORTAL_PRICE_LIST_EXPAND,
  PORTAL_PRIVACY_URL,
  PORTAL_RETURN_URL,
  PORTAL_SETUP_NAMES,
  PORTAL_SETUPS,
  PORTAL_TERMS_URL,
  portalSetupLists,
  portalSetupParams,
  portalSetupProblems,
  portalSetupsListParams,
  RETIRED_PORTAL_MARKS,
  retiredSetupNotes,
} from "./portal-configs";
import { isFoundersLookupKey, LOOKUP_KEYS, PRICES, PRODUCTS } from "./stripe-catalog";

/** Every lookup key's price id in a sandbox that holds the whole catalogue: `price_<lookup key>`. */
const PRICE_IDS: ReadonlyMap<string, string> = new Map(LOOKUP_KEYS.map((key) => [key, `price_${key}`]));

/** The four names, typed out here so the test pins them and never reads them back from the code under test. */
const NAMES: readonly PortalSetupName[] = ["manage", "move-up-month", "move-up-year", "founders"];

/** The two setups a plan is moved up in. */
const MOVE_UPS: readonly PortalSetupName[] = ["move-up-month", "move-up-year"];

/** Stripe's own eight reasons for cancelling, typed out so the test pins the words Stripe wants. */
const ALL_REASONS = [
  "too_expensive",
  "missing_features",
  "switched_service",
  "unused",
  "customer_service",
  "too_complex",
  "low_quality",
  "other",
];

/** The one portal setup with that name. */
function desiredSetup(name: PortalSetupName) {
  const desired = PORTAL_SETUPS.find((entry) => entry.name === name);
  if (!desired) throw new Error(`no such portal setup: ${name}`);
  return desired;
}

/** What is the same on every setup right after the script made it. */
const ON_EVERY_SETUP = {
  active: true,
  isDefault: false,
  livemode: false,
  headline: "Shaper Assistant",
  privacyUrl: "https://www.shaperassistant.com/privacy",
  termsUrl: "https://www.shaperassistant.com/terms",
  returnUrl: "https://www.shaperassistant.com/",
  loginPage: false,
  customerUpdate: false,
  paymentMethodUpdate: true,
  invoiceHistory: true,
};

/** What each setup's own page offers, as Stripe would show it right after the script made it. Typed out, setup by setup. */
const OWN_PART: Readonly<
  Record<
    PortalSetupName,
    Pick<
      ObservedPortalSetup,
      | "updateEnabled"
      | "allowedUpdates"
      | "products"
      | "prorationBehavior"
      | "scheduleConditions"
      | "cancelEnabled"
      | "cancelMode"
      | "cancelReasonEnabled"
      | "cancelReasonOptions"
    >
  >
> = {
  manage: {
    updateEnabled: false,
    allowedUpdates: [],
    products: [],
    prorationBehavior: "none",
    scheduleConditions: [],
    cancelEnabled: true,
    cancelMode: "at_period_end",
    cancelReasonEnabled: true,
    cancelReasonOptions: ALL_REASONS,
  },
  "move-up-month": {
    updateEnabled: true,
    allowedUpdates: ["price"],
    products: [
      { productId: "shaper_low", priceIds: ["price_low_month"] },
      { productId: "shaper_high", priceIds: ["price_high_month"] },
    ],
    prorationBehavior: "always_invoice",
    scheduleConditions: [],
    cancelEnabled: false,
    cancelMode: "at_period_end",
    cancelReasonEnabled: false,
    cancelReasonOptions: [],
  },
  "move-up-year": {
    updateEnabled: true,
    allowedUpdates: ["price"],
    products: [
      { productId: "shaper_low", priceIds: ["price_low_year"] },
      { productId: "shaper_high", priceIds: ["price_high_year"] },
    ],
    prorationBehavior: "always_invoice",
    scheduleConditions: [],
    cancelEnabled: false,
    cancelMode: "at_period_end",
    cancelReasonEnabled: false,
    cancelReasonOptions: [],
  },
  founders: {
    updateEnabled: true,
    allowedUpdates: ["price"],
    products: [
      { productId: "shaper_low", priceIds: ["price_founders_low_month", "price_founders_low_year"] },
      { productId: "shaper_high", priceIds: ["price_founders_high_month", "price_founders_high_year"] },
    ],
    prorationBehavior: "create_prorations",
    scheduleConditions: ["decreasing_item_amount", "shortening_interval"],
    cancelEnabled: true,
    cancelMode: "at_period_end",
    cancelReasonEnabled: false,
    cancelReasonOptions: [],
  },
};

/** A portal setup as Stripe would show it right after the script made it. */
function setup(name: PortalSetupName, overrides: Partial<ObservedPortalSetup> = {}): ObservedPortalSetup {
  return {
    id: `bpc_${name}`,
    mark: name,
    name: `Shaper Assistant - ${name}`,
    ...ON_EVERY_SETUP,
    ...OWN_PART[name],
    ...overrides,
  };
}

/** The four setups, each as Stripe would show it right after the script made it. */
function allFour(): ObservedPortalSetup[] {
  return NAMES.map((name) => setup(name));
}

/** The four with one of them swapped for another reading of it. */
function fourWith(changed: ObservedPortalSetup): ObservedPortalSetup[] {
  return allFour().map((found) => (found.mark === changed.mark ? changed : found));
}

/** The old setup that listed every normal price, as Phase 24's script left it in the sandbox. */
function oldNormal(overrides: Partial<ObservedPortalSetup> = {}): ObservedPortalSetup {
  return {
    id: "bpc_normal",
    mark: "normal",
    name: "Shaper Assistant - normal",
    ...ON_EVERY_SETUP,
    updateEnabled: true,
    allowedUpdates: ["price"],
    products: [
      { productId: "shaper_low", priceIds: ["price_low_month", "price_low_year"] },
      { productId: "shaper_high", priceIds: ["price_high_month", "price_high_year"] },
    ],
    prorationBehavior: "create_prorations",
    scheduleConditions: ["decreasing_item_amount", "shortening_interval"],
    cancelEnabled: true,
    cancelMode: "at_period_end",
    cancelReasonEnabled: false,
    cancelReasonOptions: [],
    ...overrides,
  };
}

/** The old setup where Stripe made it the account's default, as the sandbox had it on 2026-12-28. */
function oldDefault(overrides: Partial<ObservedPortalSetup> = {}): ObservedPortalSetup {
  return oldNormal({ isDefault: true, ...overrides });
}

/** The lookup keys one setup lists, in its own order. */
function keysOf(name: PortalSetupName): string[] {
  return desiredSetup(name).products.flatMap((product) => product.lookupKeys);
}

describe("the four portal setups (Phase 24 D-19 and D-02; Phase 29 D-04 and D-05)", () => {
  it("are manage, the two move-up ones and the founders' one, each under its own name", () => {
    expect(PORTAL_SETUP_NAMES).toEqual(NAMES);
    expect(PORTAL_SETUPS.map((entry) => [entry.name, entry.title])).toEqual([
      ["manage", "Shaper Assistant - manage"],
      ["move-up-month", "Shaper Assistant - move-up-month"],
      ["move-up-year", "Shaper Assistant - move-up-year"],
      ["founders", "Shaper Assistant - founders"],
    ]);
  });

  it("manage lists no price at all: a plan can't be changed there", () => {
    expect(desiredSetup("manage").products).toEqual([]);
  });

  it("each move-up setup lists exactly two keys: the lower and the higher paid tier at its own one period", () => {
    expect(keysOf("move-up-month")).toEqual(["low_month", "high_month"]);
    expect(keysOf("move-up-year")).toEqual(["low_year", "high_year"]);
  });

  it.each(MOVE_UPS.map((name) => [name] as const))(
    "%s lists no founders' price, no second period, and each product once with one price",
    (name) => {
      const listed = desiredSetup(name);
      expect(listed.products.map((product) => product.productId)).toEqual(PRODUCTS.map((product) => product.id));
      const prices = listed.products.flatMap((product) =>
        product.lookupKeys.map((key) => ({ productId: product.productId, price: PRICES.find((price) => price.lookupKey === key) })),
      );
      expect(prices).toHaveLength(2);
      expect(new Set(prices.map((entry) => entry.price?.interval)).size).toBe(1);
      expect(prices.every((entry) => entry.price?.set === "normal" && entry.price.productId === entry.productId)).toBe(true);
      expect(keysOf(name).some((key) => isFoundersLookupKey(key))).toBe(false);
      // The higher tier's price is the dearer of the two, so the only change the list holds is a move up.
      expect(prices[1].price?.cents ?? 0).toBeGreaterThan(prices[0].price?.cents ?? 0);
    },
  );

  it("the two move-up setups share no price, and between them list the four normal prices once", () => {
    const all = MOVE_UPS.flatMap((name) => keysOf(name));
    expect([...all].sort()).toEqual(["high_month", "high_year", "low_month", "low_year"]);
  });

  it("the founders' setup lists only the four founders' keys, each product with one monthly and one yearly price", () => {
    expect(keysOf("founders")).toEqual(["founders_low_month", "founders_low_year", "founders_high_month", "founders_high_year"]);
    expect(keysOf("founders").every((key) => isFoundersLookupKey(key))).toBe(true);
    const listed = desiredSetup("founders");
    expect(listed.products.map((product) => product.productId)).toEqual(PRODUCTS.map((product) => product.id));
    for (const product of listed.products) {
      const prices = product.lookupKeys.map((key) => PRICES.find((price) => price.lookupKey === key));
      expect(prices.map((price) => price?.interval).sort()).toEqual(["month", "year"]);
      expect(prices.every((price) => price?.productId === product.productId && price.set === "founders")).toBe(true);
    }
  });

  it("no normal price sits beside a founders' price in any setup", () => {
    for (const name of NAMES) {
      const founders = keysOf(name).filter((key) => isFoundersLookupKey(key));
      expect(founders.length === 0 || founders.length === keysOf(name).length).toBe(true);
    }
  });

  it("the old normal setup is retired: its mark is remembered, and no setup carries it", () => {
    expect(RETIRED_PORTAL_MARKS).toEqual(["normal"]);
    expect(PORTAL_SETUP_NAMES.filter((name) => RETIRED_PORTAL_MARKS.includes(name))).toEqual([]);
  });

  it("a move up is billed on the day, and cancelling asks why with Stripe's own eight reasons", () => {
    expect(MOVE_UP_PRORATION).toBe("always_invoice");
    expect(CANCEL_REASON_ENABLED).toBe(true);
    expect(CANCEL_REASON_OPTIONS).toEqual(ALL_REASONS);
  });

  it("carry the mark, the headline and the site's own public pages", () => {
    expect(PORTAL_MARK_KEY).toBe("shaper_catalogue");
    expect(PORTAL_HEADLINE).toBe("Shaper Assistant");
    expect(PORTAL_PRIVACY_URL).toBe("https://www.shaperassistant.com/privacy");
    expect(PORTAL_TERMS_URL).toBe("https://www.shaperassistant.com/terms");
    expect(PORTAL_RETURN_URL).toBe("https://www.shaperassistant.com/");
  });

  it("each setup is said in one plain line for the catalogue script's description", () => {
    expect(PORTAL_SETUPS.map(describePortalSetup)).toEqual([
      "portal setup manage (Shaper Assistant - manage): a new card, the bills, and cancelling at the end of the paid time with one optional question asking why; no change of plan",
      "portal setup move-up-month (Shaper Assistant - move-up-month): a move up from low_month to high_month, charged that day; a new card and the bills; no cancelling",
      "portal setup move-up-year (Shaper Assistant - move-up-year): a move up from low_year to high_year, charged that day; a new card and the bills; no cancelling",
      "portal setup founders (Shaper Assistant - founders): as Phase 24 made it, a change between founders_low_month, founders_low_year, founders_high_month, founders_high_year, a new card, the bills and cancelling at the end of the paid time",
    ]);
  });
});

/** What every setup's parameters start with, whatever its own page offers. */
function sharedParams(name: PortalSetupName) {
  return {
    name: `Shaper Assistant - ${name}`,
    metadata: { shaper_catalogue: name },
    business_profile: {
      headline: "Shaper Assistant",
      privacy_policy_url: "https://www.shaperassistant.com/privacy",
      terms_of_service_url: "https://www.shaperassistant.com/terms",
    },
    default_return_url: "https://www.shaperassistant.com/",
    login_page: { enabled: false },
  };
}

describe("portalSetupParams: what the script sends to Stripe for one setup", () => {
  it("the founders' setup, whole, exactly as Phase 24 pinned it: no name more and none less", () => {
    expect(portalSetupParams("founders", PRICE_IDS)).toStrictEqual({
      name: "Shaper Assistant - founders",
      metadata: { shaper_catalogue: "founders" },
      business_profile: {
        headline: "Shaper Assistant",
        privacy_policy_url: "https://www.shaperassistant.com/privacy",
        terms_of_service_url: "https://www.shaperassistant.com/terms",
      },
      default_return_url: "https://www.shaperassistant.com/",
      login_page: { enabled: false },
      features: {
        customer_update: { enabled: false },
        subscription_update: {
          enabled: true,
          default_allowed_updates: ["price"],
          products: [
            { product: "shaper_low", prices: ["price_founders_low_month", "price_founders_low_year"] },
            { product: "shaper_high", prices: ["price_founders_high_month", "price_founders_high_year"] },
          ],
          proration_behavior: "create_prorations",
          schedule_at_period_end: { conditions: [{ type: "decreasing_item_amount" }, { type: "shortening_interval" }] },
        },
        subscription_cancel: { enabled: true, mode: "at_period_end" },
        payment_method_update: { enabled: true },
        invoice_history: { enabled: true },
      },
    });
  });

  it("the manage setup, whole: a new card, the bills, cancelling with the question, and no change of plan", () => {
    expect(portalSetupParams("manage", PRICE_IDS)).toStrictEqual({
      ...sharedParams("manage"),
      features: {
        customer_update: { enabled: false },
        subscription_update: { enabled: false },
        subscription_cancel: {
          enabled: true,
          mode: "at_period_end",
          cancellation_reason: { enabled: true, options: ALL_REASONS },
        },
        payment_method_update: { enabled: true },
        invoice_history: { enabled: true },
      },
    });
  });

  it("the manage setup can't change a plan: its plan change is off and it names no price and no product (T-29-10)", () => {
    const params = portalSetupParams("manage", PRICE_IDS);
    expect(params.features.subscription_update).toStrictEqual({ enabled: false });
    const sent = JSON.stringify(params);
    expect(sent).not.toContain("price_");
    expect(sent).not.toContain("shaper_low");
    expect(sent).not.toContain("shaper_high");
    expect(sent).not.toContain("proration");
  });

  it.each([
    ["move-up-month", "price_low_month", "price_high_month"],
    ["move-up-year", "price_low_year", "price_high_year"],
  ] as const)("the %s setup, whole: a change of price between two prices, billed that day, and no cancelling", (name, low, high) => {
    expect(portalSetupParams(name, PRICE_IDS)).toStrictEqual({
      ...sharedParams(name),
      features: {
        customer_update: { enabled: false },
        subscription_update: {
          enabled: true,
          default_allowed_updates: ["price"],
          products: [
            { product: "shaper_low", prices: [low] },
            { product: "shaper_high", prices: [high] },
          ],
          proration_behavior: "always_invoice",
        },
        subscription_cancel: { enabled: false },
        payment_method_update: { enabled: true },
        invoice_history: { enabled: true },
      },
    });
  });

  it.each(MOVE_UPS.map((name) => [name] as const))("%s sends exactly two price ids, none of them a founders' one (T-29-10)", (name) => {
    const update = portalSetupParams(name, PRICE_IDS).features.subscription_update;
    if (!update.enabled) throw new Error("a move-up setup must let the price be changed");
    const sent = update.products.flatMap((product) => product.prices);
    expect(sent).toHaveLength(2);
    expect(sent.filter((id) => id.includes("founders"))).toEqual([]);
    expect(new Set(sent.map((id) => id.replace(/^price_(?:low|high)_/, ""))).size).toBe(1);
    // Nothing in a move-up setup is a move down, so it names no change that waits for the period's end.
    expect("schedule_at_period_end" in update).toBe(false);
  });

  it("keeps the setup's own sign-in page and the buyer's own detail edits switched off, every setup", () => {
    for (const name of NAMES) {
      const params = portalSetupParams(name, PRICE_IDS);
      expect(params.login_page).toEqual({ enabled: false });
      expect(params.features.customer_update).toEqual({ enabled: false });
      // The card can still be updated, and the bills read: the two things every shaper needs.
      expect(params.features.payment_method_update).toEqual({ enabled: true });
      expect(params.features.invoice_history).toEqual({ enabled: true });
    }
  });

  it("refuses, naming the lookup key, when a price id is missing", () => {
    const short = new Map(PRICE_IDS);
    short.delete("founders_high_year");
    short.delete("high_month");
    expect(() => portalSetupParams("founders", short)).toThrow("founders_high_year");
    expect(() => portalSetupParams("move-up-month", short)).toThrow("high_month");
    expect(() => portalSetupParams("move-up-year", short)).not.toThrow();
  });

  it("the manage setup needs no price, so it can be written into an empty sandbox", () => {
    expect(() => portalSetupParams("manage", new Map())).not.toThrow();
  });

  it.each([["normal"], ["move-up"], ["Manage"], [""]])("refuses the name %j: it is not one of the four", (name) => {
    expect(() => portalSetupParams(name as PortalSetupName, PRICE_IDS)).toThrow("no portal setup");
  });
});

describe("moveUpSetupFor: which setup a plan is moved up in, from the price it is on (D-04)", () => {
  it("a plan on the lower paid tier by the month moves up in the monthly setup, and by the year in the yearly one", () => {
    expect(moveUpSetupFor("low_month")).toBe("move-up-month");
    expect(moveUpSetupFor("low_year")).toBe("move-up-year");
  });

  it.each([["high_month"], ["high_year"]])("a plan already on the higher paid tier (%s) has nowhere to move up to", (key) => {
    expect(moveUpSetupFor(key)).toBeNull();
  });

  it.each(LOOKUP_KEYS.filter((key) => isFoundersLookupKey(key)).map((key) => [key]))(
    "a plan on a founders' price (%s) is never moved up in a normal setup",
    (key) => {
      expect(moveUpSetupFor(key)).toBeNull();
    },
  );

  it.each([
    ["an unknown key", "low_week"],
    ["a key in another case", "Low_Month"],
    ["a key with a space", "low_month "],
    ["a price id", "price_low_month"],
    ["a setup's own name", "move-up-month"],
    ["an empty string", ""],
    ["nothing", undefined],
    ["null", null],
    ["a number", 600],
    ["a list", ["low_month"]],
    ["an object", { lookupKey: "low_month" }],
  ])("%s gives no setup", (_name, value) => {
    expect(moveUpSetupFor(value)).toBeNull();
  });

  it("the setup named always lists the price the plan is on, and one other price: the move up", () => {
    for (const key of LOOKUP_KEYS) {
      const name = moveUpSetupFor(key);
      if (name === null) continue;
      expect(keysOf(name)).toContain(key);
      expect(keysOf(name).filter((listed) => listed !== key)).toHaveLength(1);
    }
  });
});

describe("manageSetupFor: which setup a plan's card and cancelling are looked after in", () => {
  it.each([["low_month"], ["low_year"], ["high_month"], ["high_year"]])("a plan on the normal price %s is looked after in manage", (key) => {
    expect(manageSetupFor(key)).toBe("manage");
  });

  it.each(LOOKUP_KEYS.filter((key) => isFoundersLookupKey(key)).map((key) => [key]))(
    "a plan on the founders' price %s stays in the founders' setup",
    (key) => {
      expect(manageSetupFor(key)).toBe("founders");
    },
  );

  it.each([["founders_low_week"], ["price_123"], [""], [null], [undefined], [7]])("%j is not a catalogue price, so it has no setup", (value) => {
    expect(manageSetupFor(value)).toBeNull();
  });
});

describe("portalSetupLists: whether a setup lists a price", () => {
  it("is true only for a key in the setup's own list", () => {
    expect(portalSetupLists("move-up-month", "high_month")).toBe(true);
    expect(portalSetupLists("move-up-month", "high_year")).toBe(false);
    expect(portalSetupLists("move-up-year", "high_year")).toBe(true);
    expect(portalSetupLists("founders", "founders_low_year")).toBe(true);
    expect(portalSetupLists("founders", "low_year")).toBe(false);
    expect(LOOKUP_KEYS.filter((key) => portalSetupLists("manage", key))).toEqual([]);
  });
});

describe("planPortalSetups", () => {
  it("no setup found plans the four", () => {
    expect(planPortalSetups([], PRICE_IDS, "test")).toEqual({
      actions: [
        { kind: "create-portal-setup", name: "manage" },
        { kind: "create-portal-setup", name: "move-up-month" },
        { kind: "create-portal-setup", name: "move-up-year" },
        { kind: "create-portal-setup", name: "founders" },
      ],
      problems: [],
      asExpected: 0,
    });
  });

  it("four matching setups plan nothing", () => {
    expect(planPortalSetups(allFour(), PRICE_IDS, "test")).toEqual({ actions: [], problems: [], asExpected: 4 });
  });

  it("price lists are compared as sets: the same prices in another order plan nothing", () => {
    const reordered = setup("founders", {
      products: [
        { productId: "shaper_high", priceIds: ["price_founders_high_year", "price_founders_high_month"] },
        { productId: "shaper_low", priceIds: ["price_founders_low_year", "price_founders_low_month"] },
      ],
      allowedUpdates: ["price"],
      scheduleConditions: ["shortening_interval", "decreasing_item_amount"],
    });
    const reasonsReordered = setup("manage", { cancelReasonOptions: [...ALL_REASONS].reverse() });
    expect(planPortalSetups(fourWith(reordered), PRICE_IDS, "test").actions).toEqual([]);
    expect(planPortalSetups(fourWith(reasonsReordered), PRICE_IDS, "test").actions).toEqual([]);
  });

  it("a founders' setup that lists a normal price plans one update", () => {
    const mixed = setup("founders", {
      products: [
        { productId: "shaper_low", priceIds: ["price_low_month", "price_founders_low_year"] },
        { productId: "shaper_high", priceIds: ["price_founders_high_month", "price_founders_high_year"] },
      ],
    });
    expect(planPortalSetups(fourWith(mixed), PRICE_IDS, "test")).toEqual({
      actions: [{ kind: "update-portal-setup", id: "bpc_founders", name: "founders", differences: ["the prices listed for shaper_low"] }],
      problems: [],
      asExpected: 3,
    });
  });

  it("a founders' setup that lists a normal price beside its own plans one update too", () => {
    const widened = setup("founders", {
      products: [
        { productId: "shaper_low", priceIds: ["price_founders_low_month", "price_founders_low_year", "price_low_month"] },
        { productId: "shaper_high", priceIds: ["price_founders_high_month", "price_founders_high_year"] },
      ],
    });
    expect(planPortalSetups(fourWith(widened), PRICE_IDS, "test").actions).toEqual([
      { kind: "update-portal-setup", id: "bpc_founders", name: "founders", differences: ["the prices listed for shaper_low"] },
    ]);
  });

  it("a wrong headline plans one update, whichever setup carries it", () => {
    for (const name of NAMES) {
      expect(planPortalSetups(fourWith(setup(name, { headline: "Surf Shop" })), PRICE_IDS, "test").actions).toEqual([
        { kind: "update-portal-setup", id: `bpc_${name}`, name, differences: ["the headline"] },
      ]);
    }
  });

  it.each([
    ["its name", { name: "Default" }, "the name"],
    ["no name", { name: null }, "the name"],
    ["no headline", { headline: null }, "the headline"],
    ["another privacy link", { privacyUrl: "https://example.com/privacy" }, "the privacy link"],
    ["another terms link", { termsUrl: null }, "the terms link"],
    ["another return link", { returnUrl: "https://example.com/" }, "the return link"],
    ["its own sign-in page switched on", { loginPage: true }, "its own sign-in page is switched on"],
    ["buyers allowed to edit their own details", { customerUpdate: true }, "buyers may edit their own details"],
    ["plan changes switched off", { updateEnabled: false }, "plan changes are switched off"],
    ["quantity changes allowed", { allowedUpdates: ["price", "quantity"] }, "what a plan change may alter"],
    ["no proration", { prorationBehavior: "none" }, "how a change of plan is charged"],
    ["a move up billed on the day", { prorationBehavior: "always_invoice" }, "how a change of plan is charged"],
    ["one waiting rule missing", { scheduleConditions: ["decreasing_item_amount"] }, "which changes wait for the period's end"],
    ["cancelling switched off", { cancelEnabled: false }, "cancelling is switched off"],
    ["cancelling at once", { cancelMode: "immediately" }, "when a cancellation takes effect"],
    ["card updates switched off", { paymentMethodUpdate: false }, "card updates are switched off"],
    ["invoice history switched off", { invoiceHistory: false }, "invoice history is switched off"],
    [
      "a product missing",
      { products: [{ productId: "shaper_low", priceIds: ["price_founders_low_month", "price_founders_low_year"] }] },
      "the prices listed for shaper_high",
    ],
    [
      "a product that is not ours",
      {
        products: [
          { productId: "shaper_low", priceIds: ["price_founders_low_month", "price_founders_low_year"] },
          { productId: "shaper_high", priceIds: ["price_founders_high_month", "price_founders_high_year"] },
          { productId: "prod_other", priceIds: ["price_other"] },
        ],
      },
      "a product listed that is not in the catalogue (prod_other)",
    ],
  ] as [string, Partial<ObservedPortalSetup>, string][])("a founders' setup with %s plans one update that says so", (_name, overrides, difference) => {
    const plan = planPortalSetups(fourWith(setup("founders", overrides)), PRICE_IDS, "test");
    expect(plan.problems).toEqual([]);
    expect(plan.actions).toEqual([{ kind: "update-portal-setup", id: "bpc_founders", name: "founders", differences: [difference] }]);
    expect(plan.asExpected).toBe(3);
  });

  it("the founders' setup is compared exactly as Phase 24 compared it: the question asking why is not part of it", () => {
    const asked = setup("founders", { cancelReasonEnabled: true, cancelReasonOptions: ALL_REASONS });
    expect(planPortalSetups(fourWith(asked), PRICE_IDS, "test")).toEqual({ actions: [], problems: [], asExpected: 4 });
  });

  it.each([
    ["plan changes switched on", { updateEnabled: true }, "plan changes are switched on"],
    [
      "plan changes switched on with every price listed, as the old setup had them",
      {
        updateEnabled: true,
        allowedUpdates: ["price"],
        products: [
          { productId: "shaper_low", priceIds: ["price_low_month", "price_low_year"] },
          { productId: "shaper_high", priceIds: ["price_high_month", "price_high_year"] },
        ],
        prorationBehavior: "create_prorations",
        scheduleConditions: ["decreasing_item_amount", "shortening_interval"],
      },
      "plan changes are switched on",
    ],
    ["cancelling switched off", { cancelEnabled: false }, "cancelling is switched off"],
    ["cancelling at once", { cancelMode: "immediately" }, "when a cancellation takes effect"],
    ["the question asking why switched off", { cancelReasonEnabled: false }, "the question asking why on cancelling is switched off"],
    ["a reason missing from the question", { cancelReasonOptions: ALL_REASONS.slice(1) }, "the reasons offered when cancelling"],
    ["a reason of somebody else's in the question", { cancelReasonOptions: [...ALL_REASONS, "bored"] }, "the reasons offered when cancelling"],
    ["card updates switched off", { paymentMethodUpdate: false }, "card updates are switched off"],
    ["invoice history switched off", { invoiceHistory: false }, "invoice history is switched off"],
    ["its own sign-in page switched on", { loginPage: true }, "its own sign-in page is switched on"],
  ] as [string, Partial<ObservedPortalSetup>, string][])("a manage setup with %s plans one update that says so", (_name, overrides, difference) => {
    const plan = planPortalSetups(fourWith(setup("manage", overrides)), PRICE_IDS, "test");
    expect(plan.problems).toEqual([]);
    expect(plan.actions).toEqual([{ kind: "update-portal-setup", id: "bpc_manage", name: "manage", differences: [difference] }]);
    expect(plan.asExpected).toBe(3);
  });

  it("a manage setup is not judged by a price list: with plan changes off there is none to compare", () => {
    for (const products of [null, []]) {
      expect(planPortalSetups(fourWith(setup("manage", { products })), PRICE_IDS, "test")).toEqual({
        actions: [],
        problems: [],
        asExpected: 4,
      });
    }
  });

  it.each([
    ["plan changes switched off", { updateEnabled: false }, "plan changes are switched off"],
    ["a move up charged later, as the old setup did", { prorationBehavior: "create_prorations" }, "how a change of plan is charged"],
    ["no proration", { prorationBehavior: null }, "how a change of plan is charged"],
    ["quantity changes allowed", { allowedUpdates: ["price", "quantity"] }, "what a plan change may alter"],
    ["cancelling switched on", { cancelEnabled: true }, "cancelling is switched on"],
    [
      "the yearly price listed beside the monthly",
      {
        products: [
          { productId: "shaper_low", priceIds: ["price_low_month", "price_low_year"] },
          { productId: "shaper_high", priceIds: ["price_high_month"] },
        ],
      },
      "the prices listed for shaper_low",
    ],
    [
      "a founders' price listed",
      {
        products: [
          { productId: "shaper_low", priceIds: ["price_low_month"] },
          { productId: "shaper_high", priceIds: ["price_high_month", "price_founders_high_month"] },
        ],
      },
      "the prices listed for shaper_high",
    ],
    ["the higher price missing", { products: [{ productId: "shaper_low", priceIds: ["price_low_month"] }] }, "the prices listed for shaper_high"],
    ["no price listed at all", { products: [] }, "the prices listed for shaper_low"],
  ] as [string, Partial<ObservedPortalSetup>, string][])("a monthly move-up setup with %s plans one update that says so", (_name, overrides, difference) => {
    const plan = planPortalSetups(fourWith(setup("move-up-month", overrides)), PRICE_IDS, "test");
    expect(plan.problems).toEqual([]);
    expect(plan.actions).toHaveLength(1);
    expect(plan.actions[0]).toMatchObject({ kind: "update-portal-setup", id: "bpc_move-up-month", name: "move-up-month" });
    expect(plan.actions[0]).toHaveProperty("differences", expect.arrayContaining([difference]));
    expect(plan.asExpected).toBe(3);
  });

  it("a setup made against old price ids is updated once the prices were replaced", () => {
    const fresh = new Map(PRICE_IDS);
    fresh.set("low_month", "price_made_1");
    expect(planPortalSetups(allFour(), fresh, "test").actions).toEqual([
      { kind: "update-portal-setup", id: "bpc_move-up-month", name: "move-up-month", differences: ["the prices listed for shaper_low"] },
    ]);
  });

  it("two active setups with the same mark is a problem, with no action for that mark", () => {
    const plan = planPortalSetups([setup("founders"), setup("founders", { id: "bpc_twin" })], PRICE_IDS, "test");
    expect(plan.actions).toEqual([
      { kind: "create-portal-setup", name: "manage" },
      { kind: "create-portal-setup", name: "move-up-month" },
      { kind: "create-portal-setup", name: "move-up-year" },
    ]);
    expect(plan.problems).toHaveLength(1);
    expect(plan.problems[0]).toContain("founders");
    expect(plan.problems[0]).toContain("bpc_founders");
    expect(plan.problems[0]).toContain("bpc_twin");
    expect(plan.asExpected).toBe(0);
  });

  it("a lookup key with no price id is a problem, with no action for that setup", () => {
    const short = new Map(PRICE_IDS);
    short.delete("founders_low_month");
    short.delete("founders_high_year");
    const plan = planPortalSetups([setup("manage"), setup("move-up-month"), setup("move-up-year")], short, "test");
    expect(plan.actions).toEqual([]);
    expect(plan.problems).toHaveLength(1);
    expect(plan.problems[0]).toContain("founders");
    expect(plan.problems[0]).toContain("founders_low_month, founders_high_year");
    expect(plan.asExpected).toBe(3);
  });

  it("with no prices at all, manage is still made: it lists none", () => {
    const plan = planPortalSetups([], new Map(), "test");
    expect(plan.actions).toEqual([{ kind: "create-portal-setup", name: "manage" }]);
    expect(plan.problems).toHaveLength(3);
  });

  it("setups with no mark, another mark, or switched off are left alone", () => {
    const others = [
      setup("manage", { id: "bpc_default", mark: null, headline: "Something else" }),
      setup("manage", { id: "bpc_other", mark: "student" }),
      setup("founders", { id: "bpc_off", active: false, headline: "Old" }),
    ];
    expect(planPortalSetups([...others, ...allFour()], PRICE_IDS, "test")).toEqual({ actions: [], problems: [], asExpected: 4 });
  });

  it("a live setup under a test key is a problem, and the plan has no actions", () => {
    const plan = planPortalSetups([setup("manage", { livemode: true, headline: "Wrong" })], PRICE_IDS, "test");
    expect(plan.actions).toEqual([]);
    expect(plan.problems).toHaveLength(1);
    expect(plan.problems[0]).toContain("bpc_manage");
    expect(plan.asExpected).toBe(0);
  });

  it("test setups under a live key are a problem too, and live ones are planned like any other", () => {
    expect(planPortalSetups(allFour(), PRICE_IDS, "live").problems).toHaveLength(4);
    const live = allFour().map((found) => ({ ...found, livemode: true }));
    expect(planPortalSetups(live, PRICE_IDS, "live")).toEqual({ actions: [], problems: [], asExpected: 4 });
  });
});

describe("planPortalSetups: the old normal setup is switched off, never deleted and never repaired (Pitfall 11)", () => {
  it("a switched-on setup marked normal is switched off, after everything else is made", () => {
    expect(planPortalSetups([oldNormal(), setup("founders")], PRICE_IDS, "test")).toEqual({
      actions: [
        { kind: "create-portal-setup", name: "manage" },
        { kind: "create-portal-setup", name: "move-up-month" },
        { kind: "create-portal-setup", name: "move-up-year" },
        { kind: "switch-off-portal-setup", id: "bpc_normal", mark: "normal" },
      ],
      problems: [],
      asExpected: 1,
    });
  });

  it("beside four matching setups it is the one thing left to do, so a check can't pass while it is switched on", () => {
    expect(planPortalSetups([...allFour(), oldNormal()], PRICE_IDS, "test")).toEqual({
      actions: [{ kind: "switch-off-portal-setup", id: "bpc_normal", mark: "normal" }],
      problems: [],
      asExpected: 4,
    });
  });

  it("one already switched off is left as it is", () => {
    expect(planPortalSetups([...allFour(), oldNormal({ active: false })], PRICE_IDS, "test")).toEqual({
      actions: [],
      problems: [],
      asExpected: 4,
    });
  });

  it("it is switched off however it reads: nothing about it is compared or repaired", () => {
    const changed = oldNormal({ headline: "Something else", products: null, prorationBehavior: "always_invoice" });
    expect(planPortalSetups([...allFour(), changed], PRICE_IDS, "test").actions).toEqual([
      { kind: "switch-off-portal-setup", id: "bpc_normal", mark: "normal" },
    ]);
  });

  it("two of them are both switched off: neither is kept, so there is nothing to guess", () => {
    const plan = planPortalSetups([...allFour(), oldNormal(), oldNormal({ id: "bpc_normal_twin" })], PRICE_IDS, "test");
    expect(plan.problems).toEqual([]);
    expect(plan.actions).toEqual([
      { kind: "switch-off-portal-setup", id: "bpc_normal", mark: "normal" },
      { kind: "switch-off-portal-setup", id: "bpc_normal_twin", mark: "normal" },
    ]);
  });

  it("an unmarked setup is never switched off, even when it lists every price the old one did", () => {
    const stripesOwn = oldNormal({ id: "bpc_default", mark: null });
    expect(planPortalSetups([...allFour(), stripesOwn], PRICE_IDS, "test")).toEqual({ actions: [], problems: [], asExpected: 4 });
  });

  it("is still switched off when one of the four can't be planned", () => {
    const short = new Map(PRICE_IDS);
    short.delete("high_year");
    const plan = planPortalSetups([oldNormal()], short, "test");
    expect(plan.problems).toHaveLength(1);
    expect(plan.actions.at(-1)).toEqual({ kind: "switch-off-portal-setup", id: "bpc_normal", mark: "normal" });
  });

  it("the wrong mode's data stops that too", () => {
    expect(planPortalSetups([oldNormal({ livemode: true })], PRICE_IDS, "test").actions).toEqual([]);
  });

  it("no step of any plan is a delete", () => {
    const kinds = new Set(
      [
        planPortalSetups([], PRICE_IDS, "test"),
        planPortalSetups([oldNormal(), setup("founders", { headline: "x" }), oldDefault({ id: "bpc_normal_twin" })], PRICE_IDS, "test"),
      ].flatMap((plan) => plan.actions.map((action) => action.kind)),
    );
    expect([...kinds].sort()).toEqual(["create-portal-setup", "switch-off-portal-setup", "turn-off-plan-changes", "update-portal-setup"]);
  });
});

/** What Stripe would hold once a plan's steps for the retired setups were carried out. */
function afterRetiring(observed: readonly ObservedPortalSetup[], actions: readonly PortalAction[]): ObservedPortalSetup[] {
  return observed.map((found) => {
    const action = actions.find((entry) => "id" in entry && entry.id === found.id);
    if (action?.kind === "switch-off-portal-setup") return { ...found, active: false };
    if (action?.kind === "turn-off-plan-changes") return { ...found, updateEnabled: false };
    return found;
  });
}

describe("planPortalSetups: an old setup that is Stripe's default stays on, and only its plan changes are turned off (D-02)", () => {
  const turnOff = { kind: "turn-off-plan-changes", id: "bpc_normal", mark: "normal" };

  it("beside four matching setups, turning off its plan changes is the one thing left to do", () => {
    expect(planPortalSetups([...allFour(), oldDefault()], PRICE_IDS, "test")).toEqual({
      actions: [turnOff],
      problems: [],
      asExpected: 4,
    });
  });

  it("that step comes after everything else is made", () => {
    expect(planPortalSetups([oldDefault(), setup("founders")], PRICE_IDS, "test").actions).toEqual([
      { kind: "create-portal-setup", name: "manage" },
      { kind: "create-portal-setup", name: "move-up-month" },
      { kind: "create-portal-setup", name: "move-up-year" },
      turnOff,
    ]);
  });

  it("once no plan can be changed in it there is nothing left to do, though it is still switched on (D-03)", () => {
    expect(planPortalSetups([...allFour(), oldDefault({ updateEnabled: false })], PRICE_IDS, "test")).toEqual({
      actions: [],
      problems: [],
      asExpected: 4,
    });
  });

  it.each([
    ["the default one alone", [oldDefault()]],
    ["one that is not the default alone", [oldNormal()]],
    ["both", [oldDefault(), oldNormal({ id: "bpc_normal_twin" })]],
  ] as const)("carrying out the plan and planning again gives no steps: %s (D-04)", (_what, old) => {
    const start = [...allFour(), ...old];
    const first = planPortalSetups(start, PRICE_IDS, "test");
    expect(first.actions).toHaveLength(old.length);
    expect(planPortalSetups(afterRetiring(start, first.actions), PRICE_IDS, "test")).toEqual({
      actions: [],
      problems: [],
      asExpected: 4,
    });
  });

  it("beside one that is not the default, each is treated on its own", () => {
    const plan = planPortalSetups([...allFour(), oldDefault(), oldNormal({ id: "bpc_normal_twin" })], PRICE_IDS, "test");
    expect(plan.actions).toEqual([turnOff, { kind: "switch-off-portal-setup", id: "bpc_normal_twin", mark: "normal" }]);
  });

  it("one that is not the default is still switched off, even with no plan change in it (D-01)", () => {
    expect(planPortalSetups([...allFour(), oldNormal({ updateEnabled: false })], PRICE_IDS, "test").actions).toEqual([
      { kind: "switch-off-portal-setup", id: "bpc_normal", mark: "normal" },
    ]);
  });

  it("nothing else about the default one is compared", () => {
    const other = { headline: "Something else", products: null, prorationBehavior: "always_invoice", cancelEnabled: false };
    expect(planPortalSetups([...allFour(), oldDefault({ ...other, updateEnabled: false })], PRICE_IDS, "test").actions).toEqual([]);
    expect(planPortalSetups([...allFour(), oldDefault(other)], PRICE_IDS, "test").actions).toEqual([turnOff]);
  });

  it("being the default is never a difference on one of the four, and an unmarked default setup is left alone", () => {
    expect(planPortalSetups(fourWith(setup("manage", { isDefault: true })), PRICE_IDS, "test")).toEqual({
      actions: [],
      problems: [],
      asExpected: 4,
    });
    expect(planPortalSetups([...allFour(), oldDefault({ id: "bpc_own", mark: null })], PRICE_IDS, "test")).toEqual({
      actions: [],
      problems: [],
      asExpected: 4,
    });
  });

  it("the wrong mode's data stops that too", () => {
    expect(planPortalSetups([oldDefault({ livemode: true })], PRICE_IDS, "test").actions).toEqual([]);
  });
});

describe("retiredSetupNotes: one plain line for an old setup that is rightly still on (D-03)", () => {
  it("says which one it is, that it can't be switched off, and that no plan can be changed in it", () => {
    expect(retiredSetupNotes([...allFour(), oldDefault({ updateEnabled: false })])).toEqual([
      "left switched on: portal setup normal (bpc_normal), Stripe's default setup, which can't be switched off; no plan can be changed in it",
    ]);
  });

  it.each([
    ["there is no old setup", []],
    ["the default one still lets a plan be changed", [oldDefault()]],
    ["the old one is not the default", [oldNormal({ updateEnabled: false })]],
    ["the default one is already off", [oldDefault({ active: false, updateEnabled: false })]],
    ["the default one carries no mark", [oldDefault({ mark: null, updateEnabled: false })]],
  ] as const)("says nothing when %s", (_what, old) => {
    expect(retiredSetupNotes([...allFour(), ...old])).toEqual([]);
  });

  it("says nothing about one of the four being the default", () => {
    expect(retiredSetupNotes(fourWith(setup("manage", { isDefault: true })))).toEqual([]);
  });
});

/**
 * A setup as Stripe keeps it right after the script made it: what was sent, under Stripe's own names, with Stripe's own
 * fill-ins for whatever a setup's parameters leave out (a plan change that is off lists nothing; no question is asked).
 */
function keptByStripe(name: PortalSetupName): PortalSetupFromStripe {
  const params = portalSetupParams(name, PRICE_IDS);
  const update = params.features.subscription_update;
  const cancel = params.features.subscription_cancel;
  return {
    id: `bpc_kept_${name}`,
    active: true,
    is_default: false,
    livemode: false,
    metadata: params.metadata,
    name: params.name,
    business_profile: params.business_profile,
    default_return_url: params.default_return_url,
    login_page: params.login_page,
    features: {
      customer_update: params.features.customer_update,
      subscription_update: update.enabled
        ? {
            enabled: true,
            default_allowed_updates: update.default_allowed_updates,
            products: update.products,
            proration_behavior: update.proration_behavior,
            schedule_at_period_end: update.schedule_at_period_end ?? { conditions: [] },
          }
        : { enabled: false, default_allowed_updates: [], products: null, proration_behavior: "none", schedule_at_period_end: { conditions: [] } },
      subscription_cancel: cancel.enabled
        ? { enabled: true, mode: cancel.mode, cancellation_reason: cancel.cancellation_reason ?? { enabled: false, options: [] } }
        : { enabled: false, mode: "at_period_end", cancellation_reason: { enabled: false, options: [] } },
      payment_method_update: params.features.payment_method_update,
      invoice_history: params.features.invoice_history,
    },
  };
}

/**
 * A stand-in for Stripe's list of portal setups that behaves as the real one did in the sandbox on 2026-12-21: each
 * setup's price list is left out of the answer unless the request names it. The name is written out here, not taken from
 * the code under test, so the test pins the words Stripe wants.
 */
function stripeLists(
  kept: readonly PortalSetupFromStripe[],
  request: { active?: boolean; limit?: number; expand?: string[] },
): PortalSetupFromStripe[] {
  const asked = request.expand?.includes("data.features.subscription_update.products") ?? false;
  return kept
    .filter((entry) => request.active === undefined || entry.active === request.active)
    .map((entry) => {
      if (asked) return entry;
      const update = { ...entry.features.subscription_update };
      delete update.products;
      return { ...entry, features: { ...entry.features, subscription_update: update } };
    });
}

describe("reading the setups back from Stripe: the price list has to be asked for (found in the sandbox, 2026-12-21)", () => {
  const kept = NAMES.map(keptByStripe);

  it("the script's request names the price list, one page, switched-on setups only", () => {
    expect(PORTAL_PRICE_LIST_EXPAND).toBe("data.features.subscription_update.products");
    expect(portalSetupsListParams(100)).toEqual({
      active: true,
      limit: 100,
      expand: ["data.features.subscription_update.products"],
    });
  });

  it("read the way the script reads, the four setups it made match and nothing is planned: making then planning again changes nothing", () => {
    const read = stripeLists(kept, portalSetupsListParams(100)).map(observedPortalSetup);
    expect(read.map((found) => found.products?.length)).toEqual([0, 2, 2, 2]);
    expect(planPortalSetups(read, PRICE_IDS, "test")).toEqual({ actions: [], problems: [], asExpected: 4 });
  });

  it("read without asking for the price list, each setup's list is 'not handed back', never an empty list", () => {
    const read = stripeLists(kept, { active: true, limit: 100 }).map(observedPortalSetup);
    expect(read.map((found) => found.products)).toEqual([null, null, null, null]);
  });

  it("a list that was not handed back is said plainly, and no repair is planned for a setup that may be right", () => {
    const read = stripeLists(kept, { active: true, limit: 100 }).map(observedPortalSetup);
    const plan = planPortalSetups(read, PRICE_IDS, "test");
    expect(plan.actions).toEqual([]);
    // Manage lists no price, so it is judged whole without one: only the three that list prices are held up.
    expect(plan.asExpected).toBe(1);
    expect(plan.problems).toEqual([
      "Stripe did not hand back the prices listed in the move-up-month portal setup (bpc_kept_move-up-month), so it can't be compared and nothing is planned for it. Stripe leaves that list out unless it is asked for by name (data.features.subscription_update.products).",
      "Stripe did not hand back the prices listed in the move-up-year portal setup (bpc_kept_move-up-year), so it can't be compared and nothing is planned for it. Stripe leaves that list out unless it is asked for by name (data.features.subscription_update.products).",
      "Stripe did not hand back the prices listed in the founders portal setup (bpc_kept_founders), so it can't be compared and nothing is planned for it. Stripe leaves that list out unless it is asked for by name (data.features.subscription_update.products).",
    ]);
    expect(plan.problems.join(" ")).not.toContain("the prices listed for");
  });

  it("one setup without its list and three read whole: the whole ones count, the other is the only problem", () => {
    const plan = planPortalSetups(fourWith(setup("founders", { products: null })), PRICE_IDS, "test");
    expect(plan.actions).toEqual([]);
    expect(plan.asExpected).toBe(3);
    expect(plan.problems).toHaveLength(1);
    expect(plan.problems[0]).toContain("founders portal setup (bpc_founders)");
  });

  it("a setup Stripe says lists no product at all is an empty list, and that is a real difference to repair", () => {
    const none = keptByStripe("founders");
    const emptied: PortalSetupFromStripe = {
      ...none,
      features: { ...none.features, subscription_update: { ...none.features.subscription_update, products: null } },
    };
    const read = [observedPortalSetup(keptByStripe("manage")), ...MOVE_UPS.map((name) => observedPortalSetup(keptByStripe(name))), observedPortalSetup(emptied)];
    expect(read[3].products).toEqual([]);
    expect(planPortalSetups(read, PRICE_IDS, "test").actions).toEqual([
      {
        kind: "update-portal-setup",
        id: "bpc_kept_founders",
        name: "founders",
        differences: ["the prices listed for shaper_low", "the prices listed for shaper_high"],
      },
    ]);
  });

  it.each(NAMES.map((name) => [name] as const))("everything about the %s setup is carried across under the plan's own names", (name) => {
    expect(observedPortalSetup(keptByStripe(name))).toEqual(setup(name, { id: `bpc_kept_${name}` }));
  });

  it("whether a setup is Stripe's default is read", () => {
    expect(observedPortalSetup(keptByStripe("manage")).isDefault).toBe(false);
    expect(observedPortalSetup({ ...keptByStripe("manage"), is_default: true }).isDefault).toBe(true);
  });

  it("a setup with no mark reads as unmarked", () => {
    expect(observedPortalSetup({ ...keptByStripe("manage"), metadata: null }).mark).toBeNull();
  });

  it("the question asking why is read: whether it is asked, and which reasons it offers", () => {
    const manage = observedPortalSetup(keptByStripe("manage"));
    expect(manage.cancelReasonEnabled).toBe(true);
    expect(manage.cancelReasonOptions).toEqual(ALL_REASONS);
    const founders = observedPortalSetup(keptByStripe("founders"));
    expect(founders.cancelReasonEnabled).toBe(false);
    expect(founders.cancelReasonOptions).toEqual([]);
  });

  it("a setup Stripe hands back with no word on the question reads as not asking", () => {
    const kept = keptByStripe("manage");
    const silent: PortalSetupFromStripe = {
      ...kept,
      features: { ...kept.features, subscription_cancel: { enabled: true, mode: "at_period_end" } },
    };
    const read = observedPortalSetup(silent);
    expect(read.cancelReasonEnabled).toBe(false);
    expect(read.cancelReasonOptions).toEqual([]);
    // And that is a difference for manage, which must ask.
    expect(planPortalSetups(fourWith({ ...read, id: "bpc_manage" }), PRICE_IDS, "test").actions).toEqual([
      {
        kind: "update-portal-setup",
        id: "bpc_manage",
        name: "manage",
        differences: ["the question asking why on cancelling is switched off", "the reasons offered when cancelling"],
      },
    ]);
  });

  it("how a change of plan is charged is read, so the old way and the new can be told apart", () => {
    expect(observedPortalSetup(keptByStripe("move-up-month")).prorationBehavior).toBe("always_invoice");
    expect(observedPortalSetup(keptByStripe("move-up-year")).prorationBehavior).toBe("always_invoice");
    expect(observedPortalSetup(keptByStripe("founders")).prorationBehavior).toBe("create_prorations");
  });

  it.each(["scripts/stripe-catalog.ts", "scripts/stripe-test-checkout.ts"])(
    "%s reads the setups with that request and that reader, and never reads a missing list as empty",
    (path) => {
      const script = readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), "utf8");
      expect(script).toContain("stripe.billingPortal.configurations.list(portalSetupsListParams(PAGE_SIZE))");
      expect(script).toContain("observedPortalSetup(found)");
      expect(script).not.toMatch(/products\s*\?\?\s*\[\]/);
    },
  );
});

describe("portalSetupProblems: what stops a run before anything is changed", () => {
  it("is nothing for an empty sandbox, a matching one, or one that still holds the old normal setup", () => {
    expect(portalSetupProblems([], "test")).toEqual([]);
    expect(portalSetupProblems(allFour(), "test")).toEqual([]);
    expect(portalSetupProblems([oldNormal(), setup("founders")], "test")).toEqual([]);
    expect(portalSetupProblems([oldNormal(), oldNormal({ id: "bpc_normal_twin" })], "test")).toEqual([]);
  });

  it.each(NAMES.map((name) => [name] as const))("is a doubled %s mark", (name) => {
    const problems = portalSetupProblems([setup(name), setup(name, { id: "bpc_twin" })], "test");
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(`shaper_catalogue: ${name}`);
  });

  it("is the wrong mode's data, and never a missing price", () => {
    expect(portalSetupProblems([setup("manage", { livemode: true })], "test")).toHaveLength(1);
    expect(portalSetupProblems([oldNormal({ livemode: true })], "test")).toHaveLength(1);
  });
});

describe("findPortalSetupId: the one active setup carrying a mark", () => {
  const observed = [...allFour(), setup("founders", { id: "bpc_off", active: false })];

  it.each(NAMES.map((name) => [name] as const))("gives the %s setup's id", (name) => {
    expect(findPortalSetupId(observed, name)).toBe(`bpc_${name}`);
  });

  it("gives null when there is none", () => {
    expect(findPortalSetupId([setup("manage")], "founders")).toBeNull();
    expect(findPortalSetupId([setup("founders", { active: false })], "founders")).toBeNull();
    expect(findPortalSetupId([], "manage")).toBeNull();
    expect(findPortalSetupId([oldNormal()], "manage")).toBeNull();
  });

  it("gives null when there is more than one, rather than guess", () => {
    expect(findPortalSetupId([setup("manage"), setup("manage", { id: "bpc_twin" })], "manage")).toBeNull();
  });

  it("never gives the old normal setup, whatever name is asked for", () => {
    for (const name of NAMES) expect(findPortalSetupId([oldNormal()], name)).toBeNull();
    expect(findPortalSetupId([oldNormal()], "normal" as PortalSetupName)).toBeNull();
  });
});

describe("describePortalAction: one plain line for each thing a check finds missing, different or still switched on", () => {
  it("a setup to make", () => {
    expect(describePortalAction({ kind: "create-portal-setup", name: "manage" })).toBe("missing: portal setup manage");
  });

  it("a setup to repair", () => {
    expect(
      describePortalAction({ kind: "update-portal-setup", id: "bpc_x", name: "move-up-year", differences: ["the headline", "the name"] }),
    ).toBe("differs: portal setup move-up-year (bpc_x): the headline, the name");
  });

  it("an old setup to switch off", () => {
    expect(describePortalAction({ kind: "switch-off-portal-setup", id: "bpc_old", mark: "normal" })).toBe(
      "to switch off: portal setup normal (bpc_old), the old setup that let a plan be moved to any price",
    );
  });

  it("an old setup whose plan changes are to be turned off", () => {
    expect(describePortalAction({ kind: "turn-off-plan-changes", id: "bpc_old", mark: "normal" })).toBe(
      "to turn off: plan changes in portal setup normal (bpc_old), the old setup that stays on because it is Stripe's default",
    );
  });
});

describe("the catalogue script and an old setup that is Stripe's default", () => {
  const script = readFileSync(fileURLToPath(new URL("../../scripts/stripe-catalog.ts", import.meta.url)), "utf8");

  it("turns off its plan changes and names nothing else in that request (D-02)", () => {
    expect(script).toContain(
      "stripe.billingPortal.configurations.update(action.id, { features: { subscription_update: { enabled: false } } })",
    );
    expect(script).toContain(
      "turned off plan changes in portal setup ${action.mark} (${action.id}), which stays on because it is Stripe's default",
    );
  });

  it("prints the line for one that is rightly still on as information, never among the lines that fail a check (D-03)", () => {
    expect(script).toContain("for (const line of retiredSetupNotes(state.portalSetups)) console.log(line);");
    expect(script.split("retiredSetupNotes(")).toHaveLength(2);
  });

  it("says in its description what becomes of an old setup, both ways", () => {
    expect(script).toContain(
      "old portal setup ${mark}: switched off wherever it is still switched on, never deleted; where it is Stripe's default it can't be switched off, so its plan changes are turned off instead",
    );
  });
});

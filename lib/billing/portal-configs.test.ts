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
  MOVE_UP_PRORATION,
  MOVE_UP_SETUP_NAMES,
  moveUpSetupForMove,
  moveUpSetupsFrom,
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

/**
 * The seven names, typed out here so the test pins them and never reads them back from the code under test. Plan 30-04
 * made them seven on purpose: the old free-choice `founders` setup is retired, and four early move-up setups took its
 * place. The list was manage, the two move-up ones and founders.
 */
const NAMES: readonly PortalSetupName[] = [
  "manage",
  "move-up-month",
  "move-up-year",
  "founders-move-up-month",
  "founders-move-up-year",
  "founders-late-move-up-month",
  "founders-late-move-up-year",
];

/** The two setups a plan on a normal price is moved up in. */
const NORMAL_MOVE_UPS: readonly PortalSetupName[] = ["move-up-month", "move-up-year"];

/** The four setups an early user's half-price plan is moved up in: two inside the 60 days, two after them. */
const EARLY_MOVE_UPS: readonly PortalSetupName[] = [
  "founders-move-up-month",
  "founders-move-up-year",
  "founders-late-move-up-month",
  "founders-late-move-up-year",
];

/** The six setups a plan is moved up in. */
const MOVE_UPS: readonly PortalSetupName[] = [...NORMAL_MOVE_UPS, ...EARLY_MOVE_UPS];

/** Each move-up setup's two lookup keys, typed out: the price the plan is on, then the price it moves to. */
const MOVE_OF: Readonly<Record<string, readonly [string, string]>> = {
  "move-up-month": ["low_month", "high_month"],
  "move-up-year": ["low_year", "high_year"],
  "founders-move-up-month": ["founders_low_month", "founders_high_month"],
  "founders-move-up-year": ["founders_low_year", "founders_high_year"],
  "founders-late-move-up-month": ["founders_low_month", "high_month"],
  "founders-late-move-up-year": ["founders_low_year", "high_year"],
};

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

type OwnPart = Pick<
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
>;

/** What a move-up setup's own page offers: the one change between its two prices, billed that day, and no cancelling. */
function moveUpPart(lowPriceId: string, highPriceId: string): OwnPart {
  return {
    updateEnabled: true,
    allowedUpdates: ["price"],
    products: [
      { productId: "shaper_low", priceIds: [lowPriceId] },
      { productId: "shaper_high", priceIds: [highPriceId] },
    ],
    prorationBehavior: "always_invoice",
    scheduleConditions: [],
    cancelEnabled: false,
    cancelMode: "at_period_end",
    cancelReasonEnabled: false,
    cancelReasonOptions: [],
  };
}

/** What each setup's own page offers, as Stripe would show it right after the script made it. Typed out, setup by setup. */
const OWN_PART: Readonly<Record<PortalSetupName, OwnPart>> = {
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
  "move-up-month": moveUpPart("price_low_month", "price_high_month"),
  "move-up-year": moveUpPart("price_low_year", "price_high_year"),
  "founders-move-up-month": moveUpPart("price_founders_low_month", "price_founders_high_month"),
  "founders-move-up-year": moveUpPart("price_founders_low_year", "price_founders_high_year"),
  "founders-late-move-up-month": moveUpPart("price_founders_low_month", "price_high_month"),
  "founders-late-move-up-year": moveUpPart("price_founders_low_year", "price_high_year"),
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

/** The seven setups, each as Stripe would show it right after the script made it. */
function allSeven(): ObservedPortalSetup[] {
  return NAMES.map((name) => setup(name));
}

/** The seven with one of them swapped for another reading of it. */
function sevenWith(changed: ObservedPortalSetup): ObservedPortalSetup[] {
  return allSeven().map((found) => (found.mark === changed.mark ? changed : found));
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

/**
 * The old setup that listed all four founders' prices, as Phase 24's script left it in the sandbox: a plan opened in it
 * could be moved to any of the four, and it could be cancelled there. Plan 30-04 retired it.
 */
function oldFounders(overrides: Partial<ObservedPortalSetup> = {}): ObservedPortalSetup {
  return {
    id: "bpc_founders",
    mark: "founders",
    name: "Shaper Assistant - founders",
    ...ON_EVERY_SETUP,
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

describe("the seven portal setups (Phase 24 D-19 and D-02; Phase 29 D-04 and D-05; Phase 30 D-10)", () => {
  it("are manage and the six move-up ones, each under its own name", () => {
    expect(PORTAL_SETUP_NAMES).toEqual(NAMES);
    expect(PORTAL_SETUPS).toHaveLength(7);
    expect(PORTAL_SETUPS.map((entry) => [entry.name, entry.title])).toEqual(NAMES.map((name) => [name, `Shaper Assistant - ${name}`]));
    expect(MOVE_UP_SETUP_NAMES).toEqual(MOVE_UPS);
  });

  it("manage lists no price at all: a plan can't be changed there", () => {
    expect(desiredSetup("manage").products).toEqual([]);
  });

  it.each(MOVE_UPS.map((name) => [name, MOVE_OF[name]] as const))("%s lists exactly two keys: the price the plan is on, then the price it moves to", (name, keys) => {
    expect(keysOf(name)).toEqual(keys);
  });

  it.each(MOVE_UPS.map((name) => [name] as const))("%s lists two prices on two products at one period, and the only change between them is a move up", (name) => {
    const listed = desiredSetup(name);
    expect(listed.products.map((product) => product.productId)).toEqual(PRODUCTS.map((product) => product.id));
    expect(listed.products.every((product) => product.lookupKeys.length === 1)).toBe(true);
    const prices = listed.products.flatMap((product) =>
      product.lookupKeys.map((key) => ({ productId: product.productId, price: PRICES.find((price) => price.lookupKey === key) })),
    );
    expect(prices).toHaveLength(2);
    expect(new Set(prices.map((entry) => entry.price?.interval)).size).toBe(1);
    expect(prices.every((entry) => entry.price?.productId === entry.productId)).toBe(true);
    expect(prices.map((entry) => entry.price?.tier)).toEqual(["low", "high"]);
    // The higher tier's price is the dearer of the two, so the only change the list holds is a move up.
    expect(prices[1].price?.cents ?? 0).toBeGreaterThan(prices[0].price?.cents ?? 0);
  });

  it.each(NORMAL_MOVE_UPS.map((name) => [name] as const))("%s lists no founders' price", (name) => {
    expect(keysOf(name).some((key) => isFoundersLookupKey(key))).toBe(false);
  });

  it("the two normal move-up setups share no price, and between them list the four normal prices once", () => {
    const all = NORMAL_MOVE_UPS.flatMap((name) => keysOf(name));
    expect([...all].sort()).toEqual(["high_month", "high_year", "low_month", "low_year"]);
  });

  it("inside the 60 days a half-price plan moves to the half price of the higher tier: both keys are founders' ones", () => {
    for (const name of ["founders-move-up-month", "founders-move-up-year"] as const) {
      expect(keysOf(name).every((key) => isFoundersLookupKey(key))).toBe(true);
    }
  });

  it("after the 60 days a half-price plan moves to the normal price of the higher tier: the lower key is a founders' one and the higher is not", () => {
    for (const name of ["founders-late-move-up-month", "founders-late-move-up-year"] as const) {
      expect(keysOf(name).map((key) => isFoundersLookupKey(key))).toEqual([true, false]);
    }
  });

  it("every early move-up setup starts on a founders' price of the lower tier, and no setup moves a plan from a normal price to a founders' one", () => {
    for (const name of EARLY_MOVE_UPS) expect(isFoundersLookupKey(keysOf(name)[0])).toBe(true);
    for (const name of MOVE_UPS) {
      const [from, to] = keysOf(name);
      expect(!isFoundersLookupKey(from) && isFoundersLookupKey(to), name).toBe(false);
    }
  });

  it("no setup lists a normal and a founders' price of the same tier and period, and none lists more than one price for a product", () => {
    for (const name of NAMES) {
      const prices = keysOf(name).map((key) => PRICES.find((price) => price.lookupKey === key)!);
      const plans = prices.map((price) => `${price.tier} ${price.interval}`);
      expect(new Set(plans).size, name).toBe(plans.length);
      expect(new Set(prices.map((price) => price.productId)).size, name).toBe(prices.length);
    }
  });

  it("there is no setup in which a shaper can choose among prices: none lists more than the two of one move", () => {
    for (const name of NAMES) expect(keysOf(name).length, name).toBeLessThanOrEqual(2);
    // The four founders' prices are never together in one setup again.
    for (const name of NAMES) expect(keysOf(name).filter((key) => isFoundersLookupKey(key)).length, name).toBeLessThanOrEqual(2);
  });

  it("the old normal setup and the old free-choice founders' setup are retired: their marks are remembered, and no setup carries one", () => {
    expect(RETIRED_PORTAL_MARKS).toEqual(["normal", "founders"]);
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
      "portal setup founders-move-up-month (Shaper Assistant - founders-move-up-month): a move up from founders_low_month to founders_high_month, charged that day; a new card and the bills; no cancelling",
      "portal setup founders-move-up-year (Shaper Assistant - founders-move-up-year): a move up from founders_low_year to founders_high_year, charged that day; a new card and the bills; no cancelling",
      "portal setup founders-late-move-up-month (Shaper Assistant - founders-late-move-up-month): a move up from founders_low_month to high_month, charged that day; a new card and the bills; no cancelling",
      "portal setup founders-late-move-up-year (Shaper Assistant - founders-late-move-up-year): a move up from founders_low_year to high_year, charged that day; a new card and the bills; no cancelling",
    ]);
  });

  it("the file no longer describes the free-choice setup, its own way of charging, or a setup picked by a plan's price alone", () => {
    const source = readFileSync(fileURLToPath(new URL("./portal-configs.ts", import.meta.url)), "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(code).not.toMatch(/foundersSetup|FOUNDERS_PRORATION|FOUNDERS_SCHEDULE_CONDITIONS|manageSetupFor|create_prorations/);
    // Which changes wait for a period's end is still read from what Stripe hands back, and is never sent.
    expect(code.match(/schedule_at_period_end/g)).toHaveLength(2);
    expect(code).not.toMatch(/export function moveUpSetupFor\(/);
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
  it("an early move-up setup, whole, typed out: no name more and none less", () => {
    expect(portalSetupParams("founders-move-up-month", PRICE_IDS)).toStrictEqual({
      name: "Shaper Assistant - founders-move-up-month",
      metadata: { shaper_catalogue: "founders-move-up-month" },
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
            { product: "shaper_low", prices: ["price_founders_low_month"] },
            { product: "shaper_high", prices: ["price_founders_high_month"] },
          ],
          proration_behavior: "always_invoice",
        },
        subscription_cancel: { enabled: false },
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
    ["founders-move-up-month", "price_founders_low_month", "price_founders_high_month"],
    ["founders-move-up-year", "price_founders_low_year", "price_founders_high_year"],
    ["founders-late-move-up-month", "price_founders_low_month", "price_high_month"],
    ["founders-late-move-up-year", "price_founders_low_year", "price_high_year"],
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

  it.each(MOVE_UPS.map((name) => [name] as const))("%s sends exactly two price ids, its own two and no other, at one period (T-29-10, T-30-26)", (name) => {
    const update = portalSetupParams(name, PRICE_IDS).features.subscription_update;
    if (!update.enabled) throw new Error("a move-up setup must let the price be changed");
    const sent = update.products.flatMap((product) => product.prices);
    expect(sent).toEqual(MOVE_OF[name].map((key) => `price_${key}`));
    expect(new Set(sent.map((id) => id.replace(/^price_(?:founders_)?(?:low|high)_/, ""))).size).toBe(1);
    // Nothing in a move-up setup is a move down, so it names no change that waits for the period's end.
    expect("schedule_at_period_end" in update).toBe(false);
    expect(update.proration_behavior).toBe("always_invoice");
  });

  it.each(NORMAL_MOVE_UPS.map((name) => [name] as const))("%s sends no founders' price id", (name) => {
    expect(JSON.stringify(portalSetupParams(name, PRICE_IDS))).not.toContain("founders");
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
    expect(() => portalSetupParams("founders-move-up-year", short)).toThrow("founders_high_year");
    expect(() => portalSetupParams("move-up-month", short)).toThrow("high_month");
    expect(() => portalSetupParams("founders-late-move-up-month", short)).toThrow("high_month");
    expect(() => portalSetupParams("move-up-year", short)).not.toThrow();
    expect(() => portalSetupParams("founders-move-up-month", short)).not.toThrow();
  });

  it("the manage setup needs no price, so it can be written into an empty sandbox", () => {
    expect(() => portalSetupParams("manage", new Map())).not.toThrow();
  });

  it.each([["normal"], ["founders"], ["move-up"], ["founders-move-up"], ["Manage"], [""]])("refuses the name %j: it is not one of the seven", (name) => {
    expect(() => portalSetupParams(name as PortalSetupName, PRICE_IDS)).toThrow("no portal setup");
  });
});

describe("moveUpSetupForMove: which setup one move is made in, from the price the plan is on and the price it moves to (D-04, D-10)", () => {
  it.each(MOVE_UPS.map((name) => [name, MOVE_OF[name][0], MOVE_OF[name][1]] as const))("%s is the setup for the move from %s to %s", (name, from, to) => {
    expect(moveUpSetupForMove(from, to)).toBe(name);
  });

  it("every other pair of catalogue prices has no setup: a move down or across, a change of period, a normal price to a founders' one, a price to itself", () => {
    const moves = new Set(Object.values(MOVE_OF).map(([from, to]) => `${from} ${to}`));
    let none = 0;
    for (const from of LOOKUP_KEYS) {
      for (const to of LOOKUP_KEYS) {
        if (moves.has(`${from} ${to}`)) continue;
        expect(moveUpSetupForMove(from, to), `${from} to ${to}`).toBeNull();
        none += 1;
      }
    }
    // Eight prices make sixty-four pairs, and six of them are a move.
    expect(none).toBe(58);
  });

  it.each([
    ["a normal price to the founders' price of the higher tier", "low_month", "founders_high_month"],
    ["a move down", "high_month", "low_month"],
    ["a move down at half price", "founders_high_month", "founders_low_month"],
    ["a change of period", "low_month", "high_year"],
    ["a change of period at half price", "founders_low_month", "founders_high_year"],
    ["the same tier at the other price", "founders_low_month", "low_month"],
    ["the higher tier's half price to its normal one", "founders_high_month", "high_month"],
    ["a price to itself", "low_month", "low_month"],
  ])("%s gives no setup", (_name, from, to) => {
    expect(moveUpSetupForMove(from, to)).toBeNull();
  });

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
  ])("%s in place of either price gives no setup", (_name, value) => {
    expect(moveUpSetupForMove(value, "high_month")).toBeNull();
    expect(moveUpSetupForMove("low_month", value)).toBeNull();
    expect(moveUpSetupForMove("founders_low_month", value)).toBeNull();
    expect(moveUpSetupForMove(value, value)).toBeNull();
  });

  it("the setup named lists exactly the two prices of the move, and no other", () => {
    for (const from of LOOKUP_KEYS) {
      for (const to of LOOKUP_KEYS) {
        const name = moveUpSetupForMove(from, to);
        if (name === null) continue;
        expect(keysOf(name)).toEqual([from, to]);
      }
    }
  });
});

describe("moveUpSetupsFrom: the setups a plan on one price can be moved up in, for the sandbox tool's own lines", () => {
  it("one for a normal price of the lower tier, two for a founders' price of it, and none for anything else", () => {
    expect(moveUpSetupsFrom("low_month")).toEqual(["move-up-month"]);
    expect(moveUpSetupsFrom("low_year")).toEqual(["move-up-year"]);
    expect(moveUpSetupsFrom("founders_low_month")).toEqual(["founders-move-up-month", "founders-late-move-up-month"]);
    expect(moveUpSetupsFrom("founders_low_year")).toEqual(["founders-move-up-year", "founders-late-move-up-year"]);
    for (const key of ["high_month", "high_year", "founders_high_month", "founders_high_year", "low_week", "price_low_month", "", null, undefined, 7]) {
      expect(moveUpSetupsFrom(key)).toEqual([]);
    }
  });
});

describe("portalSetupLists: whether a setup lists a price", () => {
  it("is true only for a key in the setup's own list", () => {
    expect(portalSetupLists("move-up-month", "high_month")).toBe(true);
    expect(portalSetupLists("move-up-month", "high_year")).toBe(false);
    expect(portalSetupLists("move-up-year", "high_year")).toBe(true);
    expect(portalSetupLists("founders-move-up-year", "founders_low_year")).toBe(true);
    expect(portalSetupLists("founders-move-up-year", "low_year")).toBe(false);
    expect(portalSetupLists("founders-move-up-year", "high_year")).toBe(false);
    expect(portalSetupLists("founders-late-move-up-year", "high_year")).toBe(true);
    expect(portalSetupLists("founders-late-move-up-year", "founders_high_year")).toBe(false);
    expect(LOOKUP_KEYS.filter((key) => portalSetupLists("manage", key))).toEqual([]);
  });
});

describe("planPortalSetups", () => {
  it("no setup found plans the seven", () => {
    expect(planPortalSetups([], PRICE_IDS, "test")).toEqual({
      actions: NAMES.map((name) => ({ kind: "create-portal-setup", name })),
      problems: [],
      asExpected: 0,
    });
  });

  it("seven matching setups plan nothing", () => {
    expect(planPortalSetups(allSeven(), PRICE_IDS, "test")).toEqual({ actions: [], problems: [], asExpected: 7 });
  });

  it("a sandbox as Phase 29 left it plans the four early move-up setups, then switches the free-choice setup off (T-30-26)", () => {
    const before = [setup("manage"), setup("move-up-month"), setup("move-up-year"), oldFounders()];
    expect(planPortalSetups(before, PRICE_IDS, "test")).toEqual({
      actions: [
        { kind: "create-portal-setup", name: "founders-move-up-month" },
        { kind: "create-portal-setup", name: "founders-move-up-year" },
        { kind: "create-portal-setup", name: "founders-late-move-up-month" },
        { kind: "create-portal-setup", name: "founders-late-move-up-year" },
        { kind: "switch-off-portal-setup", id: "bpc_founders", mark: "founders" },
      ],
      problems: [],
      asExpected: 3,
    });
  });

  it("price lists are compared as sets: the same prices in another order plan nothing", () => {
    const reordered = setup("founders-late-move-up-month", {
      products: [
        { productId: "shaper_high", priceIds: ["price_high_month"] },
        { productId: "shaper_low", priceIds: ["price_founders_low_month"] },
      ],
      allowedUpdates: ["price"],
    });
    const reasonsReordered = setup("manage", { cancelReasonOptions: [...ALL_REASONS].reverse() });
    expect(planPortalSetups(sevenWith(reordered), PRICE_IDS, "test").actions).toEqual([]);
    expect(planPortalSetups(sevenWith(reasonsReordered), PRICE_IDS, "test").actions).toEqual([]);
  });

  it("the setup for a move inside the 60 days that lists the normal price of the higher tier plans one update, and the late one that lists the half price does too", () => {
    const inside = setup("founders-move-up-month", {
      products: [
        { productId: "shaper_low", priceIds: ["price_founders_low_month"] },
        { productId: "shaper_high", priceIds: ["price_high_month"] },
      ],
    });
    expect(planPortalSetups(sevenWith(inside), PRICE_IDS, "test")).toEqual({
      actions: [{ kind: "update-portal-setup", id: "bpc_founders-move-up-month", name: "founders-move-up-month", differences: ["the prices listed for shaper_high"] }],
      problems: [],
      asExpected: 6,
    });
    const late = setup("founders-late-move-up-month", {
      products: [
        { productId: "shaper_low", priceIds: ["price_founders_low_month"] },
        { productId: "shaper_high", priceIds: ["price_founders_high_month"] },
      ],
    });
    expect(planPortalSetups(sevenWith(late), PRICE_IDS, "test").actions).toEqual([
      { kind: "update-portal-setup", id: "bpc_founders-late-move-up-month", name: "founders-late-move-up-month", differences: ["the prices listed for shaper_high"] },
    ]);
  });

  it("an early move-up setup that lists a second price beside its own plans one update: a choice of two is never left standing", () => {
    const widened = setup("founders-move-up-month", {
      products: [
        { productId: "shaper_low", priceIds: ["price_founders_low_month"] },
        { productId: "shaper_high", priceIds: ["price_founders_high_month", "price_founders_high_year"] },
      ],
    });
    expect(planPortalSetups(sevenWith(widened), PRICE_IDS, "test").actions).toEqual([
      { kind: "update-portal-setup", id: "bpc_founders-move-up-month", name: "founders-move-up-month", differences: ["the prices listed for shaper_high"] },
    ]);
  });

  it("a wrong headline plans one update, whichever setup carries it", () => {
    for (const name of NAMES) {
      expect(planPortalSetups(sevenWith(setup(name, { headline: "Surf Shop" })), PRICE_IDS, "test").actions).toEqual([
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
    // Plan 30-04 turned this row round on purpose: the old founders' setup set the difference aside for the next bill,
    // and billing it on the day was the difference. An early move up is billed on the day, like any other.
    ["a move up charged later, as the old founders' setup did", { prorationBehavior: "create_prorations" }, "how a change of plan is charged"],
    ["cancelling switched on, as the old founders' setup had it", { cancelEnabled: true }, "cancelling is switched on"],
    ["card updates switched off", { paymentMethodUpdate: false }, "card updates are switched off"],
    ["invoice history switched off", { invoiceHistory: false }, "invoice history is switched off"],
    ["a product missing", { products: [{ productId: "shaper_low", priceIds: ["price_founders_low_year"] }] }, "the prices listed for shaper_high"],
    [
      "all four founders' prices listed, as the old free-choice setup had them",
      {
        products: [
          { productId: "shaper_low", priceIds: ["price_founders_low_month", "price_founders_low_year"] },
          { productId: "shaper_high", priceIds: ["price_founders_high_year"] },
        ],
      },
      "the prices listed for shaper_low",
    ],
    [
      "a product that is not ours",
      {
        products: [
          { productId: "shaper_low", priceIds: ["price_founders_low_year"] },
          { productId: "shaper_high", priceIds: ["price_founders_high_year"] },
          { productId: "prod_other", priceIds: ["price_other"] },
        ],
      },
      "a product listed that is not in the catalogue (prod_other)",
    ],
  ] as [string, Partial<ObservedPortalSetup>, string][])("an early move-up setup with %s plans one update that says so", (_name, overrides, difference) => {
    const plan = planPortalSetups(sevenWith(setup("founders-move-up-year", overrides)), PRICE_IDS, "test");
    expect(plan.problems).toEqual([]);
    expect(plan.actions).toEqual([{ kind: "update-portal-setup", id: "bpc_founders-move-up-year", name: "founders-move-up-year", differences: [difference] }]);
    expect(plan.asExpected).toBe(6);
  });

  it("a move-up setup is not judged by what it does not state: which changes wait for a period's end, how a cancellation takes effect, the question asking why", () => {
    // Plan 30-04: no setup states a change that waits any more, because none lists a move down or another period. The
    // rows that held the old founders' setup to its two waiting rules and to its way of cancelling went with it.
    for (const name of MOVE_UPS) {
      const other = setup(name, {
        scheduleConditions: ["decreasing_item_amount", "shortening_interval"],
        cancelMode: "immediately",
        cancelReasonEnabled: true,
        cancelReasonOptions: ALL_REASONS,
      });
      expect(planPortalSetups(sevenWith(other), PRICE_IDS, "test"), name).toEqual({ actions: [], problems: [], asExpected: 7 });
    }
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
    const plan = planPortalSetups(sevenWith(setup("manage", overrides)), PRICE_IDS, "test");
    expect(plan.problems).toEqual([]);
    expect(plan.actions).toEqual([{ kind: "update-portal-setup", id: "bpc_manage", name: "manage", differences: [difference] }]);
    expect(plan.asExpected).toBe(6);
  });

  it("a manage setup is not judged by a price list: with plan changes off there is none to compare", () => {
    for (const products of [null, []]) {
      expect(planPortalSetups(sevenWith(setup("manage", { products })), PRICE_IDS, "test")).toEqual({
        actions: [],
        problems: [],
        asExpected: 7,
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
    const plan = planPortalSetups(sevenWith(setup("move-up-month", overrides)), PRICE_IDS, "test");
    expect(plan.problems).toEqual([]);
    expect(plan.actions).toHaveLength(1);
    expect(plan.actions[0]).toMatchObject({ kind: "update-portal-setup", id: "bpc_move-up-month", name: "move-up-month" });
    expect(plan.actions[0]).toHaveProperty("differences", expect.arrayContaining([difference]));
    expect(plan.asExpected).toBe(6);
  });

  it("a setup made against old price ids is updated once the prices were replaced", () => {
    const fresh = new Map(PRICE_IDS);
    fresh.set("low_month", "price_made_1");
    expect(planPortalSetups(allSeven(), fresh, "test").actions).toEqual([
      { kind: "update-portal-setup", id: "bpc_move-up-month", name: "move-up-month", differences: ["the prices listed for shaper_low"] },
    ]);
    // A replaced half price of the lower tier is listed by two setups, and both are repaired.
    const half = new Map(PRICE_IDS);
    half.set("founders_low_month", "price_made_2");
    expect(planPortalSetups(allSeven(), half, "test").actions).toEqual([
      { kind: "update-portal-setup", id: "bpc_founders-move-up-month", name: "founders-move-up-month", differences: ["the prices listed for shaper_low"] },
      { kind: "update-portal-setup", id: "bpc_founders-late-move-up-month", name: "founders-late-move-up-month", differences: ["the prices listed for shaper_low"] },
    ]);
  });

  it("two active setups with the same mark is a problem, with no action for that mark", () => {
    const plan = planPortalSetups([setup("founders-move-up-month"), setup("founders-move-up-month", { id: "bpc_twin" })], PRICE_IDS, "test");
    expect(plan.actions).toEqual(NAMES.filter((name) => name !== "founders-move-up-month").map((name) => ({ kind: "create-portal-setup", name })));
    expect(plan.problems).toHaveLength(1);
    expect(plan.problems[0]).toContain("founders-move-up-month");
    expect(plan.problems[0]).toContain("bpc_founders-move-up-month");
    expect(plan.problems[0]).toContain("bpc_twin");
    expect(plan.asExpected).toBe(0);
  });

  it("a lookup key with no price id is a problem, with no action for a setup that lists it", () => {
    const short = new Map(PRICE_IDS);
    short.delete("founders_low_year");
    short.delete("founders_high_year");
    // The two setups that list a founders' yearly price can't be planned; the other five are there already.
    const there = NAMES.filter((name) => name !== "founders-move-up-year" && name !== "founders-late-move-up-year").map((name) => setup(name));
    const plan = planPortalSetups(there, short, "test");
    expect(plan.actions).toEqual([]);
    expect(plan.problems).toHaveLength(2);
    expect(plan.problems[0]).toContain("founders-move-up-year");
    expect(plan.problems[0]).toContain("founders_low_year, founders_high_year");
    expect(plan.problems[1]).toContain("founders-late-move-up-year");
    expect(plan.problems[1]).toContain("founders_low_year");
    expect(plan.problems[1]).not.toContain("high_year");
    expect(plan.asExpected).toBe(5);
  });

  it("with no prices at all, manage is still made: it lists none", () => {
    const plan = planPortalSetups([], new Map(), "test");
    expect(plan.actions).toEqual([{ kind: "create-portal-setup", name: "manage" }]);
    expect(plan.problems).toHaveLength(6);
  });

  it("setups with no mark, another mark, or switched off are left alone", () => {
    const others = [
      setup("manage", { id: "bpc_default", mark: null, headline: "Something else" }),
      setup("manage", { id: "bpc_other", mark: "student" }),
      setup("founders-move-up-month", { id: "bpc_off", active: false, headline: "Old" }),
      // The retired free-choice setup, once it is switched off, is one of these too.
      oldFounders({ active: false }),
    ];
    expect(planPortalSetups([...others, ...allSeven()], PRICE_IDS, "test")).toEqual({ actions: [], problems: [], asExpected: 7 });
  });

  it("a live setup under a test key is a problem, and the plan has no actions", () => {
    const plan = planPortalSetups([setup("manage", { livemode: true, headline: "Wrong" })], PRICE_IDS, "test");
    expect(plan.actions).toEqual([]);
    expect(plan.problems).toHaveLength(1);
    expect(plan.problems[0]).toContain("bpc_manage");
    expect(plan.asExpected).toBe(0);
  });

  it("test setups under a live key are a problem too, and live ones are planned like any other", () => {
    expect(planPortalSetups(allSeven(), PRICE_IDS, "live").problems).toHaveLength(7);
    const live = allSeven().map((found) => ({ ...found, livemode: true }));
    expect(planPortalSetups(live, PRICE_IDS, "live")).toEqual({ actions: [], problems: [], asExpected: 7 });
  });
});

describe("planPortalSetups: the old normal setup is switched off, never deleted and never repaired (Pitfall 11)", () => {
  it("a switched-on setup marked normal is switched off, after everything else is made", () => {
    expect(planPortalSetups([oldNormal(), setup("manage")], PRICE_IDS, "test")).toEqual({
      actions: [
        ...MOVE_UPS.map((name) => ({ kind: "create-portal-setup", name })),
        { kind: "switch-off-portal-setup", id: "bpc_normal", mark: "normal" },
      ],
      problems: [],
      asExpected: 1,
    });
  });

  it("beside seven matching setups it is the one thing left to do, so a check can't pass while it is switched on", () => {
    expect(planPortalSetups([...allSeven(), oldNormal()], PRICE_IDS, "test")).toEqual({
      actions: [{ kind: "switch-off-portal-setup", id: "bpc_normal", mark: "normal" }],
      problems: [],
      asExpected: 7,
    });
  });

  it("one already switched off is left as it is", () => {
    expect(planPortalSetups([...allSeven(), oldNormal({ active: false })], PRICE_IDS, "test")).toEqual({
      actions: [],
      problems: [],
      asExpected: 7,
    });
  });

  it("it is switched off however it reads: nothing about it is compared or repaired", () => {
    const changed = oldNormal({ headline: "Something else", products: null, prorationBehavior: "always_invoice" });
    expect(planPortalSetups([...allSeven(), changed], PRICE_IDS, "test").actions).toEqual([
      { kind: "switch-off-portal-setup", id: "bpc_normal", mark: "normal" },
    ]);
  });

  it("two of them are both switched off: neither is kept, so there is nothing to guess", () => {
    const plan = planPortalSetups([...allSeven(), oldNormal(), oldNormal({ id: "bpc_normal_twin" })], PRICE_IDS, "test");
    expect(plan.problems).toEqual([]);
    expect(plan.actions).toEqual([
      { kind: "switch-off-portal-setup", id: "bpc_normal", mark: "normal" },
      { kind: "switch-off-portal-setup", id: "bpc_normal_twin", mark: "normal" },
    ]);
  });

  it("an unmarked setup is never switched off, even when it lists every price the old one did", () => {
    const stripesOwn = oldNormal({ id: "bpc_default", mark: null });
    expect(planPortalSetups([...allSeven(), stripesOwn], PRICE_IDS, "test")).toEqual({ actions: [], problems: [], asExpected: 7 });
  });

  it("is still switched off when some of the seven can't be planned", () => {
    const short = new Map(PRICE_IDS);
    short.delete("high_year");
    const plan = planPortalSetups([oldNormal()], short, "test");
    // The two setups that list the higher tier's normal yearly price.
    expect(plan.problems).toHaveLength(2);
    expect(plan.actions.at(-1)).toEqual({ kind: "switch-off-portal-setup", id: "bpc_normal", mark: "normal" });
  });

  it("the wrong mode's data stops that too", () => {
    expect(planPortalSetups([oldNormal({ livemode: true })], PRICE_IDS, "test").actions).toEqual([]);
  });

  it("no step of any plan is a delete", () => {
    const kinds = new Set(
      [
        planPortalSetups([], PRICE_IDS, "test"),
        planPortalSetups([oldNormal(), oldFounders(), setup("manage", { headline: "x" }), oldDefault({ id: "bpc_normal_twin" })], PRICE_IDS, "test"),
      ].flatMap((plan) => plan.actions.map((action) => action.kind)),
    );
    expect([...kinds].sort()).toEqual(["create-portal-setup", "switch-off-portal-setup", "turn-off-plan-changes", "update-portal-setup"]);
  });
});

describe("planPortalSetups: the old free-choice founders' setup is switched off too (plan 30-04, T-30-26)", () => {
  it("beside seven matching setups it is the one thing left to do, so a check can't pass while a shaper could still choose a half price in it", () => {
    expect(planPortalSetups([...allSeven(), oldFounders()], PRICE_IDS, "test")).toEqual({
      actions: [{ kind: "switch-off-portal-setup", id: "bpc_founders", mark: "founders" }],
      problems: [],
      asExpected: 7,
    });
  });

  it("it is switched off however it reads, never repaired into anything, and never deleted", () => {
    const changed = oldFounders({ headline: "Something else", products: null, prorationBehavior: "always_invoice", cancelEnabled: false });
    expect(planPortalSetups([...allSeven(), changed], PRICE_IDS, "test").actions).toEqual([{ kind: "switch-off-portal-setup", id: "bpc_founders", mark: "founders" }]);
  });

  it("one already switched off is left as it is, and carrying the plan out and planning again gives no steps", () => {
    expect(planPortalSetups([...allSeven(), oldFounders({ active: false })], PRICE_IDS, "test")).toEqual({ actions: [], problems: [], asExpected: 7 });
    const start = [...allSeven(), oldFounders(), oldNormal()];
    const first = planPortalSetups(start, PRICE_IDS, "test");
    // Each retired setup is dealt with in the order Stripe listed it.
    expect(first.actions).toEqual([
      { kind: "switch-off-portal-setup", id: "bpc_founders", mark: "founders" },
      { kind: "switch-off-portal-setup", id: "bpc_normal", mark: "normal" },
    ]);
    expect(planPortalSetups(afterRetiring(start, first.actions), PRICE_IDS, "test")).toEqual({ actions: [], problems: [], asExpected: 7 });
  });

  it("were it ever Stripe's default it could not be switched off, so its plan changes are turned off and no price can be chosen in it", () => {
    const asDefault = oldFounders({ isDefault: true });
    const turnOff = { kind: "turn-off-plan-changes", id: "bpc_founders", mark: "founders" };
    expect(planPortalSetups([...allSeven(), asDefault], PRICE_IDS, "test").actions).toEqual([turnOff]);
    expect(planPortalSetups([...allSeven(), { ...asDefault, updateEnabled: false }], PRICE_IDS, "test").actions).toEqual([]);
    expect(retiredSetupNotes([...allSeven(), { ...asDefault, updateEnabled: false }])).toEqual([
      "left switched on: portal setup founders (bpc_founders), Stripe's default setup, which can't be switched off; no plan can be changed in it",
    ]);
  });

  it("the server can never find it to open it, switched on or not, under any name", () => {
    for (const held of [[oldFounders()], [...allSeven(), oldFounders()]]) {
      expect(findPortalSetupId(held, "founders" as PortalSetupName)).toBeNull();
    }
    for (const name of NAMES) expect(findPortalSetupId([oldFounders()], name)).toBeNull();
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

  it("beside seven matching setups, turning off its plan changes is the one thing left to do", () => {
    expect(planPortalSetups([...allSeven(), oldDefault()], PRICE_IDS, "test")).toEqual({
      actions: [turnOff],
      problems: [],
      asExpected: 7,
    });
  });

  it("that step comes after everything else is made", () => {
    expect(planPortalSetups([oldDefault(), setup("manage")], PRICE_IDS, "test").actions).toEqual([
      ...MOVE_UPS.map((name) => ({ kind: "create-portal-setup", name })),
      turnOff,
    ]);
  });

  it("once no plan can be changed in it there is nothing left to do, though it is still switched on (D-03)", () => {
    expect(planPortalSetups([...allSeven(), oldDefault({ updateEnabled: false })], PRICE_IDS, "test")).toEqual({
      actions: [],
      problems: [],
      asExpected: 7,
    });
  });

  it.each([
    ["the default one alone", [oldDefault()]],
    ["one that is not the default alone", [oldNormal()]],
    ["both", [oldDefault(), oldNormal({ id: "bpc_normal_twin" })]],
  ] as const)("carrying out the plan and planning again gives no steps: %s (D-04)", (_what, old) => {
    const start = [...allSeven(), ...old];
    const first = planPortalSetups(start, PRICE_IDS, "test");
    expect(first.actions).toHaveLength(old.length);
    expect(planPortalSetups(afterRetiring(start, first.actions), PRICE_IDS, "test")).toEqual({
      actions: [],
      problems: [],
      asExpected: 7,
    });
  });

  it("beside one that is not the default, each is treated on its own", () => {
    const plan = planPortalSetups([...allSeven(), oldDefault(), oldNormal({ id: "bpc_normal_twin" })], PRICE_IDS, "test");
    expect(plan.actions).toEqual([turnOff, { kind: "switch-off-portal-setup", id: "bpc_normal_twin", mark: "normal" }]);
  });

  it("one that is not the default is still switched off, even with no plan change in it (D-01)", () => {
    expect(planPortalSetups([...allSeven(), oldNormal({ updateEnabled: false })], PRICE_IDS, "test").actions).toEqual([
      { kind: "switch-off-portal-setup", id: "bpc_normal", mark: "normal" },
    ]);
  });

  it("nothing else about the default one is compared", () => {
    const other = { headline: "Something else", products: null, prorationBehavior: "always_invoice", cancelEnabled: false };
    expect(planPortalSetups([...allSeven(), oldDefault({ ...other, updateEnabled: false })], PRICE_IDS, "test").actions).toEqual([]);
    expect(planPortalSetups([...allSeven(), oldDefault(other)], PRICE_IDS, "test").actions).toEqual([turnOff]);
  });

  it("being the default is never a difference on one of the seven, and an unmarked default setup is left alone", () => {
    expect(planPortalSetups(sevenWith(setup("manage", { isDefault: true })), PRICE_IDS, "test")).toEqual({
      actions: [],
      problems: [],
      asExpected: 7,
    });
    expect(planPortalSetups([...allSeven(), oldDefault({ id: "bpc_own", mark: null })], PRICE_IDS, "test")).toEqual({
      actions: [],
      problems: [],
      asExpected: 7,
    });
  });

  it("the wrong mode's data stops that too", () => {
    expect(planPortalSetups([oldDefault({ livemode: true })], PRICE_IDS, "test").actions).toEqual([]);
  });
});

describe("retiredSetupNotes: one plain line for an old setup that is rightly still on (D-03)", () => {
  it("says which one it is, that it can't be switched off, and that no plan can be changed in it", () => {
    expect(retiredSetupNotes([...allSeven(), oldDefault({ updateEnabled: false })])).toEqual([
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
    expect(retiredSetupNotes([...allSeven(), ...old])).toEqual([]);
  });

  it("says nothing about one of the seven being the default", () => {
    expect(retiredSetupNotes(sevenWith(setup("manage", { isDefault: true })))).toEqual([]);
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
            schedule_at_period_end: { conditions: [] },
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

  it("read the way the script reads, the seven setups it made match and nothing is planned: making then planning again changes nothing", () => {
    const read = stripeLists(kept, portalSetupsListParams(100)).map(observedPortalSetup);
    expect(read.map((found) => found.products?.length)).toEqual([0, 2, 2, 2, 2, 2, 2]);
    expect(planPortalSetups(read, PRICE_IDS, "test")).toEqual({ actions: [], problems: [], asExpected: 7 });
  });

  it("read without asking for the price list, each setup's list is 'not handed back', never an empty list", () => {
    const read = stripeLists(kept, { active: true, limit: 100 }).map(observedPortalSetup);
    expect(read.map((found) => found.products)).toEqual([null, null, null, null, null, null, null]);
  });

  it("a list that was not handed back is said plainly, and no repair is planned for a setup that may be right", () => {
    const read = stripeLists(kept, { active: true, limit: 100 }).map(observedPortalSetup);
    const plan = planPortalSetups(read, PRICE_IDS, "test");
    expect(plan.actions).toEqual([]);
    // Manage lists no price, so it is judged whole without one: only the six that list prices are held up.
    expect(plan.asExpected).toBe(1);
    expect(plan.problems).toEqual(
      MOVE_UPS.map(
        (name) =>
          `Stripe did not hand back the prices listed in the ${name} portal setup (bpc_kept_${name}), so it can't be compared and nothing is planned for it. Stripe leaves that list out unless it is asked for by name (data.features.subscription_update.products).`,
      ),
    );
    expect(plan.problems[0]).toBe(
      "Stripe did not hand back the prices listed in the move-up-month portal setup (bpc_kept_move-up-month), so it can't be compared and nothing is planned for it. Stripe leaves that list out unless it is asked for by name (data.features.subscription_update.products).",
    );
    expect(plan.problems.join(" ")).not.toContain("the prices listed for");
  });

  it("one setup without its list and six read whole: the whole ones count, the other is the only problem", () => {
    const plan = planPortalSetups(sevenWith(setup("founders-move-up-month", { products: null })), PRICE_IDS, "test");
    expect(plan.actions).toEqual([]);
    expect(plan.asExpected).toBe(6);
    expect(plan.problems).toHaveLength(1);
    expect(plan.problems[0]).toContain("founders-move-up-month portal setup (bpc_founders-move-up-month)");
  });

  it("a setup Stripe says lists no product at all is an empty list, and that is a real difference to repair", () => {
    const none = keptByStripe("founders-late-move-up-year");
    const emptied: PortalSetupFromStripe = {
      ...none,
      features: { ...none.features, subscription_update: { ...none.features.subscription_update, products: null } },
    };
    const read = [...NAMES.filter((name) => name !== "founders-late-move-up-year").map((name) => observedPortalSetup(keptByStripe(name))), observedPortalSetup(emptied)];
    expect(read[6].products).toEqual([]);
    expect(planPortalSetups(read, PRICE_IDS, "test").actions).toEqual([
      {
        kind: "update-portal-setup",
        id: "bpc_kept_founders-late-move-up-year",
        name: "founders-late-move-up-year",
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
    for (const name of MOVE_UPS) {
      const moveUp = observedPortalSetup(keptByStripe(name));
      expect(moveUp.cancelReasonEnabled).toBe(false);
      expect(moveUp.cancelReasonOptions).toEqual([]);
    }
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
    expect(planPortalSetups(sevenWith({ ...read, id: "bpc_manage" }), PRICE_IDS, "test").actions).toEqual([
      {
        kind: "update-portal-setup",
        id: "bpc_manage",
        name: "manage",
        differences: ["the question asking why on cancelling is switched off", "the reasons offered when cancelling"],
      },
    ]);
  });

  it("how a change of plan is charged is read, so the old way and the new can be told apart", () => {
    for (const name of MOVE_UPS) expect(observedPortalSetup(keptByStripe(name)).prorationBehavior, name).toBe("always_invoice");
    // The retired free-choice setup, read back as Phase 24 left it, is the old way.
    expect(oldFounders().prorationBehavior).toBe("create_prorations");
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
    expect(portalSetupProblems(allSeven(), "test")).toEqual([]);
    expect(portalSetupProblems([oldNormal(), oldFounders(), setup("manage")], "test")).toEqual([]);
    expect(portalSetupProblems([oldFounders(), oldFounders({ id: "bpc_founders_twin" })], "test")).toEqual([]);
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
  const observed = [...allSeven(), setup("founders-move-up-month", { id: "bpc_off", active: false })];

  it.each(NAMES.map((name) => [name] as const))("gives the %s setup's id", (name) => {
    expect(findPortalSetupId(observed, name)).toBe(`bpc_${name}`);
  });

  it("gives null when there is none", () => {
    expect(findPortalSetupId([setup("manage")], "founders-move-up-month")).toBeNull();
    expect(findPortalSetupId([setup("founders-move-up-month", { active: false })], "founders-move-up-month")).toBeNull();
    // The setup for a move inside the 60 days is never taken for the late one, nor the other way round.
    expect(findPortalSetupId([setup("founders-move-up-month")], "founders-late-move-up-month")).toBeNull();
    expect(findPortalSetupId([setup("founders-late-move-up-month")], "founders-move-up-month")).toBeNull();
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

  it("the old free-choice founders' setup to switch off: the same line, under its own mark", () => {
    expect(describePortalAction({ kind: "switch-off-portal-setup", id: "bpc_old", mark: "founders" })).toBe(
      "to switch off: portal setup founders (bpc_old), the old setup that let a plan be moved to any price",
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

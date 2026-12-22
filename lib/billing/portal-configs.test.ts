import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  type ObservedPortalSetup,
  type PortalSetupFromStripe,
  describePortalAction,
  findPortalSetupId,
  observedPortalSetup,
  planPortalSetups,
  PORTAL_HEADLINE,
  PORTAL_MARK_KEY,
  PORTAL_PRICE_LIST_EXPAND,
  PORTAL_PRIVACY_URL,
  PORTAL_RETURN_URL,
  PORTAL_SETUPS,
  PORTAL_TERMS_URL,
  portalSetupParams,
  portalSetupProblems,
  portalSetupsListParams,
} from "./portal-configs";
import { type CatalogueSet, isFoundersLookupKey, LOOKUP_KEYS, PRICES, PRODUCTS } from "./stripe-catalog";

/** Every lookup key's price id in a sandbox that holds the whole catalogue: `price_<lookup key>`. */
const PRICE_IDS: ReadonlyMap<string, string> = new Map(LOOKUP_KEYS.map((key) => [key, `price_${key}`]));

/** A portal setup as Stripe would show it right after the script made it. */
function setup(set: CatalogueSet, overrides: Partial<ObservedPortalSetup> = {}): ObservedPortalSetup {
  const desired = PORTAL_SETUPS.find((entry) => entry.set === set);
  if (!desired) throw new Error(`no such portal setup: ${set}`);
  return {
    id: `bpc_${set}`,
    active: true,
    livemode: false,
    mark: set,
    name: desired.name,
    headline: "Shaper Assistant",
    privacyUrl: "https://www.shaperassistant.com/privacy",
    termsUrl: "https://www.shaperassistant.com/terms",
    returnUrl: "https://www.shaperassistant.com/",
    loginPage: false,
    customerUpdate: false,
    updateEnabled: true,
    allowedUpdates: ["price"],
    products: desired.products.map((entry) => ({
      productId: entry.productId,
      priceIds: entry.lookupKeys.map((key) => `price_${key}`),
    })),
    prorationBehavior: "create_prorations",
    scheduleConditions: ["decreasing_item_amount", "shortening_interval"],
    cancelEnabled: true,
    cancelMode: "at_period_end",
    paymentMethodUpdate: true,
    invoiceHistory: true,
    ...overrides,
  };
}

describe("the two portal setups (D-19, D-02)", () => {
  it("are the normal one and the founders' one, each under its own name", () => {
    expect(PORTAL_SETUPS.map((entry) => [entry.set, entry.name])).toEqual([
      ["normal", "Shaper Assistant - normal"],
      ["founders", "Shaper Assistant - founders"],
    ]);
  });

  it("the normal setup lists only the four normal keys and the founders' setup only the four founders' keys", () => {
    const keysOf = (set: CatalogueSet) =>
      PORTAL_SETUPS.filter((entry) => entry.set === set).flatMap((entry) => entry.products.flatMap((product) => product.lookupKeys));
    expect(keysOf("normal")).toEqual(["low_month", "low_year", "high_month", "high_year"]);
    expect(keysOf("founders")).toEqual(["founders_low_month", "founders_low_year", "founders_high_month", "founders_high_year"]);
    expect(keysOf("normal").some((key) => isFoundersLookupKey(key))).toBe(false);
    expect(keysOf("founders").every((key) => isFoundersLookupKey(key))).toBe(true);
  });

  it.each(PORTAL_SETUPS)("the $set setup lists each product once, with exactly one monthly and one yearly price of its own", (entry) => {
    expect(entry.products.map((product) => product.productId)).toEqual(PRODUCTS.map((product) => product.id));
    for (const product of entry.products) {
      const prices = product.lookupKeys.map((key) => PRICES.find((price) => price.lookupKey === key));
      expect(prices.map((price) => price?.interval).sort()).toEqual(["month", "year"]);
      expect(prices.every((price) => price?.productId === product.productId && price.set === entry.set)).toBe(true);
    }
  });

  it("the two setups share no price, and between them list all eight once", () => {
    const all = PORTAL_SETUPS.flatMap((entry) => entry.products.flatMap((product) => product.lookupKeys));
    expect(all).toHaveLength(8);
    expect([...new Set(all)].sort()).toEqual([...LOOKUP_KEYS].sort());
  });

  it("carry the mark, the headline and the site's own public pages", () => {
    expect(PORTAL_MARK_KEY).toBe("shaper_catalogue");
    expect(PORTAL_HEADLINE).toBe("Shaper Assistant");
    expect(PORTAL_PRIVACY_URL).toBe("https://www.shaperassistant.com/privacy");
    expect(PORTAL_TERMS_URL).toBe("https://www.shaperassistant.com/terms");
    expect(PORTAL_RETURN_URL).toBe("https://www.shaperassistant.com/");
  });
});

describe("portalSetupParams: what the script sends to Stripe for one setup", () => {
  it("the founders' setup, whole", () => {
    expect(portalSetupParams("founders", PRICE_IDS)).toEqual({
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

  it("the normal setup lists the normal prices and carries the normal mark", () => {
    const params = portalSetupParams("normal", PRICE_IDS);
    expect(params.name).toBe("Shaper Assistant - normal");
    expect(params.metadata).toEqual({ shaper_catalogue: "normal" });
    expect(params.features.subscription_update.products).toEqual([
      { product: "shaper_low", prices: ["price_low_month", "price_low_year"] },
      { product: "shaper_high", prices: ["price_high_month", "price_high_year"] },
    ]);
  });

  it("keeps the setup's own sign-in page and the buyer's own detail edits switched off, both setups", () => {
    for (const set of ["normal", "founders"] as const) {
      const params = portalSetupParams(set, PRICE_IDS);
      expect(params.login_page).toEqual({ enabled: false });
      expect(params.features.customer_update).toEqual({ enabled: false });
      // The card can still be updated: that is the one detail a shaper needs to change.
      expect(params.features.payment_method_update).toEqual({ enabled: true });
    }
  });

  it("refuses, naming the lookup key, when a price id is missing", () => {
    const short = new Map(PRICE_IDS);
    short.delete("founders_high_year");
    expect(() => portalSetupParams("founders", short)).toThrow("founders_high_year");
    expect(() => portalSetupParams("normal", short)).not.toThrow();
  });
});

describe("planPortalSetups", () => {
  it("no setup found plans the two", () => {
    expect(planPortalSetups([], PRICE_IDS, "test")).toEqual({
      actions: [
        { kind: "create-portal-setup", set: "normal" },
        { kind: "create-portal-setup", set: "founders" },
      ],
      problems: [],
      asExpected: 0,
    });
  });

  it("two matching setups plan nothing", () => {
    expect(planPortalSetups([setup("normal"), setup("founders")], PRICE_IDS, "test")).toEqual({
      actions: [],
      problems: [],
      asExpected: 2,
    });
  });

  it("the setup the script would send, read back, plans nothing: making then planning again changes nothing", () => {
    const made = PORTAL_SETUPS.map((entry): ObservedPortalSetup => {
      const params = portalSetupParams(entry.set, PRICE_IDS);
      const update = params.features.subscription_update;
      return {
        id: `bpc_made_${entry.set}`,
        active: true,
        livemode: false,
        mark: params.metadata[PORTAL_MARK_KEY],
        name: params.name,
        headline: params.business_profile.headline,
        privacyUrl: params.business_profile.privacy_policy_url,
        termsUrl: params.business_profile.terms_of_service_url,
        returnUrl: params.default_return_url,
        loginPage: params.login_page.enabled,
        customerUpdate: params.features.customer_update.enabled,
        updateEnabled: update.enabled,
        allowedUpdates: update.default_allowed_updates,
        products: update.products.map((product) => ({ productId: product.product, priceIds: product.prices })),
        prorationBehavior: update.proration_behavior,
        scheduleConditions: update.schedule_at_period_end.conditions.map((condition) => condition.type),
        cancelEnabled: params.features.subscription_cancel.enabled,
        cancelMode: params.features.subscription_cancel.mode,
        paymentMethodUpdate: params.features.payment_method_update.enabled,
        invoiceHistory: params.features.invoice_history.enabled,
      };
    });
    expect(planPortalSetups(made, PRICE_IDS, "test")).toEqual({ actions: [], problems: [], asExpected: 2 });
  });

  it("price lists are compared as sets: the same prices in another order plan nothing", () => {
    const reordered = setup("normal", {
      products: [
        { productId: "shaper_high", priceIds: ["price_high_year", "price_high_month"] },
        { productId: "shaper_low", priceIds: ["price_low_year", "price_low_month"] },
      ],
      allowedUpdates: ["price"],
      scheduleConditions: ["shortening_interval", "decreasing_item_amount"],
    });
    expect(planPortalSetups([reordered, setup("founders")], PRICE_IDS, "test").actions).toEqual([]);
  });

  it("a founders' setup that lists a normal price plans one update", () => {
    const mixed = setup("founders", {
      products: [
        { productId: "shaper_low", priceIds: ["price_low_month", "price_founders_low_year"] },
        { productId: "shaper_high", priceIds: ["price_founders_high_month", "price_founders_high_year"] },
      ],
    });
    expect(planPortalSetups([setup("normal"), mixed], PRICE_IDS, "test")).toEqual({
      actions: [{ kind: "update-portal-setup", id: "bpc_founders", set: "founders", differences: ["the prices listed for shaper_low"] }],
      problems: [],
      asExpected: 1,
    });
  });

  it("a founders' setup that lists a normal price beside its own plans one update too", () => {
    const widened = setup("founders", {
      products: [
        { productId: "shaper_low", priceIds: ["price_founders_low_month", "price_founders_low_year", "price_low_month"] },
        { productId: "shaper_high", priceIds: ["price_founders_high_month", "price_founders_high_year"] },
      ],
    });
    expect(planPortalSetups([setup("normal"), widened], PRICE_IDS, "test").actions).toEqual([
      { kind: "update-portal-setup", id: "bpc_founders", set: "founders", differences: ["the prices listed for shaper_low"] },
    ]);
  });

  it("a wrong headline plans one update", () => {
    expect(planPortalSetups([setup("normal", { headline: "Surf Shop" }), setup("founders")], PRICE_IDS, "test").actions).toEqual([
      { kind: "update-portal-setup", id: "bpc_normal", set: "normal", differences: ["the headline"] },
    ]);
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
    ["one waiting rule missing", { scheduleConditions: ["decreasing_item_amount"] }, "which changes wait for the period's end"],
    ["cancelling switched off", { cancelEnabled: false }, "cancelling is switched off"],
    ["cancelling at once", { cancelMode: "immediately" }, "when a cancellation takes effect"],
    ["card updates switched off", { paymentMethodUpdate: false }, "card updates are switched off"],
    ["invoice history switched off", { invoiceHistory: false }, "invoice history is switched off"],
    ["a product missing", { products: [{ productId: "shaper_low", priceIds: ["price_low_month", "price_low_year"] }] }, "the prices listed for shaper_high"],
    [
      "a product that is not ours",
      {
        products: [
          { productId: "shaper_low", priceIds: ["price_low_month", "price_low_year"] },
          { productId: "shaper_high", priceIds: ["price_high_month", "price_high_year"] },
          { productId: "prod_other", priceIds: ["price_other"] },
        ],
      },
      "a product listed that is not in the catalogue (prod_other)",
    ],
  ] as [string, Partial<ObservedPortalSetup>, string][])("a normal setup with %s plans one update that says so", (_name, overrides, difference) => {
    const plan = planPortalSetups([setup("normal", overrides), setup("founders")], PRICE_IDS, "test");
    expect(plan.problems).toEqual([]);
    expect(plan.actions).toEqual([{ kind: "update-portal-setup", id: "bpc_normal", set: "normal", differences: [difference] }]);
    expect(plan.asExpected).toBe(1);
  });

  it("a setup made against old price ids is updated once the prices were replaced", () => {
    const fresh = new Map(PRICE_IDS);
    fresh.set("low_month", "price_made_1");
    expect(planPortalSetups([setup("normal"), setup("founders")], fresh, "test").actions).toEqual([
      { kind: "update-portal-setup", id: "bpc_normal", set: "normal", differences: ["the prices listed for shaper_low"] },
    ]);
  });

  it("two active setups with the same mark is a problem, with no action for that mark", () => {
    const plan = planPortalSetups([setup("founders"), setup("founders", { id: "bpc_twin" })], PRICE_IDS, "test");
    expect(plan.actions).toEqual([{ kind: "create-portal-setup", set: "normal" }]);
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
    const plan = planPortalSetups([setup("normal")], short, "test");
    expect(plan.actions).toEqual([]);
    expect(plan.problems).toHaveLength(1);
    expect(plan.problems[0]).toContain("founders");
    expect(plan.problems[0]).toContain("founders_low_month, founders_high_year");
    expect(plan.asExpected).toBe(1);
  });

  it("setups with no mark, another mark, or switched off are left alone", () => {
    const others = [
      setup("normal", { id: "bpc_default", mark: null, headline: "Something else" }),
      setup("normal", { id: "bpc_other", mark: "student" }),
      setup("founders", { id: "bpc_off", active: false, headline: "Old" }),
    ];
    expect(planPortalSetups([...others, setup("normal"), setup("founders")], PRICE_IDS, "test")).toEqual({
      actions: [],
      problems: [],
      asExpected: 2,
    });
  });

  it("a live setup under a test key is a problem, and the plan has no actions", () => {
    const plan = planPortalSetups([setup("normal", { livemode: true, headline: "Wrong" })], PRICE_IDS, "test");
    expect(plan.actions).toEqual([]);
    expect(plan.problems).toHaveLength(1);
    expect(plan.problems[0]).toContain("bpc_normal");
    expect(plan.asExpected).toBe(0);
  });

  it("test setups under a live key are a problem too, and live ones are planned like any other", () => {
    expect(planPortalSetups([setup("normal"), setup("founders")], PRICE_IDS, "live").problems).toHaveLength(2);
    const live = [setup("normal", { livemode: true }), setup("founders", { livemode: true })];
    expect(planPortalSetups(live, PRICE_IDS, "live")).toEqual({ actions: [], problems: [], asExpected: 2 });
  });
});

/** A setup as Stripe keeps it right after the script made it: exactly what was sent, under Stripe's own names. */
function keptByStripe(set: CatalogueSet): PortalSetupFromStripe {
  const params = portalSetupParams(set, PRICE_IDS);
  return {
    id: `bpc_kept_${set}`,
    active: true,
    livemode: false,
    metadata: params.metadata,
    name: params.name,
    business_profile: params.business_profile,
    default_return_url: params.default_return_url,
    login_page: params.login_page,
    features: params.features,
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
  const kept = [keptByStripe("normal"), keptByStripe("founders")];

  it("the script's request names the price list, one page, switched-on setups only", () => {
    expect(PORTAL_PRICE_LIST_EXPAND).toBe("data.features.subscription_update.products");
    expect(portalSetupsListParams(100)).toEqual({
      active: true,
      limit: 100,
      expand: ["data.features.subscription_update.products"],
    });
  });

  it("read the way the script reads, the two setups it made match and nothing is planned", () => {
    const read = stripeLists(kept, portalSetupsListParams(100)).map(observedPortalSetup);
    expect(read.map((found) => found.products?.length)).toEqual([2, 2]);
    expect(planPortalSetups(read, PRICE_IDS, "test")).toEqual({ actions: [], problems: [], asExpected: 2 });
  });

  it("read without asking for the price list, each setup's list is 'not handed back', never an empty list", () => {
    const read = stripeLists(kept, { active: true, limit: 100 }).map(observedPortalSetup);
    expect(read.map((found) => found.products)).toEqual([null, null]);
  });

  it("a list that was not handed back is said plainly, and no repair is planned for a setup that may be right", () => {
    const read = stripeLists(kept, { active: true, limit: 100 }).map(observedPortalSetup);
    const plan = planPortalSetups(read, PRICE_IDS, "test");
    expect(plan.actions).toEqual([]);
    expect(plan.asExpected).toBe(0);
    expect(plan.problems).toEqual([
      "Stripe did not hand back the prices listed in the normal portal setup (bpc_kept_normal), so it can't be compared and nothing is planned for it. Stripe leaves that list out unless it is asked for by name (data.features.subscription_update.products).",
      "Stripe did not hand back the prices listed in the founders portal setup (bpc_kept_founders), so it can't be compared and nothing is planned for it. Stripe leaves that list out unless it is asked for by name (data.features.subscription_update.products).",
    ]);
    expect(plan.problems.join(" ")).not.toContain("the prices listed for");
  });

  it("one setup read whole and one without its list: the whole one counts, the other is the only problem", () => {
    const plan = planPortalSetups([setup("normal"), setup("founders", { products: null })], PRICE_IDS, "test");
    expect(plan.actions).toEqual([]);
    expect(plan.asExpected).toBe(1);
    expect(plan.problems).toHaveLength(1);
    expect(plan.problems[0]).toContain("founders portal setup (bpc_founders)");
  });

  it("a setup Stripe says lists no product at all is an empty list, and that is a real difference to repair", () => {
    const none = keptByStripe("normal");
    const emptied: PortalSetupFromStripe = {
      ...none,
      features: { ...none.features, subscription_update: { ...none.features.subscription_update, products: null } },
    };
    const read = [observedPortalSetup(emptied), observedPortalSetup(keptByStripe("founders"))];
    expect(read[0].products).toEqual([]);
    expect(planPortalSetups(read, PRICE_IDS, "test").actions).toEqual([
      {
        kind: "update-portal-setup",
        id: "bpc_kept_normal",
        set: "normal",
        differences: ["the prices listed for shaper_low", "the prices listed for shaper_high"],
      },
    ]);
  });

  it("everything else about a setup is carried across under the plan's own names", () => {
    expect(observedPortalSetup(keptByStripe("founders"))).toEqual(setup("founders", { id: "bpc_kept_founders" }));
    const unmarked = observedPortalSetup({ ...keptByStripe("normal"), metadata: null });
    expect(unmarked.mark).toBeNull();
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
  it("is nothing for an empty sandbox or a matching one", () => {
    expect(portalSetupProblems([], "test")).toEqual([]);
    expect(portalSetupProblems([setup("normal"), setup("founders")], "test")).toEqual([]);
  });

  it("is a doubled mark or the wrong mode's data, and never a missing price", () => {
    expect(portalSetupProblems([setup("normal"), setup("normal", { id: "bpc_twin" })], "test")).toHaveLength(1);
    expect(portalSetupProblems([setup("normal", { livemode: true })], "test")).toHaveLength(1);
  });
});

describe("findPortalSetupId: the one active setup carrying a mark", () => {
  const observed = [setup("normal"), setup("founders"), setup("founders", { id: "bpc_off", active: false })];

  it("gives its id", () => {
    expect(findPortalSetupId(observed, "normal")).toBe("bpc_normal");
    expect(findPortalSetupId(observed, "founders")).toBe("bpc_founders");
  });

  it("gives null when there is none", () => {
    expect(findPortalSetupId([setup("normal")], "founders")).toBeNull();
    expect(findPortalSetupId([setup("founders", { active: false })], "founders")).toBeNull();
    expect(findPortalSetupId([], "normal")).toBeNull();
  });

  it("gives null when there is more than one, rather than guess", () => {
    expect(findPortalSetupId([setup("founders"), setup("founders", { id: "bpc_twin" })], "founders")).toBeNull();
  });
});

describe("describePortalAction: one plain line for each thing a check finds missing or different", () => {
  it("a setup to make", () => {
    expect(describePortalAction({ kind: "create-portal-setup", set: "founders" })).toBe("missing: portal setup founders");
  });

  it("a setup to repair", () => {
    expect(
      describePortalAction({ kind: "update-portal-setup", id: "bpc_x", set: "normal", differences: ["the headline", "the name"] }),
    ).toBe("differs: portal setup normal (bpc_x): the headline, the name");
  });
});

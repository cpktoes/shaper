/**
 * What Shaper Assistant sells, as Stripe must hold it: two products (one per paid tier) and eight prices, each found by a
 * fixed lookup key. The lookup keys are the contract every later phase reads (checkout, the webhook, the pricing page), so no
 * price id is ever pasted into code or settings (Phase 24, D-13).
 *
 * Four prices are the normal ones, by the month and by the year for each paid tier. Their amounts are not typed here: they are
 * read from the tier table (`TIER_PRICE_CENTS` in `lib/entitlements/tier-table.ts`), the same figures the pricing page and the
 * lock windows read, so the page and Stripe can never show two different prices (Phase 27, D-02). The other four are the
 * founders' prices at exactly half, on the same two products (D-08). Those are typed here and nowhere else, so they never
 * reach a file a browser loads. Half price is part of the price itself, so it survives a move between monthly and yearly or
 * between tiers; a coupon would not.
 *
 * The two products' names are what a shaper reads on a card receipt: the founder's words "Shaper Assistant Plan: " and then the
 * tier's name, read from the tier table's `TIER_NAMES` (Phase 27, D-02). The product ids, the price ids and the lookup keys
 * never change with a name.
 *
 * "Founders" in this file always means the founders' price: the half price for accounts that existed before paid tiers went
 * live. It never means the site's owner, whose mark lives in `lib/founder.ts` and is not used here.
 *
 * This file also holds the rules the catalogue script (`scripts/stripe-catalog.ts`) runs under: which key it accepts, which
 * options it knows, and how anything shaped like a key is taken out of a message before it is printed.
 *
 * Pure on purpose: no Stripe SDK, no settings and no database. It takes exactly one import, the tier table, which itself
 * imports nothing (`lib/billing/stripe-isolation.test.ts` holds both), so every figure and every rule here is still tested
 * with no Stripe account and no network.
 */

import { TIER_NAMES, TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";

/** The two paid tiers, by their stable ids. The names a shaper reads for them are in the tier table's `TIER_NAMES` (Phase 27, D-01). */
export type Tier = "low" | "high";

/** How often a price bills. */
export type BillingInterval = "month" | "year";

/** Which set a price belongs to: the normal prices, or the founders' prices at half. */
export type CatalogueSet = "normal" | "founders";

/** Every price is in US dollars. */
export const STRIPE_CURRENCY = "usd";

/** Tax is added on top of every price at checkout (D-16). Stripe never lets this be changed on a price once it is set. */
export const STRIPE_TAX_BEHAVIOR = "exclusive";

/** Stripe's tax category for software as a service, personal use. A stand-in until Stripe or an accountant confirms it (D-20). */
export const STRIPE_TAX_CODE = "txcd_10103000";

/** Every founders' lookup key starts with this, and no normal key does. */
export const FOUNDERS_KEY_PREFIX = "founders_";

/** The name of the setting the Stripe key arrives in (D-18). The script reads it from the process environment and nowhere else. */
export const STRIPE_KEY_ENV = "STRIPE_SECRET_KEY";

/** One product in Stripe: a paid tier. */
export interface CatalogueProduct {
  id: "shaper_low" | "shaper_high";
  tier: Tier;
  name: string;
}

/** What a product's name is for a tier: the founder's wording for a card receipt, then the tier's name from the tier table. */
function productName(tier: Tier): string {
  return `Shaper Assistant Plan: ${TIER_NAMES[tier]}`;
}

/**
 * The two products. A name is built from the tier table, so renaming a tier there renames its product here and changes
 * nothing about its id or its prices (D-14; Phase 27, D-02). The new name reaches Stripe only when the founder runs the
 * catalogue script.
 */
export const PRODUCTS: readonly CatalogueProduct[] = [
  { id: "shaper_low", tier: "low", name: productName("low") },
  { id: "shaper_high", tier: "high", name: productName("high") },
];

/** One price in Stripe. `cents` is the price before tax, in US cents. */
export interface CataloguePrice {
  lookupKey: string;
  productId: "shaper_low" | "shaper_high";
  tier: Tier;
  interval: BillingInterval;
  set: CatalogueSet;
  cents: number;
}

/**
 * The eight prices: the four normal ones, then the four founders' ones at exactly half on the same products (D-08). A normal
 * price's cents are read from the tier table and never typed here; a founders' price's cents are typed here and only here.
 */
export const PRICES: readonly CataloguePrice[] = [
  { lookupKey: "low_month", productId: "shaper_low", tier: "low", interval: "month", set: "normal", cents: TIER_PRICE_CENTS.low.month },
  { lookupKey: "low_year", productId: "shaper_low", tier: "low", interval: "year", set: "normal", cents: TIER_PRICE_CENTS.low.year },
  { lookupKey: "high_month", productId: "shaper_high", tier: "high", interval: "month", set: "normal", cents: TIER_PRICE_CENTS.high.month },
  { lookupKey: "high_year", productId: "shaper_high", tier: "high", interval: "year", set: "normal", cents: TIER_PRICE_CENTS.high.year },
  { lookupKey: "founders_low_month", productId: "shaper_low", tier: "low", interval: "month", set: "founders", cents: 300 },
  { lookupKey: "founders_low_year", productId: "shaper_low", tier: "low", interval: "year", set: "founders", cents: 2400 },
  { lookupKey: "founders_high_month", productId: "shaper_high", tier: "high", interval: "month", set: "founders", cents: 750 },
  { lookupKey: "founders_high_year", productId: "shaper_high", tier: "high", interval: "year", set: "founders", cents: 6000 },
];

/** The eight lookup keys, in the catalogue's order. */
export const LOOKUP_KEYS: readonly string[] = PRICES.map((price) => price.lookupKey);

/** An amount in US cents as dollars, the way a shaper reads money: `600` is `$6.00`, `12000` is `$120.00`. */
export function dollars(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/** A price in words for a line a person reads: `$6.00 a month`, `$120.00 a year`. Never cents labelled with a currency. */
export function priceInDollars(cents: number, interval: BillingInterval): string {
  return `${dollars(cents)} a ${interval}`;
}

/** The lookup key for one set, tier and interval: `low_month`, `founders_high_year` and so on. */
export function lookupKeyFor(set: CatalogueSet, tier: Tier, interval: BillingInterval): string {
  return `${set === "founders" ? FOUNDERS_KEY_PREFIX : ""}${tier}_${interval}`;
}

/** True only for one of the eight lookup keys. Any other value of any type is not a key. */
export function isCatalogueLookupKey(value: unknown): boolean {
  return typeof value === "string" && LOOKUP_KEYS.includes(value);
}

/** True only for one of the four founders' lookup keys. Any other value of any type is not one. */
export function isFoundersLookupKey(value: unknown): boolean {
  return isCatalogueLookupKey(value) && typeof value === "string" && value.startsWith(FOUNDERS_KEY_PREFIX);
}

/** Whether a key works on Stripe's test data or on real money. */
export type StripeKeyMode = "test" | "live";

/** The kinds of key the script accepts: a secret or restricted test key, a sandbox's claimable key, a secret or restricted live key. */
export type StripeKeyClass = "sk_test" | "rk_test" | "rkcs_test" | "sk_live" | "rk_live";

/** What the key is, or why the script refuses it. A reason never holds any part of the value. */
export type StripeKeyVerdict =
  | { status: "ok"; mode: StripeKeyMode; keyClass: StripeKeyClass }
  | { status: "refused"; reason: string };

const KEY_CLASSES: readonly { keyClass: StripeKeyClass; mode: StripeKeyMode }[] = [
  { keyClass: "sk_test", mode: "test" },
  { keyClass: "rk_test", mode: "test" },
  { keyClass: "rkcs_test", mode: "test" },
  { keyClass: "sk_live", mode: "live" },
  { keyClass: "rk_live", mode: "live" },
];

const NO_KEY_REASON =
  "No STRIPE_SECRET_KEY reached this script. Run it as: npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts";

const NOT_A_KEY_REASON =
  "STRIPE_SECRET_KEY is set but is not a Stripe secret key. If it was saved in Vercel as Sensitive, Vercel hands back a blank in its place: save it again with Sensitive off.";

/**
 * Says what kind of Stripe key a value is. Only five beginnings are accepted (an allow-list): everything else is refused,
 * including a publishable key, an organisation key, the blank Vercel hands back for a Sensitive variable, and a key with a
 * space in or around it. The value itself is never put into the answer.
 */
export function classifyStripeKey(key: unknown): StripeKeyVerdict {
  if (key === undefined || key === null || key === "") return { status: "refused", reason: NO_KEY_REASON };
  if (typeof key !== "string") return { status: "refused", reason: NOT_A_KEY_REASON };
  for (const { keyClass, mode } of KEY_CLASSES) {
    const prefix = `${keyClass}_`;
    if (key.startsWith(prefix) && /^\S+$/.test(key.slice(prefix.length))) return { status: "ok", mode, keyClass };
  }
  return { status: "refused", reason: NOT_A_KEY_REASON };
}

/** Whether a key of this mode may be used on this run, or why not. */
export type KeyUseVerdict = { status: "ok" } | { status: "refused"; reason: string };

/**
 * A live key is refused unless `--live` was given, and `--live` is refused with a test key, so neither a live key in the
 * wrong place nor a stray `--live` can do anything by accident. Nothing in Phase 24 passes `--live`.
 */
export function keyUse(mode: StripeKeyMode, liveFlag: boolean): KeyUseVerdict {
  if (mode === "live" && !liveFlag) {
    return {
      status: "refused",
      reason:
        "This is a live Stripe key. Nothing was read or changed. A live run needs --live, and only the founder runs it (Phase 32).",
    };
  }
  if (mode === "test" && liveFlag) {
    return { status: "refused", reason: "--live was given but the key is a test key. Nothing was read or changed." };
  }
  return { status: "ok" };
}

/**
 * Replaces anything shaped like a Stripe key with `<key>`. Stripe's own "invalid key" error quotes the key with most of it
 * starred out and its last four characters showing, so every error message goes through here before it is printed.
 */
export function redactStripeKeys(text: string): string {
  return text.replace(/(?:rkcs|sk|rk|pk)_(?:org_)?(?:test|live)_[A-Za-z0-9*_]*/g, "<key>");
}

/**
 * An argument as it may be repeated back in a refusal: anything shaped like a key taken out, whitespace folded to single
 * spaces so it stays on one line, and cut short. Both scripts' refusals go through here, so a key typed in the wrong place
 * is never echoed to the terminal or into a log.
 */
export function repeatedBack(argument: string): string {
  return redactStripeKeys(argument).replace(/\s+/g, " ").slice(0, 40);
}

/** What the catalogue script was asked to do, or why it refuses before doing anything. */
export type CatalogOptions =
  | { status: "ok"; check: boolean; describe: boolean; live: boolean }
  | { status: "refused"; reason: string };

const KNOWN_OPTIONS = ["--check", "--describe", "--live"];

/**
 * Reads the script's command-line options. It knows exactly `--check` (read only), `--describe` (print the catalogue with no
 * key and no request) and `--live` (allow a live key). Anything else is refused by name, so a mistyped `--check` can never
 * turn a check into a run that writes. `--describe` stands alone: it is refused beside either other option.
 */
export function readCatalogOptions(args: readonly string[]): CatalogOptions {
  const unknown = args.find((arg) => !KNOWN_OPTIONS.includes(arg));
  if (unknown !== undefined) {
    return {
      status: "refused",
      reason: `Unknown option ${repeatedBack(unknown)}. This script knows only ${KNOWN_OPTIONS.join(", ")}. Nothing was read or changed.`,
    };
  }
  const check = args.includes("--check");
  const describe = args.includes("--describe");
  const live = args.includes("--live");
  if (describe && (check || live)) {
    return {
      status: "refused",
      reason:
        "--describe only prints the catalogue and uses no key, so it can't be combined with --check or --live. Nothing was read or changed.",
    };
  }
  return { status: "ok", check, describe, live };
}

// ---------------------------------------------------------------------------------------------------------------------------
// The plan of work: what the script would make, repair or leave alone.
//
// The script turns what Stripe holds into the plain shapes below (no SDK type reaches this file), and `planCatalogue` decides
// what must be done to make Stripe match the catalogue above. Stripe fixes a price's amount, currency, interval and tax
// behaviour when the price is made, so a wrong price is never edited: a new price takes over its lookup key and the old one is
// switched off. Nothing is ever deleted.
// ---------------------------------------------------------------------------------------------------------------------------

/** A product as Stripe holds it. */
export interface ObservedProduct {
  id: string;
  name: string;
  active: boolean;
  taxCode: string | null;
  livemode: boolean;
}

/** A price as Stripe holds it. */
export interface ObservedPrice {
  id: string;
  lookupKey: string | null;
  productId: string;
  active: boolean;
  currency: string;
  unitAmount: number | null;
  interval: string | null;
  intervalCount: number | null;
  type: string;
  taxBehavior: string | null;
  livemode: boolean;
  /**
   * The other currencies the price holds its own fixed amounts in (`currency_options`), as lowercase codes. Stripe lets anyone
   * add these to an existing price, and a buyer in that currency is then charged the hand-typed figure. Empty for a plain price.
   */
  otherCurrencies: string[];
  /** `licensed` (a flat price a buyer is charged each period) or `metered` (by use), or null when the price is not recurring. */
  usageType: string | null;
  /** `per_unit` (one flat amount) or `tiered`. */
  billingScheme: string;
}

/**
 * The name Stripe must be given before it hands back a price's own amounts in other currencies. Stripe leaves `currency_options`
 * out of a list of prices unless it is asked for like this, so every list of prices the script reads names it.
 */
export const PRICE_LIST_EXPAND = "data.currency_options";

/**
 * What the script read from Stripe: the two products where they exist, every price found holding one of the eight lookup
 * keys (switched on or off), and every other switched-on price under the two products.
 */
export interface ObservedCatalogue {
  products: ObservedProduct[];
  prices: ObservedPrice[];
}

/** One step of the plan. */
export type CatalogueAction =
  | { kind: "create-product"; id: string; name: string; taxCode: string }
  | { kind: "update-product"; id: string; name?: string; taxCode?: string; active?: true }
  | ({ kind: "create-price" } & CataloguePrice & {
        /** The id of the price that holds the lookup key now and must hand it over, or null when no price holds it. */
        replaces: string | null;
        /** How the price being replaced differs from the catalogue, one short phrase each. Empty when nothing is replaced. */
        differences: string[];
      })
  | { kind: "reactivate-price"; priceId: string; lookupKey: string }
  | { kind: "deactivate-price"; priceId: string; lookupKey: string };

/** The whole plan. */
export interface CataloguePlan {
  /** In the order they must run: products first, then prices made or switched on, then old prices switched off. */
  actions: CatalogueAction[];
  /** What stops the script from changing anything, one plain sentence each. When there is a problem there are no actions. */
  problems: string[];
  /** Switched-on prices under the two products that no lookup key claims, one plain sentence each. Reported, never acted on. */
  extras: string[];
  /** How many of the two products and the eight prices already are exactly as the catalogue has them. */
  asExpected: { products: number; prices: number };
}

/** `month` reads `per month`; three months reads `every 3 months`. */
function billedEvery(interval: string, count: number): string {
  return count === 1 ? `every ${interval}` : `every ${count} ${interval}s`;
}

/** How a price found in Stripe differs from the catalogue's, one short phrase per difference. Empty when it matches. */
function priceDifferences(found: ObservedPrice, wanted: CataloguePrice): string[] {
  const differences: string[] = [];
  if (found.unitAmount === null) differences.push(`no amount instead of ${wanted.cents} cents`);
  else if (found.unitAmount !== wanted.cents) differences.push(`${found.unitAmount} cents instead of ${wanted.cents}`);
  if (found.currency !== STRIPE_CURRENCY) differences.push(`${found.currency} instead of ${STRIPE_CURRENCY}`);
  if (found.type !== "recurring" || found.interval === null) {
    differences.push("a one-off price, not a recurring one");
  } else {
    if (found.interval !== wanted.interval) differences.push(`billed per ${found.interval} instead of per ${wanted.interval}`);
    const count = found.intervalCount ?? 1;
    if (count !== 1) differences.push(`billed ${billedEvery(found.interval, count)} instead of ${billedEvery(found.interval, 1)}`);
  }
  if (found.productId !== wanted.productId) differences.push(`on ${found.productId} instead of ${wanted.productId}`);
  if (found.taxBehavior !== STRIPE_TAX_BEHAVIOR) {
    differences.push(`tax ${found.taxBehavior ?? "not set"} instead of ${STRIPE_TAX_BEHAVIOR}`);
  }
  if (found.otherCurrencies.length > 0) {
    differences.push(`its own amounts in ${found.otherCurrencies.join(", ")}, which the catalogue does not have`);
  }
  if (found.usageType !== null && found.usageType !== "licensed") {
    differences.push(`billed by ${found.usageType === "metered" ? "use" : found.usageType}, not a flat price`);
  }
  if (found.billingScheme !== "per_unit") differences.push(`${found.billingScheme} pricing instead of one flat amount`);
  return differences;
}

/** A price in a few words, for a sentence: `price_x (500 cents per month, no lookup key)`. */
function priceInWords(found: ObservedPrice): string {
  const amount = found.unitAmount === null ? "no amount" : `${found.unitAmount} cents`;
  const period = found.interval === null ? "" : ` per ${found.interval}`;
  const key = found.lookupKey === null ? "no lookup key" : `lookup key ${found.lookupKey}`;
  return `${found.id} (${amount}${period}, ${key})`;
}

/**
 * Decides what must be done so that Stripe holds exactly the catalogue. A sandbox that already matches gets an empty plan,
 * which is what makes the script safe to run twice.
 *
 * `mode` is the mode of the key in use. Anything Stripe handed back from the other mode (live data under a test key, or test
 * data under a live key) is a problem, and so are two prices holding one lookup key: a plan with a problem has no actions.
 */
export function planCatalogue(observed: ObservedCatalogue, mode: StripeKeyMode): CataloguePlan {
  const live = mode === "live";
  const modeOf = (livemode: boolean) => (livemode ? "live" : "test");
  const problems: string[] = [];

  for (const found of observed.products) {
    if (found.livemode !== live) {
      problems.push(`Product ${found.id} is ${modeOf(found.livemode)} data, but the key is a ${mode} key.`);
    }
  }
  for (const found of observed.prices) {
    if (found.livemode !== live) {
      problems.push(
        `Price ${found.lookupKey ?? found.id} (${found.id}) is ${modeOf(found.livemode)} data, but the key is a ${mode} key.`,
      );
    }
  }
  for (const wanted of PRICES) {
    const holders = observed.prices.filter((found) => found.lookupKey === wanted.lookupKey);
    if (holders.length > 1) {
      problems.push(
        `More than one price holds the lookup key ${wanted.lookupKey}: ${holders.map((found) => found.id).join(", ")}. Stripe keeps a lookup key on one price only, so this was not read correctly.`,
      );
    }
  }
  if (problems.length > 0) return { actions: [], problems, extras: [], asExpected: { products: 0, prices: 0 } };

  const productActions: CatalogueAction[] = [];
  let productsAsExpected = 0;
  for (const wanted of PRODUCTS) {
    const found = observed.products.find((product) => product.id === wanted.id);
    if (!found) {
      productActions.push({ kind: "create-product", id: wanted.id, name: wanted.name, taxCode: STRIPE_TAX_CODE });
      continue;
    }
    const update: CatalogueAction & { kind: "update-product" } = { kind: "update-product", id: wanted.id };
    if (found.name !== wanted.name) update.name = wanted.name;
    if (found.taxCode !== STRIPE_TAX_CODE) update.taxCode = STRIPE_TAX_CODE;
    if (!found.active) update.active = true;
    if (Object.keys(update).length > 2) productActions.push(update);
    else productsAsExpected += 1;
  }

  const priceActions: CatalogueAction[] = [];
  const switchOffs: CatalogueAction[] = [];
  let pricesAsExpected = 0;
  for (const wanted of PRICES) {
    const holder = observed.prices.find((found) => found.lookupKey === wanted.lookupKey);
    if (!holder) {
      priceActions.push({ kind: "create-price", ...wanted, replaces: null, differences: [] });
      continue;
    }
    const differences = priceDifferences(holder, wanted);
    if (differences.length > 0) {
      priceActions.push({ kind: "create-price", ...wanted, replaces: holder.id, differences });
      if (holder.active) switchOffs.push({ kind: "deactivate-price", priceId: holder.id, lookupKey: wanted.lookupKey });
    } else if (!holder.active) {
      priceActions.push({ kind: "reactivate-price", priceId: holder.id, lookupKey: wanted.lookupKey });
    } else {
      pricesAsExpected += 1;
    }
  }

  const ourProducts = PRODUCTS.map((product) => product.id as string);
  const extras = observed.prices
    .filter((found) => found.active && ourProducts.includes(found.productId) && !isCatalogueLookupKey(found.lookupKey))
    .map(
      (found) =>
        `An extra price is switched on under ${found.productId}: ${priceInWords(found)}. The script leaves it alone; switch it off in Stripe if it is not wanted.`,
    );

  return {
    actions: [...productActions, ...priceActions, ...switchOffs],
    problems: [],
    extras,
    asExpected: { products: productsAsExpected, prices: pricesAsExpected },
  };
}

/** One step of the plan as the line a read-only check prints: what is missing or different, never what was done. */
export function describeCatalogueAction(action: CatalogueAction): string {
  switch (action.kind) {
    case "create-product":
      return `missing: product ${action.id} (${action.name})`;
    case "update-product": {
      const needs: string[] = [];
      if (action.name !== undefined) needs.push(`its name set to "${action.name}"`);
      if (action.taxCode !== undefined) needs.push(`its tax code set to ${action.taxCode}`);
      if (action.active !== undefined) needs.push("switching on");
      return `differs: product ${action.id} needs ${needs.join(", ")}`;
    }
    case "create-price":
      return action.replaces === null
        ? `missing: price ${action.lookupKey} (${priceInDollars(action.cents, action.interval)} on ${action.productId})`
        : `differs: price ${action.lookupKey} (${action.replaces}) is ${action.differences.join(", ")}; a new price must take over the lookup key`;
    case "reactivate-price":
      return `switched off: price ${action.lookupKey} (${action.priceId}) needs switching on`;
    case "deactivate-price":
      return `to switch off: ${action.priceId}, the price that held ${action.lookupKey} before`;
  }
}

/**
 * What Shaper Assistant sells, as Stripe must hold it: two products (one per paid tier) and eight prices, each found by a
 * fixed lookup key. The lookup keys are the contract every later phase reads (checkout, the webhook, the pricing page), so no
 * price id is ever pasted into code or settings (Phase 24, D-13).
 *
 * Four prices are the normal ones ($6 and $48 for the low tier, $15 and $120 for the high tier, by the month and by the
 * year). The other four are the founders' prices at exactly half, on the same two products (D-08). Half price is part of the
 * price itself, so it survives a move between monthly and yearly or between tiers; a coupon would not.
 *
 * "Founders" in this file always means the founders' price: the half price for accounts that existed before paid tiers went
 * live. It never means the site's owner, whose mark lives in `lib/founder.ts` and is not used here.
 *
 * This file also holds the rules the catalogue script (`scripts/stripe-catalog.ts`) runs under: which key it accepts, which
 * options it knows, and how anything shaped like a key is taken out of a message before it is printed.
 *
 * Pure on purpose: it imports nothing, so every figure and every rule here is tested with no Stripe account and no network.
 */

/** The two paid tiers. Their real names are picked in Phase 27; until then they are the low and the high tier (D-14). */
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

/** The two products. Renaming one in Phase 27 changes `name` here and nothing about its prices (D-14). */
export const PRODUCTS: readonly CatalogueProduct[] = [
  { id: "shaper_low", tier: "low", name: "Low tier" },
  { id: "shaper_high", tier: "high", name: "High tier" },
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

/** The eight prices: the four normal ones, then the four founders' ones at exactly half on the same products (D-08). */
export const PRICES: readonly CataloguePrice[] = [
  { lookupKey: "low_month", productId: "shaper_low", tier: "low", interval: "month", set: "normal", cents: 600 },
  { lookupKey: "low_year", productId: "shaper_low", tier: "low", interval: "year", set: "normal", cents: 4800 },
  { lookupKey: "high_month", productId: "shaper_high", tier: "high", interval: "month", set: "normal", cents: 1500 },
  { lookupKey: "high_year", productId: "shaper_high", tier: "high", interval: "year", set: "normal", cents: 12000 },
  { lookupKey: "founders_low_month", productId: "shaper_low", tier: "low", interval: "month", set: "founders", cents: 300 },
  { lookupKey: "founders_low_year", productId: "shaper_low", tier: "low", interval: "year", set: "founders", cents: 2400 },
  { lookupKey: "founders_high_month", productId: "shaper_high", tier: "high", interval: "month", set: "founders", cents: 750 },
  { lookupKey: "founders_high_year", productId: "shaper_high", tier: "high", interval: "year", set: "founders", cents: 6000 },
];

/** The eight lookup keys, in the catalogue's order. */
export const LOOKUP_KEYS: readonly string[] = PRICES.map((price) => price.lookupKey);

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
      reason: `Unknown option ${unknown}. This script knows only ${KNOWN_OPTIONS.join(", ")}. Nothing was read or changed.`,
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

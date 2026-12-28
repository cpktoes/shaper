/**
 * The Customer Portal setups. The Customer Portal is Stripe's own page where a paying shaper updates a card, reads their
 * bills, cancels, and moves up to the higher paid tier. What the page offers is decided by the setup it is opened with, so
 * each setup here offers only what the app means to offer at that moment, and the server opens the one that fits.
 *
 * There are four:
 *
 * - `manage`: a new card, the bills, and cancelling at the end of the paid time, with one optional question asking why
 *   (Phase 29, D-05). A plan cannot be changed there at all, which is what keeps moving down and switching between monthly
 *   and yearly off the page until they are built (AFTER-02).
 * - `move-up-month` and `move-up-year`: moving up from the lower paid tier to the higher one at the same billing period,
 *   charged for the days left on the day of the move (D-04). Each lists exactly those two prices, so there is nothing lower
 *   and no other period to pick.
 * - `founders`: the founders' half prices, left exactly as Phase 24 made it. Stripe allows only one price per product and
 *   billing period in a single setup, so those prices could never share a setup with the normal ones (Phase 24, D-19).
 *   Nothing in Phase 29 opens it; Phase 30 decides what a founding shaper's page offers.
 *
 * The old `normal` setup listed every normal price, charged nothing on the day of a move up and let a plan be moved down. It
 * is retired and never deleted: the catalogue script switches it off wherever it finds it switched on. Where it is Stripe's
 * default setup it can't be switched off, so there it stays on and only its plan changes are turned off.
 *
 * Each setup is marked in Stripe (`shaper_catalogue: manage` and so on) so the script and the server find it by that mark,
 * never by a pasted id.
 *
 * "Founders" here means the founders' price, never the site's owner (`lib/founder.ts`).
 *
 * Pure on purpose: it imports only the price list beside it, so every rule here is tested with no Stripe account.
 */

import {
  type BillingInterval,
  type StripeKeyMode,
  type Tier,
  isCatalogueLookupKey,
  isFoundersLookupKey,
  lookupKeyFor,
  PRICES,
  PRODUCTS,
} from "./stripe-catalog";

/** The name of the mark each setup carries in Stripe. Its value is the setup's own name. */
export const PORTAL_MARK_KEY = "shaper_catalogue";

/** The name a shaper sees at the top of the portal (D-02). */
export const PORTAL_HEADLINE = "Shaper Assistant";

/** The site's own privacy page, linked from the portal. */
export const PORTAL_PRIVACY_URL = "https://www.shaperassistant.com/privacy";

/** The site's own terms page, linked from the portal. */
export const PORTAL_TERMS_URL = "https://www.shaperassistant.com/terms";

/** Where the portal's "back" link returns a shaper when the server names no other page. */
export const PORTAL_RETURN_URL = "https://www.shaperassistant.com/";

/**
 * A portal setup's name, which is also the value of its mark in Stripe. A name of its own, apart from the price list's two
 * sets: three of the four setups serve the normal prices, so a setup is no longer the same thing as a set of prices.
 */
export type PortalSetupName = "manage" | "move-up-month" | "move-up-year" | "founders";

/** The two setups a plan is moved up in, one for each billing period. */
export type MoveUpSetupName = "move-up-month" | "move-up-year";

/** The four setups' names, in the order the script makes them. */
export const PORTAL_SETUP_NAMES: readonly PortalSetupName[] = ["manage", "move-up-month", "move-up-year", "founders"];

/**
 * The marks of setups this file no longer describes. A switched-on setup carrying one is switched off by the catalogue
 * script or, where it is Stripe's default, left on with its plan changes turned off; it is never repaired and never
 * deleted. `normal` was Phase 24's setup for the normal prices.
 */
export const RETIRED_PORTAL_MARKS: readonly string[] = ["normal"];

/**
 * How a move up is charged: the difference for the days left is billed and taken on the day of the move (D-04). Phase 24's
 * `create_prorations` only set the difference aside for the next bill, which for a yearly plan is a year away, and the page
 * showed figures that were never charged (24-STRIPE-ANSWERS.md, section 11).
 */
export const MOVE_UP_PRORATION = "always_invoice";

/** Whether cancelling in the manage setup asks why. One question, and Stripe's page lets it be skipped (D-05). */
export const CANCEL_REASON_ENABLED = true;

/** The answers the question offers: Stripe's own eight, in the order Stripe lists them. */
export const CANCEL_REASON_OPTIONS: readonly string[] = [
  "too_expensive",
  "missing_features",
  "switched_service",
  "unused",
  "customer_service",
  "too_complex",
  "low_quality",
  "other",
];

/** The tier a plan is moved up from, and the tier it is moved up to. */
const MOVE_UP_FROM: Tier = "low";
const MOVE_UP_TO: Tier = "high";

/** The move-up setup for each billing period. */
const MOVE_UP_SETUP_OF: Readonly<Record<BillingInterval, MoveUpSetupName>> = {
  month: "move-up-month",
  year: "move-up-year",
};

/** One portal setup: its name, what it is called in Stripe's dashboard, and the prices it lets a shaper move between. */
export interface PortalSetup {
  /** The setup's own name, which is also the value of its mark in Stripe. */
  name: PortalSetupName;
  /** What the setup is called in Stripe's dashboard. */
  title: string;
  /** The prices a plan may be moved between, product by product. Empty for a setup where a plan cannot be changed. */
  products: { productId: string; lookupKeys: string[] }[];
}

function titleOf(name: PortalSetupName): string {
  return `${PORTAL_HEADLINE} - ${name}`;
}

/** The manage setup lists no price: a plan cannot be changed there. */
function manageSetup(): PortalSetup {
  return { name: "manage", title: titleOf("manage"), products: [] };
}

/** A move-up setup lists two prices at one billing period: the tier moved up from, then the tier moved up to. */
function moveUpSetup(interval: BillingInterval): PortalSetup {
  const name = MOVE_UP_SETUP_OF[interval];
  const keys = [lookupKeyFor("normal", MOVE_UP_FROM, interval), lookupKeyFor("normal", MOVE_UP_TO, interval)];
  return {
    name,
    title: titleOf(name),
    products: keys.map((key) => {
      const price = PRICES.find((entry) => entry.lookupKey === key);
      if (!price) throw new Error(`The price list has no price ${key}, so the ${name} portal setup can't be described.`);
      return { productId: price.productId, lookupKeys: [key] };
    }),
  };
}

/** The founders' setup lists each product's founders' monthly and yearly price, in the catalogue's order, as Phase 24 made it. */
function foundersSetup(): PortalSetup {
  return {
    name: "founders",
    title: titleOf("founders"),
    products: PRODUCTS.map((product) => ({
      productId: product.id,
      lookupKeys: PRICES.filter((price) => price.set === "founders" && price.productId === product.id).map((price) => price.lookupKey),
    })),
  };
}

/**
 * The four setups. `manage` lists no price; `move-up-month` lists `low_month` and `high_month`; `move-up-year` lists
 * `low_year` and `high_year`; `founders` lists the four `founders_` keys. No setup lists a normal price beside a founders' one.
 */
export const PORTAL_SETUPS: readonly PortalSetup[] = [manageSetup(), moveUpSetup("month"), moveUpSetup("year"), foundersSetup()];

/** How a plan may be changed in one setup, as sent to Stripe: not at all, or between the prices listed. */
export type PortalUpdateParams =
  | { enabled: false }
  | {
      enabled: true;
      default_allowed_updates: string[];
      products: { product: string; prices: string[] }[];
      proration_behavior: string;
      /** Which changes wait for the end of the period already paid for. Left out where a setup holds no such change. */
      schedule_at_period_end?: { conditions: { type: string }[] };
    };

/** Whether a plan may be cancelled in one setup, as sent to Stripe, and whether the page asks why. */
export type PortalCancelParams =
  | { enabled: false }
  | {
      enabled: true;
      mode: string;
      /** The question asking why. Left out where a setup does not state one. */
      cancellation_reason?: { enabled: boolean; options: string[] };
    };

/** What the script sends to Stripe to make or repair one setup. Every name here is one of Stripe's own parameter names. */
export interface PortalSetupParams {
  name: string;
  metadata: Record<string, string>;
  business_profile: { headline: string; privacy_policy_url: string; terms_of_service_url: string };
  default_return_url: string;
  login_page: { enabled: boolean };
  features: {
    customer_update: { enabled: boolean };
    subscription_update: PortalUpdateParams;
    subscription_cancel: PortalCancelParams;
    payment_method_update: { enabled: boolean };
    invoice_history: { enabled: boolean };
  };
}

/**
 * A setup's own sign-in page stays switched off. With it on, Stripe makes a shareable web address where anybody who types a
 * customer's email is let into THAT setup, which would put the founders' prices in front of a shaper who is not on them. The
 * server's choice of setup is the only guard (24-STRIPE-ANSWERS.md, section 8), so the sign-in page is never wanted.
 */
const LOGIN_PAGE_ENABLED = false;

/**
 * A buyer editing their own name, address, phone or tax id in the portal stays switched off: Managed Payments takes those
 * over (the checkout refuses `customer_update` name and address), and the one detail a shaper needs to change is the card,
 * which `payment_method_update` below keeps on. The plan did not state a value for this; off is the most restrictive that
 * still lets a shaper update their payment details.
 */
const CUSTOMER_UPDATE_ENABLED = false;

/** A shaper may change the price they are on, and nothing else (not a quantity, not a promotion code). */
const ALLOWED_UPDATES = ["price"];

/**
 * How the founders' setup charges a change of plan, as Phase 24 made it: the difference is set aside for the next bill.
 * Phase 30 decides whether a founding shaper's move up is billed on the day instead; nothing in Phase 29 opens this setup.
 */
const FOUNDERS_PRORATION = "create_prorations";

/**
 * In the founders' setup a move to a cheaper price, or from yearly to monthly, waits for the end of the period already paid
 * for. A move-up setup states no such rule: it lists two prices at one period, so nothing in it is a move down.
 */
const FOUNDERS_SCHEDULE_CONDITIONS = ["decreasing_item_amount", "shortening_interval"];

/** Cancelling takes effect at the end of the period already paid for. */
const CANCEL_MODE = "at_period_end";

function setupOf(name: PortalSetupName): PortalSetup {
  const setup = PORTAL_SETUPS.find((entry) => entry.name === name);
  if (!setup) throw new Error(`There is no portal setup named ${String(name).slice(0, 40)}.`);
  return setup;
}

/** The lookup keys one setup lists, in the setup's own order. */
function keysOf(setup: PortalSetup): string[] {
  return setup.products.flatMap((product) => product.lookupKeys);
}

/** The lookup keys of one setup that have no price id yet, in the setup's own order. */
function keysWithoutPrice(setup: PortalSetup, priceIdByLookupKey: ReadonlyMap<string, string>): string[] {
  return keysOf(setup).filter((key) => !priceIdByLookupKey.has(key));
}

/** The price lists of one setup as Stripe takes them: each product with the ids of its listed prices. */
function listedForStripe(setup: PortalSetup, priceIdByLookupKey: ReadonlyMap<string, string>): { product: string; prices: string[] }[] {
  return setup.products.map((product) => ({
    product: product.productId,
    prices: product.lookupKeys.map((key) => priceIdByLookupKey.get(key) ?? ""),
  }));
}

/** What one setup's page offers, by its name. Card updates and the bills are on everywhere and are not part of this. */
function ownFeatures(
  setup: PortalSetup,
  priceIdByLookupKey: ReadonlyMap<string, string>,
): { subscription_update: PortalUpdateParams; subscription_cancel: PortalCancelParams } {
  switch (setup.name) {
    case "manage":
      return {
        // Off, with no price and no product named: nothing on this page can move a plan down or to another period.
        subscription_update: { enabled: false },
        subscription_cancel: {
          enabled: true,
          mode: CANCEL_MODE,
          cancellation_reason: { enabled: CANCEL_REASON_ENABLED, options: [...CANCEL_REASON_OPTIONS] },
        },
      };
    case "move-up-month":
    case "move-up-year":
      return {
        subscription_update: {
          enabled: true,
          default_allowed_updates: [...ALLOWED_UPDATES],
          products: listedForStripe(setup, priceIdByLookupKey),
          proration_behavior: MOVE_UP_PRORATION,
        },
        // Cancelling is the manage setup's job; this page is for the one move.
        subscription_cancel: { enabled: false },
      };
    case "founders":
      return {
        subscription_update: {
          enabled: true,
          default_allowed_updates: [...ALLOWED_UPDATES],
          products: listedForStripe(setup, priceIdByLookupKey),
          proration_behavior: FOUNDERS_PRORATION,
          schedule_at_period_end: { conditions: FOUNDERS_SCHEDULE_CONDITIONS.map((type) => ({ type })) },
        },
        subscription_cancel: { enabled: true, mode: CANCEL_MODE },
      };
  }
}

/**
 * The parameters for one setup, given each lookup key's price id as Stripe holds it now. The same object is sent to make a
 * setup and to repair one. Refuses, naming the lookup key, when a price of this setup has no id, and refuses a name that is
 * not one of the four.
 */
export function portalSetupParams(name: PortalSetupName, priceIdByLookupKey: ReadonlyMap<string, string>): PortalSetupParams {
  const setup = setupOf(name);
  const missing = keysWithoutPrice(setup, priceIdByLookupKey);
  if (missing.length > 0) {
    throw new Error(`The ${name} portal setup can't be written: no price was found for ${missing.join(", ")}.`);
  }
  const own = ownFeatures(setup, priceIdByLookupKey);
  return {
    name: setup.title,
    metadata: { [PORTAL_MARK_KEY]: name },
    business_profile: {
      headline: PORTAL_HEADLINE,
      privacy_policy_url: PORTAL_PRIVACY_URL,
      terms_of_service_url: PORTAL_TERMS_URL,
    },
    default_return_url: PORTAL_RETURN_URL,
    login_page: { enabled: LOGIN_PAGE_ENABLED },
    features: {
      customer_update: { enabled: CUSTOMER_UPDATE_ENABLED },
      subscription_update: own.subscription_update,
      subscription_cancel: own.subscription_cancel,
      payment_method_update: { enabled: true },
      invoice_history: { enabled: true },
    },
  };
}

/**
 * Which setup a plan is moved up in, from the lookup key of the price the plan is on: the monthly move-up setup for the
 * lower paid tier by the month, the yearly one for the lower paid tier by the year, and null for everything else. A plan
 * already on the higher paid tier has nowhere to move up to; a plan on a founders' price is never moved up in a normal
 * setup; and a value that is not one of the eight catalogue keys, of any type, opens nothing.
 *
 * The setup follows the price the plan is on as Stripe holds it, never anything a browser sends (D-04).
 */
export function moveUpSetupFor(lookupKey: unknown): MoveUpSetupName | null {
  if (typeof lookupKey !== "string") return null;
  const price = PRICES.find((entry) => entry.lookupKey === lookupKey);
  if (!price || price.set !== "normal" || price.tier !== MOVE_UP_FROM) return null;
  return MOVE_UP_SETUP_OF[price.interval];
}

/**
 * Which setup a plan's card, bills and cancelling are looked after in, from the lookup key of the price the plan is on:
 * `manage` for a normal price, `founders` for a founders' price (as Phase 24 left it), and null for anything that is not one
 * of the eight catalogue keys.
 */
export function manageSetupFor(lookupKey: unknown): "manage" | "founders" | null {
  if (!isCatalogueLookupKey(lookupKey)) return null;
  return isFoundersLookupKey(lookupKey) ? "founders" : "manage";
}

/** True when a setup lists the price holding that lookup key. The manage setup lists none. */
export function portalSetupLists(name: PortalSetupName, lookupKey: string): boolean {
  return keysOf(setupOf(name)).includes(lookupKey);
}

/** One setup in a plain line, for the catalogue script's description: what its page offers and what it does not. */
export function describePortalSetup(setup: PortalSetup): string {
  const lead = `portal setup ${setup.name} (${setup.title}):`;
  const keys = keysOf(setup);
  switch (setup.name) {
    case "manage":
      return `${lead} a new card, the bills, and cancelling at the end of the paid time with one optional question asking why; no change of plan`;
    case "move-up-month":
    case "move-up-year":
      return `${lead} a move up from ${keys[0]} to ${keys[1]}, charged that day; a new card and the bills; no cancelling`;
    case "founders":
      return `${lead} as Phase 24 made it, a change between ${keys.join(", ")}, a new card, the bills and cancelling at the end of the paid time`;
  }
}

/** One product in a setup's list, with the ids of the prices a shaper may move between. */
export interface PortalListedProduct {
  productId: string;
  priceIds: string[];
}

/**
 * The name Stripe must be given before it hands back a setup's price list. Stripe leaves that list out of every setup in
 * a list of setups unless it is asked for like this; everything else about a setup comes back unasked. (Found on the first
 * real sandbox run, 2026-12-21: both setups were made correctly and then read back as listing no prices.)
 */
export const PORTAL_PRICE_LIST_EXPAND = "data.features.subscription_update.products";

/** What the script asks Stripe for when it reads the switched-on portal setups: one page of them, price lists included. */
export function portalSetupsListParams(limit: number): { active: true; limit: number; expand: string[] } {
  return { active: true, limit, expand: [PORTAL_PRICE_LIST_EXPAND] };
}

/**
 * A portal setup as Stripe's own answer shapes it: only the parts read here, under Stripe's own names. Written out rather
 * than imported, so this file stays free of Stripe's SDK; the script hands Stripe's object straight in, and the type check
 * proves the two shapes agree.
 */
export interface PortalSetupFromStripe {
  id: string;
  active: boolean;
  /** Whether this is the account's default setup: the one opened when a link names none, never able to be switched off. */
  is_default: boolean;
  livemode: boolean;
  metadata: Readonly<Record<string, string>> | null;
  name: string | null;
  business_profile: { headline: string | null; privacy_policy_url: string | null; terms_of_service_url: string | null };
  default_return_url: string | null;
  login_page: { enabled: boolean };
  features: {
    customer_update: { enabled: boolean };
    subscription_update: {
      enabled: boolean;
      default_allowed_updates: readonly string[];
      /** Left out by Stripe unless asked for; null when a setup lists no product. */
      products?: readonly { product: string; prices: readonly string[] }[] | null;
      proration_behavior: string | null;
      schedule_at_period_end?: { conditions?: readonly { type: string }[] } | null;
    };
    subscription_cancel: {
      enabled: boolean;
      mode: string | null;
      /** The question asking why: whether it is asked, and the answers offered. */
      cancellation_reason?: { enabled: boolean; options?: readonly string[] | null } | null;
    };
    payment_method_update: { enabled: boolean };
    invoice_history: { enabled: boolean };
  };
}

/**
 * Turns Stripe's answer for one setup into the plain shape the plan reads. A price list Stripe left out stays "not handed
 * back" (null) and is never turned into an empty list; a list Stripe handed back as empty or as nothing-listed is empty. A
 * setup that says nothing about the question asking why reads as not asking it.
 */
export function observedPortalSetup(found: PortalSetupFromStripe): ObservedPortalSetup {
  const update = found.features.subscription_update;
  const cancel = found.features.subscription_cancel;
  const reason = cancel.cancellation_reason ?? null;
  return {
    id: found.id,
    active: found.active,
    isDefault: found.is_default,
    livemode: found.livemode,
    mark: found.metadata?.[PORTAL_MARK_KEY] ?? null,
    name: found.name,
    headline: found.business_profile.headline,
    privacyUrl: found.business_profile.privacy_policy_url,
    termsUrl: found.business_profile.terms_of_service_url,
    returnUrl: found.default_return_url,
    loginPage: found.login_page.enabled,
    customerUpdate: found.features.customer_update.enabled,
    updateEnabled: update.enabled,
    allowedUpdates: [...update.default_allowed_updates],
    products:
      update.products === undefined
        ? null
        : (update.products ?? []).map((entry) => ({ productId: entry.product, priceIds: [...entry.prices] })),
    prorationBehavior: update.proration_behavior,
    scheduleConditions: (update.schedule_at_period_end?.conditions ?? []).map((condition) => condition.type),
    cancelEnabled: cancel.enabled,
    cancelMode: cancel.mode,
    cancelReasonEnabled: reason?.enabled ?? false,
    cancelReasonOptions: [...(reason?.options ?? [])],
    paymentMethodUpdate: found.features.payment_method_update.enabled,
    invoiceHistory: found.features.invoice_history.enabled,
  };
}

/** A portal setup as Stripe holds it. */
export interface ObservedPortalSetup {
  id: string;
  active: boolean;
  /** Whether this is the account's default setup: the one opened when a link names none, never able to be switched off. */
  isDefault: boolean;
  livemode: boolean;
  /** The value of the `shaper_catalogue` mark, or null for a setup the script did not make (Stripe's own default one). */
  mark: string | null;
  name: string | null;
  headline: string | null;
  privacyUrl: string | null;
  termsUrl: string | null;
  returnUrl: string | null;
  /** Whether the setup has its own shareable sign-in page. */
  loginPage: boolean;
  /** Whether a buyer may edit their own details (name, address, phone, tax id) in the portal. */
  customerUpdate: boolean;
  updateEnabled: boolean;
  allowedUpdates: string[];
  /**
   * The prices a shaper may move between, product by product. Null when Stripe did not hand the list back at all: it
   * leaves this one list out of its answer unless it is asked for by name (`PORTAL_PRICE_LIST_EXPAND`). Null is never
   * read as "no prices listed": a list that was not handed back cannot be compared.
   */
  products: PortalListedProduct[] | null;
  /** How a change of plan is charged: `always_invoice` bills it on the day, `create_prorations` leaves it for the next bill. */
  prorationBehavior: string | null;
  scheduleConditions: string[];
  cancelEnabled: boolean;
  cancelMode: string | null;
  /** Whether cancelling asks why. */
  cancelReasonEnabled: boolean;
  /** The answers the question offers. */
  cancelReasonOptions: string[];
  paymentMethodUpdate: boolean;
  invoiceHistory: boolean;
}

/**
 * One step of the portal plan: make a setup, repair the one found (saying what differs), or deal with a retired one. A
 * retired one is switched off, unless it is Stripe's default: Stripe never lets that one be switched off, so its plan
 * changes are turned off instead.
 */
export type PortalAction =
  | { kind: "create-portal-setup"; name: PortalSetupName }
  | { kind: "update-portal-setup"; id: string; name: PortalSetupName; differences: string[] }
  | { kind: "switch-off-portal-setup"; id: string; mark: string }
  | { kind: "turn-off-plan-changes"; id: string; mark: string };

/** The whole portal plan. */
export interface PortalPlan {
  /** In the order they must run: setups made or repaired first, then retired ones dealt with. Never a delete. */
  actions: PortalAction[];
  /** What stops a setup from being made or repaired, one plain sentence each. */
  problems: string[];
  /** How many of the four setups already are exactly as described here. */
  asExpected: number;
}

/** The switched-on setups carrying one setup's mark. A name that is not one of the four carries nothing. */
function carrying(observed: readonly ObservedPortalSetup[], name: PortalSetupName): ObservedPortalSetup[] {
  if (!PORTAL_SETUP_NAMES.includes(name)) return [];
  return observed.filter((found) => found.active && found.mark === name);
}

/** The switched-on setups carrying a retired mark, in the order Stripe handed them back. */
function retiredAndSwitchedOn(observed: readonly ObservedPortalSetup[]): (ObservedPortalSetup & { mark: string })[] {
  return observed.filter(
    (found): found is ObservedPortalSetup & { mark: string } =>
      found.active && found.mark !== null && RETIRED_PORTAL_MARKS.includes(found.mark),
  );
}

/**
 * What is left to do about the retired setups. One that is not Stripe's default is switched off, whatever it holds. The
 * default one can't be, so its plan changes are turned off, and once they are there is nothing left to do about it.
 */
function retiredActions(observed: readonly ObservedPortalSetup[]): PortalAction[] {
  return retiredAndSwitchedOn(observed).flatMap((found): PortalAction[] => {
    if (!found.isDefault) return [{ kind: "switch-off-portal-setup", id: found.id, mark: found.mark }];
    return found.updateEnabled ? [{ kind: "turn-off-plan-changes", id: found.id, mark: found.mark }] : [];
  });
}

/**
 * One plain line for each retired setup that is rightly still switched on: it is Stripe's default, and no plan can be
 * changed in it. The read-back prints these as information. They are not problems, and they never fail a check.
 */
export function retiredSetupNotes(observed: readonly ObservedPortalSetup[]): string[] {
  return retiredAndSwitchedOn(observed)
    .filter((found) => found.isDefault && !found.updateEnabled)
    .map(
      (found) =>
        `left switched on: portal setup ${found.mark} (${found.id}), Stripe's default setup, which can't be switched off; no plan can be changed in it`,
    );
}

/** True when two lists hold the same things, in any order. */
function sameSet(a: readonly string[], b: readonly string[]): boolean {
  const left = new Set(a);
  const right = new Set(b);
  return left.size === right.size && [...left].every((value) => right.has(value));
}

/**
 * How the plan changes a setup found in Stripe allows differ from the ones wanted. `listed` is the price list Stripe handed
 * back; it is read only where the setup wanted lets a plan be changed, and the caller never hands in a list that was not
 * handed back.
 */
function updateDifferences(found: ObservedPortalSetup, listed: readonly PortalListedProduct[], update: PortalUpdateParams): string[] {
  if (!update.enabled) return found.updateEnabled ? ["plan changes are switched on"] : [];

  const differences: string[] = [];
  if (!found.updateEnabled) differences.push("plan changes are switched off");
  if (!sameSet(found.allowedUpdates, update.default_allowed_updates)) differences.push("what a plan change may alter");
  for (const product of update.products) {
    const entries = listed.filter((entry) => entry.productId === product.product);
    const prices = entries.flatMap((entry) => entry.priceIds);
    if (entries.length !== 1 || !sameSet(prices, product.prices)) differences.push(`the prices listed for ${product.product}`);
  }
  const wantedProducts = update.products.map((product) => product.product);
  const strangers = [...new Set(listed.map((entry) => entry.productId))].filter((id) => !wantedProducts.includes(id));
  if (strangers.length > 0) differences.push(`a product listed that is not in the catalogue (${strangers.join(", ")})`);
  if (found.prorationBehavior !== update.proration_behavior) differences.push("how a change of plan is charged");
  // Compared only where the setup states which changes wait: a move-up setup states none, and holds no move down.
  const waiting = update.schedule_at_period_end;
  if (waiting !== undefined && !sameSet(found.scheduleConditions, waiting.conditions.map((condition) => condition.type))) {
    differences.push("which changes wait for the period's end");
  }
  return differences;
}

/** How cancelling in a setup found in Stripe differs from what is wanted, the question asking why included. */
function cancelDifferences(found: ObservedPortalSetup, cancel: PortalCancelParams): string[] {
  if (!cancel.enabled) return found.cancelEnabled ? ["cancelling is switched on"] : [];

  const differences: string[] = [];
  if (!found.cancelEnabled) differences.push("cancelling is switched off");
  if (found.cancelMode !== cancel.mode) differences.push("when a cancellation takes effect");
  // Compared only where the setup states the question: the founders' setup is compared exactly as Phase 24 compared it.
  const reason = cancel.cancellation_reason;
  if (reason !== undefined) {
    if (found.cancelReasonEnabled !== reason.enabled) {
      differences.push(`the question asking why on cancelling is switched ${found.cancelReasonEnabled ? "on" : "off"}`);
    }
    if (!sameSet(found.cancelReasonOptions, reason.options)) differences.push("the reasons offered when cancelling");
  }
  return differences;
}

/**
 * How a setup found in Stripe differs from the one wanted, one short phrase per difference. Empty when it matches. `listed`
 * is the setup's price list as Stripe handed it back, and is read only where the setup wanted lets a plan be changed.
 */
function setupDifferences(found: ObservedPortalSetup, listed: readonly PortalListedProduct[], wanted: PortalSetupParams): string[] {
  const differences: string[] = [];
  if (found.name !== wanted.name) differences.push("the name");
  if (found.headline !== wanted.business_profile.headline) differences.push("the headline");
  if (found.privacyUrl !== wanted.business_profile.privacy_policy_url) differences.push("the privacy link");
  if (found.termsUrl !== wanted.business_profile.terms_of_service_url) differences.push("the terms link");
  if (found.returnUrl !== wanted.default_return_url) differences.push("the return link");
  if (found.loginPage !== wanted.login_page.enabled) {
    differences.push(found.loginPage ? "its own sign-in page is switched on" : "its own sign-in page is switched off");
  }
  if (found.customerUpdate !== wanted.features.customer_update.enabled) {
    differences.push(found.customerUpdate ? "buyers may edit their own details" : "buyers may not edit their own details");
  }

  differences.push(...updateDifferences(found, listed, wanted.features.subscription_update));
  differences.push(...cancelDifferences(found, wanted.features.subscription_cancel));
  if (!found.paymentMethodUpdate) differences.push("card updates are switched off");
  if (!found.invoiceHistory) differences.push("invoice history is switched off");
  return differences;
}

/** The problems that hold for one setup whatever the price ids are: two switched-on setups carrying its mark. */
function doubledMark(observed: readonly ObservedPortalSetup[], name: PortalSetupName): string | null {
  const found = carrying(observed, name);
  if (found.length < 2) return null;
  return `More than one portal setup is marked ${PORTAL_MARK_KEY}: ${name} (${found.map((entry) => entry.id).join(", ")}). Switch off all but one in Stripe; the script will not guess which to keep.`;
}

/**
 * The plain sentence for a setup whose price list Stripe did not hand back. It is a fault in how the setup was read, not in
 * the setup, so nothing is planned for it: repairing a setup that may be right would prove nothing.
 */
function priceListNotHandedBack(found: ObservedPortalSetup, name: PortalSetupName): string {
  return `Stripe did not hand back the prices listed in the ${name} portal setup (${found.id}), so it can't be compared and nothing is planned for it. Stripe leaves that list out unless it is asked for by name (${PORTAL_PRICE_LIST_EXPAND}).`;
}

/** Setups Stripe handed back from the other mode: live ones under a test key, or test ones under a live key. */
function wrongModeSetups(observed: readonly ObservedPortalSetup[], mode: StripeKeyMode): string[] {
  const live = mode === "live";
  return observed
    .filter((found) => found.livemode !== live)
    .map((found) => `Portal setup ${found.id} is ${found.livemode ? "live" : "test"} data, but the key is a ${mode} key.`);
}

/**
 * What stops a run before anything at all is changed: the wrong mode's data, or a doubled mark. A price that does not exist
 * yet is not among them, because a first run makes the prices before it plans the setups. Nor is a retired setup, however
 * many there are: each one is judged alone, so there is nothing to guess.
 */
export function portalSetupProblems(observed: readonly ObservedPortalSetup[], mode: StripeKeyMode): string[] {
  const wrongMode = wrongModeSetups(observed, mode);
  if (wrongMode.length > 0) return wrongMode;
  return PORTAL_SETUP_NAMES.flatMap((name) => doubledMark(observed, name) ?? []);
}

/**
 * Decides what must be done so that Stripe holds exactly the four setups and no retired one that can still move a plan,
 * given each lookup key's price id as Stripe holds it now. The plan is empty when the four match and either no retired setup
 * is switched on, or the only one on is Stripe's default with no plan change in it. Setups with no mark, a mark this file
 * does not know, or switched off are left alone.
 *
 * A switched-on setup carrying a retired mark is switched off, after everything else is made, whatever it holds; Stripe's
 * default one, which can't be, only has its plan changes turned off. Neither is ever compared, repaired or deleted. So a
 * check cannot pass while a retired setup is on, unless it is the default one with no plan change in it.
 *
 * Lists are compared as sets, so the same prices in another order are not a difference. The wrong mode's data stops
 * everything. Two switched-on setups with one mark, a setup whose prices are not all there, or a setup that lists prices and
 * whose price list Stripe did not hand back, is a problem for that setup alone, and no action is planned for it.
 */
export function planPortalSetups(
  observed: readonly ObservedPortalSetup[],
  priceIdByLookupKey: ReadonlyMap<string, string>,
  mode: StripeKeyMode,
): PortalPlan {
  const wrongMode = wrongModeSetups(observed, mode);
  if (wrongMode.length > 0) return { actions: [], problems: wrongMode, asExpected: 0 };

  const actions: PortalAction[] = [];
  const problems: string[] = [];
  let asExpected = 0;
  for (const setup of PORTAL_SETUPS) {
    const doubled = doubledMark(observed, setup.name);
    if (doubled !== null) {
      problems.push(doubled);
      continue;
    }
    const missing = keysWithoutPrice(setup, priceIdByLookupKey);
    if (missing.length > 0) {
      problems.push(`The ${setup.name} portal setup can't be planned: no price was found for ${missing.join(", ")}.`);
      continue;
    }
    const found = carrying(observed, setup.name)[0];
    if (!found) {
      actions.push({ kind: "create-portal-setup", name: setup.name });
      continue;
    }
    const wanted = portalSetupParams(setup.name, priceIdByLookupKey);
    // A price list is needed only to judge a setup that lets a plan be changed. Manage lists none, so it is judged without.
    let listed: readonly PortalListedProduct[] = [];
    if (wanted.features.subscription_update.enabled) {
      if (found.products === null) {
        problems.push(priceListNotHandedBack(found, setup.name));
        continue;
      }
      listed = found.products;
    }
    const differences = setupDifferences(found, listed, wanted);
    if (differences.length > 0) actions.push({ kind: "update-portal-setup", id: found.id, name: setup.name, differences });
    else asExpected += 1;
  }
  return { actions: [...actions, ...retiredActions(observed)], problems, asExpected };
}

/**
 * The id of the one switched-on setup carrying a setup's mark, or null when there is none or more than one. The server opens
 * the portal with this id. A name that is not one of the four finds nothing, so a retired setup can never be opened.
 */
export function findPortalSetupId(observed: readonly ObservedPortalSetup[], name: PortalSetupName): string | null {
  const found = carrying(observed, name);
  return found.length === 1 ? found[0].id : null;
}

/** One step of the portal plan as the line a read-only check prints: what is missing, different or still on, never what was done. */
export function describePortalAction(action: PortalAction): string {
  switch (action.kind) {
    case "create-portal-setup":
      return `missing: portal setup ${action.name}`;
    case "update-portal-setup":
      return `differs: portal setup ${action.name} (${action.id}): ${action.differences.join(", ")}`;
    case "switch-off-portal-setup":
      return `to switch off: portal setup ${action.mark} (${action.id}), the old setup that let a plan be moved to any price`;
    case "turn-off-plan-changes":
      return `to turn off: plan changes in portal setup ${action.mark} (${action.id}), the old setup that stays on because it is Stripe's default`;
  }
}

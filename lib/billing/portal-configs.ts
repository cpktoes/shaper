/**
 * The two Customer Portal setups. The Customer Portal is Stripe's own page where a paying shaper changes plan, updates a
 * card, reads invoices and cancels. Stripe allows only one price per product and billing period in a single setup, so the
 * normal prices and the founders' half prices cannot share one: there are two, and the server will open the one that matches
 * the price a shaper's plan is on (Phase 24, D-19). A shaper on a founders' price is therefore only ever offered founders'
 * prices, and nobody else is ever offered one (D-09).
 *
 * Each setup is marked in Stripe (`shaper_catalogue: normal` or `shaper_catalogue: founders`) so the script and, later, the
 * server find it by that mark, never by a pasted id.
 *
 * "Founders" here means the founders' price, never the site's owner (`lib/founder.ts`).
 *
 * Pure on purpose: it imports only the price list beside it, so every rule here is tested with no Stripe account.
 */

import { type CatalogueSet, type StripeKeyMode, PRICES, PRODUCTS } from "./stripe-catalog";

/** The name of the mark each setup carries in Stripe. Its value is the set: `normal` or `founders`. */
export const PORTAL_MARK_KEY = "shaper_catalogue";

/** The name a shaper sees at the top of the portal (D-02). */
export const PORTAL_HEADLINE = "Shaper Assistant";

/** The site's own privacy page, linked from the portal. */
export const PORTAL_PRIVACY_URL = "https://www.shaperassistant.com/privacy";

/** The site's own terms page, linked from the portal. */
export const PORTAL_TERMS_URL = "https://www.shaperassistant.com/terms";

/** Where the portal's "back" link returns a shaper when the server names no other page. */
export const PORTAL_RETURN_URL = "https://www.shaperassistant.com/";

/** One portal setup: which set it serves, its name in Stripe's dashboard, and the prices it lets a shaper move between. */
export interface PortalSetup {
  set: CatalogueSet;
  name: string;
  products: { productId: string; lookupKeys: string[] }[];
}

/** The lookup keys one setup lists for one product: that set's monthly and yearly price, in the catalogue's order. */
function keysFor(set: CatalogueSet, productId: string): string[] {
  return PRICES.filter((price) => price.set === set && price.productId === productId).map((price) => price.lookupKey);
}

function setupFor(set: CatalogueSet): PortalSetup {
  return {
    set,
    name: `${PORTAL_HEADLINE} - ${set}`,
    products: PRODUCTS.map((product) => ({ productId: product.id, lookupKeys: keysFor(set, product.id) })),
  };
}

/**
 * The two setups: `normal` lists `low_month`, `low_year`, `high_month` and `high_year`; `founders` lists the four
 * `founders_` keys the same way. They share no price.
 */
export const PORTAL_SETUPS: readonly PortalSetup[] = [setupFor("normal"), setupFor("founders")];

/** What the script sends to Stripe to make or repair one setup. Every name here is one of Stripe's own parameter names. */
export interface PortalSetupParams {
  name: string;
  metadata: Record<string, string>;
  business_profile: { headline: string; privacy_policy_url: string; terms_of_service_url: string };
  default_return_url: string;
  login_page: { enabled: boolean };
  features: {
    customer_update: { enabled: boolean };
    subscription_update: {
      enabled: boolean;
      default_allowed_updates: string[];
      products: { product: string; prices: string[] }[];
      proration_behavior: string;
      schedule_at_period_end: { conditions: { type: string }[] };
    };
    subscription_cancel: { enabled: boolean; mode: string };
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

/** A change of plan is charged or credited for the part of the period that is left. */
const PRORATION_BEHAVIOR = "create_prorations";

/** A move to a cheaper price, or from yearly to monthly, waits for the end of the period already paid for. */
const SCHEDULE_CONDITIONS = ["decreasing_item_amount", "shortening_interval"];

/** Cancelling takes effect at the end of the period already paid for. */
const CANCEL_MODE = "at_period_end";

function setupOf(set: CatalogueSet): PortalSetup {
  const setup = PORTAL_SETUPS.find((entry) => entry.set === set);
  if (!setup) throw new Error(`There is no portal setup for ${set}.`);
  return setup;
}

/** The lookup keys of one setup that have no price id yet, in the setup's own order. */
function keysWithoutPrice(setup: PortalSetup, priceIdByLookupKey: ReadonlyMap<string, string>): string[] {
  return setup.products.flatMap((product) => product.lookupKeys).filter((key) => !priceIdByLookupKey.has(key));
}

/**
 * The parameters for one setup, given each lookup key's price id as Stripe holds it now. The same object is sent to make a
 * setup and to repair one. Refuses, naming the lookup key, when a price of this setup has no id.
 */
export function portalSetupParams(set: CatalogueSet, priceIdByLookupKey: ReadonlyMap<string, string>): PortalSetupParams {
  const setup = setupOf(set);
  const missing = keysWithoutPrice(setup, priceIdByLookupKey);
  if (missing.length > 0) {
    throw new Error(`The ${set} portal setup can't be written: no price was found for ${missing.join(", ")}.`);
  }
  return {
    name: setup.name,
    metadata: { [PORTAL_MARK_KEY]: set },
    business_profile: {
      headline: PORTAL_HEADLINE,
      privacy_policy_url: PORTAL_PRIVACY_URL,
      terms_of_service_url: PORTAL_TERMS_URL,
    },
    default_return_url: PORTAL_RETURN_URL,
    login_page: { enabled: LOGIN_PAGE_ENABLED },
    features: {
      customer_update: { enabled: CUSTOMER_UPDATE_ENABLED },
      subscription_update: {
        enabled: true,
        default_allowed_updates: [...ALLOWED_UPDATES],
        products: setup.products.map((product) => ({
          product: product.productId,
          prices: product.lookupKeys.map((key) => priceIdByLookupKey.get(key) ?? ""),
        })),
        proration_behavior: PRORATION_BEHAVIOR,
        schedule_at_period_end: { conditions: SCHEDULE_CONDITIONS.map((type) => ({ type })) },
      },
      subscription_cancel: { enabled: true, mode: CANCEL_MODE },
      payment_method_update: { enabled: true },
      invoice_history: { enabled: true },
    },
  };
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
    subscription_cancel: { enabled: boolean; mode: string | null };
    payment_method_update: { enabled: boolean };
    invoice_history: { enabled: boolean };
  };
}

/**
 * Turns Stripe's answer for one setup into the plain shape the plan reads. A price list Stripe left out stays "not handed
 * back" (null) and is never turned into an empty list; a list Stripe handed back as empty or as nothing-listed is empty.
 */
export function observedPortalSetup(found: PortalSetupFromStripe): ObservedPortalSetup {
  const update = found.features.subscription_update;
  const cancel = found.features.subscription_cancel;
  return {
    id: found.id,
    active: found.active,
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
    paymentMethodUpdate: found.features.payment_method_update.enabled,
    invoiceHistory: found.features.invoice_history.enabled,
  };
}

/** A portal setup as Stripe holds it. */
export interface ObservedPortalSetup {
  id: string;
  active: boolean;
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
  prorationBehavior: string | null;
  scheduleConditions: string[];
  cancelEnabled: boolean;
  cancelMode: string | null;
  paymentMethodUpdate: boolean;
  invoiceHistory: boolean;
}

/** One step of the portal plan: make a setup, or repair the one found, saying what differs. */
export type PortalAction =
  | { kind: "create-portal-setup"; set: CatalogueSet }
  | { kind: "update-portal-setup"; id: string; set: CatalogueSet; differences: string[] };

/** The whole portal plan. */
export interface PortalPlan {
  actions: PortalAction[];
  /** What stops a setup from being made or repaired, one plain sentence each. */
  problems: string[];
  /** How many of the two setups already are exactly as described here. */
  asExpected: number;
}

/** The switched-on setups carrying one set's mark. */
function carrying(observed: readonly ObservedPortalSetup[], set: CatalogueSet): ObservedPortalSetup[] {
  return observed.filter((found) => found.active && found.mark === set);
}

/** True when two lists hold the same things, in any order. */
function sameSet(a: readonly string[], b: readonly string[]): boolean {
  const left = new Set(a);
  const right = new Set(b);
  return left.size === right.size && [...left].every((value) => right.has(value));
}

/**
 * How a setup found in Stripe differs from the one wanted, one short phrase per difference. Empty when it matches. It is
 * only ever given a setup whose price list Stripe handed back.
 */
function setupDifferences(found: ObservedPortalSetup & { products: PortalListedProduct[] }, wanted: PortalSetupParams): string[] {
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

  const update = wanted.features.subscription_update;
  if (!found.updateEnabled) differences.push("plan changes are switched off");
  if (!sameSet(found.allowedUpdates, update.default_allowed_updates)) differences.push("what a plan change may alter");
  for (const product of update.products) {
    const listed = found.products.filter((entry) => entry.productId === product.product);
    const prices = listed.flatMap((entry) => entry.priceIds);
    if (listed.length !== 1 || !sameSet(prices, product.prices)) differences.push(`the prices listed for ${product.product}`);
  }
  const wantedProducts = update.products.map((product) => product.product);
  const strangers = [...new Set(found.products.map((entry) => entry.productId))].filter((id) => !wantedProducts.includes(id));
  if (strangers.length > 0) differences.push(`a product listed that is not in the catalogue (${strangers.join(", ")})`);
  if (found.prorationBehavior !== update.proration_behavior) differences.push("how a change of plan is charged");
  if (!sameSet(found.scheduleConditions, update.schedule_at_period_end.conditions.map((condition) => condition.type))) {
    differences.push("which changes wait for the period's end");
  }

  if (!found.cancelEnabled) differences.push("cancelling is switched off");
  if (found.cancelMode !== wanted.features.subscription_cancel.mode) differences.push("when a cancellation takes effect");
  if (!found.paymentMethodUpdate) differences.push("card updates are switched off");
  if (!found.invoiceHistory) differences.push("invoice history is switched off");
  return differences;
}

/** The problems that hold for one set whatever the price ids are: two switched-on setups carrying its mark. */
function doubledMark(observed: readonly ObservedPortalSetup[], set: CatalogueSet): string | null {
  const found = carrying(observed, set);
  if (found.length < 2) return null;
  return `More than one portal setup is marked ${PORTAL_MARK_KEY}: ${set} (${found.map((entry) => entry.id).join(", ")}). Switch off all but one in Stripe; the script will not guess which to keep.`;
}

/**
 * The plain sentence for a setup whose price list Stripe did not hand back. It is a fault in how the setup was read, not in
 * the setup, so nothing is planned for it: repairing a setup that may be right would prove nothing.
 */
function priceListNotHandedBack(found: ObservedPortalSetup, set: CatalogueSet): string {
  return `Stripe did not hand back the prices listed in the ${set} portal setup (${found.id}), so it can't be compared and nothing is planned for it. Stripe leaves that list out unless it is asked for by name (${PORTAL_PRICE_LIST_EXPAND}).`;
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
 * yet is not among them, because a first run makes the prices before it plans the setups.
 */
export function portalSetupProblems(observed: readonly ObservedPortalSetup[], mode: StripeKeyMode): string[] {
  const wrongMode = wrongModeSetups(observed, mode);
  if (wrongMode.length > 0) return wrongMode;
  return PORTAL_SETUPS.flatMap((setup) => doubledMark(observed, setup.set) ?? []);
}

/**
 * Decides what must be done so that Stripe holds exactly the two setups, given each lookup key's price id as Stripe holds it
 * now. Two matching setups get an empty plan. Setups with no mark, another mark, or switched off are left alone.
 *
 * Lists are compared as sets, so the same prices in another order are not a difference. The wrong mode's data stops
 * everything. Two switched-on setups with one mark, a setup whose prices are not all there, or a setup whose price list
 * Stripe did not hand back, is a problem for that setup alone, and no action is planned for it.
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
    const doubled = doubledMark(observed, setup.set);
    if (doubled !== null) {
      problems.push(doubled);
      continue;
    }
    const missing = keysWithoutPrice(setup, priceIdByLookupKey);
    if (missing.length > 0) {
      problems.push(`The ${setup.set} portal setup can't be planned: no price was found for ${missing.join(", ")}.`);
      continue;
    }
    const found = carrying(observed, setup.set)[0];
    if (!found) {
      actions.push({ kind: "create-portal-setup", set: setup.set });
      continue;
    }
    const listed = found.products;
    if (listed === null) {
      problems.push(priceListNotHandedBack(found, setup.set));
      continue;
    }
    const differences = setupDifferences({ ...found, products: listed }, portalSetupParams(setup.set, priceIdByLookupKey));
    if (differences.length > 0) actions.push({ kind: "update-portal-setup", id: found.id, set: setup.set, differences });
    else asExpected += 1;
  }
  return { actions, problems, asExpected };
}

/**
 * The id of the one switched-on setup carrying a set's mark, or null when there is none or more than one. Phase 29's server
 * opens the portal with this id, choosing the set by the price a shaper's plan is on.
 */
export function findPortalSetupId(observed: readonly ObservedPortalSetup[], set: CatalogueSet): string | null {
  const found = carrying(observed, set);
  return found.length === 1 ? found[0].id : null;
}

/** One step of the portal plan as the line a read-only check prints: what is missing or different, never what was done. */
export function describePortalAction(action: PortalAction): string {
  return action.kind === "create-portal-setup"
    ? `missing: portal setup ${action.set}`
    : `differs: portal setup ${action.set} (${action.id}): ${action.differences.join(", ")}`;
}

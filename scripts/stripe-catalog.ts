/**
 * KEEPS THE STRIPE CATALOGUE: the two products (the low and the high tier), their eight prices (four normal, four founders'
 * at half) and the seven Customer Portal setups (manage, and six in which a plan is moved up: move-up-month and
 * move-up-year for a normal price, founders-move-up-month and founders-move-up-year for a founders' price inside the 60
 * days, founders-late-move-up-month and founders-late-move-up-year for one after them), exactly as
 * `lib/billing/stripe-catalog.ts` and `lib/billing/portal-configs.ts` describe them. The app finds each price by its fixed
 * lookup key (`low_month`, `founders_high_year` and so on), never by a pasted price id (Phase 24, D-13).
 *
 * Safe to run again: it reads what Stripe holds first and only makes or repairs what differs, so a second run changes
 * nothing. It never deletes anything in Stripe, and it never edits a price's amount, currency, interval or tax behaviour:
 * Stripe fixes those when a price is made, so in the sandbox a wrong price is replaced by a new one that takes over the
 * lookup key, and the old one is switched off. With a live key it never replaces a price, because shapers may be paying it:
 * a live price that differs stops the run before anything is made or changed. Changing a live price on purpose is later work
 * with a plan of its own.
 *
 * Two old portal setups are retired. `normal` (Phase 24) let a plan be moved to any normal price and charged nothing on the
 * day of a move up. `founders` (Phase 24) listed all four founders' prices, so a shaper opened in it could choose among
 * them, after the 60 days too (retired by Phase 30). Each is switched off wherever it is found switched on, after the
 * setups that take its place are made, and it stays in Stripe. Stripe never lets an account's default setup be switched
 * off, so where an old one is the default it is left on, its plan changes are turned off and nothing else about it is
 * touched.
 *
 * Every run that reaches Stripe ends with a read-back of everything it keeps:
 *   products: <n> of 2 as expected
 *   prices: <n> of 8 as expected
 *   portal setups: <n> of 7 as expected
 * then, for an old default setup with no plan change left in it, one line that is information and not a problem:
 *   left switched on: portal setup normal (<its id>), Stripe's default setup, which can't be switched off; no plan can be changed in it
 * then one plain line for each thing that is missing, different, extra or still to switch off or turn off, and exit 1; or,
 * when nothing differs,
 *   catalogue as expected: 2 products, 8 prices, 7 portal setups; livemode <true|false> on every object
 * and exit 0. A run that makes or repairs prints one line per change first, such as
 *   made portal setup founders-move-up-month
 *   switched off portal setup founders (<its id>)
 *   turned off plan changes in portal setup normal (<its id>), which stays on because it is Stripe's default
 * (or `nothing to change`) and then the same read-back, so it can never report success on a catalogue that does not match.
 * A price nobody asked for under either product is reported and fails the read-back, but is never removed. An old `normal`
 * or `founders` portal setup that is still switched on fails the read-back too, unless it is Stripe's default and no plan
 * can be changed in it, so `--check` cannot pass while an old setup can still move a plan.
 *
 * Every run that reaches Stripe first asks which Stripe account its key belongs to, before it reads anything else, and
 * prints one line straight after the key's own:
 *   account: <the account's id> (<its name>)
 * A live run then goes on only when the founder typed that same id after `--account`, copied from the live Stripe dashboard.
 * With none typed, or another account's, it stops there with exit code 1 (Phase 32, D-08). A test key needs none typed; if one
 * is typed, it must match too.
 *
 * It refuses, with one plain line and before any request is sent, when no key reached it, when the value is not a Stripe
 * secret key, when the key is a live key and `--live` was not given, when `--live` was given with a test key, and when an
 * option is not one it knows or `--account` is not followed by an account's id. The key itself is never printed: only its
 * kind (`sk_test`) and its mode.
 *
 * Commands (nothing in package.json: no npm script; `--no-install` means npx can only ever run the tsx and the Vercel
 * command already on this machine, never download one):
 *
 *   print the catalogue this script keeps; needs no key and sends no request:
 *     npx --no-install tsx scripts/stripe-catalog.ts --describe
 *   make or repair the catalogue in the Stripe sandbox, then read it back:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts
 *   read-only check, changes nothing:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts --check
 *
 * `vercel env run` hands the Development environment's settings to the command after `--`, so the practice key reaches this
 * script as STRIPE_SECRET_KEY in the process environment.
 *
 * THE LIVE RUN (Phase 32, D-03, D-04). Typed by the founder and never by an agent, on the day paid tiers go live, in this
 * project's folder. The live key is never typed and never shown. It comes only from a small file he writes himself, outside
 * the project, named by CATALOG_ENV_FILE; `--live` without that file is refused, and with it no key in the shell is read.
 *
 *   write the file, with the live secret key just copied in Stripe's dashboard:
 *     (umask 077; printf 'STRIPE_SECRET_KEY=%s\n' "$(pbpaste)" > ~/Downloads/stripe-live-key.txt)
 *   look first; it changes nothing:
 *     CATALOG_ENV_FILE=~/Downloads/stripe-live-key.txt npx --no-install tsx scripts/stripe-catalog.ts --live --check --account acct_THE_ID
 *   then the run, the same line without --check:
 *     CATALOG_ENV_FILE=~/Downloads/stripe-live-key.txt npx --no-install tsx scripts/stripe-catalog.ts --live --account acct_THE_ID
 *
 * acct_THE_ID is the live account's own id, read from the live Stripe dashboard; typed as it stands here it is refused.
 *
 * The look at a new live account ends with exit 1, because everything is still missing. The run ends with
 *   catalogue as expected: 2 products, 8 prices, 7 portal setups; livemode true on every object
 *   The key file ~/Downloads/stripe-live-key.txt is deleted.
 * A look deletes the file too when it finds everything as expected, since nothing is left to run. After any other ending the
 * file is left, and the last line is the one that deletes it. Only a file that held that one line and nothing else is ever
 * deleted.
 */

// A type only: it is erased when the script runs, so Stripe's SDK is still loaded only after the key guard has passed.
import type Stripe from "stripe";
import { lstatSync, readFileSync, realpathSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
// Pure and import-free, so the options and the key are judged before Stripe's SDK is loaded or any client is made.
import {
  type CatalogOptions,
  type CatalogueAction,
  type ObservedCatalogue,
  type ObservedPrice,
  type ObservedProduct,
  type StripeKeyMode,
  accountLine,
  accountUse,
  classifyStripeKey,
  describeCatalogueAction,
  dollars,
  isCatalogueLookupKey,
  keyUse,
  LOOKUP_KEYS,
  planCatalogue,
  PRICE_LIST_EXPAND,
  PRICES,
  priceInDollars,
  PRODUCTS,
  readCatalogOptions,
  redactStripeKeys,
  STRIPE_CURRENCY,
  STRIPE_TAX_BEHAVIOR,
  STRIPE_TAX_CODE,
} from "../lib/billing/stripe-catalog";
import {
  type ObservedPortalSetup,
  type PortalAction,
  type PortalSetupParams,
  describePortalAction,
  describePortalSetup,
  observedPortalSetup,
  planPortalSetups,
  PORTAL_SETUPS,
  portalSetupParams,
  portalSetupProblems,
  portalSetupsListParams,
  RETIRED_PORTAL_MARKS,
  retiredSetupNotes,
} from "../lib/billing/portal-configs";
import {
  type KeyFilePlace,
  KEY_FILE_SETTING,
  keyFileEnding,
  keyFromFile,
  LIVE_NEEDS_THE_FILE,
  placeRefusal,
  typedPath,
} from "../lib/billing/catalog-key-file";
import { insideCheckout, stepsBack } from "./build-launch-email";

/** The most rows Stripe hands back in one list. The catalogue is far smaller, so more than one page means a mis-read. */
const PAGE_SIZE = 100;

/** What is said last when a run stops before its first change. */
const NOTHING_CHANGED = "Nothing was changed.";

/** Everything the script keeps in Stripe, as read just now. */
interface StripeState {
  catalogue: ObservedCatalogue;
  portalSetups: ObservedPortalSetup[];
}

/** Stripe's own short code on an error (`resource_missing` and so on), or null when the error carries none. */
function errorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) return null;
  return typeof error.code === "string" ? error.code : null;
}

/** A Stripe price as the plain shape the planner reads. */
function observedPrice(price: Stripe.Price): ObservedPrice {
  return {
    id: price.id,
    lookupKey: price.lookup_key,
    productId: typeof price.product === "string" ? price.product : price.product.id,
    active: price.active,
    currency: price.currency,
    unitAmount: price.unit_amount,
    interval: price.recurring?.interval ?? null,
    intervalCount: price.recurring?.interval_count ?? null,
    type: price.type,
    taxBehavior: price.tax_behavior,
    livemode: price.livemode,
    otherCurrencies: Object.keys(price.currency_options ?? {}).filter((code) => code !== price.currency),
    usageType: price.recurring?.usage_type ?? null,
    billingScheme: price.billing_scheme,
  };
}

/**
 * Reads the two products, every price holding one of the eight lookup keys (switched on or off), every other switched-on
 * price under the two products, and the switched-on portal setups with their price lists. Read-only. Stops when a list is longer than one page,
 * rather than judge a partial catalogue, and when anything Stripe hands back is from the other mode than the key's.
 */
async function readStripe(stripe: Stripe, mode: StripeKeyMode): Promise<StripeState> {
  const products: ObservedProduct[] = [];
  for (const wanted of PRODUCTS) {
    try {
      const found = await stripe.products.retrieve(wanted.id);
      if (typeof found.name !== "string") {
        throw new Error(`Product ${wanted.id} was deleted in Stripe, and Stripe does not hand a deleted product's id out again.`);
      }
      products.push({
        id: found.id,
        name: found.name,
        active: found.active,
        taxCode: typeof found.tax_code === "string" ? found.tax_code : (found.tax_code?.id ?? null),
        livemode: found.livemode,
      });
    } catch (error) {
      // No such product yet: the plan makes it. Anything else is a real failure.
      if (errorCode(error) !== "resource_missing") throw error;
    }
  }

  // A switched-off price still holds its lookup key, so the eight keys are asked for twice: as is, and switched off.
  const pages = [
    await stripe.prices.list({ lookup_keys: [...LOOKUP_KEYS], limit: PAGE_SIZE, expand: [PRICE_LIST_EXPAND] }),
    await stripe.prices.list({ lookup_keys: [...LOOKUP_KEYS], active: false, limit: PAGE_SIZE, expand: [PRICE_LIST_EXPAND] }),
  ];
  // And every switched-on price under each product, to find any that no lookup key claims.
  for (const product of products) {
    pages.push(await stripe.prices.list({ product: product.id, active: true, limit: PAGE_SIZE, expand: [PRICE_LIST_EXPAND] }));
  }
  if (pages.some((page) => page.has_more)) {
    throw new Error(`Stripe holds more than ${PAGE_SIZE} prices under the catalogue's products or lookup keys, so the catalogue was not read whole.`);
  }
  const pricesById = new Map<string, ObservedPrice>();
  for (const page of pages) for (const price of page.data) pricesById.set(price.id, observedPrice(price));
  const prices = [...pricesById.values()];

  // Stripe leaves each setup's price list out of this answer unless it is asked for by name, so it is asked for here.
  const setups = await stripe.billingPortal.configurations.list(portalSetupsListParams(PAGE_SIZE));
  if (setups.has_more) {
    throw new Error(`Stripe holds more than ${PAGE_SIZE} switched-on portal setups, so they were not read whole.`);
  }
  const portalSetups = setups.data.map((found): ObservedPortalSetup => observedPortalSetup(found));

  const live = mode === "live";
  const wrongMode = [
    ...products.map((found) => ({ what: `product ${found.id}`, livemode: found.livemode })),
    ...prices.map((found) => ({ what: `price ${found.id}`, livemode: found.livemode })),
    ...portalSetups.map((found) => ({ what: `portal setup ${found.id}`, livemode: found.livemode })),
  ].find((found) => found.livemode !== live);
  if (wrongMode) {
    throw new Error(`Stripe answered with ${wrongMode.livemode ? "live" : "test"} data for a ${mode} key (${wrongMode.what}). Stopped there.`);
  }

  return { catalogue: { products, prices }, portalSetups };
}

/** Each lookup key's price id as Stripe holds it now: the switched-on price holding the key. */
function priceIds(catalogue: ObservedCatalogue): Map<string, string> {
  const ids = new Map<string, string>();
  for (const price of catalogue.prices) {
    if (price.active && price.lookupKey !== null && isCatalogueLookupKey(price.lookupKey)) ids.set(price.lookupKey, price.id);
  }
  return ids;
}

/**
 * The read-back: three count lines, then the line saying why an old default setup is still on (information only, printed
 * only when no plan can be changed in it), then one plain line for everything missing, different, extra or still to switch
 * off or turn off. True only when Stripe holds exactly the catalogue and no old portal setup can still move a plan.
 * Read-only: it compares and prints, and sends nothing.
 */
function readBack(state: StripeState, mode: StripeKeyMode): boolean {
  const cataloguePlan = planCatalogue(state.catalogue, mode);
  const portalPlan = planPortalSetups(state.portalSetups, priceIds(state.catalogue), mode);
  console.log(`products: ${cataloguePlan.asExpected.products} of ${PRODUCTS.length} as expected`);
  console.log(`prices: ${cataloguePlan.asExpected.prices} of ${PRICES.length} as expected`);
  console.log(`portal setups: ${portalPlan.asExpected} of ${PORTAL_SETUPS.length} as expected`);
  for (const line of retiredSetupNotes(state.portalSetups)) console.log(line);
  const differing = [
    ...cataloguePlan.problems,
    ...cataloguePlan.actions.map(describeCatalogueAction),
    ...cataloguePlan.extras,
    ...portalPlan.problems,
    ...portalPlan.actions.map(describePortalAction),
  ];
  for (const line of differing) console.error(line);
  if (differing.length > 0) return false;
  console.log(
    `catalogue as expected: ${PRODUCTS.length} products, ${PRICES.length} prices, ${PORTAL_SETUPS.length} portal setups; livemode ${mode === "live"} on every object`,
  );
  return true;
}

/** Carries out one step of the catalogue plan and prints one line for it. Never deletes, and never edits a price's amount. */
async function carryOutCatalogueAction(stripe: Stripe, action: CatalogueAction, before: ObservedCatalogue): Promise<void> {
  switch (action.kind) {
    case "create-product":
      await stripe.products.create({ id: action.id, name: action.name, tax_code: action.taxCode });
      console.log(`made product ${action.id} (${action.name})`);
      return;
    case "update-product": {
      const params: Stripe.ProductUpdateParams = {};
      if (action.name !== undefined) params.name = action.name;
      if (action.taxCode !== undefined) params.tax_code = action.taxCode;
      if (action.active !== undefined) params.active = action.active;
      await stripe.products.update(action.id, params);
      if (action.name !== undefined) console.log(`renamed product ${action.id} to ${action.name}`);
      if (action.taxCode !== undefined) console.log(`set tax code ${action.taxCode} on product ${action.id}`);
      if (action.active !== undefined) console.log(`switched on product ${action.id}`);
      return;
    }
    case "create-price": {
      const params: Stripe.PriceCreateParams = {
        product: action.productId,
        currency: STRIPE_CURRENCY,
        unit_amount: action.cents,
        recurring: { interval: action.interval },
        tax_behavior: STRIPE_TAX_BEHAVIOR,
        lookup_key: action.lookupKey,
        nickname: action.lookupKey,
        metadata: { catalogue: action.set, tier: action.tier, interval: action.interval },
      };
      // A replacement takes the lookup key over from the price that holds it, in one step on Stripe's side.
      if (action.replaces !== null) params.transfer_lookup_key = true;
      await stripe.prices.create(params);
      if (action.replaces === null) {
        console.log(`made price ${action.lookupKey} ${priceInDollars(action.cents, action.interval)}`);
      } else {
        const old = before.prices.find((price) => price.id === action.replaces);
        console.log(
          `replaced price ${action.lookupKey} (was ${old?.unitAmount === null || old?.unitAmount === undefined ? "no amount" : dollars(old.unitAmount)}), because the old one was: ${action.differences.join(", ")}`,
        );
      }
      return;
    }
    case "reactivate-price":
      await stripe.prices.update(action.priceId, { active: true });
      console.log(`switched on price ${action.lookupKey}`);
      return;
    case "deactivate-price":
      await stripe.prices.update(action.priceId, { active: false });
      console.log(`switched off price ${action.priceId} (it held ${action.lookupKey} before)`);
      return;
  }
}

/**
 * One portal setup's parameters, written out name by name against the SDK's own type, so the type check proves that every
 * name sent is one Stripe knows. The same parameters make a setup and repair one. A setup where a plan can't be changed
 * sends that feature switched off and nothing else about it; one that states no question on cancelling leaves that name
 * out. No setup states a change that waits for a period's end: none lists a move down or another period.
 */
function portalParamsForStripe(params: PortalSetupParams): Stripe.BillingPortal.ConfigurationCreateParams {
  const update = params.features.subscription_update;
  const cancel = params.features.subscription_cancel;

  let subscriptionUpdate: Stripe.BillingPortal.ConfigurationCreateParams.Features.SubscriptionUpdate = { enabled: false };
  if (update.enabled) {
    subscriptionUpdate = {
      enabled: true,
      default_allowed_updates: update.default_allowed_updates,
      products: update.products.map((entry) => ({ product: entry.product, prices: entry.prices })),
      proration_behavior: update.proration_behavior,
    };
  }

  let subscriptionCancel: Stripe.BillingPortal.ConfigurationCreateParams.Features.SubscriptionCancel = { enabled: false };
  if (cancel.enabled) {
    subscriptionCancel = { enabled: true, mode: cancel.mode };
    if (cancel.cancellation_reason !== undefined) {
      subscriptionCancel.cancellation_reason = {
        enabled: cancel.cancellation_reason.enabled,
        options: cancel.cancellation_reason.options,
      };
    }
  }

  return {
    name: params.name,
    metadata: params.metadata,
    business_profile: {
      headline: params.business_profile.headline,
      privacy_policy_url: params.business_profile.privacy_policy_url,
      terms_of_service_url: params.business_profile.terms_of_service_url,
    },
    default_return_url: params.default_return_url,
    login_page: { enabled: params.login_page.enabled },
    features: {
      customer_update: { enabled: params.features.customer_update.enabled },
      subscription_update: subscriptionUpdate,
      subscription_cancel: subscriptionCancel,
      payment_method_update: { enabled: params.features.payment_method_update.enabled },
      invoice_history: { enabled: params.features.invoice_history.enabled },
    },
  };
}

/**
 * Carries out one step of the portal plan and prints one line for it. A retired setup is switched off, which stops it
 * being opened and keeps it in Stripe: nothing here deletes a setup. Stripe's default setup can't be switched off, so only
 * its plan changes are turned off: the request names that one feature, and Stripe leaves the rest as it was.
 */
async function carryOutPortalAction(stripe: Stripe, action: PortalAction, ids: ReadonlyMap<string, string>): Promise<void> {
  switch (action.kind) {
    case "create-portal-setup":
      await stripe.billingPortal.configurations.create(portalParamsForStripe(portalSetupParams(action.name, ids)));
      console.log(`made portal setup ${action.name}`);
      return;
    case "update-portal-setup":
      await stripe.billingPortal.configurations.update(action.id, portalParamsForStripe(portalSetupParams(action.name, ids)));
      console.log(`updated portal setup ${action.name}: ${action.differences.join(", ")}`);
      return;
    case "switch-off-portal-setup":
      await stripe.billingPortal.configurations.update(action.id, { active: false });
      console.log(`switched off portal setup ${action.mark} (${action.id})`);
      return;
    case "turn-off-plan-changes":
      await stripe.billingPortal.configurations.update(action.id, { features: { subscription_update: { enabled: false } } });
      console.log(`turned off plan changes in portal setup ${action.mark} (${action.id}), which stays on because it is Stripe's default`);
      return;
  }
}

/** The real Stripe. Its SDK is loaded only here, after the key was judged. No API version is passed: the one it pins is the contract. */
async function realStripe(key: string): Promise<Stripe> {
  const { default: Stripe } = await import("stripe");
  return new Stripe(key);
}

/** The command's settings, by name. */
type Settings = Readonly<Record<string, string | undefined>>;

/** The founder's key file, once it has been read as one: its full path and the text it held. */
interface KeyFile {
  path: string;
  text: string;
}

/** What is at a place the founder typed. Only looks: nothing is opened. A link is seen as a link, not as what it points at. */
function placeOf(typed: string): KeyFilePlace {
  const found = lstatSync(resolve(typed), { throwIfNoEntry: false });
  return {
    stepsBack: stepsBack(typed),
    insideCheckout: insideCheckout(typed),
    there: found !== undefined,
    plainFile: found?.isFile() ?? false,
  };
}

/**
 * Where this run's key comes from: the founder's key file when he names one, and then nothing in the shell is looked at;
 * otherwise the one setting in the process environment. A live run is refused without the file, before any key is read.
 */
function keyForRun(live: boolean, settings: Settings): { key: string | undefined; file: KeyFile | null } | { refused: string } {
  const typed = settings[KEY_FILE_SETTING];
  if (typed === undefined || typed === "") {
    return live ? { refused: LIVE_NEEDS_THE_FILE } : { key: settings.STRIPE_SECRET_KEY, file: null };
  }
  const wrongPlace = placeRefusal(placeOf(typed));
  if (wrongPlace !== null) return { refused: wrongPlace };
  const path = resolve(typed);
  const text = readFileSync(path, "utf8");
  const read = keyFromFile(text);
  return read.status === "refused" ? { refused: read.reason } : { key: read.key, file: { path, text } };
}

/**
 * The key file after the run: deleted when a live run ended as expected, and otherwise left, with the line that deletes it.
 * It is looked at once more first, so only the very file that was read as a key file is ever deleted. Answers the exit code.
 */
function settleKeyFile(file: KeyFile, key: string, code: 0 | 1, home: string | undefined): 0 | 1 {
  const verdict = classifyStripeKey(key);
  const ending = keyFileEnding(verdict.status === "ok" ? verdict.mode : "test", code === 0);
  const shown = typedPath(file.path, home);
  if (ending === "leave and say how") console.log(`The key file is still there for the next run. To delete it: rm ${shown}`);
  if (ending !== "delete") return code;
  try {
    if (readFileSync(file.path, "utf8") !== file.text) throw new Error("it was changed during the run");
    unlinkSync(file.path);
  } catch {
    console.error(`The key file could not be deleted. Delete it yourself: rm ${shown}`);
    return 1;
  }
  console.log(`The key file ${shown} is deleted.`);
  return code;
}

/** The run itself, up to its exit code: 0 when all is as expected, 1 for a refusal or anything missing or different. */
async function runCatalogue(
  options: CatalogOptions & { status: "ok" },
  key: string | undefined,
  stripeFor: (key: string) => Promise<Stripe>,
): Promise<0 | 1> {
  if (options.describe) {
    for (const product of PRODUCTS) {
      console.log(`product ${product.id}: ${product.name}, tax code ${STRIPE_TAX_CODE}`);
    }
    for (const price of PRICES) {
      console.log(
        `price ${price.lookupKey}: ${price.productId}, ${priceInDollars(price.cents, price.interval)}, tax ${STRIPE_TAX_BEHAVIOR}, ${price.set}`,
      );
    }
    for (const setup of PORTAL_SETUPS) console.log(describePortalSetup(setup));
    for (const mark of RETIRED_PORTAL_MARKS) {
      console.log(
        `old portal setup ${mark}: switched off wherever it is still switched on, never deleted; where it is Stripe's default it can't be switched off, so its plan changes are turned off instead`,
      );
    }
    // Loading the SDK here proves it loads with no key; the two figures are the SDK's own.
    const { default: Stripe } = await import("stripe");
    console.log(`stripe sdk ${Stripe.PACKAGE_VERSION}, api ${Stripe.API_VERSION}`);
    return 0;
  }

  const verdict = classifyStripeKey(key);
  if (verdict.status === "refused" || typeof key !== "string") {
    console.error(verdict.status === "refused" ? verdict.reason : "No STRIPE_SECRET_KEY reached this script.");
    return 1;
  }
  const use = keyUse(verdict.mode, options.live);
  if (use.status === "refused") {
    console.error(use.reason);
    return 1;
  }
  console.log(`key: ${verdict.keyClass} (${verdict.mode} mode)`);
  const live = verdict.mode === "live";

  const stripe = await stripeFor(key);
  const mode = verdict.mode;

  // The first request of every run, and before any other: whose account this is. Nothing more is asked in the wrong one.
  const account = await stripe.accounts.retrieveCurrent();
  console.log(accountLine(account.id, account.settings?.dashboard.display_name || account.business_profile?.name));
  const place = accountUse(mode, options.account, account.id);
  if (place.status === "refused") {
    console.error(place.reason);
    return 1;
  }

  if (options.check) {
    // Read-only: nothing below this line in this branch makes or changes anything in Stripe.
    if (live) console.log("LIVE MODE: reading the real catalogue; nothing is changed");
    return readBack(await readStripe(stripe, mode), mode) ? 0 : 1;
  }

  if (live) console.log("LIVE MODE: this makes real products and prices");
  const before = await readStripe(stripe, mode);
  const cataloguePlan = planCatalogue(before.catalogue, mode);
  const stops = [...cataloguePlan.problems, ...portalSetupProblems(before.portalSetups, mode)];
  if (stops.length > 0) {
    for (const line of stops) console.error(line);
    if (!stops.at(-1)?.endsWith(NOTHING_CHANGED)) console.error(NOTHING_CHANGED);
    return 1;
  }

  // Products, then prices made or switched on, then old prices switched off: the planner's own order.
  for (const action of cataloguePlan.actions) await carryOutCatalogueAction(stripe, action, before.catalogue);

  // The portal setups list price ids, so they are planned against the prices as they are now. The seven are made or
  // repaired first; an old setup is dealt with last, so there is never a moment with nothing to open.
  const between = cataloguePlan.actions.length > 0 ? await readStripe(stripe, mode) : before;
  const ids = priceIds(between.catalogue);
  const portalPlan = planPortalSetups(between.portalSetups, ids, mode);
  for (const action of portalPlan.actions) await carryOutPortalAction(stripe, action, ids);

  if (cataloguePlan.actions.length === 0 && portalPlan.actions.length === 0) console.log("nothing to change");

  // The same read-back as --check, from a fresh read, decides how the run ends.
  return readBack(await readStripe(stripe, mode), mode) ? 0 : 1;
}

/** Stripe's SDK marks an error for a key it does not accept with this type. */
function isAuthenticationError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "type" in error && error.type === "StripeAuthenticationError";
}

/** Says why a run could not finish, with anything shaped like a key taken out. */
function sayFailure(error: unknown): 1 {
  if (isAuthenticationError(error)) {
    console.error("Stripe did not accept this key (it may have been rolled or copied short). Nothing was changed.");
  } else {
    console.error(`Could not finish: ${redactStripeKeys(error instanceof Error ? error.message : String(error))}`);
  }
  return 1;
}

/** The whole command, with its settings and its way to Stripe handed in: it prints its lines and answers its exit code. */
export async function catalogueCommand(
  args: readonly string[],
  settings: Settings,
  stripeFor: (key: string) => Promise<Stripe> = realStripe,
): Promise<0 | 1> {
  try {
    const options = readCatalogOptions(args);
    if (options.status === "refused") {
      console.error(options.reason);
      return 1;
    }
    // Describing the catalogue uses no key, so none is looked for.
    const found = options.describe ? { key: undefined, file: null } : keyForRun(options.live, settings);
    if ("refused" in found) {
      console.error(found.refused);
      return 1;
    }
    // However the run ends, also in a failure, the key file is settled after its last line.
    const code = await runCatalogue(options, found.key, stripeFor).catch(sayFailure);
    return found.file === null || found.key === undefined ? code : settleKeyFile(found.file, found.key, code, settings.HOME);
  } catch (error) {
    return sayFailure(error);
  }
}

// Only when it is run as a script: a test that reads this file must never reach Stripe.
if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  void catalogueCommand(process.argv.slice(2), process.env).then((code) => {
    process.exitCode = code;
  });
}

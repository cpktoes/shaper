/**
 * The Phase 24 test checkouts, as data: four test buyers, the two ways a test checkout is made, the commands the sandbox
 * test tool (`scripts/stripe-test-checkout.ts`) understands, and the sums it reads back from a finished checkout.
 *
 * Phase 29 added what its own sandbox sitting needs: a portal link for each of the portal setups, opening on the
 * portal's own page, straight on a new card, straight on cancelling, or straight on confirming a move up; a command that
 * makes Stripe bill a plan today, with the rule for which of two ways it does so (`chooseRenew`); and a fuller read-back of
 * a plan, its last bill and that bill's charges. Phase 30 made the setups seven (manage, and six a plan is moved up in),
 * and a link for either of the two retired ones is refused by name.
 *
 * The four cases are the ones on the founder's checklist: a buyer in California, one in the United Kingdom, one in Germany,
 * and an early user who buys in the free month at the founders' price. Every buyer is an example.com address with a
 * public business address, so no real person's details are ever written into Stripe.
 *
 * The early-user case is bought the way the app sells a plan in the free month (Phase 30, D-24): a card today, $0.00 due
 * today, and the first payment set for a moment a chosen number of minutes ahead, with nothing charged for the time before
 * it. The app sets that moment at the free month's end; the tool sets it a few hours ahead, so a sitting can watch the
 * first payment the same afternoon. The other three cases are charged at the purchase, as a plan bought outside the free
 * month is.
 *
 * A test checkout is made one of two ways (D-21). `managed` is the real thing: Stripe Managed Payments, where Stripe is the
 * seller and works out the tax itself. `stand-in` is Stripe Tax on an ordinary checkout, used only when the sandbox cannot
 * run Managed Payments yet, and labelled as a stand-in everywhere it appears. The two can never be the same request: the
 * stand-in sends a parameter Managed Payments refuses.
 *
 * No test checkout ever carries a trial. An early user's free month is granted by the app, not by Stripe (D-10), and a
 * first payment that waits is a billing date set ahead, never a trial.
 *
 * "Founders" here means the founders' price, never the site's owner (`lib/founder.ts`).
 *
 * Pure on purpose: it imports only the price list beside it, plus the tier table for the tiers' names, and no part of
 * Stripe's SDK. The script hands these plain objects to the SDK, where the type check proves every name.
 */

import {
  type CataloguePrice,
  type CatalogueSet,
  dollars,
  isCatalogueLookupKey,
  isFoundersLookupKey,
  LOOKUP_KEYS,
  PRICES,
  repeatedBack,
  STRIPE_TAX_BEHAVIOR,
  STRIPE_TAX_CODE,
} from "./stripe-catalog";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";

// ---------------------------------------------------------------------------------------------------------------------------
// The four test cases
// ---------------------------------------------------------------------------------------------------------------------------

/** The two ways a test checkout is made: Managed Payments, or the Stripe Tax stand-in. */
export type CheckoutPath = "managed" | "stand-in";

/** The two paths. `managed` is the default; `stand-in` is only ever chosen by name. */
export const CHECKOUT_PATHS: readonly CheckoutPath[] = ["managed", "stand-in"];

/** The four cases' short names, as typed after `open`. */
export type TestCaseId = "ca" | "uk" | "eu" | "founders";

/** One test checkout: who buys, what, with which test card, from where, and what should happen. */
export interface TestCase {
  id: TestCaseId;
  /** The letter the founder's checklist gives the link: A to D. */
  letter: string;
  /** The price bought, by its lookup key. */
  lookupKey: string;
  /** The price in plain words. */
  label: string;
  /** The buyer's email. Always an example.com address. */
  email: string;
  /** Stripe's test card for this case, digits only. */
  cardNumber: string;
  /** The buyer's country as the checkout page's own list names it. */
  buyerCountry: string;
  /** The billing address typed into the checkout. `country` is the two-letter code Stripe reports back. */
  address: { line1: string; city: string; state: string | null; postalCode: string; country: string };
  /** What the founder should see, in plain words. */
  expect: string;
}

/** A public business address in San Francisco, standing in for "a buyer in California" and "a seller in California". */
const SAN_FRANCISCO = { line1: "510 Townsend St", city: "San Francisco", state: "CA", postalCode: "94103", country: "US" };

/** The catalogue's price for a lookup key. A key the catalogue does not hold stops the module loading, so no case can quote a price that is not sold. */
function cataloguePrice(lookupKey: string): CataloguePrice {
  const found = PRICES.find((price) => price.lookupKey === lookupKey);
  if (!found) throw new Error(`no catalogue price holds the lookup key ${lookupKey}`);
  return found;
}

/**
 * A case's price in plain words, built so that no tier name and no amount is typed here (Phase 27, D-02): the tier's name
 * from the tier table, monthly or yearly from the price's own interval, and the amount in dollars from the catalogue. A
 * founders' price leads with the word Founders'.
 */
function testCaseLabel(lookupKey: string): string {
  const price = cataloguePrice(lookupKey);
  const lead = price.set === "founders" ? "Founders' " : "";
  const period = price.interval === "year" ? "yearly" : "monthly";
  return `${lead}${TIER_NAMES[price.tier]} ${period}, ${dollars(price.cents)}`;
}

/** The four cases, A to D. They are printed for the founder and must agree with his checklist. */
export const TEST_CASES: readonly TestCase[] = [
  {
    id: "ca",
    letter: "A",
    lookupKey: "low_month",
    label: testCaseLabel("low_month"),
    email: "shaper-ca@example.com",
    cardNumber: "4242424242424242",
    buyerCountry: "United States",
    address: { ...SAN_FRANCISCO },
    expect: "tax $0.00 today (California taxes this software from 2027-01-01)",
  },
  {
    id: "uk",
    letter: "B",
    lookupKey: "low_year",
    label: testCaseLabel("low_year"),
    email: "shaper-uk@example.com",
    cardNumber: "4000002760003184",
    buyerCountry: "United Kingdom",
    address: { line1: "10 Downing Street", city: "London", state: null, postalCode: "SW1A 2AA", country: "GB" },
    expect: "VAT 20% added, and the bank's extra check",
  },
  {
    id: "eu",
    letter: "C",
    lookupKey: "high_month",
    label: testCaseLabel("high_month"),
    email: "shaper-de@example.com",
    cardNumber: "4000000000003220",
    buyerCountry: "Germany",
    address: { line1: "Unter den Linden 77", city: "Berlin", state: null, postalCode: "10117", country: "DE" },
    expect: "German VAT added (19% expected; the figure read back is the record), and the bank's extra check",
  },
  {
    id: "founders",
    letter: "D",
    lookupKey: "founders_low_month",
    label: testCaseLabel("founders_low_month"),
    email: "founding-shaper@example.com",
    cardNumber: "4242424242424242",
    buyerCountry: "United States",
    address: { ...SAN_FRANCISCO },
    expect: `Stripe's page should say $0.00 due today, then ${dollars(cataloguePrice("founders_low_month").cents)} starting on the first payment's date (D-24)`,
  },
];

/**
 * The early-user case: the one test checkout bought as the app sells a plan in the free month (D-24). It is never built
 * without the moment of its first payment, and no other case is ever built with one.
 */
export const EARLY_USER_CASE: TestCaseId = "founders";

/** How many minutes ahead the early-user case's first payment is set when no number is typed. */
export const DEFAULT_FIRST_PAYMENT_MINUTES = 200;

/**
 * The fewest minutes ahead it may be set: five more than the two hours inside which the app charges a plan at once
 * (`FIRST_PAYMENT_LEAD_MS` in `first-payment.ts`; this file may not read it, so its test holds the two together). Two
 * hours ahead is also the only lead Stripe's sandbox was seen to accept.
 */
export const LEAST_FIRST_PAYMENT_MINUTES = 125;

/** The most: 27 days, which is inside a monthly plan's first period in every month. Stripe takes no first payment beyond it. */
export const MOST_FIRST_PAYMENT_MINUTES = 27 * 24 * 60;

/** True for a whole number of minutes the early-user case's first payment may be set ahead by. */
function isFirstPaymentMinutes(minutes: unknown): minutes is number {
  return typeof minutes === "number" && Number.isInteger(minutes) && minutes >= LEAST_FIRST_PAYMENT_MINUTES && minutes <= MOST_FIRST_PAYMENT_MINUTES;
}

/**
 * The moment the early-user case's first payment is set for: the tool's own clock, in milliseconds, and the minutes
 * asked for. The script rounds it up to the whole second with the app's own `firstPaymentSeconds` before it is sent.
 */
export function firstPaymentMomentIn(clockMs: number, minutes: number): Date {
  if (typeof clockMs !== "number" || !Number.isFinite(clockMs)) throw new Error("The tool's clock did not give a real time, so no first payment can be set from it.");
  if (!isFirstPaymentMinutes(minutes)) {
    throw new Error(`A first payment is set a whole number of minutes ahead, from ${LEAST_FIRST_PAYMENT_MINUTES} to ${MOST_FIRST_PAYMENT_MINUTES}.`);
  }
  return new Date(clockMs + minutes * 60 * 1000);
}

/**
 * What the tool prints under an opened early-user checkout: when the first payment is set for and how far ahead, and
 * what Stripe's page should say with that date. `when` writes a moment Stripe counts in seconds. Nothing for a case
 * that is charged at the purchase.
 */
export function firstPaymentLines(testCase: TestCase, anchorSeconds: number | null, minutes: number | null, when: (seconds: number) => string): string[] {
  if (testCase.id !== EARLY_USER_CASE || anchorSeconds === null || minutes === null) return [];
  return [
    `first payment set for: ${when(anchorSeconds)}, ${minutes} minutes ahead`,
    `Stripe's page should say: $0.00 due today, then ${dollars(cataloguePrice(testCase.lookupKey).cents)} starting on that date`,
    "no trial is sent, and nothing is charged for the time before the first payment",
  ];
}

/**
 * A case's billing address on one line, written the way the founder's checklist writes it, country spelled out: the state
 * before the postcode for the United States, the postcode before the town for Germany.
 */
export function testCaseAddressLine(testCase: TestCase): string {
  const { line1, city, state, postalCode, country } = testCase.address;
  if (country === "DE") return `${line1}, ${postalCode} ${city}, ${testCase.buyerCountry}`;
  if (state !== null) return `${line1}, ${city}, ${state} ${postalCode}, ${testCase.buyerCountry}`;
  return `${line1}, ${city}, ${postalCode}, ${testCase.buyerCountry}`;
}

/** A card number in groups of four, the way the checklist prints it and the checkout page shows it. */
export function cardInGroups(cardNumber: string): string {
  return cardNumber.replace(/(.{4})(?=.)/g, "$1 ");
}

/** What goes with every test card. */
export const TEST_CARD_NOTE = "For every card: any future expiry such as 12/34, CVC 123 and the name Test Shaper.";

/** Where a paid test checkout lands: the site's own home page, which ignores the query, so it is harmless and familiar. */
export const TEST_SUCCESS_URL = "https://www.shaperassistant.com/?stripe-test=paid";

/** Where a test checkout that was backed out of lands. */
export const TEST_CANCEL_URL = "https://www.shaperassistant.com/?stripe-test=cancelled";

/** Where the test Customer Portal's "back" link lands. */
export const TEST_PORTAL_RETURN_URL = "https://www.shaperassistant.com/?stripe-test=portal";

// ---------------------------------------------------------------------------------------------------------------------------
// The two ways to check out
// ---------------------------------------------------------------------------------------------------------------------------

/**
 * The sixteen checkout parameters Stripe says must be taken off a subscription checkout before Managed Payments is switched
 * on, as dotted paths. A Managed Payments checkout must carry none of them.
 */
export const MANAGED_PAYMENTS_UNSUPPORTED_PARAMS: readonly string[] = [
  "adaptive_pricing",
  "automatic_tax",
  "tax_id_collection",
  "subscription_data.default_tax_rates",
  "payment_method_configuration",
  "payment_method_types",
  "customer_update.name",
  "customer_update.address",
  "shipping_address_collection",
  "shipping_options",
  "subscription_data.application_fee_percent",
  "subscription_data.on_behalf_of",
  "subscription_data.transfer_data",
  "custom_text.submit.message",
  "subscription_data.invoice_settings",
  "invoice_creation",
];

/** True when an object holds a value at a dotted path. A value of false, null or an empty list still counts: it was sent. */
function holdsPath(value: unknown, path: string): boolean {
  let at: unknown = value;
  for (const name of path.split(".")) {
    if (typeof at !== "object" || at === null || !Object.prototype.hasOwnProperty.call(at, name)) return false;
    at = (at as Record<string, unknown>)[name];
  }
  return at !== undefined;
}

/** Which of the sixteen refused parameters an object carries, in the list's own order. Empty for anything that is not an object. */
export function refusedParamsIn(params: unknown): string[] {
  return MANAGED_PAYMENTS_UNSUPPORTED_PARAMS.filter((path) => holdsPath(params, path));
}

/**
 * The parameters Stripe's pages neither allow nor refuse under Managed Payments. Phase 29 needs them to tie a sale to an
 * account, so the test sends them, and when Stripe refuses one the tool drops it, tries again and records which it was.
 */
export const OPTIONAL_CHECKOUT_PARAMS: readonly string[] = [
  "client_reference_id",
  "metadata",
  "subscription_data.metadata",
  "customer_email",
  "customer",
];

/** Which of the optional parameters an object carries, in the list's own order. */
export function optionalParamsIn(params: unknown): string[] {
  return OPTIONAL_CHECKOUT_PARAMS.filter((path) => holdsPath(params, path));
}

/** The mark every test checkout and test plan carries: `shaper_test` set to the case's short name. */
export const TEST_MARK_KEY = "shaper_test";

/** What the tool sends to Stripe to make one test checkout. Every name here is one of Stripe's own parameter names. */
export interface TestCheckoutParams {
  mode: "subscription";
  line_items: { price: string; quantity: number }[];
  success_url: string;
  cancel_url: string;
  managed_payments?: { enabled: boolean };
  automatic_tax?: { enabled: boolean };
  billing_address_collection?: "required";
  client_reference_id?: string;
  metadata?: Record<string, string>;
  /**
   * The plan's own part: the mark naming the case, and, for the early-user case alone, the moment of its first payment
   * in whole seconds with no part-charge for the time before it. These are the two settings the app sends (D-24).
   */
  subscription_data?: { metadata?: Record<string, string>; billing_cycle_anchor?: number; proration_behavior?: "none" };
  customer?: string;
  customer_email?: string;
}

/**
 * The parameters for one test checkout.
 *
 * Both paths send a subscription for one item at the given price, and where to land afterwards. `managed` adds Managed
 * Payments. `stand-in` adds automatic tax and a required billing address instead. On top of that come the optional
 * parameters: a reference and a mark naming the case, and either the customer made beforehand or the case's email, never
 * both. Anything named in `drop` is left out, and only an optional parameter can be dropped.
 *
 * The early-user case also carries the moment of its first payment (`firstPaymentSeconds`, in the whole seconds Stripe
 * counts in) and no part-charge for the time before it, on either path, exactly as the app sends them for a plan bought
 * in the free month (D-24). Neither is optional, so neither can be dropped. That case is never built without the
 * moment, because it would then be a plan charged at once in the free month, and no other case is built with one.
 *
 * Nothing else is ever added: no trial, no discount, no tax id collection.
 */
export function buildTestCheckoutParams(input: {
  testCase: TestCase;
  path: CheckoutPath;
  priceId: string;
  customerId?: string | null;
  drop?: readonly string[];
  firstPaymentSeconds?: number | null;
}): TestCheckoutParams {
  const { testCase, path, priceId } = input;
  const customerId = input.customerId ?? null;
  const drop = input.drop ?? [];
  const firstPayment = input.firstPaymentSeconds ?? null;

  if (typeof priceId !== "string" || !/^price_[A-Za-z0-9]+$/.test(priceId)) {
    throw new Error("A test checkout needs the price id Stripe holds for the case's lookup key; what was given is not a price id.");
  }
  if (customerId !== null && !/^cus_[A-Za-z0-9]+$/.test(customerId)) {
    throw new Error("What was given as the customer made beforehand is not a customer id.");
  }
  if (drop.some((name) => !OPTIONAL_CHECKOUT_PARAMS.includes(name))) {
    throw new Error(`Only the optional checkout parameters can be left out (${OPTIONAL_CHECKOUT_PARAMS.join(", ")}).`);
  }
  if (testCase.id === EARLY_USER_CASE) {
    if (firstPayment === null) {
      throw new Error("The early-user case needs the moment of its first payment: without it the plan would be charged at once in the free month.");
    }
    // A moment in milliseconds is about a thousand times a moment in seconds, so it is told apart by its size.
    if (!Number.isInteger(firstPayment) || firstPayment <= 0 || firstPayment >= 100_000_000_000) {
      throw new Error("A first payment's moment is sent in whole seconds, as Stripe counts them; what was given is not that.");
    }
  } else if (firstPayment !== null) {
    throw new Error("Only the early-user case takes the moment of a first payment; every other case is charged at the purchase.");
  }
  const kept = (name: string) => !drop.includes(name);

  const params: TestCheckoutParams = {
    mode: "subscription",
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: TEST_SUCCESS_URL,
    cancel_url: TEST_CANCEL_URL,
  };

  if (path === "managed") {
    params.managed_payments = { enabled: true };
  } else if (path === "stand-in") {
    params.automatic_tax = { enabled: true };
    params.billing_address_collection = "required";
  } else {
    throw new Error(`A test checkout's path is one of ${CHECKOUT_PATHS.join(", ")}.`);
  }

  if (kept("client_reference_id")) params.client_reference_id = `phase24-${testCase.id}`;
  if (kept("metadata")) params.metadata = { [TEST_MARK_KEY]: testCase.id };
  if (kept("subscription_data.metadata")) params.subscription_data = { metadata: { [TEST_MARK_KEY]: testCase.id } };
  // The first payment waits (D-24): the plan's billing date is set ahead and nothing is charged for the time before it.
  if (firstPayment !== null) params.subscription_data = { ...params.subscription_data, billing_cycle_anchor: firstPayment, proration_behavior: "none" };
  // Stripe takes a customer or an email, never both. A customer that was dropped falls back to the email.
  if (customerId !== null && kept("customer")) params.customer = customerId;
  else if (kept("customer_email")) params.customer_email = testCase.email;

  return params;
}

/**
 * What to do when Stripe refuses to make a test checkout:
 *
 * - `drop`: the refusal names one of the optional parameters still being sent. Leave that one out and try again.
 * - `managed-payments`: Stripe refused Managed Payments itself, so the sandbox cannot run it. Nothing is retried; the tool
 *   says so and the stand-in path is the way on (D-21).
 * - `other`: anything else. It is not retried.
 */
export type CheckoutRefusal = { kind: "drop"; param: string } | { kind: "managed-payments" } | { kind: "other" };

/** Stripe names a refused parameter with square brackets (`subscription_data[metadata]`); the lists here use dots. */
function dottedParam(param: string): string {
  return param.replace(/\[([^\]]*)\]/g, ".$1");
}

/** True when one dotted name is the other or sits inside it. */
function sameOrInside(inner: string, outer: string): boolean {
  return inner === outer || inner.startsWith(`${outer}.`);
}

/**
 * Reads Stripe's refusal of a test checkout. `param` and `message` are Stripe's own, as found on the error; `sent` is the
 * optional parameters the refused request carried.
 *
 * An optional parameter is looked for first, so a refusal such as "customer_email is not supported with Managed Payments"
 * drops the email rather than giving up on Managed Payments. Only a parameter that was sent can be dropped, so each is
 * dropped at most once and the retries always end. The stand-in path never answers `managed-payments`.
 */
export function classifyCheckoutRefusal(input: {
  path: CheckoutPath;
  param: unknown;
  message: unknown;
  sent: readonly string[];
}): CheckoutRefusal {
  const named = typeof input.param === "string" ? dottedParam(input.param) : null;
  if (named !== null) {
    const optional = OPTIONAL_CHECKOUT_PARAMS.find(
      (known) => input.sent.includes(known) && (sameOrInside(named, known) || sameOrInside(known, named)),
    );
    if (optional !== undefined) return { kind: "drop", param: optional };
  }
  if (input.path === "managed") {
    if (named !== null && sameOrInside(named, "managed_payments")) return { kind: "managed-payments" };
    if (typeof input.message === "string" && /managed[\s_]payments/i.test(input.message)) return { kind: "managed-payments" };
  }
  return { kind: "other" };
}

// ---------------------------------------------------------------------------------------------------------------------------
// The tool's commands
// ---------------------------------------------------------------------------------------------------------------------------

/** The eight commands the test tool knows. */
export const TEST_COMMANDS: readonly string[] = ["cases", "open", "read", "portal", "subscription", "renew", "events", "tax-stand-in"];

/**
 * The portal setups the tool can open, by the names `lib/billing/portal-configs.ts` gives them. They are typed here as well
 * because this file may read only the price list and the tier table; its test holds this list to that file's own, name
 * for name.
 */
export type TestPortalSetup =
  | "manage"
  | "move-up-month"
  | "move-up-year"
  | "founders-move-up-month"
  | "founders-move-up-year"
  | "founders-late-move-up-month"
  | "founders-late-move-up-year";

/** The seven setups, in the catalogue script's own order. */
export const TEST_PORTAL_SETUPS: readonly TestPortalSetup[] = [
  "manage",
  "move-up-month",
  "move-up-year",
  "founders-move-up-month",
  "founders-move-up-year",
  "founders-late-move-up-month",
  "founders-late-move-up-year",
];

/** The six setups a plan is moved up in. Only these take `--to`, and none of them takes `--flow`. */
const MOVE_UP_TEST_SETUPS: readonly TestPortalSetup[] = TEST_PORTAL_SETUPS.filter((setup) => setup !== "manage");

/** The setups `--flow` works with: every setup that is not a move-up one, which is manage alone. */
const FLOW_TEST_SETUPS: readonly TestPortalSetup[] = TEST_PORTAL_SETUPS.filter((setup) => !MOVE_UP_TEST_SETUPS.includes(setup));

/**
 * The two portal setups Phase 24 made that are switched off now, each with the setups that took its place. `normal`
 * listed every normal price; `founders` listed all four founders' prices, so a shaper could choose among them (retired
 * by Phase 30). Asking for either is refused by name: no link is ever made for a retired setup.
 */
export const RETIRED_TEST_SETUPS: Readonly<Record<string, readonly TestPortalSetup[]>> = {
  normal: ["manage", "move-up-month", "move-up-year"],
  founders: ["manage", "founders-move-up-month", "founders-move-up-year", "founders-late-move-up-month", "founders-late-move-up-year"],
};

/** What a portal link opens on: the portal's own page, straight on a new card, or straight on cancelling the plan. */
export type PortalFlow = "home" | "card" | "cancel";

/** The three. `home` is what a link opens on when no `--flow` is given. */
export const PORTAL_FLOWS: readonly PortalFlow[] = ["home", "card", "cancel"];

/** What the tool was asked to do, or why it refuses before doing anything. */
export type TestCommand =
  | { status: "ok"; command: "cases" }
  /** `firstPaymentInMinutes` is how far ahead the early-user case's first payment is set; null for every other case. */
  | { status: "ok"; command: "open"; testCase: TestCase; path: CheckoutPath; firstPaymentInMinutes: number | null }
  | { status: "ok"; command: "read"; sessionId: string }
  | { status: "ok"; command: "portal"; customerId: string; setup: TestPortalSetup; flow: PortalFlow; to: string | null }
  | { status: "ok"; command: "subscription"; customerId: string }
  | { status: "ok"; command: "renew"; customerId: string }
  | { status: "ok"; command: "events"; minutes: number }
  | { status: "ok"; command: "tax-stand-in" }
  | { status: "refused"; reason: string };

/** How far back `events` looks when no number is given, and the most it will look back: a day. */
const DEFAULT_EVENT_MINUTES = 60;
const MOST_EVENT_MINUTES = 1440;

/** How each command is typed. */
const USAGE: Readonly<Record<string, string>> = {
  cases: "cases",
  open: "open <case> [--path managed|stand-in] [--first-payment-in <minutes>]",
  read: "read <session id>",
  portal: `portal <customer id> <${TEST_PORTAL_SETUPS.join("|")}> [--to <lookup key> | --flow card|cancel]`,
  subscription: "subscription <customer id>",
  renew: "renew <customer id>",
  events: "events [--minutes <n>]",
  "tax-stand-in": "tax-stand-in",
};

/** The options each command takes, where it takes any, and what must follow each. */
const OPTIONS_OF: Readonly<Record<string, readonly { name: string; needs: string }[] | undefined>> = {
  open: [
    { name: "--path", needs: "managed or stand-in" },
    { name: "--first-payment-in", needs: `a whole number of minutes from ${LEAST_FIRST_PAYMENT_MINUTES} to ${MOST_FIRST_PAYMENT_MINUTES}` },
  ],
  portal: [
    { name: "--to", needs: `a lookup key (one of ${LOOKUP_KEYS.join(", ")})` },
    { name: "--flow", needs: "card or cancel" },
  ],
  events: [{ name: "--minutes", needs: `a whole number from 1 to ${MOST_EVENT_MINUTES}` }],
};

/** How many plain words each command takes after its own name. */
const WORDS_OF: Readonly<Record<string, number>> = {
  cases: 0,
  open: 1,
  read: 1,
  portal: 2,
  subscription: 1,
  renew: 1,
  events: 0,
  "tax-stand-in": 0,
};

const NOTHING_DONE = "Nothing was read or changed.";

function refusedCommand(reason: string): TestCommand {
  return { status: "refused", reason: `${reason} ${NOTHING_DONE}` };
}

/** An argument as it may be repeated in a refusal: the shared rule in `stripe-catalog.ts`, so both scripts redact alike. */
const said = repeatedBack;

/** A customer id as Stripe writes one, or null. */
function customerIdFrom(value: string): string | null {
  return /^cus_[A-Za-z0-9]+$/.test(value) ? value : null;
}

/**
 * Reads the tool's command line. It knows exactly eight commands, each with its own arguments, and refuses everything else
 * with one plain line: no command, an unknown command, a missing or extra word, an unknown case, path, portal setup or
 * flow, the old `normal` or `founders` portal setup, an id of the wrong kind, a target that is not one of the eight lookup
 * keys, `--to` with a setup a plan is not moved up in, `--flow` with one it is, the two together, a minutes value that is not a whole
 * number from 1 to 1440, and any option it does not know.
 *
 * There is no `--live` option, and `--live` anywhere on the line is refused by name: this tool only ever works in the
 * sandbox, so there is nothing to type that lets a live key through.
 */
export function readTestCommand(args: readonly string[]): TestCommand {
  if (args.includes("--live")) {
    return refusedCommand("This test tool has no --live option: it only ever works in the sandbox, never on the live account.");
  }
  const known = `This tool knows: ${TEST_COMMANDS.join(", ")}.`;
  const [command, ...rest] = args;
  if (command === undefined) return refusedCommand(`No command was given. ${known}`);
  if (!TEST_COMMANDS.includes(command)) return refusedCommand(`Unknown command ${said(command)}. ${known}`);

  const usage = `Type it as: ${USAGE[command]}.`;
  const options = OPTIONS_OF[command] ?? [];
  const words: string[] = [];
  const optionValues = new Map<string, string>();
  for (let index = 0; index < rest.length; index += 1) {
    const argument = rest[index];
    if (!argument.startsWith("-")) {
      words.push(argument);
      continue;
    }
    const option = options.find((entry) => entry.name === argument);
    if (option === undefined) {
      return refusedCommand(`Unknown option ${said(argument)} for ${command}. ${usage}`);
    }
    if (optionValues.has(option.name)) return refusedCommand(`${option.name} was given twice. ${usage}`);
    const value = rest[index + 1];
    if (value === undefined || value.startsWith("-")) {
      return refusedCommand(`${option.name} needs ${option.needs} after it. ${usage}`);
    }
    optionValues.set(option.name, value);
    index += 1;
  }
  /** The value typed after one of this command's options, or null when the option was not typed. */
  const valueOf = (name: string): string | null => optionValues.get(name) ?? null;

  const wanted = WORDS_OF[command];
  if (words.length < wanted) {
    const missing =
      command === "open"
        ? `open needs a case: one of ${TEST_CASES.map((testCase) => testCase.id).join(", ")}.`
        : `${command} needs more than was given.`;
    return refusedCommand(`${missing} ${usage}`);
  }
  if (words.length > wanted) return refusedCommand(`${command} was given more than it takes. ${usage}`);

  switch (command) {
    case "cases":
      return { status: "ok", command: "cases" };
    case "tax-stand-in":
      return { status: "ok", command: "tax-stand-in" };
    case "open": {
      const testCase = TEST_CASES.find((entry) => entry.id === words[0]);
      if (!testCase) {
        return refusedCommand(`Unknown case. The cases are ${TEST_CASES.map((entry) => entry.id).join(", ")}. ${usage}`);
      }
      const typedPath = valueOf("--path");
      const path = typedPath === null ? "managed" : CHECKOUT_PATHS.find((entry) => entry === typedPath);
      if (path === undefined) return refusedCommand(`--path must be managed or stand-in. ${usage}`);
      const typedMinutes = valueOf("--first-payment-in");
      if (testCase.id !== EARLY_USER_CASE) {
        if (typedMinutes !== null) {
          return refusedCommand(
            `--first-payment-in only goes with the ${EARLY_USER_CASE} case, which is bought in the free month; every other case is charged at the purchase. ${usage}`,
          );
        }
        return { status: "ok", command: "open", testCase, path, firstPaymentInMinutes: null };
      }
      if (typedMinutes === null) return { status: "ok", command: "open", testCase, path, firstPaymentInMinutes: DEFAULT_FIRST_PAYMENT_MINUTES };
      const minutes = /^[1-9][0-9]{0,5}$/.test(typedMinutes) ? Number(typedMinutes) : 0;
      if (!isFirstPaymentMinutes(minutes)) {
        return refusedCommand(
          `--first-payment-in must be a whole number of minutes from ${LEAST_FIRST_PAYMENT_MINUTES} to ${MOST_FIRST_PAYMENT_MINUTES}. ${usage}`,
        );
      }
      return { status: "ok", command: "open", testCase, path, firstPaymentInMinutes: minutes };
    }
    case "read": {
      const sessionId = words[0];
      if (sessionId.startsWith("cs_live_")) {
        return refusedCommand("That is a live checkout's id, and this tool only ever reads the sandbox. A sandbox checkout's id starts cs_test_.");
      }
      if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
        return refusedCommand(`That is not a checkout session id: one starts cs_ and is printed by the open command. ${usage}`);
      }
      return { status: "ok", command: "read", sessionId };
    }
    case "portal": {
      const customerId = customerIdFrom(words[0]);
      if (customerId === null) {
        return refusedCommand(`That is not a customer id: one starts cus_ and is printed by the read command. ${usage}`);
      }
      const retired = Object.keys(RETIRED_TEST_SETUPS).find((entry) => entry === words[1]);
      if (retired !== undefined) {
        return refusedCommand(`There is no ${retired} portal setup any more: ${RETIRED_TEST_SETUPS[retired].join(", ")} took its place. ${usage}`);
      }
      const setup = TEST_PORTAL_SETUPS.find((entry) => entry === words[1]);
      if (setup === undefined) return refusedCommand(`The portal setup must be one of ${TEST_PORTAL_SETUPS.join(", ")}. ${usage}`);

      const to = valueOf("--to");
      const typedFlow = valueOf("--flow");
      if (to !== null && typedFlow !== null) {
        return refusedCommand(`--to and --flow can't be used together: a link opens on one thing. ${usage}`);
      }
      if (to !== null) {
        if (!MOVE_UP_TEST_SETUPS.includes(setup)) {
          return refusedCommand(`--to only works with a move-up setup (${MOVE_UP_TEST_SETUPS.join(", ")}); the ${setup} setup is not one. ${usage}`);
        }
        if (!isCatalogueLookupKey(to)) {
          return refusedCommand(`--to must be a lookup key: one of ${LOOKUP_KEYS.join(", ")}. ${usage}`);
        }
        return { status: "ok", command: "portal", customerId, setup, flow: "home", to };
      }
      if (typedFlow === null) return { status: "ok", command: "portal", customerId, setup, flow: "home", to: null };
      if (!FLOW_TEST_SETUPS.includes(setup)) {
        return refusedCommand(
          `--flow only works with the ${FLOW_TEST_SETUPS.join(" and ")} setup; a move-up setup opens on its own page or, with --to, on confirming the move. ${usage}`,
        );
      }
      const flow = PORTAL_FLOWS.find((entry) => entry === typedFlow);
      if (flow === undefined) return refusedCommand(`--flow must be card or cancel. ${usage}`);
      return { status: "ok", command: "portal", customerId, setup, flow, to: null };
    }
    case "subscription": {
      const customerId = customerIdFrom(words[0]);
      if (customerId === null) {
        return refusedCommand(`That is not a customer id: one starts cus_ and is printed by the read command. ${usage}`);
      }
      return { status: "ok", command: "subscription", customerId };
    }
    case "renew": {
      const customerId = customerIdFrom(words[0]);
      if (customerId === null) {
        return refusedCommand(`That is not a customer id: one starts cus_ and is printed by the read command. ${usage}`);
      }
      return { status: "ok", command: "renew", customerId };
    }
    case "events": {
      const typedMinutes = valueOf("--minutes");
      if (typedMinutes === null) return { status: "ok", command: "events", minutes: DEFAULT_EVENT_MINUTES };
      const minutes = /^[1-9][0-9]{0,3}$/.test(typedMinutes) ? Number(typedMinutes) : 0;
      if (minutes < 1 || minutes > MOST_EVENT_MINUTES) {
        return refusedCommand(`--minutes must be a whole number from 1 to ${MOST_EVENT_MINUTES}. ${usage}`);
      }
      return { status: "ok", command: "events", minutes };
    }
    default:
      return refusedCommand(`Unknown command. ${known}`);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// What is read back
// ---------------------------------------------------------------------------------------------------------------------------

/** A checkout as Stripe holds it, in plain fields. Amounts are in the smallest unit of `currency` (cents, pence). */
export interface ObservedCheckout {
  id: string;
  /** `open`, `complete` or `expired`. */
  status: string | null;
  /** `paid`, `unpaid` or `no_payment_required`. */
  paymentStatus: string;
  livemode: boolean;
  currency: string | null;
  amountSubtotal: number | null;
  amountTax: number | null;
  amountTotal: number | null;
  /** The buyer's country, from the billing address they typed. */
  country: string | null;
  /** Whether Stripe itself says Managed Payments was on, or null when Stripe does not say. */
  managedPayments: boolean | null;
  customerId: string | null;
  subscriptionId: string | null;
  /**
   * What the buyer was shown, when Stripe showed a currency other than `currency`. Stripe may report only the total, so the
   * subtotal and tax may be null.
   */
  presentedIn: { currency: string; subtotal: number | null; tax: number | null; total: number | null } | null;
}

/** A checkout with its tax share worked out and whether it was paid. */
export interface CheckoutSummary extends ObservedCheckout {
  /** Tax as a share of the price before tax, as a percentage to two decimals (20 for UK VAT). Null when it cannot be worked out. */
  taxPercent: number | null;
  /** True only when the checkout is complete and the payment is paid. */
  paid: boolean;
}

/**
 * Adds the tax share and the paid answer to a checkout. The share is tax over subtotal, both in the checkout's own currency,
 * so it is right whichever currency that is. With no subtotal or no tax figure there is no share: it is never guessed.
 */
export function summariseCheckout(observed: ObservedCheckout): CheckoutSummary {
  const { amountSubtotal, amountTax } = observed;
  const taxPercent =
    amountSubtotal === null || amountTax === null || !(amountSubtotal > 0)
      ? null
      : Math.round((amountTax * 10000) / amountSubtotal) / 100;
  return { ...observed, taxPercent, paid: observed.status === "complete" && observed.paymentStatus === "paid" };
}

// ---------------------------------------------------------------------------------------------------------------------------
// The bank's extra check, read from the checkout's own payment
// ---------------------------------------------------------------------------------------------------------------------------

/** One payment on a checkout's invoice as Stripe holds it, in plain fields. */
export interface ObservedInvoicePayment {
  /** `paid`, `open` or `canceled`. */
  status: string;
  /** The payment intent that paid it, when it was paid by one. */
  paymentIntentId: string | null;
  /** The charge that paid it, when Stripe names the charge itself. */
  chargeId: string | null;
}

/** Which payment is this checkout's own, or why it cannot be told. */
export type OwnPayment =
  | { status: "found"; paymentIntentId: string | null; chargeId: string | null }
  | { status: "not-found"; reason: string };

/**
 * Finds a checkout's own payment: the one paid payment on the invoice the checkout made. It is never the customer's newest
 * charge, which can be a later renewal or another purchase. With no invoice, no paid payment, more than one paid payment, or
 * a payment that names neither a payment intent nor a charge, there is no own payment and the reason says which.
 */
export function ownPaymentOf(invoiceId: string | null, payments: readonly ObservedInvoicePayment[]): OwnPayment {
  if (invoiceId === null) return { status: "not-found", reason: "this checkout has no invoice, so its own payment cannot be followed" };
  const paid = payments.filter((payment) => payment.status === "paid");
  if (paid.length === 0) return { status: "not-found", reason: `invoice ${invoiceId} has no paid payment` };
  if (paid.length > 1) return { status: "not-found", reason: `invoice ${invoiceId} has ${paid.length} paid payments, so none can be called this checkout's` };
  const { paymentIntentId, chargeId } = paid[0];
  if (paymentIntentId === null && chargeId === null) {
    return { status: "not-found", reason: `the paid payment on invoice ${invoiceId} names neither a payment intent nor a charge` };
  }
  return { status: "found", paymentIntentId, chargeId };
}

/** A charge as Stripe holds it, in plain fields. */
export interface ObservedCharge {
  id: string;
  /** `succeeded`, `pending` or `failed`. */
  status: string;
  /** The bank's extra check (3D Secure) result recorded on the charge, or null when none is. */
  threeDSecureResult: string | null;
}

/**
 * Picks this checkout's own charge out of the charges found for its payment: the one the payment names, or else the only one
 * that succeeded (a payment that was declined first and then paid has more than one charge, and only one succeeded). Null when
 * it cannot be told which.
 */
export function ownChargeOf(own: OwnPayment, charges: readonly ObservedCharge[]): ObservedCharge | null {
  if (own.status !== "found") return null;
  if (own.chargeId !== null) return charges.find((charge) => charge.id === own.chargeId) ?? null;
  const succeeded = charges.filter((charge) => charge.status === "succeeded");
  return succeeded.length === 1 ? succeeded[0] : null;
}

/**
 * The line `read` prints for the bank's extra check. A result comes only from the checkout's own charge, and the line names
 * that charge. When it cannot be read it says "not readable here" and why, naming the charge that was looked at where there is one.
 */
export function bankCheckLine(own: OwnPayment, charge: ObservedCharge | null): string {
  if (own.status === "not-found") return `bank's extra check: not readable here (${own.reason})`;
  if (charge === null) {
    const named = own.paymentIntentId ?? own.chargeId ?? "its payment";
    return `bank's extra check: not readable here (no charge could be found for this checkout's own payment ${named})`;
  }
  if (charge.threeDSecureResult === null) {
    return `bank's extra check: not readable here (charge ${charge.id}, this checkout's own payment, carries no 3D Secure result: either no check was asked for, as with card 4242, or Stripe does not show it here)`;
  }
  return `bank's extra check: ${charge.threeDSecureResult} (charge ${charge.id}, this checkout's own payment)`;
}

/** An amount in a currency's smallest unit as money, with the raw figure beside it: `48.00 usd (4800)`. */
export function money(amount: number | null, currency: string | null): string {
  if (amount === null) return "not reported";
  return `${(amount / 100).toFixed(2)} ${currency ?? "(no currency)"} (${amount})`;
}

/** A plan's latest bill (a Stripe invoice) as Stripe holds it, in plain fields. Amounts are in the smallest unit of `currency`. */
export interface ObservedBill {
  id: string;
  /** `draft`, `open` (made out and not paid), `paid`, `uncollectible` or `void`. */
  status: string | null;
  total: number;
  amountPaid: number;
  currency: string;
  /** The web address of Stripe's own page for paying this bill, or null when it has none. */
  payPageUrl: string | null;
}

/** One charge tried for a bill, as Stripe holds it, in plain fields. */
export interface ObservedBillCharge {
  id: string;
  amount: number;
  currency: string;
  /** `succeeded`, `pending` or `failed`. */
  status: string;
  /** True only when the whole charge was refunded. */
  refunded: boolean;
  /** How much of the charge was refunded, in the smallest unit of `currency`. */
  amountRefunded: number;
  disputed: boolean;
}

/** A plan (a Stripe subscription) as Stripe holds it, in plain fields. */
export interface ObservedSubscription {
  id: string;
  status: string;
  livemode: boolean;
  /** The lookup key of the price the plan is on now. */
  lookupKey: string | null;
  unitAmount: number | null;
  interval: string | null;
  cancelAtPeriodEnd: boolean;
  managedPayments: boolean | null;
  /** Changes of plan that are waiting for a later date, in order: the price each moves to, and when. */
  scheduled: { lookupKey: string | null; startsAt: number | null }[];
  pendingUpdate: boolean;
  /**
   * The plan's billing anchor, in seconds, or null when Stripe does not say: the moment its billing dates are counted
   * from. For a plan bought in the free month it is the moment of the first payment, and it is still ahead (D-24).
   */
  billingAnchor: number | null;
  /** When the period the plan's one item is in started, in seconds, or null when Stripe does not say. */
  periodStart: number | null;
  /** When the period the plan's one item is paid up to ends, in seconds, or null when Stripe does not say. */
  periodEnd: number | null;
  /** When the plan is set to end, in seconds, or null when it is not set to end at a named time. */
  cancelAt: number | null;
  /** When cancel was pressed, or when the plan ended, in seconds; null for a plan nobody has cancelled. */
  canceledAt: number | null;
  /** The answer picked for the question asking why, or null when none was given. */
  cancelFeedback: string | null;
  /** The plan's latest bill, or null when it has none. */
  latestBill: ObservedBill | null;
  /** Every charge tried for the latest bill, read from that bill's own payments. Null when they could not be read. */
  charges: ObservedBillCharge[] | null;
}

/** A plan with the price list it is on, whether it ever leaves the founders' prices, whether it is ending, and any bill to pay. */
export interface SubscriptionSummary extends ObservedSubscription {
  /** The price list the plan's current price belongs to, or null when that price is not in the catalogue. */
  set: CatalogueSet | null;
  /** True when the current price and every price a waiting change moves to are founders' prices. */
  everFounders: boolean;
  /** True when the plan is set to end, by either of the two marks Stripe uses for that. */
  ending: boolean;
  /** The pay page of the latest bill, only when that bill is made out and unpaid. Null otherwise. */
  payNowUrl: string | null;
}

/**
 * Adds the price list, the founders' answer, whether the plan is ending and any bill waiting to be paid. `everFounders` is
 * the line D-09 is read from: for a founding shaper's plan it must stay true through every change, and a false here means a
 * normal price got in. The one change that rightly lands on a normal price is a move up after the 60 days (Phase 30),
 * which takes a half-price plan of the lower tier to the higher tier's normal price.
 *
 * A plan is ending when Stripe holds a time for it to end, or the older end-of-period mark: a plan cancelled on Stripe's
 * page today carries the time and not the mark, so either one counts. The pay-now link is offered only for a bill whose
 * status is `open`, which is Stripe's word for made out and not paid.
 */
export function summariseSubscription(observed: ObservedSubscription): SubscriptionSummary {
  const everFounders =
    isFoundersLookupKey(observed.lookupKey) && observed.scheduled.every((change) => isFoundersLookupKey(change.lookupKey));
  const bill = observed.latestBill;
  return {
    ...observed,
    // Said from the lookup key itself: one of the eight catalogue keys is on the founders' list or the normal one.
    set: !isCatalogueLookupKey(observed.lookupKey) ? null : isFoundersLookupKey(observed.lookupKey) ? "founders" : "normal",
    everFounders,
    ending: observed.cancelAt !== null || observed.cancelAtPeriodEnd,
    payNowUrl: bill !== null && bill.status === "open" ? bill.payPageUrl : null,
  };
}

function yesOrNo(value: boolean): string {
  return value ? "yes" : "no";
}

/** How much of one charge was refunded, in words. */
function refundedInWords(charge: ObservedBillCharge): string {
  if (charge.refunded) return "in full";
  if (charge.amountRefunded > 0) return `in part, ${money(charge.amountRefunded, charge.currency)}`;
  return "no";
}

/**
 * The lines the tool prints for where a plan stands: its status, its billing anchor and whether that is still ahead,
 * when its period started and when the paid period ends, whether and when it is set to end, when cancel was pressed and
 * the reason given, the latest bill, and every charge tried for that bill with whether it was refunded or disputed.
 * `when` writes a moment Stripe gives in seconds; the script hands in its own, and its own clock as `nowSeconds`.
 *
 * The anchor is what a sitting reads a plan bought in the free month by (D-24): while it is still ahead, the first
 * payment has not been taken. It is ahead up to the second before it, and passed from its own second on. A clock that
 * is not a time says neither.
 *
 * A bill's pay page is printed as a link only while the bill is unpaid, on a line of its own. A paid bill only says that it
 * has one.
 */
export function subscriptionLines(summary: SubscriptionSummary, when: (seconds: number) => string, nowSeconds: number): string[] {
  const lines = [`status: ${summary.status}`];
  if (summary.billingAnchor === null) lines.push("billing anchor: not reported");
  else if (typeof nowSeconds !== "number" || !Number.isFinite(nowSeconds)) lines.push(`billing anchor: ${when(summary.billingAnchor)}`);
  else lines.push(`billing anchor: ${when(summary.billingAnchor)}, ${summary.billingAnchor > nowSeconds ? "still ahead" : "passed"}`);
  lines.push(`period started: ${summary.periodStart === null ? "not reported" : when(summary.periodStart)}`);
  lines.push(`paid period ends: ${summary.periodEnd === null ? "not reported" : when(summary.periodEnd)}`);
  if (summary.cancelAt !== null) lines.push(`set to end: ${when(summary.cancelAt)}`);
  else lines.push(`set to end: ${summary.cancelAtPeriodEnd ? "at the end of the paid period" : "no"}`);
  lines.push(
    summary.canceledAt === null
      ? "cancelled on: not cancelled"
      : `cancelled on: ${when(summary.canceledAt)} (reason given: ${summary.cancelFeedback ?? "none"})`,
  );

  const bill = summary.latestBill;
  if (bill === null) {
    lines.push("last bill: none");
    return lines;
  }
  lines.push(
    `last bill: ${bill.id}, ${bill.status ?? "no status"}, total ${money(bill.total, bill.currency)}, paid ${money(bill.amountPaid, bill.currency)}, pay page: ${yesOrNo(bill.payPageUrl !== null)}`,
  );
  if (summary.payNowUrl !== null) {
    lines.push("the last bill is unpaid; its pay-now link:");
    lines.push(summary.payNowUrl);
  }
  if (summary.charges === null) {
    lines.push("charges on the last bill: not readable here");
    return lines;
  }
  if (summary.charges.length === 0) lines.push("charges on the last bill: none found");
  for (const charge of summary.charges) {
    lines.push(
      `charge ${charge.id}: ${money(charge.amount, charge.currency)}, ${charge.status}, refunded: ${refundedInWords(charge)}, disputed: ${yesOrNo(charge.disputed)}`,
    );
  }
  return lines;
}

/** The statuses of a plan that is over: nothing more is billed on it, and it cannot be changed or cancelled again. */
export const ENDED_PLAN_STATUSES: readonly string[] = ["canceled", "incomplete_expired"];

/** The customer's one plan that is still running, or why there is not exactly one. */
export type OnePlan<T> = { status: "found"; plan: T } | { status: "not-found"; reason: string };

/**
 * Picks the customer's one plan that is still running out of every plan they have or had. A plan that is over is passed by,
 * so a customer who cancelled and bought again has one plan. A failed card leaves a plan running (`past_due`), so it still
 * counts. With none, or more than one, there is no "the plan", and the reason says which: the tool never picks between two.
 */
export function onePlanOf<T extends { id: string; status: string }>(plans: readonly T[]): OnePlan<T> {
  const running = plans.filter((plan) => !ENDED_PLAN_STATUSES.includes(plan.status));
  if (running.length === 1) return { status: "found", plan: running[0] };
  if (running.length > 1) {
    return { status: "not-found", reason: `this customer has ${running.length} plans still running (${running.map((plan) => plan.id).join(", ")})` };
  }
  if (plans.length === 0) return { status: "not-found", reason: "this customer has no plan" };
  return { status: "not-found", reason: `this customer has no plan that is still running (${plans.length} that are over)` };
}

// ---------------------------------------------------------------------------------------------------------------------------
// renew: making Stripe bill a plan today
// ---------------------------------------------------------------------------------------------------------------------------

/**
 * `renew` exists so a bill, and a bill on a card that fails, can be seen without waiting a month. The first sitting
 * (2026-12-28, 29-SANDBOX.md) showed that moving the billing date with nothing charged for the days left makes no bill at
 * all, so that way is gone. Two ways do make a bill:
 *
 * - **the billing date** is moved to now and Stripe bills the change at once. That charges the days used so far, which is
 *   nearly nothing on a plan bought the same day;
 * - **the yearly price**: a monthly plan is moved to the same tier's yearly price, billed at once. That charges the
 *   difference whatever the plan's age, and it leaves the test plan on the yearly price.
 *
 * The rule (`chooseRenew`): Stripe is asked first what moving the billing date would bill. If that comes to at least one
 * dollar, the billing date is moved. If not, a monthly plan is moved to its yearly price. If neither will do, the plan
 * cannot be billed today and nothing is changed.
 */

/** The least a bill must come to for moving the billing date to be worth doing: one US dollar, in cents. */
export const RENEW_LEAST_CENTS = 100;

/**
 * What both ways send beside their own change: Stripe makes the bill at once (`always_invoice`), and the plan is changed
 * even when the charge fails (`allow_incomplete`), which is how a failed renewal is seen. The latest bill comes back whole.
 */
export const RENEW_BEHAVIOURS = Object.freeze({ proration_behavior: "always_invoice", payment_behavior: "allow_incomplete", expand: ["latest_invoice"] } as const);

/** The question put to Stripe first: what would moving this plan's billing date to now bill today? It changes nothing. */
export interface RenewPreviewParams {
  customer: string;
  subscription: string;
  subscription_details: { billing_cycle_anchor: { type: "now" }; proration_behavior: "always_invoice" };
}

export function renewPreviewParams(customerId: string, subscriptionId: string): RenewPreviewParams {
  return {
    customer: customerId,
    subscription: subscriptionId,
    subscription_details: { billing_cycle_anchor: { type: "now" }, proration_behavior: RENEW_BEHAVIOURS.proration_behavior },
  };
}

/** The one change `renew` makes to a plan: its billing date moved to now, or its one item moved to another price. */
export type RenewUpdateParams =
  | { billing_cycle_anchor: { type: "now" }; proration_behavior: "always_invoice"; payment_behavior: "allow_incomplete"; expand: string[] }
  | { items: { id: string; price: string }[]; proration_behavior: "always_invoice"; payment_behavior: "allow_incomplete"; expand: string[] };

/**
 * The lookup key of the same tier's yearly price in the same price list, for a plan on one of the catalogue's monthly prices.
 * Null for a yearly price, for a price that is not in the catalogue, and for anything that is not a lookup key.
 */
export function yearlyKeyFor(lookupKey: unknown): string | null {
  const price = PRICES.find((entry) => entry.lookupKey === lookupKey);
  if (!price || price.interval !== "month") return null;
  return PRICES.find((entry) => entry.set === price.set && entry.tier === price.tier && entry.interval === "year")?.lookupKey ?? null;
}

/** What `renew` knows about the plan before it chooses. */
export interface RenewFacts {
  /** What Stripe says moving the billing date to now would bill today, in cents. Null when Stripe gave no figure. */
  previewDue: number | null;
  /** The currency of that figure, for saying it. */
  currency: string | null;
  /** The lookup key of the price the plan is on, or null for a price with none. */
  lookupKey: string | null;
  /** The id of the plan's one item, or null when the plan does not have exactly one. */
  itemId: string | null;
  /** The id Stripe holds for the plan's yearly price (`yearlyKeyFor`), or null when there is none or it was not found. */
  yearlyPriceId: string | null;
}

/** Which way `renew` goes, the request it sends, and what it says before sending it. `none` sends nothing. */
export type RenewChoice =
  | { way: "billing-date"; params: RenewUpdateParams; says: string }
  | { way: "yearly-price"; params: RenewUpdateParams; yearlyLookupKey: string; says: string }
  | { way: "none"; says: string };

export function chooseRenew(facts: RenewFacts): RenewChoice {
  const least = money(RENEW_LEAST_CENTS, facts.currency);
  const previewed = facts.previewDue === null ? "Stripe gave no figure for moving the billing date to now" : `moving the billing date to now would bill ${money(facts.previewDue, facts.currency)}`;

  if (facts.previewDue !== null && facts.previewDue >= RENEW_LEAST_CENTS) {
    const { expand, ...behaviours } = RENEW_BEHAVIOURS;
    return {
      way: "billing-date",
      params: { billing_cycle_anchor: { type: "now" }, ...behaviours, expand: [...expand] },
      says: `${previewed}, which is at least ${least}: the billing date is moved to now and Stripe bills it at once`,
    };
  }

  const yearlyLookupKey = yearlyKeyFor(facts.lookupKey);
  if (yearlyLookupKey !== null && facts.itemId !== null && facts.yearlyPriceId !== null) {
    const { expand, ...behaviours } = RENEW_BEHAVIOURS;
    return {
      way: "yearly-price",
      params: { items: [{ id: facts.itemId, price: facts.yearlyPriceId }], ...behaviours, expand: [...expand] },
      yearlyLookupKey,
      says: `${previewed}, which is under ${least}: the plan is moved from ${facts.lookupKey} to ${yearlyLookupKey} and Stripe bills the difference at once. This leaves the test plan on the yearly price`,
    };
  }

  const why =
    yearlyLookupKey === null
      ? `the plan is on ${facts.lookupKey ?? "a price with no lookup key"}, which has no yearly price in the catalogue to move to`
      : facts.itemId === null
        ? "the plan does not have exactly one item to move"
        : `no switched-on price holds the lookup key ${yearlyLookupKey} in this sandbox`;
  return { way: "none", says: `${previewed}, which is under ${least}, and ${why}. This plan cannot be billed today` };
}

/** What `renew` found once its change was made. */
export interface RenewOutcome {
  /** The plan's status after the change. */
  statusAfter: string;
  /** The lookup key of the price the plan is on after the change. */
  lookupKeyAfter: string | null;
  /** The id of the plan's latest bill before the change, or null for none. */
  billBefore: string | null;
  /** The plan's latest bill after the change. */
  bill: ObservedBill | null;
}

/**
 * What `renew` says after its change: what was done, the plan's status, the new bill's amount and whether it was paid,
 * and, for the yearly way, that the test plan stays on the yearly price. `made` is false when Stripe made no new bill.
 */
export function renewOutcomeLines(choice: Exclude<RenewChoice, { way: "none" }>, outcome: RenewOutcome): { made: boolean; lines: string[] } {
  const done =
    choice.way === "billing-date"
      ? "done: the billing date was moved to now, billed at once"
      : `done: the plan was moved to ${choice.yearlyLookupKey}, with the difference billed at once`;
  const lines = [done, `plan, after: ${outcome.statusAfter}, on ${outcome.lookupKeyAfter ?? "a price with no lookup key"}`];
  if (choice.way === "yearly-price") lines.push(`this test plan is now on the yearly price (${choice.yearlyLookupKey}) and stays there: renew does not move it back`);

  const bill = outcome.bill;
  if (bill === null || bill.id === outcome.billBefore) {
    lines.push(`Stripe made no new bill: the plan's latest bill is ${bill === null ? "none" : `still ${bill.id}`}`);
    return { made: false, lines };
  }
  lines.push(`new bill: ${bill.id}, ${bill.status ?? "no status"}, amount ${money(bill.total, bill.currency)}, paid ${money(bill.amountPaid, bill.currency)}`);
  lines.push(`the new bill was paid: ${bill.status === "paid" ? "yes" : `no (${bill.status ?? "no status"})`}`);
  return { made: true, lines };
}

// ---------------------------------------------------------------------------------------------------------------------------
// The Stripe Tax stand-in
// ---------------------------------------------------------------------------------------------------------------------------

/** One place the stand-in tells Stripe Tax the seller is registered to collect tax. */
export interface TaxStandInRegistration {
  /** Two-letter country code. */
  country: "GB" | "DE" | "US";
  /** The state, for the United States. */
  state: string | null;
  /** Stripe's name for the kind of registration. */
  type: string;
  /** What to register as instead if Stripe refuses `type`, or null when there is nothing else to try. */
  fallback: { type: string; placeOfSupplyScheme: string } | null;
}

/**
 * What the `tax-stand-in` command sets up in the sandbox, used only when the sandbox cannot run Managed Payments (D-21) and
 * nowhere else.
 *
 * The head office is a public business address in San Francisco standing in for "a seller in California", which is all the
 * tax sum needs; the founder's own address is never used or asked for. The three registrations are the three places the
 * test buyers are: the United Kingdom, Germany (through the one-stop scheme for a seller outside the EU, falling back to an
 * ordinary German registration if the sandbox refuses that) and California.
 */
export const TAX_STAND_IN: {
  readonly headOffice: { line1: string; city: string; state: string; postalCode: string; country: string };
  readonly taxBehavior: string;
  readonly taxCode: string;
  readonly registrations: readonly TaxStandInRegistration[];
} = {
  headOffice: { ...SAN_FRANCISCO },
  taxBehavior: STRIPE_TAX_BEHAVIOR,
  taxCode: STRIPE_TAX_CODE,
  registrations: [
    { country: "GB", state: null, type: "standard", fallback: null },
    { country: "DE", state: null, type: "oss_non_union", fallback: { type: "standard", placeOfSupplyScheme: "standard" } },
    { country: "US", state: "CA", type: "state_sales_tax", fallback: null },
  ],
};

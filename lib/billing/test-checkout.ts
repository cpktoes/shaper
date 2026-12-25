/**
 * The Phase 24 test checkouts, as data: four test buyers, the two ways a test checkout is made, the commands the sandbox
 * test tool (`scripts/stripe-test-checkout.ts`) understands, and the sums it reads back from a finished checkout.
 *
 * The four cases are the ones on the founder's checklist: a buyer in California, one in the United Kingdom, one in Germany,
 * and a founding shaper who starts paying now at the founders' price (D-11). Every buyer is an example.com address with a
 * public business address, so no real person's details are ever written into Stripe.
 *
 * A test checkout is made one of two ways (D-21). `managed` is the real thing: Stripe Managed Payments, where Stripe is the
 * seller and works out the tax itself. `stand-in` is Stripe Tax on an ordinary checkout, used only when the sandbox cannot
 * run Managed Payments yet, and labelled as a stand-in everywhere it appears. The two can never be the same request: the
 * stand-in sends a parameter Managed Payments refuses.
 *
 * No test checkout ever carries a trial. A founding shaper's free months are granted by the app, not by Stripe (D-10).
 *
 * "Founders" here means the founders' price, never the site's owner (`lib/founder.ts`).
 *
 * Pure on purpose: it imports only the price list and the founders' rule beside it, plus the tier table for the tiers' names,
 * and no part of Stripe's SDK. The script hands these plain objects to the SDK, where the type check proves every name.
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
import { portalSetForLookupKey } from "./founders-guard";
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
    expect: `${dollars(cataloguePrice("founders_low_month").cents)} and tax $0.00 today: this is "start paying now" (D-11)`,
  },
];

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
  subscription_data?: { metadata: Record<string, string> };
  customer?: string;
  customer_email?: string;
}

/**
 * The parameters for one test checkout.
 *
 * Both paths send a subscription for one item at the given price, and where to land afterwards. `managed` adds Managed
 * Payments. `stand-in` adds automatic tax and a required billing address instead. On top of that come the optional
 * parameters: a reference and a mark naming the case, and either the customer made beforehand or the case's email, never
 * both. Anything named in `drop` is left out, and only an optional parameter can be dropped. Nothing else is ever added: no
 * trial, no discount, no tax id collection.
 */
export function buildTestCheckoutParams(input: {
  testCase: TestCase;
  path: CheckoutPath;
  priceId: string;
  customerId?: string | null;
  drop?: readonly string[];
}): TestCheckoutParams {
  const { testCase, path, priceId } = input;
  const customerId = input.customerId ?? null;
  const drop = input.drop ?? [];

  if (typeof priceId !== "string" || !/^price_[A-Za-z0-9]+$/.test(priceId)) {
    throw new Error("A test checkout needs the price id Stripe holds for the case's lookup key; what was given is not a price id.");
  }
  if (customerId !== null && !/^cus_[A-Za-z0-9]+$/.test(customerId)) {
    throw new Error("What was given as the customer made beforehand is not a customer id.");
  }
  if (drop.some((name) => !OPTIONAL_CHECKOUT_PARAMS.includes(name))) {
    throw new Error(`Only the optional checkout parameters can be left out (${OPTIONAL_CHECKOUT_PARAMS.join(", ")}).`);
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

/** The seven commands the test tool knows. */
export const TEST_COMMANDS: readonly string[] = ["cases", "open", "read", "portal", "subscription", "events", "tax-stand-in"];

/** What the tool was asked to do, or why it refuses before doing anything. */
export type TestCommand =
  | { status: "ok"; command: "cases" }
  | { status: "ok"; command: "open"; testCase: TestCase; path: CheckoutPath }
  | { status: "ok"; command: "read"; sessionId: string }
  | { status: "ok"; command: "portal"; customerId: string; set: CatalogueSet; to: string | null }
  | { status: "ok"; command: "subscription"; customerId: string }
  | { status: "ok"; command: "events"; minutes: number }
  | { status: "ok"; command: "tax-stand-in" }
  | { status: "refused"; reason: string };

/** How far back `events` looks when no number is given, and the most it will look back: a day. */
const DEFAULT_EVENT_MINUTES = 60;
const MOST_EVENT_MINUTES = 1440;

/** How each command is typed. */
const USAGE: Readonly<Record<string, string>> = {
  cases: "cases",
  open: "open <case> [--path managed|stand-in]",
  read: "read <session id>",
  portal: "portal <customer id> <normal|founders> [--to <lookup key>]",
  subscription: "subscription <customer id>",
  events: "events [--minutes <n>]",
  "tax-stand-in": "tax-stand-in",
};

/** The one option each command takes, where it takes one, and what must follow it. */
const OPTION_OF: Readonly<Record<string, { name: string; needs: string } | undefined>> = {
  open: { name: "--path", needs: "managed or stand-in" },
  portal: { name: "--to", needs: `a lookup key (one of ${LOOKUP_KEYS.join(", ")})` },
  events: { name: "--minutes", needs: `a whole number from 1 to ${MOST_EVENT_MINUTES}` },
};

/** How many plain words each command takes after its own name. */
const WORDS_OF: Readonly<Record<string, number>> = {
  cases: 0,
  open: 1,
  read: 1,
  portal: 2,
  subscription: 1,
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
 * Reads the tool's command line. It knows exactly seven commands, each with its own arguments, and refuses everything else
 * with one plain line: no command, an unknown command, a missing or extra word, an unknown case, path or portal set, an id
 * of the wrong kind, a target that is not one of the eight lookup keys, a minutes value that is not a whole number from 1 to
 * 1440, and any option it does not know.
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
  const option = OPTION_OF[command];
  const words: string[] = [];
  let optionValue: string | null = null;
  for (let index = 0; index < rest.length; index += 1) {
    const argument = rest[index];
    if (!argument.startsWith("-")) {
      words.push(argument);
      continue;
    }
    if (option === undefined || argument !== option.name) {
      return refusedCommand(`Unknown option ${said(argument)} for ${command}. ${usage}`);
    }
    if (optionValue !== null) return refusedCommand(`${option.name} was given twice. ${usage}`);
    const value = rest[index + 1];
    if (value === undefined || value.startsWith("-")) {
      return refusedCommand(`${option.name} needs ${option.needs} after it. ${usage}`);
    }
    optionValue = value;
    index += 1;
  }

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
      const path = optionValue === null ? "managed" : CHECKOUT_PATHS.find((entry) => entry === optionValue);
      if (path === undefined) return refusedCommand(`--path must be managed or stand-in. ${usage}`);
      return { status: "ok", command: "open", testCase, path };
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
      const set = (["normal", "founders"] as const).find((entry) => entry === words[1]);
      if (set === undefined) return refusedCommand(`The portal setup must be normal or founders. ${usage}`);
      if (optionValue !== null && !isCatalogueLookupKey(optionValue)) {
        return refusedCommand(`--to must be a lookup key: one of ${LOOKUP_KEYS.join(", ")}. ${usage}`);
      }
      return { status: "ok", command: "portal", customerId, set, to: optionValue };
    }
    case "subscription": {
      const customerId = customerIdFrom(words[0]);
      if (customerId === null) {
        return refusedCommand(`That is not a customer id: one starts cus_ and is printed by the read command. ${usage}`);
      }
      return { status: "ok", command: "subscription", customerId };
    }
    case "events": {
      if (optionValue === null) return { status: "ok", command: "events", minutes: DEFAULT_EVENT_MINUTES };
      const minutes = /^[1-9][0-9]{0,3}$/.test(optionValue) ? Number(optionValue) : 0;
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
}

/** A plan with the portal setup it opens and whether it ever leaves the founders' prices. */
export interface SubscriptionSummary extends ObservedSubscription {
  /** The portal setup the plan's current price opens, or null when that price is not in the catalogue. */
  set: CatalogueSet | null;
  /** True when the current price and every price a waiting change moves to are founders' prices. */
  everFounders: boolean;
}

/**
 * Adds the portal setup and the founders' answer to a plan. `everFounders` is the line D-09 is read from: for a founding
 * shaper's plan it must stay true through every change, and a false here means a normal price got in.
 */
export function summariseSubscription(observed: ObservedSubscription): SubscriptionSummary {
  const everFounders =
    isFoundersLookupKey(observed.lookupKey) && observed.scheduled.every((change) => isFoundersLookupKey(change.lookupKey));
  return { ...observed, set: portalSetForLookupKey(observed.lookupKey), everFounders };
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

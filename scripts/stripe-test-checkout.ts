/**
 * THE SANDBOX TEST TOOL for Phase 24, for the California run that is repeated on or after 2027-01-01, and for Phase 29's
 * and Phase 30's sandbox sittings. It opens each of the four test checkouts (`lib/billing/test-checkout.ts`), reads a
 * finished one back with its tax and the bank's extra check, opens Stripe's Customer Portal with any of the seven setups
 * (on its own page, straight on a new card, straight on cancelling, or straight on confirming a move up), makes Stripe
 * bill a plan today, and reads a plan back with its billing anchor, its period, its last bill and that bill's charges.
 *
 * It only ever works with a test key, in Stripe's sandbox. A live key is refused before Stripe's SDK is even loaded, and
 * there is no option that lets one through: `--live` is refused by name wherever it is typed. Anything Stripe hands back
 * marked as live data stops the run there.
 *
 * The key reaches it as STRIPE_SECRET_KEY in the process environment and nowhere else: it loads no settings file of its
 * own. The key is never printed, only its kind (`sk_test`). Every test buyer is an example.com address at a public business
 * address, so no real person is written into Stripe.
 *
 * Commands (nothing in package.json: no npm script; `--no-install` means npx can only ever run the tsx and the Vercel
 * command already on this machine, never download one):
 *
 *   print the four test cases A to D; needs no key and sends no request:
 *     npx --no-install tsx scripts/stripe-test-checkout.ts cases
 *
 *   make a test checkout link for one case (ca, uk, eu or founders). `managed` (Stripe Managed Payments) is the default;
 *   `--path stand-in` uses Stripe Tax on an ordinary checkout instead, only for when the sandbox cannot run Managed Payments.
 *   The founders case is the early user's, bought as the app sells a plan in the free month (Phase 30, D-24): a card
 *   today, nothing charged, and the first payment set for a moment ahead of this machine's clock, with no trial and
 *   nothing charged for the time before it. `--first-payment-in <minutes>` says how far ahead: 200 unless told, never
 *   under 125, because inside the last two hours the app charges a plan at once. Stripe's page should say $0.00 due
 *   today, then the price starting on that date; the tool prints the date. The other three cases are charged at the
 *   purchase and take no such option:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts open <case> [--path managed|stand-in] [--first-payment-in <minutes>]
 *     exit 0: a link was made. exit 1: refused or failed. exit 2: Stripe refused Managed Payments itself and no checkout
 *     was made, which is the signal to go on with --path stand-in.
 *
 *   read a checkout back once it has been paid: tax, its share of the price, the buyer's country, the plan, the bank's check:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts read <session id>
 *
 *   make a Customer Portal link with one of the seven setups: manage, move-up-month, move-up-year, founders-move-up-month,
 *   founders-move-up-year, founders-late-move-up-month or founders-late-move-up-year. With nothing more the link opens
 *   the portal's own page. `--flow card` opens straight on a new card and `--flow cancel` straight on cancelling the
 *   customer's one plan (manage only: a plan on any price, a founders' one included, is looked after there). `--to` opens
 *   straight on "confirm this change" to the price named (the six move-up setups only), and is refused unless the plan's
 *   own price moves up in the setup named. The old `normal` and `founders` setups are retired, and a link for either is
 *   refused by name.
 *   A link is printed once and is good for five minutes if it is not opened:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts portal <customer id> <setup> [--to <lookup key> | --flow card|cancel]
 *
 *   show a customer's plans: the price each is on, its status, its billing anchor and whether it is still ahead (for a
 *   plan bought in the free month that is the first payment, not yet taken), when its period started and when the paid
 *   period ends, whether and when it is set to end, any change that is waiting, the last bill (none, or its status,
 *   total and amount paid), each charge tried for that bill with whether it was refunded or disputed, and, while the
 *   last bill is unpaid, the link to Stripe's page for paying it. It reads only: it ends nothing and changes nothing:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts subscription <customer id>
 *
 *   make Stripe bill the customer's one plan today, and charge its card. This is how a bill, or a bill on a card that
 *   fails, is seen without waiting a month. THIS CHARGES THE TEST CARD: a real bill is made in the sandbox and Stripe tries
 *   the card for it. It first asks Stripe what moving the plan's billing date to now would bill. If that comes to at
 *   least one dollar, the billing date is moved to now and the bill is made at once (the days used so far are charged,
 *   which is nearly nothing on a plan bought the same day). If not, a monthly plan is moved to the same tier's yearly
 *   price and the difference is billed at once, WHICH LEAVES THE TEST PLAN ON THE YEARLY PRICE. If neither will do (a
 *   yearly plan bought today, or a price outside the catalogue) it says the plan cannot be billed today and changes
 *   nothing. Before the change it says which way it is going and why; after, the amount, whether the bill was paid, and
 *   the plan's status. It changes that one test plan and nothing else:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts renew <customer id>
 *     exit 0: a new bill was made, paid or not. exit 1: no bill was made.
 *
 *   list what Stripe announced in the last n minutes (60 unless told), oldest first:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts events [--minutes <n>]
 *
 *   set the sandbox's Stripe Tax up for the stand-in (used only if the sandbox cannot run Managed Payments); safe to run again:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts tax-stand-in
 *
 * `vercel env run` hands the Development environment's settings to the command after `--`, which is how the key arrives.
 *
 * It builds no page, no webhook and no table. Everything it makes in the sandbox is a test customer, a test checkout or a
 * portal link; `renew` bills one test plan, by moving its billing date or by moving it to its yearly price; and it deletes
 * nothing and cancels nothing by itself.
 */

// A type only: it is erased when the script runs, so Stripe's SDK is still loaded only after the key guard has passed.
import type Stripe from "stripe";
// Pure and SDK-free, so the command and the key are judged before Stripe's SDK is loaded or any client is made.
import { classifyStripeKey, isCatalogueLookupKey, redactStripeKeys } from "../lib/billing/stripe-catalog";
// Pure as well: the app's own rounding of a first payment's moment to the whole seconds Stripe counts in.
import { firstPaymentSeconds } from "../lib/billing/first-payment";
import {
  type ObservedPortalSetup,
  type PortalSetupName,
  findPortalSetupId,
  moveUpSetupsFrom,
  observedPortalSetup,
  portalSetupLists,
  portalSetupsListParams,
} from "../lib/billing/portal-configs";
import {
  type CheckoutPath,
  type ObservedBill,
  type ObservedBillCharge,
  type ObservedCharge,
  type ObservedCheckout,
  type ObservedInvoicePayment,
  type ObservedSubscription,
  type PortalFlow,
  type TaxStandInRegistration,
  type TestCase,
  type TestCheckoutParams,
  bankCheckLine,
  buildTestCheckoutParams,
  cardInGroups,
  chooseRenew,
  classifyCheckoutRefusal,
  firstPaymentLines,
  firstPaymentMomentIn,
  money,
  onePlanOf,
  OPTIONAL_CHECKOUT_PARAMS,
  optionalParamsIn,
  ownChargeOf,
  ownPaymentOf,
  readTestCommand,
  refusedParamsIn,
  renewOutcomeLines,
  renewPreviewParams,
  subscriptionLines,
  summariseCheckout,
  summariseSubscription,
  TAX_STAND_IN,
  TEST_CARD_NOTE,
  TEST_CASES,
  TEST_MARK_KEY,
  TEST_PORTAL_RETURN_URL,
  testCaseAddressLine,
  yearlyKeyFor,
} from "../lib/billing/test-checkout";

/** The most rows asked for in one list. Every list here is far shorter in a sandbox used for these tests. */
const PAGE_SIZE = 100;

/** What `events` lists: the announcements Phase 29's webhook will be built against. */
const EVENT_TYPES = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
  "subscription_schedule.created",
  "subscription_schedule.updated",
];

const LIVE_KEY_REFUSAL = "This is a live Stripe key. This test tool only ever works in the sandbox. Nothing was read or changed.";

const RUN_CATALOGUE_FIRST =
  "run the catalogue script first (npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-catalog.ts)";

/** Stops the run when Stripe hands back anything marked as live data: this tool is for the sandbox only. */
function mustBeTestData(what: string, livemode: boolean): void {
  if (livemode) throw new Error(`Stripe answered with live data for a test key (${what}). Stopped there.`);
}

/** The id of something Stripe hands back either as an id or as the whole object. */
function idOf(value: string | { id: string } | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  return typeof value === "string" ? value : value.id;
}

/** The id of an event's object, whatever kind of object it is. */
function objectId(value: unknown): string {
  if (typeof value === "object" && value !== null && "id" in value && typeof value.id === "string") return value.id;
  return "(no id)";
}

/** A moment Stripe gives in seconds, as this machine's local date and time and as UTC. */
function when(seconds: number): string {
  const date = new Date(seconds * 1000);
  const local = date.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
  return `${local} (${date.toISOString().slice(0, 16).replace("T", " ")} UTC)`;
}

/** The one setup a plan's card, bills and cancelling are looked after in, whatever catalogue price it is on. */
const MANAGE_SETUP: PortalSetupName = "manage";

/**
 * The portal setups a plan on one price is opened with, in a few words: manage, where its card and cancelling are
 * looked after, and the setups it can be moved up in where there are any. A founders' price of the lower tier has two:
 * one for a move inside the 60 days and one for a move after them, and the app picks between them by the account's dates.
 */
function ownSetupsInWords(lookupKey: string | null): string {
  if (!isCatalogueLookupKey(lookupKey)) return "none (the price is not in the catalogue)";
  const moveUps = moveUpSetupsFrom(lookupKey);
  return moveUps.length === 0 ? `${MANAGE_SETUP}; no move up from this price` : `${MANAGE_SETUP}; moves up in ${moveUps.join(" or ")}`;
}

/** Is this one of the setups a plan on one price is opened with? Never, for a price that is not in the catalogue. */
function isOwnSetup(lookupKey: string | null, setup: PortalSetupName): boolean {
  if (!isCatalogueLookupKey(lookupKey)) return false;
  return setup === MANAGE_SETUP || moveUpSetupsFrom(lookupKey).some((name) => name === setup);
}

function yesNo(value: boolean): string {
  return value ? "yes" : "no";
}

/** What Stripe itself says about Managed Payments on an object. */
function managedPaymentsOf(value: { enabled: boolean } | null | undefined): boolean | null {
  return value === null || value === undefined ? null : value.enabled;
}

function managedPaymentsInWords(value: boolean | null): string {
  return value === null ? "not reported" : String(value);
}

/** What a Stripe error carries, or null for an error that is not Stripe's. */
function stripeRefusal(error: unknown): { type: string; param: unknown; message: unknown } | null {
  if (typeof error !== "object" || error === null || !("type" in error) || typeof error.type !== "string") return null;
  return {
    type: error.type,
    param: "param" in error ? error.param : undefined,
    message: "message" in error ? error.message : undefined,
  };
}

/** True for the two kinds of error that mean "Stripe understood the request and said no". */
function isRefusedRequest(type: string): boolean {
  return type === "StripeInvalidRequestError" || type === "StripePermissionError";
}

/** The switched-on price holding a lookup key, or a stop that says to run the catalogue script. */
async function priceFor(stripe: Stripe, lookupKey: string): Promise<Stripe.Price> {
  const page = await stripe.prices.list({ lookup_keys: [lookupKey], limit: 10 });
  const price = page.data.find((found) => found.lookup_key === lookupKey && found.active);
  if (!price) throw new Error(`No switched-on price holds the lookup key ${lookupKey} in this sandbox: ${RUN_CATALOGUE_FIRST}.`);
  mustBeTestData(`price ${price.id}`, price.livemode);
  return price;
}

/** The lookup key of a price Stripe handed back as an id, a price or a deleted price. */
async function lookupKeyOf(stripe: Stripe, price: string | Stripe.Price | Stripe.DeletedPrice): Promise<string | null> {
  if (typeof price === "string") return (await stripe.prices.retrieve(price)).lookup_key;
  return "lookup_key" in price ? price.lookup_key : null;
}

// ---------------------------------------------------------------------------------------------------------------------------
// cases
// ---------------------------------------------------------------------------------------------------------------------------

/** Prints the four test cases. Needs no key and sends nothing. */
function printCases(): void {
  for (const testCase of TEST_CASES) {
    console.log(`${testCase.letter}  ${testCase.id}  ${testCase.label}`);
    console.log(`   lookup key: ${testCase.lookupKey}`);
    console.log(`   email: ${testCase.email}`);
    console.log(`   card: ${testCase.cardNumber} (${cardInGroups(testCase.cardNumber)})`);
    console.log(`   address: ${testCaseAddressLine(testCase)}`);
    console.log(`   expect: ${testCase.expect}`);
    console.log("");
  }
  console.log(TEST_CARD_NOTE);
}

// ---------------------------------------------------------------------------------------------------------------------------
// open
// ---------------------------------------------------------------------------------------------------------------------------

/**
 * One test checkout's parameters, written out name by name against the SDK's own type, so the type check proves that every
 * name sent is one Stripe knows. It then checks that no name was left behind on the way.
 */
function checkoutParamsForStripe(params: TestCheckoutParams): Stripe.Checkout.SessionCreateParams {
  const out: Stripe.Checkout.SessionCreateParams = {
    mode: params.mode,
    line_items: params.line_items.map((item) => ({ price: item.price, quantity: item.quantity })),
    success_url: params.success_url,
    cancel_url: params.cancel_url,
  };
  if (params.managed_payments !== undefined) out.managed_payments = { enabled: params.managed_payments.enabled };
  if (params.automatic_tax !== undefined) out.automatic_tax = { enabled: params.automatic_tax.enabled };
  if (params.billing_address_collection !== undefined) out.billing_address_collection = params.billing_address_collection;
  if (params.client_reference_id !== undefined) out.client_reference_id = params.client_reference_id;
  if (params.metadata !== undefined) out.metadata = params.metadata;
  if (params.subscription_data !== undefined) {
    const plan: Stripe.Checkout.SessionCreateParams.SubscriptionData = {};
    if (params.subscription_data.metadata !== undefined) plan.metadata = params.subscription_data.metadata;
    // The early-user case alone: its first payment's moment, and nothing charged for the time before it (D-24).
    if (params.subscription_data.billing_cycle_anchor !== undefined) plan.billing_cycle_anchor = params.subscription_data.billing_cycle_anchor;
    if (params.subscription_data.proration_behavior !== undefined) plan.proration_behavior = params.subscription_data.proration_behavior;
    const builtPlan = Object.keys(params.subscription_data).sort().join(", ");
    const sentPlan = Object.keys(plan).sort().join(", ");
    if (builtPlan !== sentPlan) throw new Error(`The checkout's plan was built with (${builtPlan}) but would be sent with (${sentPlan}). Nothing was sent.`);
    out.subscription_data = plan;
  }
  if (params.customer !== undefined) out.customer = params.customer;
  if (params.customer_email !== undefined) out.customer_email = params.customer_email;

  const built = Object.keys(params).sort().join(", ");
  const sent = Object.keys(out).sort().join(", ");
  if (built !== sent) throw new Error(`The checkout was built with (${built}) but would be sent with (${sent}). Nothing was sent.`);
  return out;
}

/**
 * Makes one test checkout link. Answers the exit code: 0 a link was made, 2 Stripe refused Managed Payments itself.
 * Anything else is thrown to the closing handler, which exits 1.
 *
 * `firstPaymentInMinutes` is a number for the early-user case alone: its first payment is set that far ahead of this
 * machine's clock, rounded up to the second the way the app rounds it, and the same moment is sent on every try.
 */
async function openCheckout(stripe: Stripe, testCase: TestCase, path: CheckoutPath, firstPaymentInMinutes: number | null): Promise<number> {
  const price = await priceFor(stripe, testCase.lookupKey);
  const anchor = firstPaymentInMinutes === null ? null : firstPaymentSeconds(firstPaymentMomentIn(Date.now(), firstPaymentInMinutes));

  // The founders' case on the real path is made for a customer that already exists, so the test also learns whether a
  // Managed Payments checkout accepts a customer made beforehand. Every other case, and the whole stand-in, use the email.
  let customerId: string | null = null;
  if (testCase.id === "founders" && path === "managed") {
    const customer = await stripe.customers.create({
      email: testCase.email,
      name: "Test Founding Shaper",
      metadata: { [TEST_MARK_KEY]: testCase.id },
    });
    mustBeTestData(`customer ${customer.id}`, customer.livemode);
    customerId = customer.id;
  }

  const dropped: string[] = [];
  // One try with everything, then at most one more for each optional parameter Stripe refuses: the tries always end.
  for (let attempt = 0; attempt <= OPTIONAL_CHECKOUT_PARAMS.length; attempt += 1) {
    const params = buildTestCheckoutParams({ testCase, path, priceId: price.id, customerId, drop: dropped, firstPaymentSeconds: anchor });
    if (path === "managed" && refusedParamsIn(params).length > 0) {
      throw new Error(`The Managed Payments checkout carries ${refusedParamsIn(params).join(", ")}, which Managed Payments refuses. Nothing was sent.`);
    }

    let session: Stripe.Checkout.Session;
    try {
      session = await stripe.checkout.sessions.create(checkoutParamsForStripe(params));
    } catch (error) {
      const refusal = stripeRefusal(error);
      if (refusal === null || !isRefusedRequest(refusal.type)) throw error;
      const verdict = classifyCheckoutRefusal({ path, param: refusal.param, message: refusal.message, sent: optionalParamsIn(params) });
      if (verdict.kind === "drop") {
        dropped.push(verdict.param);
        console.log(`Stripe refused ${verdict.param}; trying again without it`);
        continue;
      }
      if (verdict.kind === "managed-payments") {
        const said = typeof refusal.message === "string" ? refusal.message : "(Stripe gave no message)";
        console.error(`managed payments refused: ${redactStripeKeys(said)}`);
        console.error(
          customerId === null
            ? "nothing was made; try again with --path stand-in"
            : `no checkout was made (the test customer ${customerId} made beforehand stays in the sandbox); try again with --path stand-in`,
        );
        return 2;
      }
      throw error;
    }

    mustBeTestData(`checkout session ${session.id}`, session.livemode);
    if (session.url === null) throw new Error(`Stripe made checkout session ${session.id} but gave no link for it.`);
    const accepted = optionalParamsIn(params);
    console.log(`case: ${testCase.letter} ${testCase.id} (${testCase.label})`);
    console.log(`path: ${path}${path === "stand-in" ? " (the Stripe Tax stand-in, not Managed Payments)" : ""}`);
    console.log(`session: ${session.id}`);
    console.log(`accepted optional parameters: ${accepted.length > 0 ? accepted.join(", ") : "none"}`);
    console.log(`refused optional parameters: ${dropped.length > 0 ? dropped.join(", ") : "none"}`);
    if (customerId === null) console.log("customer made beforehand: no");
    else if (accepted.includes("customer")) console.log(`customer made beforehand: ${customerId}`);
    else console.log(`customer made beforehand: ${customerId} (made, but Stripe refused it on the checkout, so the checkout uses the email)`);
    for (const line of firstPaymentLines(testCase, anchor, firstPaymentInMinutes, when)) console.log(line);
    console.log(`link good until: ${when(session.expires_at)}`);
    console.log("link:");
    console.log(session.url);
    return 0;
  }
  throw new Error("Stripe refused every try at this checkout, with and without the optional parameters.");
}

// ---------------------------------------------------------------------------------------------------------------------------
// read
// ---------------------------------------------------------------------------------------------------------------------------

/** Reads one checkout back. Answers the exit code: 0 paid and read, 1 not paid yet. */
async function readCheckout(stripe: Stripe, sessionId: string): Promise<number> {
  const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["line_items", "subscription"] });
  mustBeTestData(`checkout session ${session.id}`, session.livemode);

  const presented = session.presentment_details;
  const observed: ObservedCheckout = {
    id: session.id,
    status: session.status,
    paymentStatus: session.payment_status,
    livemode: session.livemode,
    currency: session.currency,
    amountSubtotal: session.amount_subtotal,
    amountTax: session.total_details?.amount_tax ?? null,
    amountTotal: session.amount_total,
    country: session.customer_details?.address?.country ?? null,
    managedPayments: managedPaymentsOf(session.managed_payments),
    customerId: idOf(session.customer),
    subscriptionId: idOf(session.subscription),
    // Stripe reports only the total it showed the buyer, so the subtotal and tax in that currency are not known here.
    presentedIn:
      presented !== undefined && presented.presentment_currency !== session.currency
        ? { currency: presented.presentment_currency, subtotal: null, tax: null, total: presented.presentment_amount }
        : null,
  };
  const summary = summariseCheckout(observed);

  const mark = session.metadata?.[TEST_MARK_KEY] ?? session.client_reference_id?.replace(/^phase24-/, "") ?? null;
  const testCase = TEST_CASES.find((entry) => entry.id === mark);
  console.log(`session: ${summary.id}`);
  console.log(`case: ${testCase ? `${testCase.letter} ${testCase.id} (${testCase.label})` : "not marked on this checkout"}`);
  if (testCase) console.log(`expected: ${testCase.expect}`);
  console.log(`paid: ${yesNo(summary.paid)} (checkout ${summary.status ?? "has no status"}, payment ${summary.paymentStatus})`);
  if (!summary.paid) {
    console.error("not paid yet");
    return 1;
  }
  console.log(`managed payments: ${managedPaymentsInWords(summary.managedPayments)}`);
  console.log(`buyer's country: ${summary.country ?? "not reported"}`);
  console.log(`currency: ${summary.currency ?? "not reported"}`);
  console.log(`subtotal: ${money(summary.amountSubtotal, summary.currency)}`);
  console.log(`tax: ${money(summary.amountTax, summary.currency)}`);
  console.log(`total: ${money(summary.amountTotal, summary.currency)}`);
  console.log(`tax share: ${summary.taxPercent === null ? "not worked out (no subtotal or no tax figure)" : `${summary.taxPercent.toFixed(2)}%`}`);
  if (summary.presentedIn !== null) {
    console.log(`shown to the buyer in: ${summary.presentedIn.currency}, total ${money(summary.presentedIn.total, summary.presentedIn.currency)}`);
  }
  const conversion = session.currency_conversion;
  if (conversion !== null && conversion !== undefined) {
    console.log(
      `priced in, before conversion: ${conversion.source_currency}, subtotal ${money(conversion.amount_subtotal, conversion.source_currency)}, total ${money(conversion.amount_total, conversion.source_currency)}`,
    );
  }
  console.log(`price bought: ${session.line_items?.data[0]?.price?.lookup_key ?? "not reported"}`);
  console.log(`customer: ${summary.customerId ?? "none"}`);
  console.log(`subscription: ${summary.subscriptionId ?? "none"}`);

  const subscription = session.subscription;
  if (typeof subscription === "object" && subscription !== null) {
    mustBeTestData(`subscription ${subscription.id}`, subscription.livemode);
    const lookupKey = subscription.items.data[0]?.price.lookup_key ?? null;
    console.log(`plan: ${lookupKey ?? "a price with no lookup key"}, ${subscription.status}`);
    console.log(`plan's portal setups: ${ownSetupsInWords(lookupKey)}`);
  } else {
    console.log("plan: not reported");
  }

  // The bank's extra check (3D Secure) is recorded on the charge. It is read from THIS checkout's own payment (the checkout's
  // invoice, then the payment on it, then that payment's charge), never from the customer's newest charge, which can be a
  // later renewal. Under Managed Payments Stripe is the seller, so whether the charge can be read from here at all is itself
  // worth recording.
  const invoiceId = idOf(session.invoice);
  const payments: ObservedInvoicePayment[] = [];
  if (invoiceId !== null) {
    const page = await stripe.invoicePayments.list({ invoice: invoiceId, limit: 10 });
    for (const payment of page.data) {
      mustBeTestData(`invoice payment ${payment.id}`, payment.livemode);
      payments.push({ status: payment.status, paymentIntentId: idOf(payment.payment.payment_intent), chargeId: idOf(payment.payment.charge) });
    }
  }
  const own = ownPaymentOf(invoiceId, payments);
  const charges: ObservedCharge[] = [];
  if (own.status === "found") {
    const found = own.chargeId !== null
      ? [await stripe.charges.retrieve(own.chargeId)]
      : (await stripe.charges.list({ payment_intent: own.paymentIntentId ?? undefined, limit: 10 })).data;
    for (const charge of found) {
      mustBeTestData(`charge ${charge.id}`, charge.livemode);
      charges.push({
        id: charge.id,
        status: charge.status,
        threeDSecureResult: charge.payment_method_details?.card?.three_d_secure?.result ?? null,
      });
    }
  }
  console.log(bankCheckLine(own, ownChargeOf(own, charges)));
  return 0;
}

// ---------------------------------------------------------------------------------------------------------------------------
// portal and subscription
// ---------------------------------------------------------------------------------------------------------------------------

/**
 * The switched-on portal setups, as the plain shape `findPortalSetupId` reads. Read-only. It asks for the price lists the
 * way the catalogue script does and reads them with the same shared reader, so the two scripts can never read a setup two ways.
 */
async function readPortalSetups(stripe: Stripe): Promise<ObservedPortalSetup[]> {
  const setups = await stripe.billingPortal.configurations.list(portalSetupsListParams(PAGE_SIZE));
  if (setups.has_more) throw new Error(`Stripe holds more than ${PAGE_SIZE} switched-on portal setups, so they were not read whole.`);
  return setups.data.map((found): ObservedPortalSetup => {
    mustBeTestData(`portal setup ${found.id}`, found.livemode);
    return observedPortalSetup(found);
  });
}

/** Every plan a customer has or had, each checked for test data. */
async function plansOf(stripe: Stripe, customerId: string, expand: string[] = []): Promise<Stripe.Subscription[]> {
  const page = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: PAGE_SIZE, expand });
  if (page.has_more) throw new Error(`This customer has more than ${PAGE_SIZE} plans, so they were not read whole.`);
  for (const plan of page.data) mustBeTestData(`subscription ${plan.id}`, plan.livemode);
  return page.data;
}

/**
 * Makes one Customer Portal link with the setup asked for. It opens on the portal's own page, or straight on a new card,
 * on cancelling the customer's one plan, or (with `to`) on confirming the change to that price. The link is printed once,
 * to whoever ran the command, and is written nowhere.
 */
async function openPortal(stripe: Stripe, customerId: string, setup: PortalSetupName, flow: PortalFlow, to: string | null): Promise<void> {
  const configuration = findPortalSetupId(await readPortalSetups(stripe), setup);
  if (configuration === null) {
    throw new Error(`There is not exactly one switched-on ${setup} portal setup in this sandbox: ${RUN_CATALOGUE_FIRST}.`);
  }

  const one = onePlanOf(await plansOf(stripe, customerId));
  const plan = one.status === "found" ? one.plan : null;
  const noPlan = one.status === "not-found" ? one.reason : "this customer has one plan";
  const planKey = plan?.items.data[0]?.price.lookup_key ?? null;

  const params: Stripe.BillingPortal.SessionCreateParams = {
    customer: customerId,
    configuration,
    return_url: TEST_PORTAL_RETURN_URL,
  };
  let opensOn = "the portal's own page";
  if (flow === "card") {
    params.flow_data = { type: "payment_method_update" };
    opensOn = "a new card";
  }
  if (flow === "cancel") {
    if (plan === null) throw new Error(`--flow cancel needs the customer's one plan, and ${noPlan}. No link was made.`);
    params.flow_data = { type: "subscription_cancel", subscription_cancel: { subscription: plan.id } };
    opensOn = `cancelling ${plan.id}`;
  }
  if (to !== null) {
    if (plan === null) throw new Error(`--to needs the customer's one plan, and ${noPlan}. No link was made.`);
    if (plan.items.data.length !== 1) {
      throw new Error(`--to needs a plan with exactly one item, and ${plan.id} has ${plan.items.data.length}. No link was made.`);
    }
    // The setup must be one the plan's own price moves up in, as the app would choose it: never the other period's, and
    // never another price list's.
    const own = moveUpSetupsFrom(planKey);
    if (!own.some((name) => name === setup)) {
      const why = own.length === 0 ? "has no move up" : `moves up in ${own.join(" or ")}`;
      throw new Error(
        `--to with the ${setup} setup needs a plan that moves up there, and ${plan.id} is on ${planKey ?? "a price with no lookup key"}, which ${why}. No link was made.`,
      );
    }
    const target = await priceFor(stripe, to);
    // A link that opens straight on "confirm this change": the server names the one price, and Stripe shows what is due today.
    params.flow_data = {
      type: "subscription_update_confirm",
      subscription_update_confirm: { subscription: plan.id, items: [{ id: plan.items.data[0].id, price: target.id, quantity: 1 }] },
    };
    opensOn = `confirming the change to ${to}`;
  }

  console.log(`customer: ${customerId}`);
  if (plan === null) console.log(`plan now: ${noPlan}`);
  else console.log(`plan now: ${planKey ?? "a price with no lookup key"} on ${plan.id}, ${plan.status} (its own portal setups: ${ownSetupsInWords(planKey)})`);
  console.log(`portal setup: ${setup} (${configuration})`);
  if (plan !== null && !isOwnSetup(planKey, setup)) {
    console.log("note: this is not one of the plan's own setups. The app never does this; here it is done on purpose, to see what Stripe shows.");
  }
  console.log(`opens on: ${opensOn}`);
  if (to !== null && !portalSetupLists(setup, to)) {
    console.log(`note: ${to} is not one of the ${setup} setup's prices, so Stripe is expected to refuse this.`);
  }

  const session = await stripe.billingPortal.sessions.create(params);
  mustBeTestData(`portal session ${session.id}`, session.livemode);
  console.log("this link is good for five minutes if it is not opened: open it straight away, and ask for a new one if it has run out");
  console.log("link:");
  console.log(session.url);
}

/** A bill as the plain shape the summary reads. */
function observedBill(invoice: Stripe.Invoice): ObservedBill {
  mustBeTestData(`invoice ${invoice.id}`, invoice.livemode);
  return {
    id: invoice.id,
    status: invoice.status,
    total: invoice.total,
    amountPaid: invoice.amount_paid,
    currency: invoice.currency,
    payPageUrl: invoice.hosted_invoice_url ?? null,
  };
}

/** A charge as the plain shape the summary reads. */
function observedBillCharge(charge: Stripe.Charge): ObservedBillCharge {
  mustBeTestData(`charge ${charge.id}`, charge.livemode);
  return {
    id: charge.id,
    amount: charge.amount,
    currency: charge.currency,
    status: charge.status,
    refunded: charge.refunded,
    amountRefunded: charge.amount_refunded,
    disputed: charge.disputed,
  };
}

/**
 * Every charge tried for one bill, newest first, read from that bill's own payments (the bill, then the payments on it, then
 * each payment's charges). It is never the customer's list of charges, which holds other bills' charges too. When Stripe
 * will not let them be read from here it answers no charges and Stripe's own words: under Managed Payments Stripe is the
 * seller, so whether a charge can be read at all is itself worth recording.
 */
async function chargesOfBill(stripe: Stripe, billId: string): Promise<{ charges: ObservedBillCharge[] | null; refused: string | null }> {
  try {
    const payments = await stripe.invoicePayments.list({ invoice: billId, limit: 10 });
    const byId = new Map<string, ObservedBillCharge>();
    for (const payment of payments.data) {
      mustBeTestData(`invoice payment ${payment.id}`, payment.livemode);
      const chargeId = idOf(payment.payment.charge);
      const paymentIntentId = idOf(payment.payment.payment_intent);
      const found =
        chargeId !== null
          ? [await stripe.charges.retrieve(chargeId)]
          : paymentIntentId !== null
            ? (await stripe.charges.list({ payment_intent: paymentIntentId, limit: 10 })).data
            : [];
      for (const charge of found) byId.set(charge.id, observedBillCharge(charge));
    }
    return { charges: [...byId.values()], refused: null };
  } catch (error) {
    const refusal = stripeRefusal(error);
    if (refusal === null || !isRefusedRequest(refusal.type)) throw error;
    return { charges: null, refused: typeof refusal.message === "string" ? redactStripeKeys(refusal.message) : "(Stripe gave no message)" };
  }
}

/** The plan's latest bill, whether Stripe handed it back whole or as an id. */
async function latestBillOf(stripe: Stripe, subscription: Stripe.Subscription): Promise<ObservedBill | null> {
  const latest = subscription.latest_invoice;
  if (latest === null) return null;
  return observedBill(typeof latest === "string" ? await stripe.invoices.retrieve(latest) : latest);
}

/**
 * One plan as the plain shape the summary reads, with any change that is waiting, its latest bill and that bill's charges.
 * `chargesRefused` is Stripe's own words when it would not hand the charges over, and null otherwise.
 */
async function observeSubscription(
  stripe: Stripe,
  subscription: Stripe.Subscription,
): Promise<{ observed: ObservedSubscription; chargesRefused: string | null }> {
  mustBeTestData(`subscription ${subscription.id}`, subscription.livemode);
  const planItem = subscription.items.data[0];
  const price = planItem?.price;

  const scheduled: ObservedSubscription["scheduled"] = [];
  const scheduleId = idOf(subscription.schedule);
  if (scheduleId !== null) {
    const schedule = await stripe.subscriptionSchedules.retrieve(scheduleId, { expand: ["phases.items.price"] });
    mustBeTestData(`subscription schedule ${schedule.id}`, schedule.livemode);
    // Only the phases after the one running now are changes still to come.
    const runningSince = schedule.current_phase?.start_date ?? null;
    for (const phase of schedule.phases) {
      if (runningSince !== null && phase.start_date <= runningSince) continue;
      for (const item of phase.items) {
        scheduled.push({ lookupKey: await lookupKeyOf(stripe, item.price), startsAt: phase.start_date });
      }
    }
  }

  const latestBill = await latestBillOf(stripe, subscription);
  const read = latestBill === null ? { charges: [], refused: null } : await chargesOfBill(stripe, latestBill.id);

  const observed: ObservedSubscription = {
    id: subscription.id,
    status: subscription.status,
    livemode: subscription.livemode,
    lookupKey: price?.lookup_key ?? null,
    unitAmount: price?.unit_amount ?? null,
    interval: price?.recurring?.interval ?? null,
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
    managedPayments: managedPaymentsOf(subscription.managed_payments),
    scheduled,
    pendingUpdate: subscription.pending_update !== null && subscription.pending_update !== undefined,
    // The moment the plan's billing dates are counted from. For a plan bought in the free month it is the first payment.
    billingAnchor: typeof subscription.billing_cycle_anchor === "number" ? subscription.billing_cycle_anchor : null,
    // Stripe keeps the paid period on the plan's item, not on the plan.
    periodStart: planItem?.current_period_start ?? null,
    periodEnd: planItem?.current_period_end ?? null,
    cancelAt: subscription.cancel_at,
    canceledAt: subscription.canceled_at,
    cancelFeedback: subscription.cancellation_details?.feedback ?? null,
    latestBill,
    charges: read.charges,
  };
  return { observed, chargesRefused: read.refused };
}

/**
 * Shows every plan a customer has or had: the price it is on, where it stands, where it is going, its last bill and that
 * bill's charges, and whether it ever leaves the founders' prices.
 */
async function showSubscriptions(stripe: Stripe, customerId: string): Promise<void> {
  const plans = await plansOf(stripe, customerId, ["data.latest_invoice"]);
  console.log(`customer: ${customerId}`);
  if (plans.length === 0) {
    console.log("no plans for this customer");
    return;
  }
  for (const subscription of plans) {
    const { observed, chargesRefused } = await observeSubscription(stripe, subscription);
    const summary = summariseSubscription(observed);
    console.log(`subscription ${summary.id}:`);
    const amount = summary.unitAmount === null ? "no amount" : `${summary.unitAmount} cents`;
    console.log(`  price: ${summary.lookupKey ?? "a price with no lookup key"}, ${amount} per ${summary.interval ?? "(no period)"}`);
    if (subscription.items.data.length !== 1) console.log(`  note: this plan has ${subscription.items.data.length} items; only the first is shown`);
    console.log(`  price list: ${summary.set ?? "none (the price is not in the catalogue)"}`);
    console.log(`  portal setups: ${ownSetupsInWords(summary.lookupKey)}`);
    for (const line of subscriptionLines(summary, when, Math.floor(Date.now() / 1000))) console.log(`  ${line}`);
    if (chargesRefused !== null) console.log(`  Stripe's own words on the charges: ${chargesRefused}`);
    console.log(`  managed payments: ${managedPaymentsInWords(summary.managedPayments)}`);
    if (summary.scheduled.length === 0) console.log("  scheduled changes: none");
    for (const change of summary.scheduled) {
      console.log(
        `  scheduled change: to ${change.lookupKey ?? "a price with no lookup key"} on ${change.startsAt === null ? "(no date)" : when(change.startsAt)}`,
      );
    }
    console.log(`  pending update: ${yesNo(summary.pendingUpdate)}`);
    console.log(`  every price is a founders' price: ${yesNo(summary.everFounders)}`);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// renew
// ---------------------------------------------------------------------------------------------------------------------------

/**
 * What Stripe says moving this plan's billing date to now would bill today. It changes nothing. When Stripe refuses the
 * question, its own words are printed and there is no figure, which `chooseRenew` reads as "not worth moving the date".
 */
async function previewOfBillingDate(stripe: Stripe, customerId: string, planId: string): Promise<{ due: number | null; currency: string | null }> {
  try {
    const preview = await stripe.invoices.createPreview(renewPreviewParams(customerId, planId));
    mustBeTestData("invoice preview", preview.livemode);
    return { due: preview.amount_due, currency: preview.currency };
  } catch (error) {
    const refusal = stripeRefusal(error);
    if (refusal === null || !isRefusedRequest(refusal.type)) throw error;
    console.log(`Stripe would not say what moving the billing date would bill: ${typeof refusal.message === "string" ? redactStripeKeys(refusal.message) : "(Stripe gave no message)"}`);
    return { due: null, currency: null };
  }
}

/** The id of the switched-on price holding a lookup key in this sandbox, or null when there is none. */
async function priceIdFor(stripe: Stripe, lookupKey: string): Promise<string | null> {
  const page = await stripe.prices.list({ lookup_keys: [lookupKey], limit: 10 });
  const price = page.data.find((found) => found.lookup_key === lookupKey && found.active);
  if (!price) return null;
  mustBeTestData(`price ${price.id}`, price.livemode);
  return price.id;
}

/**
 * Makes Stripe bill the customer's one plan today and try its card. Which of the two ways it goes, and the request each
 * sends, is `chooseRenew` (`lib/billing/test-checkout.ts`): the billing date moved to now when Stripe says that would bill
 * at least a dollar, else a monthly plan moved to its yearly price, else nothing at all. It says what it will do before it
 * does it, and afterwards the amount, whether the bill was paid and the plan's status. It changes that one test plan and
 * nothing else. Answers the exit code: 0 a new bill was made, 1 none was.
 */
async function renewPlan(stripe: Stripe, customerId: string): Promise<number> {
  const one = onePlanOf(await plansOf(stripe, customerId));
  if (one.status === "not-found") throw new Error(`renew needs the customer's one plan, and ${one.reason}. Nothing was changed.`);
  const plan = one.plan;
  const item = plan.items.data[0];
  const lookupKey = item?.price.lookup_key ?? null;
  const billBefore = idOf(plan.latest_invoice);

  console.log(`customer: ${customerId}`);
  console.log(`plan, before: ${lookupKey ?? "a price with no lookup key"} on ${plan.id}, ${plan.status}`);
  console.log(`paid period ends, before: ${item === undefined ? "not reported" : when(item.current_period_end)}`);
  console.log(`latest bill, before: ${billBefore ?? "none"}`);

  const preview = await previewOfBillingDate(stripe, customerId, plan.id);
  // The yearly price is looked for only where the plan is on a monthly price of the catalogue.
  const yearlyKey = yearlyKeyFor(lookupKey);
  const choice = chooseRenew({
    previewDue: preview.due,
    currency: preview.currency ?? item?.price.currency ?? null,
    lookupKey,
    itemId: plan.items.data.length === 1 && item !== undefined ? item.id : null,
    yearlyPriceId: yearlyKey === null ? null : await priceIdFor(stripe, yearlyKey),
  });
  console.log(`${choice.says}.`);
  if (choice.way === "none") {
    console.error("Nothing was changed.");
    return 1;
  }

  // The one request that changes anything. The type check holds both shapes against this release of Stripe's SDK.
  const renewed = await stripe.subscriptions.update(plan.id, choice.params);
  mustBeTestData(`subscription ${renewed.id}`, renewed.livemode);
  const itemAfter = renewed.items.data[0];
  const bill = await latestBillOf(stripe, renewed);
  const outcome = renewOutcomeLines(choice, { statusAfter: renewed.status, lookupKeyAfter: itemAfter?.price.lookup_key ?? null, billBefore, bill });
  for (const line of outcome.lines) console.log(line);
  console.log(`paid period ends, after: ${itemAfter === undefined ? "not reported" : when(itemAfter.current_period_end)}`);
  if (!outcome.made) {
    console.error("No new bill was made.");
    return 1;
  }

  if (bill !== null && bill.status === "open" && bill.payPageUrl !== null) {
    console.log("the new bill is unpaid; its pay-now link:");
    console.log(bill.payPageUrl);
  }
  console.log(`a card can take a moment: read the plan back with: subscription ${customerId}`);
  return 0;
}

// ---------------------------------------------------------------------------------------------------------------------------
// events
// ---------------------------------------------------------------------------------------------------------------------------

/** Lists what Stripe announced in the last `minutes` minutes, oldest first. Read-only. */
async function listEvents(stripe: Stripe, minutes: number): Promise<void> {
  const since = Math.floor(Date.now() / 1000) - minutes * 60;
  const page = await stripe.events.list({ types: [...EVENT_TYPES], created: { gte: since }, limit: PAGE_SIZE });
  console.log(`events in the last ${minutes} minutes: ${page.data.length}${page.has_more ? ` (there are more; only the newest ${PAGE_SIZE} are shown)` : ""}`);
  for (const event of [...page.data].reverse()) {
    mustBeTestData(`event ${event.id}`, event.livemode);
    console.log(`${when(event.created)}  ${event.type}  ${objectId(event.data.object)}`);
    if (event.type === "customer.subscription.updated") {
      const before = event.data.previous_attributes?.items;
      if (before !== undefined) {
        const from = before.data[0]?.price.lookup_key ?? "a price with no lookup key";
        const to = event.data.object.items.data[0]?.price.lookup_key ?? "a price with no lookup key";
        console.log(`    the plan moved from ${from} to ${to}`);
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// tax-stand-in
// ---------------------------------------------------------------------------------------------------------------------------

/** One registration's country options, written out against the SDK's own type. `type` is the registration type to ask for. */
function countryOptionsFor(
  registration: TaxStandInRegistration,
  type: string,
  placeOfSupplyScheme: string | null,
): Stripe.Tax.RegistrationCreateParams.CountryOptions {
  switch (registration.country) {
    case "GB":
      if (type !== "standard") throw new Error("The United Kingdom has only the standard registration.");
      return { gb: { type: "standard" } };
    case "DE":
      return placeOfSupplyScheme === null
        ? { de: { type } }
        : { de: { type, standard: { place_of_supply_scheme: placeOfSupplyScheme } } };
    case "US":
      if (registration.state === null) throw new Error("A United States registration needs a state.");
      return { us: { state: registration.state, type } };
  }
}

/** A registration in a few words: `GB (standard)`, `US CA (state_sales_tax)`. */
function registrationInWords(registration: TaxStandInRegistration, type: string): string {
  return `${registration.country}${registration.state === null ? "" : ` ${registration.state}`} (${type})`;
}

/** The registration Stripe already holds for the same place, if it has one that has not run out. */
function alreadyRegistered(
  existing: readonly Stripe.Tax.Registration[],
  wanted: TaxStandInRegistration,
): Stripe.Tax.Registration | undefined {
  return existing.find(
    (found) =>
      found.status !== "expired" &&
      found.country === wanted.country &&
      (wanted.state === null || found.country_options.us?.state === wanted.state),
  );
}

/** The kind of registration Stripe holds, where it says. */
function registeredType(found: Stripe.Tax.Registration): string | null {
  const options = found.country_options;
  return options.gb?.type ?? options.de?.type ?? options.us?.type ?? null;
}

/**
 * Sets the sandbox's Stripe Tax up for the stand-in: where the seller is, how tax is added, and where it is registered.
 * Safe to run again: it makes nothing that is already there. Answers the exit code: 0 ready, 1 Stripe Tax is not ready.
 */
async function setUpTaxStandIn(stripe: Stripe): Promise<number> {
  const office = TAX_STAND_IN.headOffice;
  const settings = await stripe.tax.settings.update({
    defaults: { tax_behavior: TAX_STAND_IN.taxBehavior, tax_code: TAX_STAND_IN.taxCode },
    head_office: {
      address: { line1: office.line1, city: office.city, state: office.state, postal_code: office.postalCode, country: office.country },
    },
  });
  mustBeTestData("the tax settings", settings.livemode);
  console.log(`stripe tax settings: ${settings.status}`);
  const missing = settings.status_details.pending?.missing_fields ?? [];
  if (missing.length > 0) console.log(`stripe tax still wants: ${missing.join(", ")}`);

  const existing = await stripe.tax.registrations.list({ status: "all", limit: PAGE_SIZE });
  if (existing.has_more) throw new Error(`Stripe holds more than ${PAGE_SIZE} tax registrations, so they were not read whole.`);
  for (const found of existing.data) mustBeTestData(`tax registration ${found.id}`, found.livemode);

  for (const wanted of TAX_STAND_IN.registrations) {
    const held = alreadyRegistered(existing.data, wanted);
    if (held !== undefined) {
      // A registration made as the fallback on an earlier run is shown as what it is, not as what was first asked for.
      console.log(`registration ${registrationInWords(wanted, registeredType(held) ?? wanted.type)}: already there`);
      continue;
    }
    try {
      const made = await stripe.tax.registrations.create({
        country: wanted.country,
        country_options: countryOptionsFor(wanted, wanted.type, null),
        active_from: "now",
      });
      mustBeTestData(`tax registration ${made.id}`, made.livemode);
      console.log(`registration ${registrationInWords(wanted, wanted.type)}: made`);
    } catch (error) {
      const refusal = stripeRefusal(error);
      if (wanted.fallback === null || refusal === null || !isRefusedRequest(refusal.type)) throw error;
      // Stripe refused the first kind of registration: make the ordinary one instead, and say so.
      const said = typeof refusal.message === "string" ? redactStripeKeys(refusal.message) : "(Stripe gave no message)";
      const made = await stripe.tax.registrations.create({
        country: wanted.country,
        country_options: countryOptionsFor(wanted, wanted.fallback.type, wanted.fallback.placeOfSupplyScheme),
        active_from: "now",
      });
      mustBeTestData(`tax registration ${made.id}`, made.livemode);
      console.log(
        `registration ${registrationInWords(wanted, wanted.fallback.type)}: made, in place of ${wanted.type}, which Stripe refused (${said})`,
      );
    }
  }

  const ready = settings.status === "active";
  if (!ready) console.error("Stripe Tax is not ready in this sandbox yet, so a stand-in checkout would add no tax.");
  // Always the last line, whatever happened above.
  console.log('This is the Stripe Tax stand-in, not Managed Payments. Label every result from it "stand-in".');
  return ready ? 0 : 1;
}

// ---------------------------------------------------------------------------------------------------------------------------

async function main(): Promise<void> {
  const command = readTestCommand(process.argv.slice(2));
  if (command.status === "refused") {
    console.error(command.reason);
    process.exitCode = 1;
    return;
  }

  if (command.command === "cases") {
    printCases();
    return;
  }

  // The key comes from the process environment and nowhere else.
  const key = process.env.STRIPE_SECRET_KEY;
  const verdict = classifyStripeKey(key);
  if (verdict.status === "refused" || typeof key !== "string") {
    const reason = verdict.status === "refused" ? verdict.reason : "No STRIPE_SECRET_KEY reached this script.";
    // The shared reason names the catalogue script as the one to run; here it is this one.
    console.error(reason.replace("scripts/stripe-catalog.ts", "scripts/stripe-test-checkout.ts <command>"));
    process.exitCode = 1;
    return;
  }
  // Every live key is refused, whatever else was typed: this tool has no way to work on the live account.
  if (verdict.mode !== "test") {
    console.error(LIVE_KEY_REFUSAL);
    process.exitCode = 1;
    return;
  }
  console.log(`key: ${verdict.keyClass} (test mode)`);

  // Only now is Stripe's SDK loaded. No API version is passed: the version this SDK release pins is the contract.
  const { default: Stripe } = await import("stripe");
  const stripe = new Stripe(key);

  switch (command.command) {
    case "open":
      process.exitCode = await openCheckout(stripe, command.testCase, command.path, command.firstPaymentInMinutes);
      return;
    case "read":
      process.exitCode = await readCheckout(stripe, command.sessionId);
      return;
    case "portal":
      await openPortal(stripe, command.customerId, command.setup, command.flow, command.to);
      return;
    case "subscription":
      await showSubscriptions(stripe, command.customerId);
      return;
    case "renew":
      process.exitCode = await renewPlan(stripe, command.customerId);
      return;
    case "events":
      await listEvents(stripe, command.minutes);
      return;
    case "tax-stand-in":
      process.exitCode = await setUpTaxStandIn(stripe);
      return;
  }
}

/** Stripe's SDK marks an error for a key it does not accept with this type. */
function isAuthenticationError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "type" in error && error.type === "StripeAuthenticationError";
}

main().catch((error: unknown) => {
  if (isAuthenticationError(error)) {
    console.error("Stripe did not accept this key (it may have been rolled or copied short). Nothing was read or changed.");
  } else {
    console.error(`Could not finish: ${redactStripeKeys(error instanceof Error ? error.message : String(error))}`);
  }
  process.exitCode = 1;
});

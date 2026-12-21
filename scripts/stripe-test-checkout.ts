/**
 * THE SANDBOX TEST TOOL for Phase 24, and for the California run that is repeated on or after 2027-01-01. It opens each of
 * the four test checkouts (`lib/billing/test-checkout.ts`), reads a finished one back with its tax and the bank's extra
 * check, opens Stripe's Customer Portal with either setup, and shows what a change of plan did.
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
 *   `--path stand-in` uses Stripe Tax on an ordinary checkout instead, only for when the sandbox cannot run Managed Payments:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts open <case> [--path managed|stand-in]
 *     exit 0: a link was made. exit 1: refused or failed. exit 2: Stripe refused Managed Payments itself and no checkout
 *     was made, which is the signal to go on with --path stand-in.
 *
 *   read a checkout back once it has been paid: tax, its share of the price, the buyer's country, the plan, the bank's check:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts read <session id>
 *
 *   make a Customer Portal link with the normal or the founders' setup; with --to, a link that opens straight on
 *   "confirm this change" to the price named:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts portal <customer id> <normal|founders> [--to <lookup key>]
 *
 *   show a customer's plans: the price each is on, any change that is waiting, and whether every price is a founders' price:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts subscription <customer id>
 *
 *   list what Stripe announced in the last n minutes (60 unless told), oldest first:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts events [--minutes <n>]
 *
 *   set the sandbox's Stripe Tax up for the stand-in (used only if the sandbox cannot run Managed Payments); safe to run again:
 *     npx --no-install vercel env run -- npx --no-install tsx scripts/stripe-test-checkout.ts tax-stand-in
 *
 * `vercel env run` hands the Development environment's settings to the command after `--`, which is how the key arrives.
 *
 * It builds no page, no webhook and no table: those are later phases. Everything it makes in the sandbox is a test
 * customer, a test checkout or a portal link, and it deletes nothing.
 */

// A type only: it is erased when the script runs, so Stripe's SDK is still loaded only after the key guard has passed.
import type Stripe from "stripe";
// Pure and SDK-free, so the command and the key are judged before Stripe's SDK is loaded or any client is made.
import { type CatalogueSet, classifyStripeKey, redactStripeKeys } from "../lib/billing/stripe-catalog";
import { type ObservedPortalSetup, findPortalSetupId, PORTAL_MARK_KEY } from "../lib/billing/portal-configs";
import { portalSetForLookupKey } from "../lib/billing/founders-guard";
import {
  type CheckoutPath,
  type ObservedCheckout,
  type ObservedSubscription,
  type TaxStandInRegistration,
  type TestCase,
  type TestCheckoutParams,
  buildTestCheckoutParams,
  cardInGroups,
  classifyCheckoutRefusal,
  OPTIONAL_CHECKOUT_PARAMS,
  optionalParamsIn,
  readTestCommand,
  refusedParamsIn,
  summariseCheckout,
  summariseSubscription,
  TAX_STAND_IN,
  TEST_CARD_NOTE,
  TEST_CASES,
  TEST_MARK_KEY,
  TEST_PORTAL_RETURN_URL,
  testCaseAddressLine,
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

/** An amount in a currency's smallest unit as money, with the raw figure beside it: `48.00 usd (4800)`. */
function money(amount: number | null, currency: string | null): string {
  if (amount === null) return "not reported";
  return `${(amount / 100).toFixed(2)} ${currency ?? "(no currency)"} (${amount})`;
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
  if (params.subscription_data !== undefined) out.subscription_data = { metadata: params.subscription_data.metadata };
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
 */
async function openCheckout(stripe: Stripe, testCase: TestCase, path: CheckoutPath): Promise<number> {
  const price = await priceFor(stripe, testCase.lookupKey);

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
    const params = buildTestCheckoutParams({ testCase, path, priceId: price.id, customerId, drop: dropped });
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
    console.log(`plan's portal setup: ${portalSetForLookupKey(lookupKey) ?? "none (the price is not in the catalogue)"}`);
  } else {
    console.log("plan: not reported");
  }

  // The bank's extra check (3D Secure) is recorded on the charge. Under Managed Payments Stripe is the seller, so whether
  // the charge can be read from here at all is itself worth recording.
  let extraCheck: string | null = null;
  let noResult = "no charge is listed for this customer";
  if (summary.customerId !== null) {
    const charges = await stripe.charges.list({ customer: summary.customerId, limit: 3 });
    const newest = charges.data[0];
    if (newest !== undefined) {
      mustBeTestData(`charge ${newest.id}`, newest.livemode);
      extraCheck = newest.payment_method_details?.card?.three_d_secure?.result ?? null;
      noResult = "the newest charge carries no 3D Secure result: either no check was asked for, as with card 4242, or Stripe does not show it here";
    }
  }
  console.log(extraCheck === null ? `bank's extra check: not readable here (${noResult})` : `bank's extra check: ${extraCheck}`);
  return 0;
}

// ---------------------------------------------------------------------------------------------------------------------------
// portal and subscription
// ---------------------------------------------------------------------------------------------------------------------------

/** The switched-on portal setups, as the plain shape `findPortalSetupId` reads. Read-only. */
async function readPortalSetups(stripe: Stripe): Promise<ObservedPortalSetup[]> {
  const setups = await stripe.billingPortal.configurations.list({ active: true, limit: PAGE_SIZE });
  if (setups.has_more) throw new Error(`Stripe holds more than ${PAGE_SIZE} switched-on portal setups, so they were not read whole.`);
  return setups.data.map((found): ObservedPortalSetup => {
    mustBeTestData(`portal setup ${found.id}`, found.livemode);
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
      updateEnabled: update.enabled,
      allowedUpdates: [...update.default_allowed_updates],
      products: (update.products ?? []).map((entry) => ({ productId: entry.product, priceIds: [...entry.prices] })),
      prorationBehavior: update.proration_behavior,
      scheduleConditions: (update.schedule_at_period_end?.conditions ?? []).map((condition) => condition.type),
      cancelEnabled: cancel.enabled,
      cancelMode: cancel.mode,
      paymentMethodUpdate: found.features.payment_method_update.enabled,
      invoiceHistory: found.features.invoice_history.enabled,
    };
  });
}

/** Makes one Customer Portal link with the setup asked for, and with `to`, one that opens on confirming that change. */
async function openPortal(stripe: Stripe, customerId: string, set: CatalogueSet, to: string | null): Promise<void> {
  const configuration = findPortalSetupId(await readPortalSetups(stripe), set);
  if (configuration === null) {
    throw new Error(`There is not exactly one switched-on ${set} portal setup in this sandbox: ${RUN_CATALOGUE_FIRST}.`);
  }

  const plans = await stripe.subscriptions.list({ customer: customerId, status: "active", limit: 10 });
  for (const plan of plans.data) mustBeTestData(`subscription ${plan.id}`, plan.livemode);
  const plan = plans.data.length === 1 ? plans.data[0] : null;
  const planKey = plan?.items.data[0]?.price.lookup_key ?? null;
  const ownSet = portalSetForLookupKey(planKey);

  const params: Stripe.BillingPortal.SessionCreateParams = {
    customer: customerId,
    configuration,
    return_url: TEST_PORTAL_RETURN_URL,
  };
  if (to !== null) {
    if (plan === null) {
      throw new Error(`--to needs the customer to have exactly one active plan, and this one has ${plans.data.length}. No link was made.`);
    }
    if (plan.items.data.length !== 1) {
      throw new Error(`--to needs a plan with exactly one item, and ${plan.id} has ${plan.items.data.length}. No link was made.`);
    }
    const target = await priceFor(stripe, to);
    // A link that opens straight on "confirm this change": the way round if the portal's own plan picker cannot do the move.
    params.flow_data = {
      type: "subscription_update_confirm",
      subscription_update_confirm: { subscription: plan.id, items: [{ id: plan.items.data[0].id, price: target.id }] },
    };
  }

  console.log(`customer: ${customerId}`);
  if (plan === null) console.log(`plan now: ${plans.data.length === 0 ? "no active plan" : `${plans.data.length} active plans`}`);
  else console.log(`plan now: ${planKey ?? "a price with no lookup key"} on ${plan.id} (its own portal setup: ${ownSet ?? "none"})`);
  console.log(`portal setup: ${set} (${configuration})`);
  if (plan !== null && ownSet !== set) {
    console.log("note: this is not the plan's own setup. The app never does this; here it is done on purpose, to see what Stripe shows.");
  }
  if (to === null) {
    console.log("target: none (the link opens the portal's own page)");
  } else {
    console.log(`target: ${to} (the link opens straight on "confirm this change")`);
    if (portalSetForLookupKey(to) !== set) {
      console.log(`note: ${to} is not one of the ${set} setup's prices, so Stripe is expected to refuse this.`);
    }
  }

  const session = await stripe.billingPortal.sessions.create(params);
  mustBeTestData(`portal session ${session.id}`, session.livemode);
  console.log("portal links are short-lived: open it straight away, and ask for a new one if it has expired");
  console.log("link:");
  console.log(session.url);
}

/** One plan as the plain shape the summary reads, with any change that is waiting for a later date. */
async function observeSubscription(stripe: Stripe, subscription: Stripe.Subscription): Promise<ObservedSubscription> {
  mustBeTestData(`subscription ${subscription.id}`, subscription.livemode);
  const price = subscription.items.data[0]?.price;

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

  return {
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
  };
}

/** Shows every plan a customer has or had: where it is, where it is going, and whether it ever leaves the founders' prices. */
async function showSubscriptions(stripe: Stripe, customerId: string): Promise<void> {
  const page = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: PAGE_SIZE });
  console.log(`customer: ${customerId}`);
  if (page.data.length === 0) {
    console.log("no plans for this customer");
    return;
  }
  for (const subscription of page.data) {
    const summary = summariseSubscription(await observeSubscription(stripe, subscription));
    console.log(`subscription ${summary.id}: ${summary.status}`);
    const amount = summary.unitAmount === null ? "no amount" : `${summary.unitAmount} cents`;
    console.log(`  price: ${summary.lookupKey ?? "a price with no lookup key"}, ${amount} per ${summary.interval ?? "(no period)"}`);
    if (subscription.items.data.length !== 1) console.log(`  note: this plan has ${subscription.items.data.length} items; only the first is shown`);
    console.log(`  portal setup: ${summary.set ?? "none (the price is not in the catalogue)"}`);
    console.log(`  cancels at the period's end: ${yesNo(summary.cancelAtPeriodEnd)}`);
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
      process.exitCode = await openCheckout(stripe, command.testCase, command.path);
      return;
    case "read":
      process.exitCode = await readCheckout(stripe, command.sessionId);
      return;
    case "portal":
      await openPortal(stripe, command.customerId, command.set, command.to);
      return;
    case "subscription":
      await showSubscriptions(stripe, command.customerId);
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

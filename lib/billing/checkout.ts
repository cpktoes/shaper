/**
 * Starting a checkout (Phase 29, BILL-02): everything that happens on the server between a shaper pressing the
 * agreement window's button and their browser being sent to Stripe's page.
 *
 * The browser supplies four things and each is checked here, never trusted: which plan (a lookup key, matched against
 * the four on offer), a yes (must be exactly true), the version of the words it showed (must be this build's), and the
 * page to come back to (already cut down to one of the app's own by `return-path.ts`). It never supplies a price, an
 * amount, a customer or an account: the price is asked of Stripe by its lookup key and checked against the tier table,
 * and the account is the signed-in caller's own.
 *
 * The order matters, and `checkout.test.ts` pins it:
 *
 * 1. The plan must be one of the four on offer. A founders' price can never be asked for.
 * 2. The yes and the words' version.
 * 3. **One customer per account.** Find the account's Stripe customer or make it, and store it.
 * 4. **Never two plans.** Ask Stripe what plans the customer has. If one is live, write what Stripe says first
 *    (`syncFromStripe`) and only then answer that they have a plan. So a shaper who paid and whose news never arrived
 *    is unlocked by this very press, and nobody is ever charged twice.
 *
 *    **An unfinished first payment never locks Choose** (29-REVIEW WR-02). A card declined on Stripe's page, or a
 *    bank's check left half done, leaves a plan Stripe calls `incomplete` for up to 23 hours. Nothing was charged for
 *    it. While its checkout is open the app may not touch that plan or its bill, and Stripe's own way to cancel it is
 *    to expire the checkout. So when every live plan is `incomplete`, the customer's open checkouts are expired (one
 *    that can't be is left) and the plans are asked for again. None live: carry on to a new checkout, as for anyone.
 *    One that is not `incomplete` (it was paid that very second): they have a plan, as above. Still only `incomplete`:
 *    `unfinished`, which starts nothing and asks them to try again in a few minutes. An `incomplete` plan is NEVER
 *    cancelled here and its bill is never voided: it may have been paid that second.
 * 5. No more than `MAX_CONSENTS_AN_HOUR` starts in an hour.
 * 6. Ask Stripe for the price, and refuse unless it is exactly the tier table's amount, in dollars, on the right
 *    product, charged as often as the plan says.
 * 7. **Write the consent row**, and only then
 * 8. ask Stripe for the checkout, carrying the row's id. No row, no checkout.
 * 9. Note the checkout on the row, and close every older checkout still open for the customer, so two tabs can't both
 *    be paid.
 *
 * Stripe and the database are handed in (`SyncDeps`). This file imports neither the SDK nor a connection, never reads
 * the go-live switch, and writes no board.
 */

import { CONSENT_KIND_NEW } from "@/lib/db/billing-writes";
import { AGREEMENT_WORDS_VERSION, OFFERED_PLANS, agreementText, offeredPlanOf, type OfferedPlan } from "./billing-copy";
import { hasLivePlan, isLiveStatus, tierOfProduct, type StripeSubscriptionLike } from "./plan-state";
import { PLAN_MARK_WELCOME, withPlanMark, type ReturnPath } from "./return-path";
import { STRIPE_CURRENCY } from "./stripe-catalog";
import { syncFromStripe, type CheckoutParams, type StripePriceLike, type SyncDeps } from "./sync";

/** The lookup keys of the four plans on offer. Nothing else can be bought. */
export const OFFERED_LOOKUP_KEYS: readonly string[] = OFFERED_PLANS.map((plan) => plan.lookupKey);

/** How long Stripe keeps a checkout open, in minutes. Stripe allows 30 minutes to 24 hours. */
export const CHECKOUT_OPEN_MINUTES = 31;

/** How many times an account may start a checkout in an hour. */
export const MAX_CONSENTS_AN_HOUR = 10;

/** The names the consent row's id and the account's id travel under, on Stripe's checkout and on the plan it makes. */
export const CONSENT_ID_KEY = "consent_id";
export const OWNER_ID_KEY = "clerk_user_id";

export interface CheckoutInput {
  /** The signed-in caller's own id, from the session. Never from the browser's request. */
  clerkUserId: string;
  /** From the browser: which plan. */
  lookupKey: unknown;
  /** From the browser: the tick. Only exactly true is a yes. */
  agreed: unknown;
  /** From the browser: the version of the words it showed. */
  wordsVersion: unknown;
  /** The site to come back to, already matched against the fixed list. */
  origin: string;
  /** The page to come back to, already matched against the fixed list. */
  returnPath: ReturnPath;
}

export type CheckoutOutcome =
  /** Send the browser to this address: Stripe's page. */
  | { kind: "go"; url: string }
  /** The lookup key is not one of the four on offer. */
  | { kind: "unknown-plan" }
  | { kind: "not-agreed" }
  | { kind: "words-changed" }
  /** They have a live plan already. `unlocked`: the reader gives its tier right now; false means it waits on a payment. */
  | { kind: "have-plan"; unlocked: boolean }
  /**
   * Their only plan is one whose first payment was never finished, and Stripe has not closed it yet. Nothing was
   * charged, nothing is started, and they can try again in a few minutes.
   */
  | { kind: "unfinished" }
  | { kind: "too-many" }
  /** Stripe's price is not the tier table's, or Stripe has no one active price under the key. Nothing is sold. */
  | { kind: "price-mismatch" }
  /** Stripe made the checkout and gave no address for it. */
  | { kind: "no-address" };

/** What `buildCheckoutParams` needs: all of it worked out on the server. */
export interface CheckoutParamsInput {
  customerId: string;
  clerkUserId: string;
  priceId: string;
  consentId: string;
  origin: string;
  returnPath: ReturnPath;
  now: Date;
}

/**
 * The request for one checkout. Stripe is the seller (Managed Payments), so none of the parameters it refuses there
 * is sent (`refusedParamsIn` in `test-checkout.ts` lists the sixteen, and the test holds this against it).
 */
export function buildCheckoutParams(input: CheckoutParamsInput): CheckoutParams {
  const marks = { [CONSENT_ID_KEY]: input.consentId, [OWNER_ID_KEY]: input.clerkUserId };
  return {
    mode: "subscription",
    managed_payments: { enabled: true },
    customer: input.customerId,
    client_reference_id: input.clerkUserId,
    line_items: [{ price: input.priceId, quantity: 1 }],
    metadata: { ...marks },
    subscription_data: { metadata: { ...marks } },
    // Paid: back where they were, with the mark that makes the page ask the server what their plan is.
    success_url: `${input.origin}${withPlanMark(input.returnPath, PLAN_MARK_WELCOME)}`,
    // Backed out: back where they were, and nothing else.
    cancel_url: `${input.origin}${input.returnPath}`,
    expires_at: Math.floor(input.now.getTime() / 1000) + CHECKOUT_OPEN_MINUTES * 60,
  };
}

/** The one active price that is exactly the plan's own, or null. */
export function priceForPlan(prices: readonly StripePriceLike[], plan: OfferedPlan): StripePriceLike | null {
  const active = prices.filter((price) => price.active);
  if (active.length !== 1) return null;
  const [price] = active;
  const right =
    price.unit_amount === plan.cents && price.currency === STRIPE_CURRENCY && price.interval === plan.interval && tierOfProduct(price.product) === plan.tier;
  return right ? price : null;
}

/** The account's one Stripe customer: the stored one if Stripe still has it, else a new one, stored. */
async function customerFor(deps: SyncDeps, clerkUserId: string): Promise<string> {
  const stored = (await deps.store.rowOfOwner(clerkUserId))?.stripeCustomerId ?? null;
  if (stored === null) {
    const made = await deps.stripe.createCustomer(clerkUserId, `customer:${clerkUserId}`);
    // Another tab may have stored one a moment ago: the one stored is the one used.
    return deps.store.rememberCustomer(clerkUserId, made);
  }
  if (await deps.stripe.customerExists(stored)) return stored;
  // Stripe no longer has it (deleted there, or a development database copied from production). A new key, because
  // Stripe answers a key it has seen with the customer it made the first time.
  const made = await deps.stripe.createCustomer(clerkUserId, `customer:${clerkUserId}:after:${stored}`);
  return (await deps.store.replaceCustomer(clerkUserId, stored, made, deps.now())) ?? made;
}

/** Stripe's word for a plan whose first payment has not gone through. Nothing has been charged for it. */
const UNFINISHED_STATUS = "incomplete";

/** True when the customer has a live plan and every live plan is one whose first payment was never finished. */
export function onlyUnfinishedPlans(subscriptions: readonly StripeSubscriptionLike[]): boolean {
  const live = subscriptions.filter((subscription) => isLiveStatus(subscription.status));
  return live.length > 0 && live.every((subscription) => subscription.status === UNFINISHED_STATUS);
}

/** Starts a checkout for the signed-in caller. See the header for the order. Throws what Stripe or the database throws. */
export async function startCheckoutFor(deps: SyncDeps, input: CheckoutInput): Promise<CheckoutOutcome> {
  const plan = offeredPlanOf(input.lookupKey);
  if (plan === null) return { kind: "unknown-plan" };
  if (input.agreed !== true) return { kind: "not-agreed" };
  if (input.wordsVersion !== AGREEMENT_WORDS_VERSION) return { kind: "words-changed" };
  const words = agreementText(plan.lookupKey);
  if (words === null) return { kind: "unknown-plan" };

  const customerId = await customerFor(deps, input.clerkUserId);

  let plans = await deps.stripe.listSubscriptions(customerId);
  if (onlyUnfinishedPlans(plans)) {
    // Expiring its checkout is Stripe's own way to cancel an unfinished plan. The plan itself is never cancelled here.
    for (const open of await deps.stripe.openCheckoutSessions(customerId)) {
      // One that was paid or closed a moment ago can't be closed again, and that is fine.
      await deps.stripe.expireCheckoutSession(open.id).catch(() => undefined);
    }
    plans = await deps.stripe.listSubscriptions(customerId);
    if (onlyUnfinishedPlans(plans)) {
      // Stripe is still closing it. What Stripe says is written, and nothing is started.
      await syncFromStripe(deps, customerId);
      return { kind: "unfinished" };
    }
  }

  if (hasLivePlan(plans)) {
    const synced = await syncFromStripe(deps, customerId);
    return { kind: "have-plan", unlocked: synced.kind === "synced" && synced.standing !== null };
  }

  const now = deps.now();
  if ((await deps.store.recentConsentCount(input.clerkUserId, now)) >= MAX_CONSENTS_AN_HOUR) return { kind: "too-many" };

  const price = priceForPlan(await deps.stripe.activePrices(plan.lookupKey), plan);
  if (price === null) return { kind: "price-mismatch" };

  const consentId = await deps.store.recordConsent({
    clerkUserId: input.clerkUserId,
    kind: CONSENT_KIND_NEW,
    tier: plan.tier,
    interval: plan.interval,
    amountCents: plan.cents,
    currency: STRIPE_CURRENCY,
    wordsVersion: AGREEMENT_WORDS_VERSION,
    words,
  });

  const params = buildCheckoutParams({
    customerId,
    clerkUserId: input.clerkUserId,
    priceId: price.id,
    consentId,
    origin: input.origin,
    returnPath: input.returnPath,
    now,
  });
  const session = await deps.stripe.createCheckoutSession(params, `checkout:${consentId}`);
  await deps.store.attachCheckoutSession(consentId, session.id);

  // Older only, so two tabs racing can't close each other's: of two made in the same second, the lower id is the older.
  const open = await deps.stripe.openCheckoutSessions(customerId);
  const older = open.filter((other) => other.id !== session.id && (other.created < session.created || (other.created === session.created && other.id < session.id)));
  for (const other of older) {
    // One that was paid or closed a moment ago can't be closed again, and that is fine.
    await deps.stripe.expireCheckoutSession(other.id).catch(() => undefined);
  }

  return session.url === null ? { kind: "no-address" } : { kind: "go", url: session.url };
}

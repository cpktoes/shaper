/**
 * The one place the app holds Stripe's key (Phase 29). Every request the server makes of Stripe goes through the
 * client made here, and no other file reads the key's setting.
 *
 * **Which key may be used where** (`keyPlace`). A live key moves real money, so it is used only on the live site
 * (Vercel's production environment). A test key is used everywhere else, and never on the live site. Any other
 * pairing answers no client at all, which the callers treat as payment not being open: a preview build that was
 * handed the live key by mistake cannot charge anyone, and a live site handed a test key cannot pretend to sell.
 *
 * **The key is never shown.** It is read, judged by its first letters (`classifyStripeKey`) and handed to Stripe's
 * SDK. It is never logged, returned or put in an error. `describeStripeError` is what a caller may log about a
 * failure: the kind of error and Stripe's short code, with anything shaped like a key struck out.
 *
 * **No API version is passed.** The version this release of the SDK pins is the contract, as in
 * `scripts/stripe-catalog.ts`.
 *
 * The SDK's own objects stop here. What the rest of billing sees is `BillingStripe` (`sync.ts`): plain functions over
 * plain values, so every rule is tested with a stand-in and no network.
 */

import Stripe from "stripe";
import type { ChargeLike, PlanEndingStripe } from "./end-plan";
import type { MoveUpPlanLike, MoveUpStripe } from "./move-up";
import type { StripeInvoiceLike, StripeSubscriptionLike } from "./plan-state";
import type { PortalStripe } from "./portal";
import { observedPortalSetup, portalSetupsListParams } from "./portal-configs";
import { STRIPE_KEY_ENV, classifyStripeKey, redactStripeKeys, type StripeKeyMode } from "./stripe-catalog";
import type { BillingStripe, CheckoutSessionLike, StripePriceLike } from "./sync";
import type { StripeMessage } from "./webhook";

/** Vercel's name for the live site's environment. */
export const LIVE_SITE_ENV = "production";

/**
 * The setting that holds the secret Stripe signs its messages with (plan 29-04). Only its name lives here: the webhook
 * route reads the value and hands it to `verifyStripeMessage`, and this file never reads it.
 */
export const STRIPE_WEBHOOK_SECRET_ENV = "STRIPE_WEBHOOK_SECRET";

/** Vercel's name for a Preview deployment's environment. */
export const PREVIEW_ENV = "preview";

/** How many of a customer's plans, prices or open checkouts are asked for at once. Far more than any account has. */
const PAGE = 100;

/**
 * True when a key of this kind may be used in this place: a live key only on the live site, a test key only
 * anywhere else. `vercelEnv` is Vercel's own word for where the code is running, and is not set on a developer's
 * machine.
 */
export function keyPlace(mode: StripeKeyMode, vercelEnv: string | undefined): boolean {
  return mode === "live" ? vercelEnv === LIVE_SITE_ENV : vercelEnv !== LIVE_SITE_ENV;
}

/** What may be logged about a failed request: the kind of error and Stripe's short code, never a message or a key. */
export function describeStripeError(error: unknown): string {
  if (typeof error !== "object" || error === null) return "an error that is not an object";
  const { type, code } = error as { type?: unknown; code?: unknown };
  const said = [typeof type === "string" ? type : "Error", typeof code === "string" ? code : null].filter((part) => part !== null).join(" ");
  return redactStripeKeys(said);
}

/** True for Stripe's own answer that the thing asked for does not exist. */
function isMissing(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "resource_missing";
}

const idOf = (value: string | { id: string }): string => (typeof value === "string" ? value : value.id);

function invoiceLike(invoice: Stripe.Subscription["latest_invoice"]): string | StripeInvoiceLike | null {
  if (invoice === null || invoice === undefined) return null;
  if (typeof invoice === "string") return invoice;
  return { status: invoice.status ?? null, created: invoice.created };
}

/** One of the SDK's subscriptions, cut down to the fields the app reads. */
export function subscriptionLike(subscription: Stripe.Subscription): StripeSubscriptionLike {
  return {
    id: subscription.id,
    status: subscription.status,
    created: subscription.created,
    cancel_at: subscription.cancel_at ?? null,
    cancel_at_period_end: subscription.cancel_at_period_end === true,
    canceled_at: subscription.canceled_at ?? null,
    ended_at: subscription.ended_at ?? null,
    // The moment billing is counted from: for a plan bought in the free month, the moment of its first payment.
    billing_cycle_anchor: typeof subscription.billing_cycle_anchor === "number" ? subscription.billing_cycle_anchor : null,
    latest_invoice: invoiceLike(subscription.latest_invoice),
    items: {
      data: subscription.items.data.map((item) => ({
        current_period_start: item.current_period_start,
        current_period_end: item.current_period_end,
        // The price's own id and what it charges each period (Phase 30): the figure the record keeps for a plan is
        // this one, so an early user's half price is stored as it is. Nothing else of the price rides along.
        price: {
          id: item.price.id,
          unit_amount: item.price.unit_amount ?? null,
          product: idOf(item.price.product),
          recurring: item.price.recurring ? { interval: item.price.recurring.interval } : null,
        },
      })),
    },
  };
}

function priceLike(price: Stripe.Price): StripePriceLike {
  return {
    id: price.id,
    active: price.active,
    currency: price.currency,
    unit_amount: price.unit_amount,
    product: idOf(price.product),
    interval: price.recurring?.interval ?? null,
  };
}

function sessionLike(session: Stripe.Checkout.Session): CheckoutSessionLike {
  return { id: session.id, url: session.url ?? null, created: session.created };
}

/** Billing's own narrow view of one of the SDK's clients. Every request the app makes of Stripe is one of these seven. */
export function billingStripeOn(client: Stripe): BillingStripe {
  return {
    async listSubscriptions(customerId) {
      try {
        const listed = await client.subscriptions.list({ customer: customerId, status: "all", expand: ["data.latest_invoice"], limit: PAGE });
        return listed.data.map(subscriptionLike);
      } catch (error) {
        // A customer Stripe no longer has is a customer with no plan.
        if (isMissing(error)) return [];
        throw error;
      }
    },

    async customerExists(customerId) {
      try {
        const customer = await client.customers.retrieve(customerId);
        return customer.deleted !== true;
      } catch (error) {
        if (isMissing(error)) return false;
        throw error;
      }
    },

    async createCustomer(clerkUserId, idempotencyKey) {
      const customer = await client.customers.create({ metadata: { clerk_user_id: clerkUserId } }, { idempotencyKey });
      return customer.id;
    },

    async activePrices(lookupKey) {
      const listed = await client.prices.list({ lookup_keys: [lookupKey], active: true, limit: PAGE });
      return listed.data.map(priceLike);
    },

    async createCheckoutSession(params, idempotencyKey) {
      return sessionLike(await client.checkout.sessions.create(params, { idempotencyKey }));
    },

    async openCheckoutSessions(customerId) {
      const listed = await client.checkout.sessions.list({ customer: customerId, status: "open", limit: PAGE });
      return listed.data.map(sessionLike);
    },

    async expireCheckoutSession(sessionId) {
      await client.checkout.sessions.expire(sessionId);
    },
  };
}

/** One of the SDK's charges, cut down to the fields the app reads. */
function chargeLike(charge: Stripe.Charge): ChargeLike {
  return {
    id: charge.id,
    customer: charge.customer === null || charge.customer === undefined ? null : idOf(charge.customer),
    paymentIntent: charge.payment_intent === null || charge.payment_intent === undefined ? null : idOf(charge.payment_intent),
    refunded: charge.refunded === true,
  };
}

/**
 * The four requests that end a plan (plan 29-04): read a charge, find the plan whose bill it paid, read that plan, and
 * cancel it. Kept apart from `billingStripeOn`'s seven, so a sync or a checkout is never handed a way to cancel
 * anything. None of them refunds, charges or changes a price.
 */
export function planEndingStripeOn(client: Stripe): PlanEndingStripe {
  return {
    async chargeOf(chargeId) {
      try {
        return chargeLike(await client.charges.retrieve(chargeId));
      } catch (error) {
        if (isMissing(error)) return null;
        throw error;
      }
    },

    async subscriptionOfCharge(paymentIntentId) {
      // Stripe's own road from a payment to the bill it paid, and from the bill to its plan.
      const listed = await client.invoicePayments.list({
        payment: { type: "payment_intent", payment_intent: paymentIntentId },
        expand: ["data.invoice"],
        limit: PAGE,
      });
      for (const payment of listed.data) {
        const invoice = payment.invoice;
        if (typeof invoice !== "object" || invoice === null || invoice.deleted === true) continue;
        const subscription = invoice.parent?.subscription_details?.subscription;
        if (subscription !== null && subscription !== undefined) return idOf(subscription);
      }
      return null;
    },

    async planOf(subscriptionId) {
      try {
        return subscriptionLike(await client.subscriptions.retrieve(subscriptionId));
      } catch (error) {
        if (isMissing(error)) return null;
        throw error;
      }
    },

    async cancelSubscriptionNow(subscriptionId) {
      try {
        // At once, with no bill for the part of the period used and no final bill.
        await client.subscriptions.cancel(subscriptionId, { prorate: false, invoice_now: false });
        return true;
      } catch (error) {
        // A plan Stripe no longer has, or one already cancelled, has nothing left to cancel.
        if (isMissing(error)) return false;
        throw error;
      }
    },
  };
}

/**
 * The three requests Your plan makes of Stripe (plan 29-05): read the portal setups, make one visit to Stripe's own
 * page, and read a customer's newest bill. Kept apart from `billingStripeOn`'s seven, as the plan-ending four are, so
 * a sync or a checkout is never handed a way to open anyone's page. None of them charges, refunds or changes a plan.
 */
export function portalStripeOn(client: Stripe): PortalStripe {
  return {
    async portalSetups() {
      const listed = await client.billingPortal.configurations.list(portalSetupsListParams(PAGE));
      return listed.data.map((found) => observedPortalSetup(found));
    },

    async createPortalSession(params) {
      const session = await client.billingPortal.sessions.create(params);
      return session.url ?? null;
    },

    async latestBill(customerId) {
      try {
        const listed = await client.invoices.list({ customer: customerId, limit: 1 });
        const bill = listed.data[0];
        return bill === undefined ? null : { status: bill.status ?? null, payPage: bill.hosted_invoice_url ?? null };
      } catch (error) {
        // A customer Stripe no longer has is a customer with no bill.
        if (isMissing(error)) return null;
        throw error;
      }
    },
  };
}

/** One of the SDK's subscriptions, cut down to what moving up reads: its state, and each item's own id and price. */
export function moveUpPlanLike(subscription: Stripe.Subscription): MoveUpPlanLike {
  return {
    id: subscription.id,
    status: subscription.status,
    cancel_at: subscription.cancel_at ?? null,
    cancel_at_period_end: subscription.cancel_at_period_end === true,
    // The moment its billing is counted from, and (below) its price's own figure: what the one rule for a plan
    // bought in the free month and not yet charged reads (plan 30-12). Nothing of the card or the bill.
    billing_cycle_anchor: typeof subscription.billing_cycle_anchor === "number" ? subscription.billing_cycle_anchor : null,
    items: {
      data: subscription.items.data.map((item) => ({
        id: item.id,
        current_period_end: item.current_period_end,
        price: {
          id: item.price.id,
          product: idOf(item.price.product),
          recurring: item.price.recurring ? { interval: item.price.recurring.interval } : null,
          unit_amount: item.price.unit_amount ?? null,
        },
      })),
    },
  };
}

/**
 * Moving up's three requests (plan 29-06): read a customer's plans with each item's own id and price, list the portal
 * setups, and open Stripe's own page straight on confirming one change. Kept apart from `billingStripeOn`'s seven and
 * from Your plan's three, so nothing else is handed a way to open the page that changes a plan. The page charges
 * nothing until the shaper confirms on it; the request carries the key handed in, so the same press opens one page.
 */
export function moveUpStripeOn(client: Stripe): MoveUpStripe {
  return {
    async plansOf(customerId) {
      try {
        const listed = await client.subscriptions.list({ customer: customerId, status: "all", limit: PAGE });
        return listed.data.map(moveUpPlanLike);
      } catch (error) {
        // A customer Stripe no longer has is a customer with no plans.
        if (isMissing(error)) return [];
        throw error;
      }
    },

    async portalSetups() {
      const listed = await client.billingPortal.configurations.list(portalSetupsListParams(PAGE));
      return listed.data.map((found) => observedPortalSetup(found));
    },

    async createMoveUpSession(params, idempotencyKey) {
      const session = await client.billingPortal.sessions.create(params, { idempotencyKey });
      return session.url ?? null;
    },
  };
}

/**
 * Checks that a message is Stripe's own, with the SDK's verifier, and answers it cut down to what the app reads
 * (plan 29-04). `body` is the request's text exactly as it arrived: the signature is over those very bytes, so it is
 * checked before anything is parsed. Throws for a wrong or missing signature, a body changed after signing, and a
 * signature older than Stripe's own five minutes at `receivedAtMs`. An empty secret verifies nothing.
 *
 * Needs no key: only the signing secret, which is handed in. Nothing thrown here is ever logged by a caller.
 */
export function verifyStripeMessage(body: string, signatureHeader: string, secret: string, receivedAtMs: number): StripeMessage {
  if (secret === "") throw new Error("billing: no signing secret, so no message can be verified");
  const event = Stripe.webhooks.constructEvent(body, signatureHeader, secret, undefined, undefined, receivedAtMs);
  return { type: event.type, livemode: event.livemode, created: event.created, object: event.data.object };
}

/** The settings the key is read from: the process's own, or a stand-in handed in by a test. */
export type KeySettings = Readonly<Record<string, string | undefined>>;

/** The server's own settings. The one place this file reaches for them. */
const SERVER_SETTINGS: KeySettings = process.env;

/** Vercel's own word for where the code is running: the one read of it in this file. Not set on a developer's machine. */
const placeOf = (settings: KeySettings): string | undefined => settings.VERCEL_ENV;

/**
 * True on a Preview deployment (29-REVIEW WR-01). A Preview reads and writes the live site's database while holding,
 * at most, a test key, and Stripe tells a test key that a live customer does not exist. So a Preview can never be
 * sure an account's plan is ended, and never deletes an account that has a customer at Stripe (`end-plan.ts`).
 */
export function isPreviewDeployment(settings: KeySettings = SERVER_SETTINGS): boolean {
  return placeOf(settings) === PREVIEW_ENV;
}

/**
 * The SDK's client for a request the server is handling, or null when there is no key that may be used here: none set,
 * one that is not a Stripe secret key, a live key off the live site, or a test key on it. Never leaves this file.
 */
function clientForServer(settings: KeySettings): { client: Stripe; mode: StripeKeyMode } | null {
  const key = settings[STRIPE_KEY_ENV];
  const verdict = classifyStripeKey(key);
  if (verdict.status !== "ok" || typeof key !== "string") return null;
  if (!keyPlace(verdict.mode, placeOf(settings))) return null;
  return { client: new Stripe(key), mode: verdict.mode };
}

/** Stripe for a request the server is handling, or null when there is no key that may be used here. */
export function stripeForServer(settings: KeySettings = SERVER_SETTINGS): { stripe: BillingStripe; mode: StripeKeyMode } | null {
  const made = clientForServer(settings);
  return made === null ? null : { stripe: billingStripeOn(made.client), mode: made.mode };
}

/**
 * The four plan-ending requests for a request the server is handling (plan 29-04), under exactly the same rule for
 * which key may be used where. Null wherever `stripeForServer` is null.
 */
export function planEndingStripeForServer(settings: KeySettings = SERVER_SETTINGS): PlanEndingStripe | null {
  const made = clientForServer(settings);
  return made === null ? null : planEndingStripeOn(made.client);
}

/**
 * Your plan's three requests for a request the server is handling (plan 29-05), under exactly the same rule for which
 * key may be used where. Null wherever `stripeForServer` is null.
 */
export function portalStripeForServer(settings: KeySettings = SERVER_SETTINGS): PortalStripe | null {
  const made = clientForServer(settings);
  return made === null ? null : portalStripeOn(made.client);
}

/**
 * Moving up's three requests for a request the server is handling (plan 29-06), under exactly the same rule for which
 * key may be used where. Null wherever `stripeForServer` is null.
 */
export function moveUpStripeForServer(settings: KeySettings = SERVER_SETTINGS): MoveUpStripe | null {
  const made = clientForServer(settings);
  return made === null ? null : moveUpStripeOn(made.client);
}

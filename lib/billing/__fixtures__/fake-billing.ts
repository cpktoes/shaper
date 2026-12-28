/**
 * Stand-ins for Stripe and for the account record (Phase 29), for every billing test in the phase. Nothing here
 * touches a network or a database: both are kept in memory, in this file.
 *
 * - **The pretend Stripe** keeps customers, plans, prices and checkouts, and answers the seven requests billing makes
 *   (`BillingStripe` in `sync.ts`) the way Stripe does where it matters: the same idempotency key answers the same
 *   customer or checkout, a customer that is gone has no plans, and a checkout that is paid for becomes a plan.
 * - **The pretend record** keeps one row an account and a list of consent rows, and its guarded write behaves as the
 *   real statement does: `writePaidFacts` writes only where the row was last written from an earlier read, and
 *   answers the plan as it stood at the very moment of the write and as it is now (`lib/db/billing-writes.ts`).
 * - **The clock** moves on one second each time it is read, so two reads of Stripe are never at the same moment.
 * - **The founder's note** (plan 29-04) is a list: `notes` holds every change a sync told of, with the customer it
 *   was about, in order. Nothing is sent anywhere.
 *
 * `calls` lists everything asked of either, in order, so a test can hold that the consent row was written before the
 * checkout was made, or that Stripe was not asked at all.
 */

import type { BillingRow, BillingStore, ConsentToRecord, PaidFactsToWrite, PlanCopy } from "@/lib/db/billing-writes";
import { CONSENT_WINDOW_MS } from "@/lib/db/billing-writes";
import type { AccountRecord } from "@/lib/entitlements/reader";
import type { PlanChange } from "../plan-change";
import type { StripeInvoiceLike, StripeSubscriptionLike } from "../plan-state";
import { PRICES, PRODUCTS, STRIPE_CURRENCY } from "../stripe-catalog";
import type { BillingStripe, CheckoutParams, CheckoutSessionLike, StripePriceLike, SyncDeps } from "../sync";

/** When the fake's clock starts. */
export const FAKE_START = new Date("2027-01-10T12:00:00.000Z");

const DAY_SECONDS = 24 * 60 * 60;

export interface FakeCustomer {
  id: string;
  clerkUserId: string;
  idempotencyKey: string;
  /** True once the customer is deleted at the pretend Stripe. */
  gone: boolean;
}

export interface FakeSubscription extends StripeSubscriptionLike {
  customer: string;
}

export interface FakeSession extends CheckoutSessionLike {
  customer: string;
  status: "open" | "expired" | "complete";
  params: CheckoutParams;
  idempotencyKey: string;
}

export interface FakeConsent extends ConsentToRecord {
  id: string;
  createdAt: Date;
  checkoutSessionId: string | null;
}

/** A row as the pretend record keeps it: the billing columns and the grant beside them. */
export interface FakeRow extends BillingRow {
  grantTier: string | null;
  grantEndsAt: Date | null;
}

/** One change a sync told the founder of, and the customer it was about. */
export interface FakeNote {
  change: PlanChange;
  stripeCustomerId: string;
}

export interface FakeBilling {
  /** What `syncFromStripe`, `syncForOwner` and `startCheckoutFor` are handed. */
  deps: SyncDeps;
  /** Everything asked of the pretend Stripe (`stripe.<name>`) and the pretend record (`store.<name>`), in order. */
  calls: string[];
  /** Every change `deps.notify` was told of, in order. A test may empty it. */
  notes: FakeNote[];
  clock: {
    /** The time now, without moving it on. */
    peek(): Date;
    set(to: Date): void;
    advance(ms: number): void;
  };
  stripe: {
    customers: FakeCustomer[];
    subscriptions: FakeSubscription[];
    prices: (StripePriceLike & { lookupKey: string })[];
    sessions: FakeSession[];
    /** Makes a customer as if an earlier press had, and answers its id. */
    addCustomer(clerkUserId: string): string;
    /** Deletes a customer at the pretend Stripe. */
    loseCustomer(customerId: string): void;
    /** Gives a customer a plan. With nothing said it is the low tier by the month, active, with a paid invoice. */
    addSubscription(customerId: string, overrides?: Partial<Omit<FakeSubscription, "items" | "customer">> & { lookupKey?: string }): FakeSubscription;
    /** The buyer pays on Stripe's page: the checkout is complete and its plan is active with a paid invoice. */
    pay(sessionId: string): FakeSubscription;
    /** Makes the next request named fail with this error, once. */
    failNext(call: keyof BillingStripe, error: unknown): void;
  };
  store: {
    rows: Map<string, FakeRow>;
    consents: FakeConsent[];
    /** Gives an account a record, as if it existed before billing did. */
    addRow(clerkUserId: string, overrides?: Partial<FakeRow>): FakeRow;
    /** Another tab stores this customer on the account a moment before the next `rememberCustomer`. */
    raceCustomer(clerkUserId: string, customerId: string): void;
    /** Makes the next write named fail with this error, once. */
    failNext(call: keyof BillingStore, error: unknown): void;
    /** A row as the reader is handed it. Null for an account with no record. */
    recordOf(clerkUserId: string): AccountRecord | null;
  };
}

/** A paid invoice made at a moment. */
export function paidInvoice(created: number): StripeInvoiceLike {
  return { status: "paid", created };
}

export function fakeBilling(): FakeBilling {
  let time = FAKE_START.getTime();
  let serial = 0;
  const next = (prefix: string) => `${prefix}_fake_${String((serial += 1)).padStart(4, "0")}`;
  const seconds = () => Math.floor(time / 1000);

  const calls: string[] = [];
  const notes: FakeNote[] = [];
  const failures = new Map<string, unknown>();
  const asked = (name: string) => {
    calls.push(name);
    if (failures.has(name)) {
      const error = failures.get(name);
      failures.delete(name);
      throw error;
    }
  };

  const customers: FakeCustomer[] = [];
  const subscriptions: FakeSubscription[] = [];
  const sessions: FakeSession[] = [];
  const prices = PRICES.map((price) => ({
    id: `price_fake_${price.lookupKey}`,
    lookupKey: price.lookupKey,
    active: true,
    currency: STRIPE_CURRENCY as string,
    unit_amount: price.cents as number | null,
    product: price.productId as string,
    interval: price.interval as string | null,
  }));

  const rows = new Map<string, FakeRow>();
  const consents: FakeConsent[] = [];
  const races = new Map<string, string>();

  const emptyRow = (clerkUserId: string): FakeRow => ({
    clerkUserId,
    grantTier: null,
    grantEndsAt: null,
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    paidTier: null,
    paidInterval: null,
    paidStatus: null,
    paidPeriodEnd: null,
    paidCancelAt: null,
    pastDueSince: null,
    billingSyncedAt: null,
    paidPlanCount: null,
  });
  const rowOfCustomer = (customerId: string) => [...rows.values()].find((row) => row.stripeCustomerId === customerId) ?? null;
  /** The copy of a plan a row holds, as the real write returns it. */
  const planCopyOf = (row: FakeRow): PlanCopy => ({
    subscriptionId: row.stripeSubscriptionId,
    tier: row.paidTier,
    interval: row.paidInterval,
    status: row.paidStatus,
    periodEnd: row.paidPeriodEnd,
    cancelAt: row.paidCancelAt,
    pastDueSince: row.pastDueSince,
    liveCount: row.paidPlanCount,
  });
  const billingOf = (row: FakeRow): BillingRow => {
    const { grantTier: _grantTier, grantEndsAt: _grantEndsAt, ...billing } = row;
    void _grantTier;
    void _grantEndsAt;
    return { ...billing };
  };

  const addCustomer = (clerkUserId: string, idempotencyKey = `seeded:${clerkUserId}:${serial}`): string => {
    const customer = { id: next("cus"), clerkUserId, idempotencyKey, gone: false };
    customers.push(customer);
    return customer.id;
  };

  const addSubscription: FakeBilling["stripe"]["addSubscription"] = (customerId, overrides = {}) => {
    const { lookupKey = "low_month", ...rest } = overrides;
    const price = prices.find((one) => one.lookupKey === lookupKey);
    if (!price) throw new Error(`the fake has no price under ${lookupKey}`);
    const start = seconds();
    const subscription: FakeSubscription = {
      id: next("sub"),
      customer: customerId,
      status: "active",
      created: start,
      cancel_at: null,
      cancel_at_period_end: false,
      canceled_at: null,
      ended_at: null,
      latest_invoice: paidInvoice(start),
      items: {
        data: [
          {
            current_period_start: start,
            current_period_end: start + (price.interval === "year" ? 365 : 30) * DAY_SECONDS,
            price: { product: price.product, recurring: price.interval === null ? null : { interval: price.interval } },
          },
        ],
      },
      ...rest,
    };
    subscriptions.push(subscription);
    return subscription;
  };

  const stripe: BillingStripe = {
    async listSubscriptions(customerId) {
      asked("stripe.listSubscriptions");
      if (customers.find((customer) => customer.id === customerId)?.gone !== false) return [];
      return subscriptions.filter((subscription) => subscription.customer === customerId).map(({ customer: _customer, ...plan }) => (void _customer, structuredClone(plan)));
    },
    async customerExists(customerId) {
      asked("stripe.customerExists");
      return customers.find((customer) => customer.id === customerId)?.gone === false;
    },
    async createCustomer(clerkUserId, idempotencyKey) {
      asked("stripe.createCustomer");
      // The same key answers the customer it made the first time, gone or not, as Stripe does for a day.
      const before = customers.find((customer) => customer.idempotencyKey === idempotencyKey);
      return before?.id ?? addCustomer(clerkUserId, idempotencyKey);
    },
    async activePrices(lookupKey) {
      asked("stripe.activePrices");
      return prices.filter((price) => price.lookupKey === lookupKey && price.active).map(({ lookupKey: _lookupKey, ...price }) => (void _lookupKey, { ...price }));
    },
    async createCheckoutSession(params, idempotencyKey) {
      asked("stripe.createCheckoutSession");
      const before = sessions.find((session) => session.idempotencyKey === idempotencyKey);
      if (before) return { id: before.id, url: before.url, created: before.created };
      const id = next("cs");
      const session: FakeSession = {
        id,
        url: `https://checkout.stripe.example/c/pay/${id}`,
        created: seconds(),
        customer: params.customer,
        status: "open",
        params: structuredClone(params),
        idempotencyKey,
      };
      sessions.push(session);
      return { id: session.id, url: session.url, created: session.created };
    },
    async openCheckoutSessions(customerId) {
      asked("stripe.openCheckoutSessions");
      return sessions.filter((session) => session.customer === customerId && session.status === "open").map(({ id, url, created }) => ({ id, url, created }));
    },
    async expireCheckoutSession(sessionId) {
      asked("stripe.expireCheckoutSession");
      const session = sessions.find((one) => one.id === sessionId);
      if (!session || session.status !== "open") throw Object.assign(new Error("only an open checkout can be expired"), { type: "StripeInvalidRequestError" });
      session.status = "expired";
    },
  };

  const store: BillingStore = {
    async rowOfOwner(clerkUserId) {
      asked("store.rowOfOwner");
      const row = rows.get(clerkUserId);
      return row ? billingOf(row) : null;
    },
    async rowOfCustomer(customerId) {
      asked("store.rowOfCustomer");
      const row = rowOfCustomer(customerId);
      return row ? billingOf(row) : null;
    },
    async rememberCustomer(clerkUserId, customerId) {
      asked("store.rememberCustomer");
      const row = rows.get(clerkUserId) ?? emptyRow(clerkUserId);
      rows.set(clerkUserId, row);
      const raced = races.get(clerkUserId);
      if (raced !== undefined) {
        races.delete(clerkUserId);
        row.stripeCustomerId ??= raced;
      }
      // Keeps a customer already stored, and answers the one that is stored.
      row.stripeCustomerId ??= customerId;
      return row.stripeCustomerId;
    },
    async replaceCustomer(clerkUserId, goneCustomerId, customerId, at) {
      asked("store.replaceCustomer");
      const row = rows.get(clerkUserId);
      if (!row) return null;
      if (row.stripeCustomerId === goneCustomerId) {
        Object.assign(row, {
          stripeCustomerId: customerId,
          stripeSubscriptionId: null,
          paidTier: null,
          paidInterval: null,
          paidStatus: null,
          paidPeriodEnd: null,
          paidCancelAt: null,
          pastDueSince: null,
          paidPlanCount: 0,
          billingSyncedAt: at,
        });
      }
      return row.stripeCustomerId;
    },
    async recordConsent(consent) {
      asked("store.recordConsent");
      const row: FakeConsent = { ...consent, id: next("consent"), createdAt: new Date(time), checkoutSessionId: null };
      consents.push(row);
      return row.id;
    },
    async attachCheckoutSession(consentId, checkoutSessionId) {
      asked("store.attachCheckoutSession");
      const consent = consents.find((one) => one.id === consentId);
      if (consent && consent.checkoutSessionId === null) consent.checkoutSessionId = checkoutSessionId;
    },
    async recentConsentCount(clerkUserId, now) {
      asked("store.recentConsentCount");
      const since = now.getTime() - CONSENT_WINDOW_MS;
      return consents.filter((consent) => consent.clerkUserId === clerkUserId && consent.createdAt.getTime() > since).length;
    },
    async writePaidFacts(customerId, facts: PaidFactsToWrite, fetchedAt) {
      asked("store.writePaidFacts");
      const row = rowOfCustomer(customerId);
      if (!row) return null;
      // The real statement's guard: only where the row was last written from an earlier read.
      if (row.billingSyncedAt !== null && !(row.billingSyncedAt.getTime() < fetchedAt.getTime())) return null;
      // As the real statement does under its lock: the plan as it stands at the moment of this write, not as it stood
      // when the caller last read it.
      const before = planCopyOf(row);
      Object.assign(row, {
        stripeSubscriptionId: facts.subscriptionId,
        paidTier: facts.tier,
        paidInterval: facts.interval,
        paidStatus: facts.status,
        paidPeriodEnd: facts.periodEnd,
        paidCancelAt: facts.cancelAt,
        pastDueSince: facts.pastDueSince,
        paidPlanCount: facts.liveCount,
        billingSyncedAt: fetchedAt,
      });
      return { before, after: planCopyOf(row) };
    },
  };

  return {
    deps: {
      stripe,
      store,
      now: () => {
        const at = new Date(time);
        time += 1000;
        return at;
      },
      notify: (change, stripeCustomerId) => {
        notes.push({ change, stripeCustomerId });
      },
    },
    calls,
    notes,
    clock: {
      peek: () => new Date(time),
      set: (to) => {
        time = to.getTime();
      },
      advance: (ms) => {
        time += ms;
      },
    },
    stripe: {
      customers,
      subscriptions,
      prices,
      sessions,
      addCustomer: (clerkUserId) => addCustomer(clerkUserId),
      loseCustomer: (customerId) => {
        const customer = customers.find((one) => one.id === customerId);
        if (customer) customer.gone = true;
      },
      addSubscription,
      pay: (sessionId) => {
        const session = sessions.find((one) => one.id === sessionId);
        if (!session || session.status !== "open") throw new Error("the fake can only pay for an open checkout");
        session.status = "complete";
        const price = prices.find((one) => one.id === session.params.line_items[0].price);
        if (!price) throw new Error("the fake's checkout names a price it does not have");
        return addSubscription(session.customer, { lookupKey: price.lookupKey });
      },
      failNext: (call, error) => {
        failures.set(`stripe.${call}`, error);
      },
    },
    store: {
      rows,
      consents,
      addRow: (clerkUserId, overrides = {}) => {
        const row = { ...emptyRow(clerkUserId), ...overrides };
        rows.set(clerkUserId, row);
        return row;
      },
      raceCustomer: (clerkUserId, customerId) => {
        races.set(clerkUserId, customerId);
      },
      failNext: (call, error) => {
        failures.set(`store.${call}`, error);
      },
      recordOf: (clerkUserId) => {
        const row = rows.get(clerkUserId);
        if (!row) return null;
        return {
          grantTier: row.grantTier,
          grantEndsAt: row.grantEndsAt,
          paidTier: row.paidTier,
          paidStatus: row.paidStatus,
          paidPeriodEnd: row.paidPeriodEnd,
          paidCancelAt: row.paidCancelAt,
          pastDueSince: row.pastDueSince,
        };
      },
    },
  };
}

/** The two products' ids, by tier, for a test that builds a plan by hand. */
export const FAKE_PRODUCT = Object.freeze({
  low: PRODUCTS.find((product) => product.tier === "low")!.id,
  high: PRODUCTS.find((product) => product.tier === "high")!.id,
});

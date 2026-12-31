import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";
import { foundingDates } from "@/lib/entitlements/founding";
import { earlyStanding, entitlementsFor } from "@/lib/entitlements/reader";
import { TIER_PRICE_CENTS } from "@/lib/entitlements/tier-table";
import { fakeBilling } from "./__fixtures__/fake-billing";
import { endPlanOfCharge } from "./end-plan";
import type { PlanChange } from "./plan-change";
import { STRIPE_WEBHOOK_SECRET_ENV, verifyStripeMessage } from "./stripe-client";
import { customerHasLivePlan, syncFromStripe } from "./sync";
import {
  STRIPE_EVENTS,
  STRIPE_SIGNATURE_HEADER,
  STRIPE_WEBHOOK_BODIES,
  handleStripeEvent,
  handleStripeWebhook,
  unreadyStripeWebhook,
  type StripeMessage,
  type StripeWebhookDeps,
  type StripeWebhookLogLevel,
} from "./webhook";

/**
 * Stripe's own messages reaching the app (Phase 29, plan 29-04), pinned as sentences about what a message may and may
 * not do. Nothing here reaches Stripe or a database: the signature is made with Stripe's own test header generator and
 * a made-up secret, checked by the real verifier, and everything else the handler is handed is a stand-in.
 *
 * The secret below is made up, with words and hyphens in it, so nothing that scans for a real one can mistake it.
 */

const SECRET = ["whsec", "made-up-for-a-unit-test"].join("_");
const OTHER_SECRET = ["whsec", "another-made-up-secret"].join("_");
const ADDRESS = "https://www.shaperassistant.com/api/webhooks/stripe";
const NOW_MS = Date.UTC(2027, 0, 10, 12, 0, 0);
const NOW_SECONDS = Math.floor(NOW_MS / 1000);
const CUSTOMER = "cus_test_shaper";
const EMAIL = "shaper@example.com";

type RecordedLog = { level: StripeWebhookLogLevel; line: string };

/** One of Stripe's messages as it is sent: the envelope, and the thing it is about. */
function payloadOf(type: string, object: Record<string, unknown>, overrides: Record<string, unknown> = {}) {
  return { id: "evt_test_0001", object: "event", api_version: "2026-12-16.endive", created: NOW_SECONDS, livemode: false, type, data: { object }, ...overrides };
}

/** A request signed the way Stripe signs one, with its own generator. */
function signedRequest(payload: unknown, options: { secret?: string; signedAtMs?: number; body?: string } = {}): Request {
  const body = JSON.stringify(payload);
  const header = Stripe.webhooks.generateTestHeaderString({
    payload: body,
    secret: options.secret ?? SECRET,
    timestamp: Math.floor((options.signedAtMs ?? NOW_MS) / 1000),
  });
  return new Request(ADDRESS, { method: "POST", body: options.body ?? body, headers: { [STRIPE_SIGNATURE_HEADER]: header } });
}

function makeDeps(overrides: Partial<StripeWebhookDeps> = {}) {
  const logs: RecordedLog[] = [];
  const sync = vi.fn<(stripeCustomerId: string) => Promise<{ kind: string }>>(async () => ({ kind: "synced" }));
  // The real verifier, with the made-up secret and a clock that stands still.
  const verify = vi.fn((body: string, signature: string) => verifyStripeMessage(body, signature, SECRET, NOW_MS));
  // What only a refund or a dispute asks for. Left alone, each stands for a customer of ours with nothing to end.
  const knownCustomer = vi.fn<StripeWebhookDeps["knownCustomer"]>(async () => true);
  const chargeOf = vi.fn<StripeWebhookDeps["chargeOf"]>(async () => null);
  const endPlan = vi.fn<StripeWebhookDeps["endPlanOfCharge"]>(async () => ({ outcome: "nothing-to-end", planFound: false, subscriptionId: null, tier: null, interval: null }));
  const noteRefund = vi.fn<StripeWebhookDeps["noteRefund"]>(async () => null);
  const notify = vi.fn<(change: PlanChange, stripeCustomerId: string) => void>();
  // What only a paid bill for a customer nobody here knows asks for (Phase 32, plan 32-02).
  const hasLivePlan = vi.fn<StripeWebhookDeps["customerHasLivePlan"]>(async () => false);
  const deps: StripeWebhookDeps = {
    ready: true,
    verify,
    keyMode: "test",
    sync,
    knownCustomer,
    customerHasLivePlan: hasLivePlan,
    chargeOf,
    endPlanOfCharge: endPlan,
    noteRefund,
    notify,
    log: (level, line) => logs.push({ level, line }),
    ...overrides,
  };
  return { deps, logs, sync, verify, knownCustomer, hasLivePlan, chargeOf, endPlan, noteRefund, notify };
}

const USER = "user_test_shaper";

/**
 * The handler joined to the pretend Stripe and the pretend record, the way the route joins it to the real ones: the
 * real sync, the real rule for ending a charge's plan, and a record whose refund mark behaves as the real statement
 * does. `order` lists what happened, in order, by the names a reader would use.
 */
function wired(overrides: Partial<StripeWebhookDeps> = {}) {
  const fake = fakeBilling();
  const customerId = fake.stripe.addCustomer(USER);
  fake.store.addRow(USER, { stripeCustomerId: customerId });
  const made = makeDeps({
    sync: (id) => syncFromStripe(fake.deps, id),
    knownCustomer: async (id) => (await fake.deps.store.rowOfCustomer(id)) !== null,
    customerHasLivePlan: (id) => customerHasLivePlan(fake.deps, id),
    chargeOf: (id) => fake.ending.chargeOf(id),
    endPlanOfCharge: (charge) => endPlanOfCharge({ ending: fake.ending }, charge),
    noteRefund: (id, at) => fake.deps.store.noteRefund(id, at),
    notify: (change, id) => {
      fake.calls.push("notify");
      return fake.deps.notify(change, id);
    },
    ...overrides,
  });
  /** The notes about a refund or a dispute. The sync's own notes (a new plan and so on) are left out. */
  const notes = () => fake.notes.filter((note) => note.change.kind === "refunded" || note.change.kind === "disputed");
  return { ...made, fake, customerId, notes, row: () => fake.store.rows.get(USER)! };
}

/** `charge.refunded` as Stripe sends it for a charge: the customer rides on the charge itself. */
function refundMessage(charge: { id: string; customer: string | null; paymentIntent: string | null }, options: { full?: boolean; createdSeconds?: number } = {}) {
  const full = options.full ?? true;
  return payloadOf(
    "charge.refunded",
    {
      id: charge.id,
      object: "charge",
      customer: charge.customer,
      payment_intent: charge.paymentIntent,
      refunded: full,
      amount: 600,
      amount_refunded: full ? 600 : 300,
      billing_details: { email: EMAIL },
    },
    { created: options.createdSeconds ?? NOW_SECONDS },
  );
}

/** `charge.dispute.created` as Stripe sends it: it names the charge by its id, and no customer. */
function disputeMessage(chargeId: unknown) {
  return payloadOf("charge.dispute.created", { id: "dp_test_0001", object: "dispute", charge: chargeId, amount: 600, reason: "fraudulent", evidence: { customer_email_address: EMAIL } });
}

/** No answer and no log line may carry any of these. */
function expectNothingLeaked(bodyText: string, logs: RecordedLog[], needles: string[]) {
  for (const needle of needles) {
    expect(bodyText).not.toContain(needle);
    for (const { line } of logs) expect(line).not.toContain(needle);
  }
}

const PLAN_MESSAGES: [string, Record<string, unknown>][] = [
  ["checkout.session.completed", { id: "cs_test_1", object: "checkout.session", customer: CUSTOMER, payment_status: "paid", customer_details: { email: EMAIL } }],
  ["customer.subscription.created", { id: "sub_test_1", object: "subscription", customer: CUSTOMER, status: "active" }],
  ["customer.subscription.updated", { id: "sub_test_1", object: "subscription", customer: CUSTOMER, status: "past_due" }],
  ["customer.subscription.deleted", { id: "sub_test_1", object: "subscription", customer: CUSTOMER, status: "canceled" }],
  ["invoice.paid", { id: "in_test_1", object: "invoice", customer: CUSTOMER, status: "paid", customer_email: EMAIL }],
  ["invoice.payment_failed", { id: "in_test_1", object: "invoice", customer: CUSTOMER, status: "open", customer_email: EMAIL }],
];

describe("a server that cannot take a message turns every one away", () => {
  it("no key or no signing secret: 400 with a fixed body, nothing verified, nothing read", async () => {
    const { deps, logs, sync, verify } = makeDeps({ ready: false });
    const response = await handleStripeWebhook(signedRequest(payloadOf("invoice.paid", { customer: CUSTOMER })), deps);
    expect(response.status).toBe(400);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.refused);
    expect(verify).not.toHaveBeenCalled();
    expect(sync).not.toHaveBeenCalled();
    expect(logs).toEqual([{ level: "warn", line: "Stripe webhook: refused, this server has no Stripe key it may use or no signing secret" }]);
  });

  it("the stand-in for a server with no key refuses the same way, and nothing on it is ever reached", async () => {
    const logs: RecordedLog[] = [];
    const deps = unreadyStripeWebhook((level, line) => logs.push({ level, line }));
    expect(deps.ready).toBe(false);
    const response = await handleStripeWebhook(signedRequest(payloadOf("invoice.paid", { customer: CUSTOMER })), deps);
    expect(response.status).toBe(400);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.refused);
    expect(logs).toHaveLength(1);
    // Asked directly, every part of it refuses rather than doing anything.
    expect(() => deps.verify("{}", "t=1,v1=none")).toThrow();
    await expect(deps.sync(CUSTOMER)).rejects.toThrow();
    await expect(deps.knownCustomer(CUSTOMER)).rejects.toThrow();
    await expect(deps.customerHasLivePlan(CUSTOMER)).rejects.toThrow();
    await expect(deps.chargeOf("ch_test_1")).rejects.toThrow();
    await expect(deps.endPlanOfCharge({ id: "ch_test_1", customer: CUSTOMER, paymentIntent: null, refunded: true })).rejects.toThrow();
    await expect(deps.noteRefund(CUSTOMER, new Date(NOW_MS))).rejects.toThrow();
    expect(() => deps.notify({ kind: "refunded", tier: null, interval: null }, CUSTOMER)).toThrow();
  });
});

describe("only a message Stripe signed is read (T-29-16, T-29-17)", () => {
  it("no signature header: 400, nothing verified, the sync never called", async () => {
    const { deps, sync, verify } = makeDeps();
    const body = JSON.stringify(payloadOf("invoice.paid", { customer: CUSTOMER }));
    const response = await handleStripeWebhook(new Request(ADDRESS, { method: "POST", body }), deps);
    expect(response.status).toBe(400);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.refused);
    expect(verify).not.toHaveBeenCalled();
    expect(sync).not.toHaveBeenCalled();
  });

  it("signed with another secret: 400, the sync never called", async () => {
    const { deps, logs, sync, verify } = makeDeps();
    const response = await handleStripeWebhook(signedRequest(payloadOf("invoice.paid", { customer: CUSTOMER }), { secret: OTHER_SECRET }), deps);
    expect(response.status).toBe(400);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.refused);
    expect(verify).toHaveBeenCalledTimes(1);
    expect(sync).not.toHaveBeenCalled();
    expect(logs).toEqual([{ level: "warn", line: "Stripe webhook: refused, the signature did not verify" }]);
  });

  it("a body changed after it was signed: 400, the sync never called", async () => {
    const { deps, sync } = makeDeps();
    const changed = JSON.stringify(payloadOf("invoice.paid", { customer: "cus_test_someone_else" }));
    const response = await handleStripeWebhook(signedRequest(payloadOf("invoice.paid", { customer: CUSTOMER }), { body: changed }), deps);
    expect(response.status).toBe(400);
    expect(sync).not.toHaveBeenCalled();
  });

  it("a signature that is not one at all: 400, the sync never called", async () => {
    const { deps, sync } = makeDeps();
    const body = JSON.stringify(payloadOf("invoice.paid", { customer: CUSTOMER }));
    const request = new Request(ADDRESS, { method: "POST", body, headers: { [STRIPE_SIGNATURE_HEADER]: "let-me-in" } });
    expect((await handleStripeWebhook(request, deps)).status).toBe(400);
    expect(sync).not.toHaveBeenCalled();
  });

  it("signed more than Stripe's five minutes ago: 400, the sync never called", async () => {
    const { deps, sync } = makeDeps();
    const stale = signedRequest(payloadOf("invoice.paid", { customer: CUSTOMER }), { signedAtMs: NOW_MS - (5 * 60 + 1) * 1000 });
    expect((await handleStripeWebhook(stale, deps)).status).toBe(400);
    expect(sync).not.toHaveBeenCalled();
  });

  it("signed just inside the five minutes: taken", async () => {
    const { deps, sync } = makeDeps();
    const recent = signedRequest(payloadOf("invoice.paid", { customer: CUSTOMER }), { signedAtMs: NOW_MS - (5 * 60 - 1) * 1000 });
    expect((await handleStripeWebhook(recent, deps)).status).toBe(200);
    expect(sync).toHaveBeenCalledTimes(1);
  });

  it("a refusal says the same thing whatever was wrong, and never repeats what it was sent", async () => {
    const { deps, logs } = makeDeps();
    const response = await handleStripeWebhook(signedRequest(payloadOf("invoice.paid", { customer: CUSTOMER, customer_email: EMAIL }), { secret: OTHER_SECRET }), deps);
    expectNothingLeaked(await response.text(), logs, [CUSTOMER, EMAIL, SECRET, OTHER_SECRET, "v1="]);
  });
});

describe("a message for the other kind of key is turned away (T-29-19)", () => {
  it("a live message on a server holding a test key: 400, the sync never called", async () => {
    const { deps, logs, sync } = makeDeps({ keyMode: "test" });
    const response = await handleStripeWebhook(signedRequest(payloadOf("invoice.paid", { customer: CUSTOMER }, { livemode: true })), deps);
    expect(response.status).toBe(400);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.refused);
    expect(sync).not.toHaveBeenCalled();
    expect(logs).toEqual([{ level: "warn", line: "Stripe webhook: refused, the message is for the other kind of key (test or live) than this server holds" }]);
  });

  it("a test message on a server holding a live key: 400, the sync never called", async () => {
    const { deps, sync } = makeDeps({ keyMode: "live" });
    const response = await handleStripeWebhook(signedRequest(payloadOf("invoice.paid", { customer: CUSTOMER }, { livemode: false })), deps);
    expect(response.status).toBe(400);
    expect(sync).not.toHaveBeenCalled();
  });

  it("a live message on a server holding a live key is taken", async () => {
    const { deps, sync } = makeDeps({ keyMode: "live" });
    const response = await handleStripeWebhook(signedRequest(payloadOf("invoice.paid", { customer: CUSTOMER }, { livemode: true })), deps);
    expect(response.status).toBe(200);
    expect(sync).toHaveBeenCalledExactlyOnceWith(CUSTOMER);
  });

  it("a message that does not say which it is, is turned away", async () => {
    const { deps, sync } = makeDeps();
    const { livemode: _livemode, ...unsaid } = payloadOf("invoice.paid", { customer: CUSTOMER });
    void _livemode;
    expect((await handleStripeWebhook(signedRequest(unsaid), deps)).status).toBe(400);
    expect(sync).not.toHaveBeenCalled();
  });
});

describe("a message only points at a customer: the app then asks Stripe (T-29-18)", () => {
  it.each(PLAN_MESSAGES)("%s: the sync is called once, with the customer's id and nothing else", async (type, object) => {
    const { deps, logs, sync } = makeDeps();
    const response = await handleStripeWebhook(signedRequest(payloadOf(type, object)), deps);
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).toBe(STRIPE_WEBHOOK_BODIES.received);
    expect(sync).toHaveBeenCalledExactlyOnceWith(CUSTOMER);
    expect(sync.mock.calls[0]).toHaveLength(1);
    expect(logs).toEqual([{ level: "info", line: `Stripe webhook: ${type}, the customer's plan was read from Stripe again` }]);
    expectNothingLeaked(text, logs, [CUSTOMER, EMAIL]);
  });

  it("a customer Stripe sent along whole is read by its id", async () => {
    const { deps, sync } = makeDeps();
    const response = await handleStripeWebhook(signedRequest(payloadOf("invoice.paid", { customer: { id: CUSTOMER, object: "customer", email: EMAIL } })), deps);
    expect(response.status).toBe(200);
    expect(sync).toHaveBeenCalledExactlyOnceWith(CUSTOMER);
  });

  it("what the message says about the plan changes nothing that is asked: a made-up status and tier ride nowhere", async () => {
    const said = makeDeps();
    const plain = makeDeps();
    const loud = { id: "sub_test_1", customer: CUSTOMER, status: "active", items: { data: [{ price: { product: "shaper_high", lookup_key: "high_year" } }] }, metadata: { tier: "high" } };
    await handleStripeWebhook(signedRequest(payloadOf("customer.subscription.updated", loud)), said.deps);
    await handleStripeWebhook(signedRequest(payloadOf("customer.subscription.updated", { customer: CUSTOMER })), plain.deps);
    expect(said.sync.mock.calls).toEqual(plain.sync.mock.calls);
    expect(said.sync.mock.calls).toEqual([[CUSTOMER]]);
  });

  it("the same message delivered twice: the sync is called each time, and both are answered 200", async () => {
    const { deps, sync } = makeDeps();
    const payload = payloadOf("invoice.paid", { customer: CUSTOMER });
    const first = await handleStripeWebhook(signedRequest(payload), deps);
    const second = await handleStripeWebhook(signedRequest(payload), deps);
    expect([first.status, second.status]).toEqual([200, 200]);
    expect(sync.mock.calls).toEqual([[CUSTOMER], [CUSTOMER]]);
  });

  it("a failed bill after a paid one, or the reverse: each only asks Stripe again, in the order they came", async () => {
    const { deps, sync } = makeDeps();
    for (const type of ["invoice.payment_failed", "invoice.paid", "invoice.payment_failed"]) {
      expect((await handleStripeWebhook(signedRequest(payloadOf(type, { customer: CUSTOMER })), deps)).status).toBe(200);
    }
    expect(sync.mock.calls).toEqual([[CUSTOMER], [CUSTOMER], [CUSTOMER]]);
  });

  it("a customer no account holds: answered as received and ignored", async () => {
    const { deps, logs } = makeDeps({ sync: vi.fn(async () => ({ kind: "no-record" })) });
    const response = await handleStripeWebhook(signedRequest(payloadOf("invoice.paid", { customer: CUSTOMER })), deps);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.ignored);
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: invoice.paid, about a customer no account here holds; nothing was written" }]);
  });
});

// 29-REVIEW IN-06 (Phase 32, plan 32-02; D-08). Such a message used to be answered and forgotten.
describe("a paid bill from a customer no account here holds: the founder is told (IN-06)", () => {
  const STRANGER_LINE = "Stripe webhook: invoice.paid, A PAYMENT FOR A PLAN FROM A CUSTOMER NO ACCOUNT HERE HOLDS: nothing was unlocked; look at the customer in Stripe";
  const IGNORED_LINE = (type: string) => `Stripe webhook: ${type}, about a customer no account here holds; nothing was written`;
  const paidBill = (customer: unknown = CUSTOMER) => signedRequest(payloadOf("invoice.paid", { id: "in_test_1", object: "invoice", customer, status: "paid", customer_email: EMAIL }));
  const nobody = () => vi.fn(async () => ({ kind: "no-record" }));

  it("Stripe says the customer has a live plan: one note with that customer's id, one fixed line, 200", async () => {
    const { deps, logs, notify, hasLivePlan } = makeDeps({ sync: nobody() });
    hasLivePlan.mockResolvedValue(true);
    const response = await handleStripeWebhook(paidBill(), deps);
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).toBe(STRIPE_WEBHOOK_BODIES.received);
    expect(hasLivePlan).toHaveBeenCalledExactlyOnceWith(CUSTOMER);
    expect(notify).toHaveBeenCalledExactlyOnceWith({ kind: "unknown-customer", tier: null, interval: null }, CUSTOMER);
    expect(logs).toEqual([{ level: "error", line: STRANGER_LINE }]);
    expectNothingLeaked(text, logs, [CUSTOMER, EMAIL]);
  });

  it("Stripe says the customer has no live plan: no note, and the line and the answer it always had", async () => {
    const { deps, logs, notify, hasLivePlan } = makeDeps({ sync: nobody() });
    const response = await handleStripeWebhook(paidBill(), deps);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.ignored);
    expect(hasLivePlan).toHaveBeenCalledExactlyOnceWith(CUSTOMER);
    expect(notify).not.toHaveBeenCalled();
    expect(logs).toEqual([{ level: "info", line: IGNORED_LINE("invoice.paid") }]);
  });

  it.each(PLAN_MESSAGES.filter(([type]) => type !== "invoice.paid"))("%s about such a customer: Stripe is not asked and nobody is told", async (type, object) => {
    const { deps, logs, notify, hasLivePlan } = makeDeps({ sync: nobody() });
    hasLivePlan.mockResolvedValue(true);
    const response = await handleStripeWebhook(signedRequest(payloadOf(type, object)), deps);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.ignored);
    expect(hasLivePlan).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
    expect(logs).toEqual([{ level: "info", line: IGNORED_LINE(type) }]);
  });

  it("Stripe cannot be asked: 500 so the message comes again, no note, and nothing of what was thrown is logged", async () => {
    const { deps, logs, notify, hasLivePlan } = makeDeps({ sync: nobody() });
    hasLivePlan.mockRejectedValue(new Error(`could not list ${CUSTOMER} for ${EMAIL}`));
    const response = await handleStripeWebhook(paidBill(), deps);
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).toBe(STRIPE_WEBHOOK_BODIES.failed);
    expect(notify).not.toHaveBeenCalled();
    expect(logs).toEqual([
      { level: "error", line: "Stripe webhook: invoice.paid, about a customer no account here holds, and Stripe could not be asked whether they have a plan; answering 500 so Stripe sends the message again" },
    ]);
    expectNothingLeaked(text, logs, [CUSTOMER, EMAIL, "could not list"]);
  });

  it.each(PLAN_MESSAGES)("%s about a customer an account does hold: the question is never asked", async (type, object) => {
    const { deps, notify, hasLivePlan } = makeDeps();
    hasLivePlan.mockResolvedValue(true);
    expect(await (await handleStripeWebhook(signedRequest(payloadOf(type, object)), deps)).text()).toBe(STRIPE_WEBHOOK_BODIES.received);
    expect(hasLivePlan).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it("a note that cannot be sent changes nothing: still 200", async () => {
    const { deps, logs, hasLivePlan } = makeDeps({ sync: nobody(), notify: () => Promise.reject(new Error(`no mail for ${EMAIL}`)) });
    hasLivePlan.mockResolvedValue(true);
    expect((await handleStripeWebhook(paidBill(), deps)).status).toBe(200);
    expect(logs).toEqual([{ level: "error", line: STRANGER_LINE }]);
  });

  it("joined to the real read: the founder is told, nothing is written to any account, and nobody gains a plan (T-32-15)", async () => {
    const { deps, fake, row } = wired();
    const stranger = fake.stripe.addCustomer("user_nobody_here_knows");
    fake.stripe.addSubscription(stranger, { lookupKey: "high_year" });
    const before = structuredClone(row());
    const response = await handleStripeWebhook(paidBill(stranger), deps);
    expect(response.status).toBe(200);
    expect(fake.notes).toEqual([{ change: { kind: "unknown-customer", tier: null, interval: null }, stripeCustomerId: stranger }]);
    expect(fake.calls).toEqual(["store.rowOfCustomer", "stripe.listSubscriptions", "notify"]);
    expect(fake.store.rows.size).toBe(1);
    expect(row()).toEqual(before);
  });
});

describe("what is ignored", () => {
  it.each([
    ["no customer at all", { id: "cs_test_1" }],
    ["an empty customer", { customer: "" }],
    ["a customer that is null", { customer: null }],
    ["a customer that is a number", { customer: 42 }],
    ["a customer object with no id", { customer: { email: EMAIL } }],
  ])("a plan message with %s: 200, the sync never called", async (_name, object) => {
    const { deps, logs, sync } = makeDeps();
    const response = await handleStripeWebhook(signedRequest(payloadOf("checkout.session.completed", object)), deps);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.ignored);
    expect(sync).not.toHaveBeenCalled();
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: checkout.session.completed named no customer; nothing to read" }]);
  });

  it("a type not in the list: 200, the sync never called, and the log names the type only", async () => {
    const { deps, logs, sync } = makeDeps();
    const response = await handleStripeWebhook(signedRequest(payloadOf("customer.updated", { id: CUSTOMER, customer: CUSTOMER, email: EMAIL })), deps);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.ignored);
    expect(sync).not.toHaveBeenCalled();
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: ignored a message of type customer.updated" }]);
  });

  it("a type that is not a plain name is never copied into the log", async () => {
    const { deps, logs } = makeDeps();
    const odd = `invoice.paid\nStripe webhook: ${EMAIL}`;
    const response = await handleStripeEvent({ type: odd, livemode: false, created: NOW_SECONDS, object: { customer: CUSTOMER } }, deps);
    expect(response.status).toBe(200);
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: ignored a message of type (not a plain name)" }]);
  });

  it("a message that is not an object at all is ignored the same way", async () => {
    const { deps, sync } = makeDeps();
    const message: StripeMessage = { type: "invoice.paid", livemode: false, created: NOW_SECONDS, object: "a text" };
    expect((await handleStripeEvent(message, deps)).status).toBe(200);
    expect(sync).not.toHaveBeenCalled();
  });
});

describe("when the read of Stripe fails, Stripe is asked to send the message again (T-29-22)", () => {
  it("the sync throws: 500 with a fixed body, and the error is not logged", async () => {
    const thrown = new Error(`could not write ${CUSTOMER} for ${EMAIL}`);
    const { deps, logs } = makeDeps({ sync: vi.fn(async () => Promise.reject(thrown)) });
    const response = await handleStripeWebhook(signedRequest(payloadOf("invoice.paid", { customer: CUSTOMER })), deps);
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).toBe(STRIPE_WEBHOOK_BODIES.failed);
    expect(logs).toEqual([{ level: "error", line: "Stripe webhook: invoice.paid, the plan could not be read or written; answering 500 so Stripe sends the message again" }]);
    expectNothingLeaked(text, logs, [CUSTOMER, EMAIL, "could not write"]);
  });

  // 29-SECURITY UF-10 (Phase 32, plan 32-02).
  it("joined to the real read, over a live plan whose customer Stripe does not know: 500, and the record is as it was", async () => {
    const { deps, logs, fake, customerId, row } = wired();
    fake.stripe.addSubscription(customerId);
    expect((await handleStripeWebhook(signedRequest(payloadOf("invoice.paid", { customer: customerId })), deps)).status).toBe(200);
    const before = structuredClone(row());
    expect(before).toMatchObject({ paidTier: "low", paidStatus: "active" });
    logs.length = 0;
    fake.notes.length = 0;

    fake.stripe.loseCustomer(customerId);
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await handleStripeWebhook(signedRequest(payloadOf("customer.subscription.updated", { customer: customerId })), deps);
    logged.mockRestore();
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).toBe(STRIPE_WEBHOOK_BODIES.failed);
    expect(row()).toEqual(before);
    expect(fake.notes).toEqual([]);
    expect(logs).toEqual([{ level: "error", line: "Stripe webhook: customer.subscription.updated, the plan could not be read or written; answering 500 so Stripe sends the message again" }]);
    expectNothingLeaked(text, logs, [customerId, USER]);
  });
});

// 30-REVIEW CR-01. A read that could not end the lower plan used to be answered 200, so Stripe never sent the
// message again, and once the first payment's day had passed nothing ever ended that plan.
describe("the lower plan that gives way to the top one could not be ended: Stripe is asked to send the message again (30-REVIEW CR-01)", () => {
  /** Launch day: Jan 5, 2027. The pretend clock starts five days later, inside the free month. */
  const LAUNCH = new Date("2027-01-05T17:00:00.000Z");
  const ANCHOR = Math.floor(foundingDates(LAUNCH)!.freeUntil.getTime() / 1000);
  const NOT_ENDED = (type: string) => ({
    level: "error" as const,
    line: `Stripe webhook: ${type}, the lower plan that gives way to the top plan could not be ended; answering 500 so Stripe sends the message again`,
  });
  type Wired = ReturnType<typeof wired>;
  /** A plan at the pretend Stripe as one bought in the free month stands: in force, no bill, the first payment ahead. */
  function waitingPlan({ fake, customerId }: Pick<Wired, "fake" | "customerId">, tier: "low" | "high") {
    // The top plan is paid for the day it is bought (32-CONTEXT D-14): in force, with a paid bill. Only the lower plan waits.
    if (tier === "high") return fake.stripe.addSubscription(customerId, { lookupKey: "founders_high_month" });
    const plan = fake.stripe.addSubscription(customerId, { lookupKey: `founders_${tier}_month`, billing_cycle_anchor: ANCHOR, latest_invoice: null });
    plan.items.data[0].current_period_end = ANCHOR;
    return plan;
  }
  /**
   * An early user who holds the lower plan, waiting for its first payment, and has just bought and paid for the top one.
   * `refusals` is how many of the read's own requests to end the lower plan Stripe refuses; the rest go through. Only
   * the read's request is refused: a refund's or a dispute's own ending of a charge's plan is left to work.
   */
  function earlyWithBothPlans(refusals: number) {
    let left = refusals;
    const made: Wired = wired({
      sync: (id) =>
        syncFromStripe(
          {
            ...made.fake.deps,
            ending: {
              cancelSubscriptionNow: async (subscriptionId) => {
                if (left > 0) {
                  left -= 1;
                  made.fake.calls.push("read.endRefused");
                  throw new Error(`Stripe would not end the plan of ${EMAIL}`);
                }
                return made.fake.deps.ending!.cancelSubscriptionNow(subscriptionId);
              },
            },
          },
          id,
        ),
    });
    made.row().foundingLaunchAt = LAUNCH;
    const lower = waitingPlan(made, "low");
    const top = waitingPlan(made, "high");
    return { ...made, lower, top };
  }
  const planMessage = (customerId: string) => payloadOf("customer.subscription.created", { id: "sub_test_1", object: "subscription", customer: customerId, status: "active" });
  const twoPlansNotes = (fake: Wired["fake"]) => fake.notes.filter((note) => note.change.kind === "two-plans");

  it.each(PLAN_MESSAGES)("%s: a read that says the lower plan was not ended is answered 500 with the fixed body and one fixed line", async (type, object) => {
    const sync = vi.fn(async () => ({ kind: "synced", lowerPlanNotEnded: true }));
    const { deps, logs } = makeDeps({ sync });
    const response = await handleStripeWebhook(signedRequest(payloadOf(type, object)), deps);
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).toBe(STRIPE_WEBHOOK_BODIES.failed);
    expect(logs).toEqual([NOT_ENDED(type)]);
    expectNothingLeaked(text, logs, [CUSTOMER, EMAIL]);
  });

  it.each([
    ["says nothing of it", { kind: "synced" }],
    ["says it is false", { kind: "synced", lowerPlanNotEnded: false }],
    ["says something that is not exactly true", { kind: "synced", lowerPlanNotEnded: "yes" as unknown as boolean }],
  ])("a read that %s is answered 200 as ever", async (_name, outcome) => {
    const { deps, logs } = makeDeps({ sync: vi.fn(async () => outcome) });
    const response = await handleStripeWebhook(signedRequest(payloadOf("invoice.paid", { customer: CUSTOMER })), deps);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.received);
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: invoice.paid, the customer's plan was read from Stripe again" }]);
  });

  it("joined to the real read: refused, both plans are stored as Stripe holds them and the answer is 500; sent again, the plan ends and the answer is 200", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { deps, logs, fake, customerId, row, lower, top } = earlyWithBothPlans(1);
      const first = await handleStripeWebhook(signedRequest(planMessage(customerId)), deps);
      expect(first.status).toBe(500);
      expect(await first.text()).toBe(STRIPE_WEBHOOK_BODIES.failed);
      expect(lower.status).toBe("active");
      // What Stripe holds is stored all the same, and the founder is told of the two plans.
      expect(row()).toMatchObject({ stripeSubscriptionId: top.id, paidTier: "high", paidPlanCount: 2 });
      expect(twoPlansNotes(fake)).toHaveLength(1);
      expect(logs).toEqual([NOT_ENDED("customer.subscription.created")]);

      const again = await handleStripeWebhook(signedRequest(planMessage(customerId)), deps);
      expect(again.status).toBe(200);
      expect(lower.status).toBe("canceled");
      expect(top.status).toBe("active");
      expect(row()).toMatchObject({ stripeSubscriptionId: top.id, paidTier: "high", paidPlanCount: 1 });
      expect(twoPlansNotes(fake)).toHaveLength(1);
      expectNothingLeaked("", logs, [customerId, EMAIL, "would not end"]);
    } finally {
      logged.mockRestore();
    }
  });

  it("refused on every delivery: 500 each time, and the founder is told of the two plans once, never once per delivery", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { deps, fake, customerId } = earlyWithBothPlans(4);
      for (let delivery = 0; delivery < 4; delivery += 1) {
        expect((await handleStripeWebhook(signedRequest(planMessage(customerId)), deps)).status).toBe(500);
      }
      expect(twoPlansNotes(fake).map((note) => note.change)).toEqual([{ kind: "two-plans", tier: "high", interval: "month", lowerPlanChargesAt: new Date(ANCHOR * 1000) }]);
      expect(fake.notes.map((note) => note.change.kind)).toEqual(["new-plan", "two-plans"]);
    } finally {
      logged.mockRestore();
    }
  });

  describe("a refund's or a dispute's own read meets it", () => {
    it("a refund: 500 after the charge's plan is ended, the refund noted and the founder told; sent again, nothing is ended, noted or told a second time, and the answer is 200", async () => {
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        const { deps, logs, fake, customerId, notes, row, lower } = earlyWithBothPlans(1);
        // An older plan of theirs, paid for and now refunded in full.
        const older = fake.stripe.addSubscription(customerId, { lookupKey: "low_year" });
        const charge = fake.stripe.addCharge(customerId, { subscription: older, refunded: true });

        const first = await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
        expect(first.status).toBe(500);
        expect(await first.text()).toBe(STRIPE_WEBHOOK_BODIES.failed);
        expect(older.status).toBe("canceled");
        expect(lower.status).toBe("active");
        expect(row().refundedAt).toEqual(new Date(NOW_SECONDS * 1000));
        expect(notes().map((note) => note.change)).toEqual([{ kind: "refunded", tier: "low", interval: "year", refundedBefore: false, planFate: "ended" }]);
        expect(logs).toEqual([NOT_ENDED("charge.refunded")]);

        fake.calls.length = 0;
        const again = await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
        expect(again.status).toBe(200);
        expect(lower.status).toBe("canceled");
        // The charge's own plan was over already: it is not ended again, the refund is not kept again, and no second note.
        expect(notes()).toHaveLength(1);
        expect(row().refundedAt).toEqual(new Date(NOW_SECONDS * 1000));
        expect(fake.calls.filter((call) => call === "stripe.cancelSubscriptionNow")).toHaveLength(1);
        expect(twoPlansNotes(fake)).toHaveLength(1);
      } finally {
        logged.mockRestore();
      }
    });

    it("a dispute that ended the charge's plan: 500, the founder told once; sent again, 200 and no second note", async () => {
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        const { deps, logs, fake, customerId, notes, lower } = earlyWithBothPlans(1);
        const older = fake.stripe.addSubscription(customerId, { lookupKey: "low_year" });
        const charge = fake.stripe.addCharge(customerId, { subscription: older });

        expect((await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps)).status).toBe(500);
        expect(older.status).toBe("canceled");
        expect(notes().map((note) => note.change)).toEqual([{ kind: "disputed", tier: "low", interval: "year", planFate: "ended" }]);
        expect(logs).toEqual([NOT_ENDED("charge.dispute.created")]);

        expect((await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps)).status).toBe(200);
        expect(lower.status).toBe("canceled");
        expect(notes()).toHaveLength(1);
      } finally {
        logged.mockRestore();
      }
    });

    it("a dispute with no plan found: its note waits for the delivery that is answered 200, so it is sent once", async () => {
      const logged = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        const { deps, fake, customerId, notes } = earlyWithBothPlans(2);
        const charge = fake.stripe.addCharge(customerId, { subscription: null });

        expect((await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps)).status).toBe(500);
        expect((await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps)).status).toBe(500);
        expect(notes()).toEqual([]);
        expect((await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps)).status).toBe(200);
        expect(notes().map((note) => note.change)).toEqual([{ kind: "disputed", tier: null, interval: null, planFate: "not-found" }]);
      } finally {
        logged.mockRestore();
      }
    });
  });
});

describe("a charge refunded in full ends the plan it paid for, and the founder is told once (D-07, T-29-23, T-29-49)", () => {
  const REFUND_LATER_MS = NOW_MS + 60_000;

  it("the plan is ended, the refund's time is kept, the founder is told, and the plan is read from Stripe again: 200", async () => {
    const { deps, logs, fake, customerId, notes, row } = wired();
    const plan = fake.stripe.addSubscription(customerId);
    await syncFromStripe(fake.deps, customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan, refunded: true });
    fake.calls.length = 0;

    const response = await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.received);

    expect(plan.status).toBe("canceled");
    // The time kept is the message's own, not the moment it happened to arrive.
    expect(row().refundedAt).toEqual(new Date(NOW_SECONDS * 1000));
    expect(notes()).toEqual([{ change: { kind: "refunded", tier: "low", interval: "month", refundedBefore: false, planFate: "ended" }, stripeCustomerId: customerId }]);
    expect(row()).toMatchObject({ paidStatus: "canceled", paidPlanCount: 0 });
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: charge.refunded, the plan the charge paid for was ended and the customer's plan was read from Stripe again" }]);
  });

  // Phase 30 (plan 30-03): the same road with an early user's half-price plan. No new code: the cases prove it.
  describe("an early user's half-price plan, refunded in full (Phase 30)", () => {
    const HALF = TIER_PRICE_CENTS.low.month / 2;
    /** What the reader makes of the record at a moment, with the go-live switch on. */
    const tierAt = (fake: ReturnType<typeof fakeBilling>, now: Date) => entitlementsFor({ record: fake.store.recordOf(USER), mode: "on", signedIn: true, view: null, now }).tier;

    it("after the free month: the plan is ended, the account reads as the free plan, and its launch moment is still there", async () => {
      // Launched about six weeks before the fake's clock: the free month is over and the 60 days are not.
      const LAUNCH = new Date("2026-12-01T17:00:00.000Z");
      const { deps, fake, customerId, notes, row } = wired();
      row().foundingLaunchAt = LAUNCH;
      const plan = fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
      await syncFromStripe(fake.deps, customerId);
      expect(row()).toMatchObject({ paidTier: "low", paidStatus: "active", paidAmountCents: HALF });
      expect(tierAt(fake, fake.clock.peek())).toBe("low");
      const charge = fake.stripe.addCharge(customerId, { subscription: plan, refunded: true });

      const response = await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
      expect(response.status).toBe(200);

      expect(plan.status).toBe("canceled");
      expect(row()).toMatchObject({ paidStatus: "canceled", paidPlanCount: 0, refundedAt: new Date(NOW_SECONDS * 1000) });
      const now = fake.clock.peek();
      expect(tierAt(fake, now)).toBe("free");
      // Still an early user's account: the launch moment was not touched, so half price is still theirs to start
      // again until the 60 days are over (D-20), and no free month comes back.
      expect(row().foundingLaunchAt).toBe(LAUNCH);
      expect(earlyStanding(fake.store.recordOf(USER), now)).toMatchObject({ freeUntil: null, halfPriceUntil: foundingDates(LAUNCH)!.halfPriceUntil });
      // The founder is told of the refund as for any plan, and of nothing else.
      expect(notes()).toEqual([{ change: { kind: "refunded", tier: "low", interval: "month", refundedBefore: false, planFate: "ended" }, stripeCustomerId: customerId }]);
      expect(fake.notes.map((note) => note.change.kind)).toEqual(["new-plan", "refunded"]);
    });

    it("inside the free month (a plan started early): the plan is ended, and the account is back on what is left of its free month", async () => {
      const LAUNCH = new Date("2027-01-02T17:00:00.000Z");
      const { deps, fake, customerId, row } = wired();
      row().foundingLaunchAt = LAUNCH;
      const plan = fake.stripe.addSubscription(customerId, { lookupKey: "founders_high_year" });
      await syncFromStripe(fake.deps, customerId);
      expect(tierAt(fake, fake.clock.peek())).toBe("high");
      const charge = fake.stripe.addCharge(customerId, { subscription: plan, refunded: true });

      expect((await handleStripeWebhook(signedRequest(refundMessage(charge)), deps)).status).toBe(200);
      expect(plan.status).toBe("canceled");
      expect(row()).toMatchObject({ paidStatus: "canceled", paidPlanCount: 0 });
      // The free month is worked out from the launch moment alone, so a refund neither ends it early nor adds to it.
      const dates = foundingDates(LAUNCH)!;
      expect(row().foundingLaunchAt).toBe(LAUNCH);
      expect(tierAt(fake, fake.clock.peek())).toBe("low");
      expect(tierAt(fake, dates.freeUntil)).toBe("free");
    });

    it("the same refund delivered again changes nothing more", async () => {
      const LAUNCH = new Date("2026-12-01T17:00:00.000Z");
      const { deps, fake, customerId, notes, row } = wired();
      row().foundingLaunchAt = LAUNCH;
      const plan = fake.stripe.addSubscription(customerId, { lookupKey: "founders_low_month" });
      const charge = fake.stripe.addCharge(customerId, { subscription: plan, refunded: true });
      await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
      await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
      expect(notes()).toHaveLength(1);
      expect(fake.calls.filter((call) => call === "stripe.cancelSubscriptionNow")).toHaveLength(1);
      expect(row().foundingLaunchAt).toBe(LAUNCH);
    });
  });

  it("in that order: the plan is ended, then the refund is noted, then the founder is told, then Stripe is read again", async () => {
    const { deps, fake, customerId } = wired();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan, refunded: true });
    await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
    const order = fake.calls.filter((call) => /cancelSubscriptionNow|noteRefund|^notify$|listSubscriptions/.test(call));
    expect(order).toEqual(["stripe.cancelSubscriptionNow", "store.noteRefund", "notify", "stripe.listSubscriptions"]);
  });

  it("the same refund message delivered again: no second note, and 200 both times", async () => {
    const { deps, fake, customerId, notes, row } = wired();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan, refunded: true });

    const first = await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
    const again = await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
    expect([first.status, again.status]).toEqual([200, 200]);
    expect(notes()).toHaveLength(1);
    expect(row().refundedAt).toEqual(new Date(NOW_SECONDS * 1000));
    expect(fake.calls.filter((call) => call === "stripe.cancelSubscriptionNow")).toHaveLength(1);
  });

  it("a second, later refund on the same account: one more note, and it says this account was refunded before", async () => {
    const { deps, fake, customerId, notes, row } = wired();
    const first = fake.stripe.addSubscription(customerId);
    await handleStripeWebhook(signedRequest(refundMessage(fake.stripe.addCharge(customerId, { subscription: first, refunded: true }))), deps);

    const second = fake.stripe.addSubscription(customerId, { lookupKey: "high_year" });
    const later = Math.floor(REFUND_LATER_MS / 1000);
    await handleStripeWebhook(signedRequest(refundMessage(fake.stripe.addCharge(customerId, { subscription: second, refunded: true }), { createdSeconds: later })), deps);

    expect(notes().map((note) => note.change)).toEqual([
      { kind: "refunded", tier: "low", interval: "month", refundedBefore: false, planFate: "ended" },
      { kind: "refunded", tier: "high", interval: "year", refundedBefore: true, planFate: "ended" },
    ]);
    expect(row().refundedAt).toEqual(new Date(later * 1000));
  });

  it("two live plans, one charge refunded: only that plan is ended, the note names it, and the account follows the plan that is left", async () => {
    const { deps, fake, customerId, notes, row } = wired();
    const kept = fake.stripe.addSubscription(customerId, { lookupKey: "high_month" });
    const refunded = fake.stripe.addSubscription(customerId, { lookupKey: "low_month" });
    await syncFromStripe(fake.deps, customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: refunded, refunded: true });

    expect((await handleStripeWebhook(signedRequest(refundMessage(charge)), deps)).status).toBe(200);
    expect(refunded.status).toBe("canceled");
    expect(kept.status).toBe("active");
    expect(notes().map((note) => note.change)).toEqual([{ kind: "refunded", tier: "low", interval: "month", refundedBefore: false, planFate: "ended" }]);
    expect(row()).toMatchObject({ stripeSubscriptionId: kept.id, paidTier: "high", paidStatus: "active", paidPlanCount: 1 });
  });

  it("a part refund: 200, and nothing at all is asked, ended, noted or sent", async () => {
    const { deps, logs, fake, customerId, notes, row } = wired();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan });
    fake.calls.length = 0;

    const response = await handleStripeWebhook(signedRequest(refundMessage(charge, { full: false })), deps);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.ignored);
    expect(fake.calls).toEqual([]);
    expect(notes()).toEqual([]);
    expect(plan.status).toBe("active");
    expect(row().refundedAt).toBeNull();
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: charge.refunded, a part refund; no plan was ended" }]);
  });

  it.each([
    ["refunded said as a word", "true"],
    ["refunded said as a number", 1],
    ["refunded left out", undefined],
  ])("only a charge Stripe itself marks refunded in full counts (%s): nothing is ended", async (_name, refunded) => {
    const { deps, fake, customerId, endPlan } = wired();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan });
    const payload = payloadOf("charge.refunded", { id: charge.id, customer: customerId, payment_intent: charge.paymentIntent, refunded, amount: 600, amount_refunded: 600 });
    expect((await handleStripeWebhook(signedRequest(payload), deps)).status).toBe(200);
    expect(plan.status).toBe("active");
    expect(endPlan).not.toHaveBeenCalled();
  });

  it("a refund for a customer no account here holds: 200, and Stripe is never asked", async () => {
    const { deps, logs, fake, notes } = wired();
    const stray = fake.stripe.addCustomer("user_someone_else");
    const theirs = fake.stripe.addSubscription(stray);
    const charge = fake.stripe.addCharge(stray, { subscription: theirs, refunded: true });
    fake.calls.length = 0;

    const response = await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.ignored);
    expect(fake.calls).toEqual(["store.rowOfCustomer"]);
    expect(theirs.status).toBe("active");
    expect(notes()).toEqual([]);
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: charge.refunded, about a customer no account here holds; nothing was written" }]);
  });

  it("a refund that names no customer: 200, nothing asked", async () => {
    const { deps, logs, fake } = wired();
    fake.calls.length = 0;
    const response = await handleStripeWebhook(signedRequest(refundMessage({ id: "ch_test_1", customer: null, paymentIntent: "pi_test_1" })), deps);
    expect(response.status).toBe(200);
    expect(fake.calls).toEqual([]);
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: charge.refunded named no customer; nothing to read" }]);
  });

  // 29-REVIEW CR-01. This test used to pin the wrong words: it held that the plain "refunded" note went out, whose
  // first line says "the plan it paid for is ended", while the plan stayed active. The note now says what happened.
  it("a full refund whose plan cannot be found: no plan ends, the founder is told NO PLAN WAS ENDED, and it is logged as an error", async () => {
    const { deps, logs, fake, customerId, notes, row } = wired();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: null, refunded: true });

    expect((await handleStripeWebhook(signedRequest(refundMessage(charge)), deps)).status).toBe(200);
    expect(plan.status).toBe("active");
    expect(notes().map((note) => note.change)).toEqual([{ kind: "refunded", tier: null, interval: null, refundedBefore: false, planFate: "not-found" }]);
    expect(row().refundedAt).not.toBeNull();
    expect(logs).toEqual([
      {
        level: "error",
        line: "Stripe webhook: charge.refunded, NO PLAN WAS ENDED: no plan could be found for the charge, so one may still be running; look at the customer in Stripe",
      },
      { level: "info", line: "Stripe webhook: charge.refunded, no plan was ended; the customer's plan was read from Stripe again" },
    ]);
  });

  it.each([
    ["a charge with no payment behind it that Stripe can name", { subscription: null, refunded: true, paymentIntent: null }],
    ["a payment that paid no plan's bill", { subscription: null, refunded: true }],
  ] as const)("the same for %s: the note never says a plan was ended", async (_name, options) => {
    const { deps, fake, customerId, notes } = wired();
    fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, options);
    await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
    expect(notes().map((note) => note.change.planFate)).toEqual(["not-found"]);
  });

  it("a full refund whose plan Stripe cannot show: nothing was ended, so the founder is told to look", async () => {
    const { deps, fake, customerId, notes } = wired();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan, refunded: true });
    fake.stripe.subscriptions.length = 0;
    await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
    expect(notes().map((note) => note.change)).toEqual([{ kind: "refunded", tier: null, interval: null, refundedBefore: false, planFate: "not-found" }]);
  });

  it("a full refund of a charge whose plan had already ended: the note says so, and nothing is logged as an error", async () => {
    const { deps, logs, fake, customerId, notes } = wired();
    const plan = fake.stripe.addSubscription(customerId, { status: "canceled" });
    const charge = fake.stripe.addCharge(customerId, { subscription: plan, refunded: true });

    expect((await handleStripeWebhook(signedRequest(refundMessage(charge)), deps)).status).toBe(200);
    expect(notes().map((note) => note.change)).toEqual([{ kind: "refunded", tier: "low", interval: "month", refundedBefore: false, planFate: "already-ended" }]);
    expect(fake.calls).not.toContain("stripe.cancelSubscriptionNow");
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: charge.refunded, the plan the charge paid for had already ended; the customer's plan was read from Stripe again" }]);
  });

  it("a refund with no plan found, delivered again: the founder is told once, and each delivery logs the error", async () => {
    const { deps, logs, fake, customerId, notes } = wired();
    const charge = fake.stripe.addCharge(customerId, { subscription: null, refunded: true });
    await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
    await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
    expect(notes()).toHaveLength(1);
    expect(logs.filter((log) => log.level === "error")).toHaveLength(2);
  });

  it("what the message says about the plan is never used: the plan ended is the one Stripe says the charge paid for", async () => {
    const { deps, fake, customerId, notes } = wired();
    const paidFor = fake.stripe.addSubscription(customerId, { lookupKey: "low_month" });
    const other = fake.stripe.addSubscription(customerId, { lookupKey: "high_month" });
    const charge = fake.stripe.addCharge(customerId, { subscription: paidFor, refunded: true });
    const payload = refundMessage(charge);
    Object.assign(payload.data.object, { subscription: other.id, invoice: { subscription: other.id }, metadata: { tier: "high", subscription: other.id } });

    await handleStripeWebhook(signedRequest(payload), deps);
    expect(paidFor.status).toBe("canceled");
    expect(other.status).toBe("active");
    expect(notes()[0].change).toMatchObject({ tier: "low" });
  });

  it.each([
    ["the plan cannot be ended", "cancelSubscriptionNow"],
    ["the charge's bill cannot be found", "subscriptionOfCharge"],
  ] as const)("%s: 500, so the message comes again, and nothing is noted or sent", async (_name, call) => {
    const { deps, logs, fake, customerId, notes, row } = wired();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan, refunded: true });
    fake.stripe.failNext(call, new Error(`Stripe is down for ${EMAIL}`));

    const response = await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).toBe(STRIPE_WEBHOOK_BODIES.failed);
    expect(notes()).toEqual([]);
    expect(row().refundedAt).toBeNull();
    expect(logs).toEqual([
      {
        level: "error",
        line: "Stripe webhook: charge.refunded, the plan the charge paid for could not be ended or the refund could not be noted; answering 500 so Stripe sends the message again",
      },
    ]);
    expectNothingLeaked(text, logs, [EMAIL, customerId, "Stripe is down"]);

    // Sent again, it goes through, and the founder is told once.
    expect((await handleStripeWebhook(signedRequest(refundMessage(charge)), deps)).status).toBe(200);
    expect(notes()).toHaveLength(1);
  });

  it("the refund cannot be noted: 500, no note yet, and the message sent again notes it and tells the founder once", async () => {
    const { deps, fake, customerId, notes } = wired();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan, refunded: true });
    fake.store.failNext("noteRefund", new Error("the database is down"));

    expect((await handleStripeWebhook(signedRequest(refundMessage(charge)), deps)).status).toBe(500);
    expect(plan.status).toBe("canceled");
    expect(notes()).toEqual([]);

    // By then the plan had been ended, by the delivery before: the note says it had already ended, which is true.
    expect((await handleStripeWebhook(signedRequest(refundMessage(charge)), deps)).status).toBe(200);
    expect(notes().map((note) => note.change)).toEqual([{ kind: "refunded", tier: "low", interval: "month", refundedBefore: false, planFate: "already-ended" }]);
  });

  it("the read of Stripe afterwards fails: 500, and the message sent again neither loses the note nor sends a second", async () => {
    const { deps, fake, customerId, notes } = wired();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan, refunded: true });
    fake.stripe.failNext("listSubscriptions", new Error("Stripe is down"));

    expect((await handleStripeWebhook(signedRequest(refundMessage(charge)), deps)).status).toBe(500);
    expect(notes()).toHaveLength(1);
    expect((await handleStripeWebhook(signedRequest(refundMessage(charge)), deps)).status).toBe(200);
    expect(notes()).toHaveLength(1);
  });

  it("a note that throws changes nothing: the plan is ended, the refund noted, Stripe read again, 200", async () => {
    const notify = vi.fn(() => {
      throw new Error("the mail is down");
    });
    const { deps, fake, customerId, row } = wired({ notify });
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan, refunded: true });
    const response = await handleStripeWebhook(signedRequest(refundMessage(charge)), deps);
    expect(response.status).toBe(200);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(row()).toMatchObject({ paidStatus: "canceled" });
    expect(row().refundedAt).not.toBeNull();
  });

  it("a refund message with no time it was made is not acted on", async () => {
    const { deps, logs, fake, customerId, endPlan } = wired();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan, refunded: true });
    const message: StripeMessage = { type: "charge.refunded", livemode: false, created: Number.NaN, object: refundMessage(charge).data.object };
    const response = await handleStripeEvent(message, deps);
    expect(response.status).toBe(200);
    expect(endPlan).not.toHaveBeenCalled();
    expect(plan.status).toBe("active");
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: charge.refunded carried no time it was made; nothing was done" }]);
  });
});

describe("a disputed charge ends the plan it paid for, and the founder is told once (D-07)", () => {
  it("the charge is read from Stripe, its plan is ended, the founder is told, and the plan is read again: 200", async () => {
    const { deps, logs, fake, customerId, notes, row } = wired();
    const plan = fake.stripe.addSubscription(customerId, { lookupKey: "high_year" });
    await syncFromStripe(fake.deps, customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan });
    fake.calls.length = 0;

    const response = await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.received);
    expect(fake.calls[0]).toBe("stripe.chargeOf");
    expect(plan.status).toBe("canceled");
    expect(notes()).toEqual([{ change: { kind: "disputed", tier: "high", interval: "year", planFate: "ended" }, stripeCustomerId: customerId }]);
    expect(row()).toMatchObject({ paidStatus: "canceled", paidPlanCount: 0 });
    // A dispute is not a refund: the refund's time is not touched.
    expect(row().refundedAt).toBeNull();
    expect(fake.calls).not.toContain("store.noteRefund");
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: charge.dispute.created, the plan the charge paid for was ended and the customer's plan was read from Stripe again" }]);
  });

  it("the same dispute message delivered again: nothing left to end, and no second note", async () => {
    const { deps, fake, customerId, notes } = wired();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan });

    const first = await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps);
    const again = await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps);
    expect([first.status, again.status]).toEqual([200, 200]);
    expect(notes()).toHaveLength(1);
    expect(fake.calls.filter((call) => call === "stripe.cancelSubscriptionNow")).toHaveLength(1);
  });

  it("a charge Stripe sent along whole is still read from Stripe by its id: what the message says of it is not used", async () => {
    const { deps, fake, customerId } = wired();
    const plan = fake.stripe.addSubscription(customerId);
    const other = fake.stripe.addCustomer("user_someone_else");
    const theirs = fake.stripe.addSubscription(other);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan });
    const theirCharge = fake.stripe.addCharge(other, { subscription: theirs });
    // The message claims the charge belongs to our customer and was paid by their payment.
    const claimed = { id: theirCharge.id, customer: customerId, payment_intent: charge.paymentIntent };

    const response = await handleStripeWebhook(signedRequest(disputeMessage(claimed)), deps);
    expect(response.status).toBe(200);
    // Stripe says that charge is another customer's, and no account here holds them: nothing ends.
    expect(plan.status).toBe("active");
    expect(theirs.status).toBe("active");
  });

  it("only the disputed charge's plan ends when the account holds two", async () => {
    const { deps, fake, customerId, row } = wired();
    const kept = fake.stripe.addSubscription(customerId, { lookupKey: "low_month" });
    const disputed = fake.stripe.addSubscription(customerId, { lookupKey: "high_month" });
    const charge = fake.stripe.addCharge(customerId, { subscription: disputed });
    await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps);
    expect(disputed.status).toBe("canceled");
    expect(kept.status).toBe("active");
    expect(row()).toMatchObject({ stripeSubscriptionId: kept.id, paidTier: "low", paidPlanCount: 1 });
  });

  it.each([
    ["no charge at all", undefined],
    ["an empty charge", ""],
    ["a charge that is a number", 42],
  ])("a dispute naming %s: 200, nothing asked", async (_name, chargeId) => {
    const { deps, logs, fake } = wired();
    fake.calls.length = 0;
    const response = await handleStripeWebhook(signedRequest(disputeMessage(chargeId)), deps);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.ignored);
    expect(fake.calls).toEqual([]);
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: charge.dispute.created named no charge; nothing to read" }]);
  });

  it("a dispute over a charge Stripe does not have: 200, nothing ended", async () => {
    const { deps, logs, fake, notes } = wired();
    const response = await handleStripeWebhook(signedRequest(disputeMessage("ch_test_none")), deps);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(STRIPE_WEBHOOK_BODIES.ignored);
    expect(notes()).toEqual([]);
    expect(fake.calls).not.toContain("stripe.cancelSubscriptionNow");
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: charge.dispute.created, about a charge Stripe does not have; nothing was ended" }]);
  });

  it("a dispute over a charge of a customer no account here holds: 200, nothing ended", async () => {
    const { deps, logs, fake, notes } = wired();
    const stray = fake.stripe.addCustomer("user_someone_else");
    const theirs = fake.stripe.addSubscription(stray);
    const charge = fake.stripe.addCharge(stray, { subscription: theirs });
    const response = await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps);
    expect(response.status).toBe(200);
    expect(theirs.status).toBe("active");
    expect(notes()).toEqual([]);
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: charge.dispute.created, about a customer no account here holds; nothing was written" }]);
  });

  // 29-REVIEW CR-01. This test used to hold that no note was sent: a disputed charge with no plan found was silent.
  it("a dispute over a charge whose plan cannot be found: nothing ends, the founder is told NO PLAN WAS ENDED, and it is logged as an error", async () => {
    const { deps, logs, fake, customerId, notes } = wired();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: null });
    expect((await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps)).status).toBe(200);
    expect(plan.status).toBe("active");
    expect(notes().map((note) => note.change)).toEqual([{ kind: "disputed", tier: null, interval: null, planFate: "not-found" }]);
    expect(logs).toEqual([
      {
        level: "error",
        line: "Stripe webhook: charge.dispute.created, NO PLAN WAS ENDED: no plan could be found for the charge, so one may still be running; look at the customer in Stripe",
      },
      { level: "info", line: "Stripe webhook: charge.dispute.created, no plan was ended; the customer's plan was read from Stripe again" },
    ]);
  });

  it("that note is sent after the read of Stripe, so a delivery that fails and comes again sends it once, not twice", async () => {
    const { deps, fake, customerId, notes } = wired();
    const charge = fake.stripe.addCharge(customerId, { subscription: null });
    fake.stripe.failNext("listSubscriptions", new Error("Stripe is down"));

    expect((await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps)).status).toBe(500);
    expect(notes()).toEqual([]);

    fake.calls.length = 0;
    expect((await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps)).status).toBe(200);
    expect(notes()).toHaveLength(1);
    const order = fake.calls.filter((call) => /^notify$|listSubscriptions/.test(call));
    expect(order).toEqual(["stripe.listSubscriptions", "notify"]);
  });

  it("a dispute over a charge whose plan had already ended: nothing to do, and no note", async () => {
    const { deps, logs, fake, customerId, notes } = wired();
    const plan = fake.stripe.addSubscription(customerId, { status: "canceled" });
    const charge = fake.stripe.addCharge(customerId, { subscription: plan });
    expect((await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps)).status).toBe(200);
    expect(notes()).toEqual([]);
    expect(logs).toEqual([{ level: "info", line: "Stripe webhook: charge.dispute.created, the plan the charge paid for had already ended; the customer's plan was read from Stripe again" }]);
  });

  it("a note about no plan found that throws changes nothing: still 200", async () => {
    const notify = vi.fn(() => {
      throw new Error("the mail is down");
    });
    const { deps, fake, customerId } = wired({ notify });
    const charge = fake.stripe.addCharge(customerId, { subscription: null });
    expect((await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps)).status).toBe(200);
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the charge cannot be read", "chargeOf"],
    ["the plan cannot be ended", "cancelSubscriptionNow"],
  ] as const)("%s: 500, so the message comes again, and it then goes through with one note", async (_name, call) => {
    const { deps, logs, fake, customerId, notes } = wired();
    const plan = fake.stripe.addSubscription(customerId);
    const charge = fake.stripe.addCharge(customerId, { subscription: plan });
    fake.stripe.failNext(call, new Error(`Stripe is down for ${EMAIL}`));

    const response = await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps);
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).toBe(STRIPE_WEBHOOK_BODIES.failed);
    expect(notes()).toEqual([]);
    expectNothingLeaked(text, logs, [EMAIL, customerId, charge.id, "Stripe is down"]);

    expect((await handleStripeWebhook(signedRequest(disputeMessage(charge.id)), deps)).status).toBe(200);
    expect(notes()).toHaveLength(1);
  });
});

describe("a refund or a dispute never rides on a plan message, and a plan message never ends a plan", () => {
  it.each(PLAN_MESSAGES)("%s asks only for a fresh read: nothing is ended, noted or sent by the handler", async (type, object) => {
    const { deps, sync, knownCustomer, chargeOf, endPlan, noteRefund, notify } = makeDeps();
    await handleStripeWebhook(signedRequest(payloadOf(type, { ...object, refunded: true, charge: "ch_test_1" })), deps);
    expect(sync).toHaveBeenCalledTimes(1);
    for (const never of [knownCustomer, chargeOf, endPlan, noteRefund, notify]) expect(never).not.toHaveBeenCalled();
  });
});

describe("the fixed words and the list of messages", () => {
  it("the eight kinds of message Stripe is asked to send", () => {
    expect([...STRIPE_EVENTS]).toEqual([
      "checkout.session.completed",
      "customer.subscription.created",
      "customer.subscription.updated",
      "customer.subscription.deleted",
      "invoice.paid",
      "invoice.payment_failed",
      "charge.refunded",
      "charge.dispute.created",
    ]);
    expect(Object.isFrozen(STRIPE_EVENTS)).toBe(true);
  });

  it("every answer is one of a few fixed bodies, and none can be changed", () => {
    expect(Object.isFrozen(STRIPE_WEBHOOK_BODIES)).toBe(true);
    expect(STRIPE_WEBHOOK_BODIES).toEqual({ refused: "Webhook refused", ignored: "Ignored", received: "Received", failed: "Webhook failed" });
  });

  it("the signature rides in Stripe's own header, and the secret's setting has one name", () => {
    expect(STRIPE_SIGNATURE_HEADER).toBe("stripe-signature");
    expect(STRIPE_WEBHOOK_SECRET_ENV).toBe("STRIPE_WEBHOOK_SECRET");
  });
});

describe("the verifier itself", () => {
  const body = JSON.stringify(payloadOf("invoice.paid", { customer: CUSTOMER }));
  const header = (secret: string, atMs = NOW_MS) => Stripe.webhooks.generateTestHeaderString({ payload: body, secret, timestamp: Math.floor(atMs / 1000) });

  it("answers the message cut down to what the app reads: its type, which kind of key it is for, when, and what it is about", () => {
    expect(verifyStripeMessage(body, header(SECRET), SECRET, NOW_MS)).toEqual({ type: "invoice.paid", livemode: false, created: NOW_SECONDS, object: { customer: CUSTOMER } });
  });

  it("throws for another secret, a changed body and a stale signature", () => {
    expect(() => verifyStripeMessage(body, header(OTHER_SECRET), SECRET, NOW_MS)).toThrow();
    expect(() => verifyStripeMessage(`${body} `, header(SECRET), SECRET, NOW_MS)).toThrow();
    expect(() => verifyStripeMessage(body, header(SECRET, NOW_MS - 10 * 60 * 1000), SECRET, NOW_MS)).toThrow();
  });

  it("an empty secret verifies nothing, even a message signed with an empty secret", () => {
    expect(() => verifyStripeMessage(body, header(""), "", NOW_MS)).toThrow();
  });
});

describe("the files themselves", () => {
  const strip = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
  const core = strip(readFileSync(resolve(process.cwd(), "lib/billing/webhook.ts"), "utf8"));
  const route = strip(readFileSync(resolve(process.cwd(), "app/api/webhooks/stripe/route.ts"), "utf8"));
  const importsOf = (code: string) => [...code.matchAll(/\bfrom\s*["']([^"']+)["']/g)].map((found) => found[1]);

  it("the handler imports no SDK, no database and no framework: everything arrives in its deps", () => {
    for (const name of importsOf(core)) expect(name, name).toMatch(/^\.\/(stripe-catalog|plan-change|end-plan)$/);
    expect(core).not.toMatch(/process\.env|console\.|Date\.now\(\)|new Date\(\)/);
  });

  it("the handler reads the request's raw text, and never parses it for itself", () => {
    expect(core).toMatch(/await request\.text\(\)/);
    expect(core).not.toMatch(/request\.json\(|JSON\.parse\(/);
  });

  it("nothing caught is ever handed to the log", () => {
    expect(core).not.toMatch(/catch\s*\(/);
    expect(route).not.toMatch(/catch\s*\(/);
  });

  it("the route asks the one factory, reads the secret by its one name, and hands the handler the request", () => {
    expect(route).toMatch(/const deps = billingDepsForServer\(\)/);
    expect(route).toMatch(/process\.env\[STRIPE_WEBHOOK_SECRET_ENV\]/);
    expect(route).toMatch(/handleStripeWebhook\(/);
    expect(route).toMatch(/syncFromStripe\(deps, /);
    expect(route).toMatch(/customerHasLivePlan\(deps, /);
    expect(route).not.toContain("STRIPE_WEBHOOK_SECRET\"");
  });

  it("the route never names the go-live switch: Stripe's messages are read whatever it says, and unlock nothing by themselves", () => {
    expect(route).not.toMatch(/SHAPER_TIERS_LIVE|switchMode|requireEntitlements|resolveEntitlements/);
  });
});

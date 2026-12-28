import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";
import { STRIPE_WEBHOOK_SECRET_ENV, verifyStripeMessage } from "./stripe-client";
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
  const deps: StripeWebhookDeps = { ready: true, verify, keyMode: "test", sync, log: (level, line) => logs.push({ level, line }), ...overrides };
  return { deps, logs, sync, verify };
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
    expect(route).not.toContain("STRIPE_WEBHOOK_SECRET\"");
  });

  it("the route never names the go-live switch: Stripe's messages are read whatever it says, and unlock nothing by themselves", () => {
    expect(route).not.toMatch(/SHAPER_TIERS_LIVE|switchMode|requireEntitlements|resolveEntitlements/);
  });
});

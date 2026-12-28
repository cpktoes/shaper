/**
 * Stripe's own messages, taken at one public address (Phase 29, plan 29-04, BILL-03). The middle of that path: the
 * route (`app/api/webhooks/stripe/route.ts`) hands the request and the real things over, and everything here is
 * provable with stand-ins (`webhook.test.ts`) before it touches a real request. Shaped like `lib/clerk-webhook.ts`.
 *
 * **Anyone can post to the address.** Stripe's own server is never signed in, so there is no sign-in check here or
 * anywhere on this path. Stripe's signature is the only guard: the request's text is checked with Stripe's own
 * verifier (`deps.verify`) exactly as it arrived, before anything in it is read. A message with no signature, a wrong
 * one, a body changed after signing or a signature more than five minutes old is turned away with 400. So is every
 * message on a server with no Stripe key it may use or no signing secret, and a message for the other kind of key (a
 * sandbox message on the live site, or the reverse).
 *
 * **A message never decides a plan by what it says.** A plan message only points at a customer. The app then asks
 * Stripe what that customer has right now and writes that (`deps.sync`, which is `syncFromStripe`). The customer's id
 * is the one thing read from the message. So a message that is old, repeated or out of order can do no harm: each one
 * only sets off a fresh read, and an older read can never overwrite a newer one.
 *
 * **Answers.** 400 "Webhook refused" for everything turned away, the same words whatever was wrong, so a stranger
 * probing the address learns nothing. 200 for a message that was acted on or ignored. 500 "Webhook failed" when the
 * read of Stripe or the write failed, which asks Stripe to send the message again; it retries for days.
 *
 * **Logs.** Fixed sentences and the message's type, nothing else. A caught error is never logged: a database error's
 * message carries the values of its query. No log line and no answer ever carries a customer, an account, an email,
 * the secret or any of the message's text.
 *
 * No import from Stripe's SDK, the database, Next, `process.env` or `console`: everything arrives in `deps`.
 */

import type { StripeKeyMode } from "./stripe-catalog";

export type StripeWebhookLogLevel = "info" | "warn" | "error";

/** One of Stripe's messages after its signature has been checked, cut down to what the app reads. */
export interface StripeMessage {
  /** Stripe's name for what happened, such as `invoice.paid`. */
  type: string;
  /** True for a message about real money, false for one from a sandbox. */
  livemode: boolean;
  /** When Stripe made the message, in seconds. */
  created: number;
  /** What the message is about (a plan, a bill, a checkout), as Stripe sent it. Never trusted to say what plan anyone has. */
  object: unknown;
}

/** What the handler is handed. The route supplies the real ones; a test supplies stand-ins. */
export interface StripeWebhookDeps {
  /** False on a server with no Stripe key it may use, or no signing secret. Every message is then turned away. */
  ready: boolean;
  /** Stripe's own verifier over the request's raw text. Throws for anything Stripe did not sign, or signed too long ago. */
  verify: (body: string, signature: string) => StripeMessage | Promise<StripeMessage>;
  /** Which kind of key this server holds. A message for the other kind is turned away. */
  keyMode: StripeKeyMode;
  /** Reads the customer's plans from Stripe and writes the copy: `syncFromStripe`. Handed the customer's id and nothing else. */
  sync: (stripeCustomerId: string) => Promise<{ kind: string }>;
  log: (level: StripeWebhookLogLevel, line: string) => void;
}

/** The header Stripe puts its signature in. */
export const STRIPE_SIGNATURE_HEADER = "stripe-signature";

/** The fixed answers. None carries anything about the message, the customer or what went wrong. */
export const STRIPE_WEBHOOK_BODIES = Object.freeze({
  refused: "Webhook refused",
  ignored: "Ignored",
  received: "Received",
  failed: "Webhook failed",
});

/** The messages that mean a customer's plan may have changed. Each is answered by reading that customer from Stripe again. */
const PLAN_EVENTS: readonly string[] = Object.freeze([
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
]);

/** A charge refunded, and a charge disputed with the buyer's bank. */
const REFUND_EVENT = "charge.refunded";
const DISPUTE_EVENT = "charge.dispute.created";

/** The eight kinds of message the app asks Stripe to send to this address. Any other kind is answered 200 and ignored. */
export const STRIPE_EVENTS: readonly string[] = Object.freeze([...PLAN_EVENTS, REFUND_EVENT, DISPUTE_EVENT]);

function textResponse(body: string, status: number): Response {
  return new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
}

/** A message's type as it may be logged: Stripe's own plain names only, so nothing else can be written into a log line. */
function typeForLog(type: unknown): string {
  return typeof type === "string" && /^[a-z0-9_.]{1,80}$/.test(type) ? type : "(not a plain name)";
}

/** The id of a thing Stripe names either by its id alone or by sending it along whole. Null for anything else. */
function idOf(value: unknown): string | null {
  const id = typeof value === "object" && value !== null ? (value as { id?: unknown }).id : value;
  return typeof id === "string" && id !== "" ? id : null;
}

/** The customer a message's object names, or null when it names none. The one thing a plan message is read for. */
function customerOf(object: unknown): string | null {
  if (typeof object !== "object" || object === null) return null;
  return idOf((object as { customer?: unknown }).customer);
}

/**
 * What a server that cannot take a message at all hands the handler: no Stripe key it may use here. Every message is
 * turned away before anything else is looked at, and each part refuses if it is ever asked.
 */
export function unreadyStripeWebhook(log: StripeWebhookDeps["log"]): StripeWebhookDeps {
  const refuse = () => {
    throw new Error("billing: this server cannot take Stripe's messages");
  };
  return { ready: false, verify: refuse, keyMode: "test", sync: async () => refuse(), log };
}

/** Takes one request at the public address. See the header for what is turned away and what each answer means. */
export async function handleStripeWebhook(request: Request, deps: StripeWebhookDeps): Promise<Response> {
  if (!deps.ready) {
    deps.log("warn", "Stripe webhook: refused, this server has no Stripe key it may use or no signing secret");
    return textResponse(STRIPE_WEBHOOK_BODIES.refused, 400);
  }

  const signature = request.headers.get(STRIPE_SIGNATURE_HEADER);
  if (signature === null || signature === "") {
    deps.log("warn", "Stripe webhook: refused, the request carried no signature");
    return textResponse(STRIPE_WEBHOOK_BODIES.refused, 400);
  }

  let message: StripeMessage;
  try {
    // The raw text, exactly as it arrived: the signature is over these bytes.
    const body = await request.text();
    message = await deps.verify(body, signature);
  } catch {
    // Never pass the caught error, its message or the request's text to the log. See the header.
    deps.log("warn", "Stripe webhook: refused, the signature did not verify");
    return textResponse(STRIPE_WEBHOOK_BODIES.refused, 400);
  }

  // A sandbox message must never be acted on with the live key, nor a live one with a test key.
  if (message.livemode !== (deps.keyMode === "live")) {
    deps.log("warn", "Stripe webhook: refused, the message is for the other kind of key (test or live) than this server holds");
    return textResponse(STRIPE_WEBHOOK_BODIES.refused, 400);
  }

  return handleStripeEvent(message, deps);
}

/** Acts on one message whose signature and kind of key have been checked. */
export async function handleStripeEvent(message: StripeMessage, deps: StripeWebhookDeps): Promise<Response> {
  const type = typeForLog(message.type);

  if (!PLAN_EVENTS.includes(message.type)) {
    deps.log("info", `Stripe webhook: ignored a message of type ${type}`);
    return textResponse(STRIPE_WEBHOOK_BODIES.ignored, 200);
  }

  // The one thing read from a plan message: which customer to ask Stripe about.
  const stripeCustomerId = customerOf(message.object);
  if (stripeCustomerId === null) {
    deps.log("info", `Stripe webhook: ${type} named no customer; nothing to read`);
    return textResponse(STRIPE_WEBHOOK_BODIES.ignored, 200);
  }

  let outcome: { kind: string };
  try {
    outcome = await deps.sync(stripeCustomerId);
  } catch {
    // Never log the caught error or its message. See the header.
    deps.log("error", `Stripe webhook: ${type}, the plan could not be read or written; answering 500 so Stripe sends the message again`);
    return textResponse(STRIPE_WEBHOOK_BODIES.failed, 500);
  }

  if (outcome.kind === "no-record") {
    deps.log("info", `Stripe webhook: ${type}, about a customer no account here holds; nothing was written`);
    return textResponse(STRIPE_WEBHOOK_BODIES.ignored, 200);
  }
  deps.log("info", `Stripe webhook: ${type}, the customer's plan was read from Stripe again`);
  return textResponse(STRIPE_WEBHOOK_BODIES.received, 200);
}

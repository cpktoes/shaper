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
 * **A refund or a dispute ends one plan, the one the charge paid for** (D-07). Stripe's message that a charge was
 * refunded in full, or disputed with the buyer's bank, is the only kind that does more than set off a read. The plan
 * is found from Stripe's own record of the charge (`deps.endPlanOfCharge`), never from what the message says about a
 * plan, and it is ended at once. A refund's time is then kept on the account (`deps.noteRefund`), the founder is told,
 * and the customer is read from Stripe again, so the account follows whatever plan is left. A part refund ends
 * nothing. The app decides nothing about whether a refund was due: that is the founder's rule, applied by hand.
 *
 * **The founder is told of a refund or a dispute once.** A refund's note is sent only when the refund's time was
 * newly kept, straight after it is kept and before the read of Stripe, so a message that fails later and comes again
 * can neither lose the note nor send it twice. The note says whether this account was refunded before. A dispute's
 * note is sent only by the delivery that ended the plan. A note that cannot be sent changes nothing else.
 *
 * **The note says what really became of the plan** (29-REVIEW CR-01). One of three things: this message ended it; it
 * was found and had already ended; or no plan could be found for the charge, so NO PLAN WAS ENDED and one may still be
 * running and charging. The third is the one the founder must act on: a refund's note says so in its subject, a
 * dispute sends a note of its own for it, and each delivery that finds it writes an error line. A dispute whose plan
 * had already ended sends no note. A dispute's "no plan was found" note has no stored mark to make it once only, so it
 * is sent after the read of Stripe, by the delivery that is answered 200: a delivery that fails and comes again does
 * not send it twice. Stripe delivering one answered message twice over, which it rarely does, would send it twice.
 *
 * **A lower plan that could not be ended asks for the message again** (30-REVIEW CR-01). An early user who buys the
 * top plan in the free month has the lower plan ended by the read itself (`sync.ts`). When the read answers that the
 * plan is still live (`lowerPlanNotEnded`), everything it found is already stored and the founder already told, and
 * the message is answered 500 with one fixed line in the log, so Stripe sends it again and the next read tries again.
 * It matters because once the first payment's moment has come no read ends that plan. A refund's or a dispute's own
 * read is held to the same. By then that road has ended the charge's plan, kept the refund's time and told the
 * founder, and none of the three is done twice by the message coming again: the plan is found already ended, the
 * refund's time is found already kept, and each note is sent only by the delivery that did the thing it tells of. A
 * dispute's "no plan was found" note still waits for the delivery that is answered 200.
 *
 * **A paid bill from a customer no account here holds is told to the founder** (29-REVIEW IN-06; Phase 32, plan
 * 32-02). It used to be answered and forgotten, though money had been taken. For that one kind of message Stripe is
 * asked one more thing (`deps.customerHasLivePlan`): does this customer have a live plan? If so the founder gets one
 * note with Stripe's customer id, one error line is written, and the message is answered 200. Nothing is unlocked and
 * nothing is written to any account. With no live plan there is no note. If Stripe cannot be asked, 500, so the
 * message comes again. Each paid bill is its own note, so a plan left running is told of again at its next payment,
 * and so is one message Stripe delivers twice: nothing is stored that could make it once only.
 *
 * **Answers.** 400 "Webhook refused" for everything turned away, the same words whatever was wrong, so a stranger
 * probing the address learns nothing. 200 for a message that was acted on or ignored. 500 "Webhook failed" when the
 * read of Stripe, the write or the ending of a plan failed, which asks Stripe to send the message again; it retries
 * for days.
 *
 * **Logs.** Fixed sentences and the message's type, nothing else. A caught error is never logged: a database error's
 * message carries the values of its query. No log line and no answer ever carries a customer, an account, an email,
 * a charge, the secret or any of the message's text.
 *
 * No import from Stripe's SDK, the database, Next, `process.env` or `console`: everything arrives in `deps`.
 */

import type { ChargeLike, EndedPlan } from "./end-plan";
import type { ChargePlanFate, PlanChange } from "./plan-change";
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
  /**
   * Reads the customer's plans from Stripe and writes the copy: `syncFromStripe`. Handed the customer's id and nothing
   * else. Two things are read from its answer: `no-record` as its kind, and `lowerPlanNotEnded` when it is exactly
   * true (see the header).
   */
  sync: (stripeCustomerId: string) => Promise<StripeSyncAnswer>;
  /** True when an account here holds this Stripe customer. A refund or a dispute about anyone else is left alone. */
  knownCustomer: (stripeCustomerId: string) => Promise<boolean>;
  /** Does Stripe hold a live plan for this customer? Asked only for a paid bill of a customer no account here holds. */
  customerHasLivePlan: (stripeCustomerId: string) => Promise<boolean>;
  /** A charge read from Stripe by its id. A dispute's message names its charge and nothing more. Null when Stripe has none. */
  chargeOf: (chargeId: string) => Promise<ChargeLike | null>;
  /** Ends the plan a charge paid for, found from Stripe's own record of the charge: `endPlanOfCharge`. */
  endPlanOfCharge: (charge: ChargeLike) => Promise<EndedPlan>;
  /** Keeps a refund's time on the account. Null when it was already kept; otherwise the time of the refund before it, if any. */
  noteRefund: (stripeCustomerId: string, refundedAt: Date) => Promise<{ before: Date | null } | null>;
  /** Tells the founder of a refund, a dispute or a payment nobody here can be matched to. The same note every sync is handed. What it answers is never read. */
  notify: (change: PlanChange, stripeCustomerId: string) => void | Promise<void>;
  log: (level: StripeWebhookLogLevel, line: string) => void;
}

/** What the handler reads of a sync's answer. `syncFromStripe`'s own answer fits. */
export interface StripeSyncAnswer {
  kind: string;
  /** True when the read tried to end the lower plan that gives way to the top one and it is still live. */
  lowerPlanNotEnded?: boolean;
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

/** A plan's bill was paid. The one message about a customer nobody here knows that is looked into. */
const PAID_BILL_EVENT = "invoice.paid";

/** The messages that mean a customer's plan may have changed. Each is answered by reading that customer from Stripe again. */
const PLAN_EVENTS: readonly string[] = Object.freeze([
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  PAID_BILL_EVENT,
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
  return {
    ready: false,
    verify: refuse,
    keyMode: "test",
    sync: async () => refuse(),
    knownCustomer: async () => refuse(),
    customerHasLivePlan: async () => refuse(),
    chargeOf: async () => refuse(),
    endPlanOfCharge: async () => refuse(),
    noteRefund: async () => refuse(),
    notify: refuse,
    log,
  };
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

/** A refund's charge as its message carries it. Only the charge's id, its customer, its payment and Stripe's own mark are read. */
function chargeOfRefund(object: unknown, customer: string): ChargeLike | null {
  if (typeof object !== "object" || object === null) return null;
  const { id, payment_intent: paymentIntent, refunded } = object as { id?: unknown; payment_intent?: unknown; refunded?: unknown };
  const chargeId = idOf(id);
  if (chargeId === null) return null;
  return { id: chargeId, customer, paymentIntent: idOf(paymentIntent), refunded: refunded === true };
}

/** Tells the founder, in a guard of its own: a note that cannot be sent changes nothing else. */
async function tell(deps: StripeWebhookDeps, change: PlanChange, stripeCustomerId: string): Promise<void> {
  try {
    await deps.notify(change, stripeCustomerId);
  } catch {
    // Nothing about it is logged: what was thrown could carry a shaper's email.
  }
}

/**
 * The answer to a message whose read could not end the lower plan that gives way to the top one: one fixed line, and
 * 500 so Stripe sends the message again. See the header.
 */
function lowerPlanNotEnded(deps: StripeWebhookDeps, type: string): Response {
  deps.log("error", `Stripe webhook: ${type}, the lower plan that gives way to the top plan could not be ended; answering 500 so Stripe sends the message again`);
  return textResponse(STRIPE_WEBHOOK_BODIES.failed, 500);
}

/** What became of the plan a charge paid for, as the founder's note and the log say it. */
function fateOf(ended: EndedPlan): ChargePlanFate {
  if (ended.outcome === "ended") return "ended";
  return ended.planFound ? "already-ended" : "not-found";
}

/** The end of the last log line of a refund or a dispute that went through, by what became of the plan. */
const DONE_LINES: Readonly<Record<ChargePlanFate, string>> = Object.freeze({
  ended: "the plan the charge paid for was ended and the customer's plan was read from Stripe again",
  "already-ended": "the plan the charge paid for had already ended; the customer's plan was read from Stripe again",
  "not-found": "no plan was ended; the customer's plan was read from Stripe again",
});

/**
 * A charge refunded, or disputed with the buyer's bank. See the header. `charge.refunded` carries the charge, and its
 * customer, itself; `charge.dispute.created` names only the charge, which is then read from Stripe.
 */
async function handleRefundOrDispute(message: StripeMessage, deps: StripeWebhookDeps, type: string): Promise<Response> {
  const isRefund = message.type === REFUND_EVENT;
  const failed = () => {
    deps.log("error", `Stripe webhook: ${type}, the plan the charge paid for could not be ended or the refund could not be noted; answering 500 so Stripe sends the message again`);
    return textResponse(STRIPE_WEBHOOK_BODIES.failed, 500);
  };

  let charge: ChargeLike | null;
  let refundedAt: Date | null = null;

  if (isRefund) {
    // Only Stripe's own mark that the whole charge went back counts. A part refund ends nothing.
    if (typeof message.object !== "object" || message.object === null || (message.object as { refunded?: unknown }).refunded !== true) {
      deps.log("info", `Stripe webhook: ${type}, a part refund; no plan was ended`);
      return textResponse(STRIPE_WEBHOOK_BODIES.ignored, 200);
    }
    const customer = customerOf(message.object);
    if (customer === null) {
      deps.log("info", `Stripe webhook: ${type} named no customer; nothing to read`);
      return textResponse(STRIPE_WEBHOOK_BODIES.ignored, 200);
    }
    // The refund's time is the message's own, so the same message a second time is the same refund.
    const madeAtMs = typeof message.created === "number" ? message.created * 1000 : Number.NaN;
    if (!Number.isFinite(madeAtMs) || madeAtMs <= 0) {
      deps.log("info", `Stripe webhook: ${type} carried no time it was made; nothing was done`);
      return textResponse(STRIPE_WEBHOOK_BODIES.ignored, 200);
    }
    refundedAt = new Date(madeAtMs);
    charge = chargeOfRefund(message.object, customer);
  } else {
    const chargeId = typeof message.object === "object" && message.object !== null ? idOf((message.object as { charge?: unknown }).charge) : null;
    if (chargeId === null) {
      deps.log("info", `Stripe webhook: ${type} named no charge; nothing to read`);
      return textResponse(STRIPE_WEBHOOK_BODIES.ignored, 200);
    }
    try {
      // Asked of Stripe by its id, even when the message sent the charge along whole.
      charge = await deps.chargeOf(chargeId);
    } catch {
      return failed();
    }
  }

  if (charge === null) {
    deps.log("info", `Stripe webhook: ${type}, about a charge Stripe does not have; nothing was ended`);
    return textResponse(STRIPE_WEBHOOK_BODIES.ignored, 200);
  }
  const stripeCustomerId = charge.customer;
  if (stripeCustomerId === null) {
    deps.log("info", `Stripe webhook: ${type} named no customer; nothing to read`);
    return textResponse(STRIPE_WEBHOOK_BODIES.ignored, 200);
  }

  let ended: EndedPlan;
  let planFate: ChargePlanFate;
  try {
    if (!(await deps.knownCustomer(stripeCustomerId))) {
      deps.log("info", `Stripe webhook: ${type}, about a customer no account here holds; nothing was written`);
      return textResponse(STRIPE_WEBHOOK_BODIES.ignored, 200);
    }

    ended = await deps.endPlanOfCharge(charge);
    planFate = fateOf(ended);

    // The one outcome somebody must act on: money went back, or is disputed, and no plan was ended. Said in the log by
    // every delivery that finds it, before anything later can fail.
    if (planFate === "not-found") {
      deps.log("error", `Stripe webhook: ${type}, NO PLAN WAS ENDED: no plan could be found for the charge, so one may still be running; look at the customer in Stripe`);
    }

    if (refundedAt !== null) {
      // Kept after the plan is ended and before the read of Stripe. Only the delivery that newly keeps it tells the founder.
      const noted = await deps.noteRefund(stripeCustomerId, refundedAt);
      if (noted !== null) {
        await tell(deps, { kind: "refunded", tier: ended.tier, interval: ended.interval, refundedBefore: noted.before !== null, planFate }, stripeCustomerId);
      }
    } else if (planFate === "ended") {
      await tell(deps, { kind: "disputed", tier: ended.tier, interval: ended.interval, planFate }, stripeCustomerId);
    }
  } catch {
    // Never log the caught error or its message. See the header.
    return failed();
  }

  let outcome: StripeSyncAnswer;
  try {
    outcome = await deps.sync(stripeCustomerId);
  } catch {
    deps.log("error", `Stripe webhook: ${type}, the plan could not be read or written; answering 500 so Stripe sends the message again`);
    return textResponse(STRIPE_WEBHOOK_BODIES.failed, 500);
  }
  // The charge's own plan is ended, the refund kept and the founder told by now, and none of it is done again when
  // the message comes again. Only the read is owed another try.
  if (outcome.lowerPlanNotEnded === true) return lowerPlanNotEnded(deps, type);

  // A dispute with no plan found: told here, by the delivery that is answered 200. See the header for why not sooner.
  if (refundedAt === null && planFate === "not-found") {
    await tell(deps, { kind: "disputed", tier: ended.tier, interval: ended.interval, planFate }, stripeCustomerId);
  }

  deps.log("info", `Stripe webhook: ${type}, ${DONE_LINES[planFate]}`);
  return textResponse(STRIPE_WEBHOOK_BODIES.received, 200);
}

/**
 * A paid bill for a customer no account here holds. Answers null when that customer has no live plan: the message is
 * then ignored like any other about a stranger. See the header.
 */
async function handlePaidByStranger(stripeCustomerId: string, deps: StripeWebhookDeps, type: string): Promise<Response | null> {
  let hasLivePlan: boolean;
  try {
    hasLivePlan = await deps.customerHasLivePlan(stripeCustomerId);
  } catch {
    // Never log the caught error or its message. See the header.
    deps.log("error", `Stripe webhook: ${type}, about a customer no account here holds, and Stripe could not be asked whether they have a plan; answering 500 so Stripe sends the message again`);
    return textResponse(STRIPE_WEBHOOK_BODIES.failed, 500);
  }
  if (!hasLivePlan) return null;

  await tell(deps, { kind: "unknown-customer", tier: null, interval: null }, stripeCustomerId);
  deps.log("error", `Stripe webhook: ${type}, A PAYMENT FOR A PLAN FROM A CUSTOMER NO ACCOUNT HERE HOLDS: nothing was unlocked; look at the customer in Stripe`);
  return textResponse(STRIPE_WEBHOOK_BODIES.received, 200);
}

/** Acts on one message whose signature and kind of key have been checked. */
export async function handleStripeEvent(message: StripeMessage, deps: StripeWebhookDeps): Promise<Response> {
  const type = typeForLog(message.type);

  if (message.type === REFUND_EVENT || message.type === DISPUTE_EVENT) return handleRefundOrDispute(message, deps, type);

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

  let outcome: StripeSyncAnswer;
  try {
    outcome = await deps.sync(stripeCustomerId);
  } catch {
    // Never log the caught error or its message. See the header.
    deps.log("error", `Stripe webhook: ${type}, the plan could not be read or written; answering 500 so Stripe sends the message again`);
    return textResponse(STRIPE_WEBHOOK_BODIES.failed, 500);
  }

  if (outcome.kind === "no-record") {
    const answered = message.type === PAID_BILL_EVENT ? await handlePaidByStranger(stripeCustomerId, deps, type) : null;
    if (answered !== null) return answered;
    deps.log("info", `Stripe webhook: ${type}, about a customer no account here holds; nothing was written`);
    return textResponse(STRIPE_WEBHOOK_BODIES.ignored, 200);
  }
  // What Stripe holds is stored and the founder is told. The lower plan is still live, so the message is asked for again.
  if (outcome.lowerPlanNotEnded === true) return lowerPlanNotEnded(deps, type);
  deps.log("info", `Stripe webhook: ${type}, the customer's plan was read from Stripe again`);
  return textResponse(STRIPE_WEBHOOK_BODIES.received, 200);
}

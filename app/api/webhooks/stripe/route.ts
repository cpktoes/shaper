import { endPlanOfCharge } from "@/lib/billing/end-plan";
import { billingDepsForServer } from "@/lib/billing/server-deps";
import { STRIPE_WEBHOOK_SECRET_ENV, verifyStripeMessage } from "@/lib/billing/stripe-client";
import { customerHasLivePlan, syncFromStripe } from "@/lib/billing/sync";
import { handleStripeWebhook, unreadyStripeWebhook, type StripeWebhookLogLevel } from "@/lib/billing/webhook";

/**
 * https://www.shaperassistant.com/api/webhooks/stripe: the address Stripe calls when something about a shaper's plan
 * changed while they were away (Phase 29, plan 29-04). A renewal that was paid or failed, a plan cancelled on Stripe's
 * own page, a refund, a disputed charge.
 *
 * This file only hands the real things over. What a message may and may not do is `lib/billing/webhook.ts`, and every
 * rule there is tested with stand-ins.
 *
 * - **Stripe, the database and the clock** come from `billingDepsForServer()`, the one place they are joined, exactly
 *   as for a shaper's own press on Choose. With no Stripe key that may be used here it answers nothing, and every
 *   message is turned away.
 * - **Ending a plan** after a full refund or a dispute uses the factory's own plan-ending requests, the refund's time
 *   is kept through the factory's own database, and the founder's note is the one every sync is handed.
 * - **The signing secret** is read by its one name, per request and never when the file loads. Without one, every
 *   message is turned away. It is handed to Stripe's own verifier and goes nowhere else.
 * - **Logs** are the handler's fixed sentences, written as they are.
 *
 * No sign-in gate by design: Stripe's own server is never signed in, so a sign-in check here would refuse every real
 * message. POST only. Stripe's signature, checked inside `handleStripeWebhook`, is the only guard.
 * `lib/auth/open-access.test.ts` fails if this file ever grows a guard of Clerk's, a redirect or another method.
 *
 * The go-live switch is not asked here. Reading a plan from Stripe unlocks nothing by itself: the one reader decides
 * what a stored plan is worth, and with the switch off or at interim it is worth nothing.
 */
export async function POST(request: Request): Promise<Response> {
  const log = (level: StripeWebhookLogLevel, line: string) => console[level](line);

  const deps = billingDepsForServer();
  if (deps === null) return handleStripeWebhook(request, unreadyStripeWebhook(log));

  const secret = (process.env[STRIPE_WEBHOOK_SECRET_ENV] ?? "").trim();
  return handleStripeWebhook(request, {
    ready: secret !== "",
    verify: (body, signature) => verifyStripeMessage(body, signature, secret, Date.now()),
    keyMode: deps.mode,
    sync: (stripeCustomerId) => syncFromStripe(deps, stripeCustomerId),
    knownCustomer: async (stripeCustomerId) => (await deps.store.rowOfCustomer(stripeCustomerId)) !== null,
    customerHasLivePlan: (stripeCustomerId) => customerHasLivePlan(deps, stripeCustomerId),
    chargeOf: (chargeId) => deps.ending.chargeOf(chargeId),
    endPlanOfCharge: (charge) => endPlanOfCharge(deps, charge),
    noteRefund: (stripeCustomerId, refundedAt) => deps.store.noteRefund(stripeCustomerId, refundedAt),
    notify: deps.notify,
    log,
  });
}

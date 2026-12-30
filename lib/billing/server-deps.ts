/**
 * The one place billing's dependencies are built for a real request (Phase 29): Stripe with the server's key, the
 * app's database and the clock.
 *
 * Everything that reads or changes a plan (`syncFromStripe`, `syncForOwner`, `startCheckoutFor`) is handed what this
 * answers and nothing else; `purchase-path.test.ts` reads the code under `app/` and `lib/` and holds that. So there is
 * one line to look at to know which Stripe account and which database a request can reach, and one place for a later
 * plan to add what every sync should also do.
 *
 * The founder's note is built here too (plan 29-04, D-09), and only here. Every sync is handed the same `notify`, so
 * whichever one makes a change sends the note: the shaper's return from Stripe, a press on Choose, or Stripe's own
 * message. The note finds the account by the customer the sync names, asks Clerk for the shaper's name and email,
 * and is sent after the request has been answered (Next's `after`), so no plan change waits on an email or fails
 * because one could not be sent.
 *
 * Null when there is no key that may be used here (`stripe-client.ts` says which may be used where). A caller treats
 * that as payment not being open.
 *
 * Server only: it holds the key's client and the database connection, so no page and no component may import it
 * (`stripe-isolation.test.ts`).
 */

import { clerkClient } from "@clerk/nextjs/server";
import { after } from "next/server";
import { planNoticeDeliveryForServer, planNotifier } from "@/lib/contact/plan-notice";
import { db } from "@/lib/db/client";
import { billingStoreOn, type BillingStore } from "@/lib/db/billing-writes";
import type { PlanEndingStripe } from "./end-plan";
import type { StripeKeyMode } from "./stripe-catalog";
import { isPreviewDeployment, planEndingStripeForServer, stripeForServer } from "./stripe-client";
import type { SyncDeps } from "./sync";

/** What a real request is handed: what every sync and checkout needs, and what only Stripe's own messages need beside it. */
export interface BillingServerDeps extends SyncDeps {
  /** Which kind of key this server holds. A message from Stripe for the other kind is turned away. */
  mode: StripeKeyMode;
  /**
   * The four requests that end a plan (plan 29-04). A read of Stripe uses one of them, for one thing only: ending the
   * lower plan that gives way to the top one when neither has been charged (plan 30-12; `sync.ts` says exactly
   * when). A checkout names none of them.
   */
  ending: PlanEndingStripe;
  /**
   * True on a Preview deployment (29-REVIEW WR-01). There an account that has a customer at Stripe is never deleted:
   * `endPlanForOwner` refuses, because a Preview's key cannot see a live plan to end it.
   */
  previewDeployment: boolean;
}

/** The name and email of the shaper a Stripe customer belongs to, asked of the account's record and then of Clerk. */
async function shaperOfCustomer(store: BillingStore, stripeCustomerId: string): Promise<{ name: string | null; email: string | null }> {
  const row = await store.rowOfCustomer(stripeCustomerId);
  if (row === null) return { name: null, email: null };
  const user = await (await clerkClient()).users.getUser(row.clerkUserId);
  return { name: user.fullName, email: user.primaryEmailAddress?.emailAddress ?? null };
}

export function billingDepsForServer(): BillingServerDeps | null {
  const made = stripeForServer();
  const ending = planEndingStripeForServer();
  if (made === null || ending === null) return null;
  const store = billingStoreOn(db);
  return {
    stripe: made.stripe,
    store,
    now: () => new Date(),
    notify: planNotifier({
      later: after,
      delivery: planNoticeDeliveryForServer,
      whoIs: (stripeCustomerId) => shaperOfCustomer(store, stripeCustomerId),
      nowMs: () => new Date().getTime(),
    }),
    mode: made.mode,
    ending,
    previewDeployment: isPreviewDeployment(),
  };
}

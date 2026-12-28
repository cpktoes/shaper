/**
 * The one place billing's dependencies are built for a real request (Phase 29): Stripe with the server's key, the
 * app's database and the clock.
 *
 * Everything that reads or changes a plan (`syncFromStripe`, `syncForOwner`, `startCheckoutFor`) is handed what this
 * answers and nothing else; `purchase-path.test.ts` reads the code under `app/` and `lib/` and holds that. So there is
 * one line to look at to know which Stripe account and which database a request can reach, and one place for a later
 * plan to add what every sync should also do.
 *
 * Null when there is no key that may be used here (`stripe-client.ts` says which may be used where). A caller treats
 * that as payment not being open.
 *
 * Server only: it holds the key's client and the database connection, so no page and no component may import it
 * (`stripe-isolation.test.ts`).
 */

import { db } from "@/lib/db/client";
import { billingStoreOn } from "@/lib/db/billing-writes";
import type { StripeKeyMode } from "./stripe-catalog";
import { stripeForServer } from "./stripe-client";
import type { SyncDeps } from "./sync";

/** What a real request is handed: what every sync and checkout needs, and what only Stripe's own messages need beside it. */
export interface BillingServerDeps extends SyncDeps {
  /** Which kind of key this server holds. A message from Stripe for the other kind is turned away. */
  mode: StripeKeyMode;
}

export function billingDepsForServer(): BillingServerDeps | null {
  const made = stripeForServer();
  if (made === null) return null;
  return { stripe: made.stripe, store: billingStoreOn(db), now: () => new Date(), mode: made.mode };
}
